import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { handle } from "@/lib/pipeline/handle";
import { getKb } from "@/lib/kb/store";
import { getLLM } from "@/lib/providers/llm";
import { audit } from "@/lib/server/audit";
import { rateLimit } from "@/lib/server/ratelimit";
import { badSession, createCase, docsOf, getSession, profileOf, readJson } from "@/lib/server/msme";
import { RULES_VERSION } from "@/lib/rules/engine";
import { MAX_INPUT } from "@/lib/guard/input";
import type { ChatResponse, Lang } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const limited = rateLimit(req, "chat", 40);
  if (limited) return limited;
  const t0 = Date.now();
  const b = await readJson<{ sessionId: string; text: string; lang?: string; channel?: string }>(req, 8_000);
  const s = await getSession(b?.sessionId);
  if (!s || !b) return badSession();
  if (typeof b.text !== "string" || !b.text.trim()) return NextResponse.json({ error: "Empty message" }, { status: 400 });
  if (b.text.length > MAX_INPUT * 4) return NextResponse.json({ error: "Message too long" }, { status: 413 });
  const lang: Lang = b.lang === "en" ? "en" : "hi";
  const channel = b.channel === "voice" ? "voice" : "text";

  const kb = await getKb();
  const profile = profileOf(s);
  const docs = await docsOf(s.id, profile);
  const r = await handle({ q: b.text, lang, channel, profile, docs }, { kb, llm: getLLM() });

  let caseId: string | undefined;
  const cards = [...r.cards];
  if (r.action === "create_case") {
    const c = await createCase(s.id, r.q, lang, channel);
    caseId = c.caseId;
    cards.push(c.card);
  }
  const latencyMs = Date.now() - t0;
  const kbVersions = r.kbIds.map((k) => `${k}@${kb[k]?.version}`);
  await db.message.createMany({
    data: [
      { sessionId: s.id, role: "user", text: r.q, channel, lang, intent: r.intent },
      { sessionId: s.id, role: "bot", text: (r.spoken || r.decisionLabel).slice(0, 2000), channel, lang, intent: r.intent, decision: r.decision },
    ],
  });
  // Step 9: audit
  await audit({
    sessionId: s.id,
    type: "query",
    intent: r.intent,
    decision: r.decision,
    confidence: +r.confidence.toFixed(2),
    kbIds: kbVersions.join(",") || null,
    contentVersion: kbVersions.length ? Array.from(new Set(r.kbIds.map((k) => kb[k]?.version))).join(",") : null,
    rulesVersion: r.decision === "rules_card" ? RULES_VERSION : null,
    provider: r.model ? r.provider : "rules_engine",
    model: r.model,
    latencyMs,
    lang,
    channel,
    partner: s.partner,
    detail: { router: r.router, label: r.decisionLabel, grounding: r.grounding },
  });

  const res: ChatResponse = {
    intent: r.intent,
    decision: r.decision,
    confidence: r.confidence,
    kbIds: r.kbIds,
    cards,
    spoken: r.spoken,
    docs,
    caseId,
    trace: {
      q: r.q,
      router: r.router,
      provider: r.provider,
      model: r.model,
      intent: r.intent,
      confidence: r.confidence,
      sources: r.kbIds.map((k) => `${kb[k].source} ${kb[k].version}`),
      grounding: r.grounding,
      decision: r.decision,
      decisionLabel: r.decisionLabel,
      latencyMs,
      steps: r.steps,
      lang,
      channel,
    },
  };
  return NextResponse.json(res);
}
