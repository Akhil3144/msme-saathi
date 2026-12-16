/**
 * Server answer pipeline (section 5). The deterministic core (input guard → router → kb validation → policy guard →
 * rules cards → grounded generation → numeric grounding check) lives in @saathi/shared so the app can run the same
 * rules offline. This wrapper adds step 9 (audit every step), telemetry events, persistence and human handoff.
 */
import { db } from "../db";
import { getLLM } from "../providers/llm";
import { audit, logEvent } from "../server/events";
import { createCase, docsOf, getSession, profileOf, setFlags, trackPlan } from "../server/state";
import {
  CONFIDENCE_GATE,
  RULES_VERSION,
  contentSetVersion,
  eventDecision,
  handle,
  isGuardrail,
  kbFromJson,
  srcRef,
  type Card,
  type Channel,
  type JourneyFlags,
  type Lang,
  type SourceRef,
} from "@saathi/shared";
import { replyLang } from "@saathi/shared";

export { CONFIDENCE_GATE };

export interface ChatResult {
  message_id: string;
  /** Language of the reply text and speech (hi | en). */
  lang: Lang;
  intent: string;
  decision: string; // event vocabulary: answered | rules | out_of_scope | no_content | low_confidence | handoff
  decision_detail: string; // internal pipeline decision, e.g. decision_blocked
  confidence: number;
  cards: Card[];
  sources: SourceRef[];
  spoken: string;
  kb_ids: string[];
  kb_version: string;
  rules_version: string;
  case_id: string | null;
  docs: Record<string, boolean>;
  trace: {
    router: string;
    provider: string;
    model: string | null;
    latency_ms: number;
    grounding: string | null;
    decision_label: string;
    steps: { step: string; result: string; ok: boolean }[];
  };
}

export async function answer(sessionId: string, q: string, uiLang: Lang, channel: Channel): Promise<ChatResult> {
  const lang = replyLang(q, uiLang, channel);
  const t0 = Date.now();
  const kb = kbFromJson();
  const s = await getSession(sessionId);
  const profile = profileOf(s);
  const docs = await docsOf(sessionId, profile);
  const llm = getLLM();

  const userMsg = await db.message.create({ data: { sessionId, role: "user", text: q.slice(0, 500), channel, lang } });
  await logEvent({ type: "query", sessionId, lang, channel });

  const r = await handle({ q, lang, channel, profile, docs }, { kb, llm });
  let cards = r.cards;
  let caseId: string | null = null;
  let spoken = r.spoken;

  if (r.action === "create_case") {
    const c = await createCase(sessionId, r.q, lang, channel);
    caseId = c.caseId;
    cards = [c.card];
    spoken =
      lang === "hi"
        ? `रेफ़रल बन गया। केस आईडी ${c.caseId}। सलाहकार 2 कार्य दिवस में संपर्क करेंगे।`
        : `Referral created. Case ID ${c.caseId}. A counsellor will respond within 2 working days.`;
  }

  // Journey flags drive "My plan".
  const flag: JourneyFlags = {};
  for (const c of cards) {
    if (c.type === "compliance") flag.compliance = true;
    if (c.type === "credit") flag.credit = true;
    if (c.type === "market") flag.market = true;
    if (c.type === "setup") flag.setup = true;
  }
  if (Object.keys(flag).length) await trackPlan(sessionId, lang, () => setFlags(sessionId, flag));

  const kbVersion = r.kbIds.length ? Array.from(new Set(r.kbIds.map((k) => kb[k].version))).join(",") : contentSetVersion(kb);
  const sources = r.kbIds.filter((k) => kb[k]).map((k) => srcRef(kb, k));
  const latency = Date.now() - t0;
  const decision = eventDecision(r.decision);

  const botMsg = await db.message.create({
    data: {
      sessionId,
      role: "bot",
      text: spoken.slice(0, 2000),
      channel,
      lang,
      intent: r.intent,
      decision: r.decision,
      payload: JSON.stringify({ cards, sources: sources.map((x) => x.id) }),
    },
  });

  const common = { sessionId, lang, channel, intent: r.intent, confidence: r.confidence, kbIds: r.kbIds, kbVersion, provider: r.provider, model: r.model, latencyMs: latency };
  await logEvent({ ...common, type: "answer", decision });
  if (isGuardrail(r.decision)) await logEvent({ ...common, type: "guardrail_block", decision });
  for (const c of cards) if (c.type === "compliance" || c.type === "credit") await logEvent({ ...common, type: "checklist_shown", decision: "rules", stepKey: c.type });

  await audit(
    r.steps.map((st) => ({
      sessionId,
      action: "chat",
      step: st.step,
      result: st.result,
      ok: st.ok,
      kbVersion,
      rules: RULES_VERSION,
      requestId: userMsg.id,
    })),
  );

  return {
    message_id: botMsg.id,
    lang,
    intent: r.intent,
    decision,
    decision_detail: r.decision,
    confidence: r.confidence,
    cards,
    sources,
    spoken,
    kb_ids: r.kbIds,
    kb_version: kbVersion,
    rules_version: RULES_VERSION,
    case_id: caseId,
    docs: await docsOf(sessionId, profile),
    trace: { router: r.router, provider: r.provider, model: r.model, latency_ms: latency, grounding: r.grounding, decision_label: r.decisionLabel, steps: r.steps },
  };
}
