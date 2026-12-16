import { db } from "@/lib/db/client";
import targets from "@/data/seed/dashboard_targets.json";
import week20 from "@/data/seed/illustrative_week20.json";

export async function getEpoch(): Promise<Date> {
  const s = await db.setting.findUnique({ where: { key: "epoch" } });
  return new Date(s ? Number(s.value) : 0);
}

const HOLDS = ["out_of_scope", "no_approved_content", "decision_blocked", "low_confidence"];

export async function liveDashboard() {
  const since = await getEpoch();
  const ev = await db.event.findMany({ where: { ts: { gt: since } }, orderBy: { ts: "desc" }, take: 5000 });
  const cases = await db.case.findMany({ where: { createdAt: { gt: since } } });
  const by = (t: string) => ev.filter((e) => e.type === t);
  const sessionsOf = (t: string) => new Set(by(t).map((e) => e.sessionId));
  const q = by("query");
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : null);
  const count = (arr: typeof ev, key: "intent" | "decision") => {
    const m: Record<string, number> = {};
    arr.forEach((e) => {
      const k = e[key] || "—";
      m[k] = (m[k] || 0) + 1;
    });
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  };
  const consentSessions = sessionsOf("consent");
  const profileSessions = sessionsOf("profile");
  const docOk = by("doc").filter((e) => e.decision === "rules_card");
  const actionTypes = new Set(["pack", "escalation"]);
  // Time to next action: profile saved → first advised action (document added, pack, referral).
  const firstProfile = new Map<string, number>();
  const firstAction = new Map<string, number>();
  [...ev].reverse().forEach((e) => {
    if (!e.sessionId) return;
    const t = e.ts.getTime();
    if (e.type === "profile" && !firstProfile.has(e.sessionId)) firstProfile.set(e.sessionId, t);
    const isAction = actionTypes.has(e.type) || (e.type === "doc" && e.decision === "rules_card");
    if (isAction && firstProfile.has(e.sessionId) && !firstAction.has(e.sessionId)) firstAction.set(e.sessionId, t);
  });
  const gaps = Array.from(firstAction.entries()).map(([sid, t]) => (t - firstProfile.get(sid)!) / 60000).sort((a, b) => a - b);
  const median = gaps.length ? gaps[Math.floor(gaps.length / 2)] : null;
  const fb = by("feedback");
  const partners: Record<string, number> = { A: 0, B: 0, C: 0, D: 0 };
  by("consent").forEach((e) => {
    if (e.partner && partners[e.partner] !== undefined) partners[e.partner]++;
  });
  return {
    illustrative: false,
    since: since.getTime(),
    kpis: {
      sessions: sessionsOf("session").size,
      consents: consentSessions.size,
      withdrawn: by("consent_withdrawn").length,
      profiles: profileSessions.size,
      questions: q.length,
      aiRoutedPct: pct(q.filter((e) => e.provider && e.provider !== "rules_engine").length, q.length),
      hindiPct: pct(q.filter((e) => e.lang === "hi").length, q.length),
      voicePct: pct(q.filter((e) => e.channel === "voice").length, q.length),
      documentsRead: docOk.length,
      readinessPacks: sessionsOf("pack").size,
      complianceChecklists: new Set(q.filter((e) => e.intent === "compliance_check" && e.decision === "rules_card").map((e) => e.sessionId)).size,
      guardrailHolds: q.filter((e) => HOLDS.includes(e.decision || "")).length,
      escalations: cases.length,
      escalationsPickedUp: cases.filter((c) => c.status !== "open").length,
      advisedStepPct: pct(Array.from(profileSessions).filter((s) => firstAction.has(s!)).length, profileSessions.size),
      timeToNextActionMin: median == null ? null : +median.toFixed(1),
      satisfactionPct: pct(fb.filter((e) => e.decision === "helpful").length, fb.length),
      feedbackCount: fb.length,
    },
    byIntent: count(q, "intent"),
    byDecision: count(q, "decision"),
    partners,
    audit: ev.slice(0, 25).map((e) => ({
      id: e.id,
      ts: e.ts,
      type: e.type,
      session: e.sessionId ? e.sessionId.slice(0, 6) : "",
      intent: e.intent || (e.detail && e.type === "doc" ? JSON.parse(e.detail).doc : null) || (e.detail && e.type === "escalation" ? JSON.parse(e.detail).caseId : null),
      decision: e.decision,
      lang: e.lang,
      channel: e.channel,
      kbIds: e.kbIds,
      rulesVersion: e.rulesVersion,
      provider: e.provider,
      model: e.model,
      latencyMs: e.latencyMs,
    })),
    targets,
  };
}

export function illustrativeDashboard() {
  const w = week20;
  return {
    illustrative: true,
    label: w.label,
    since: 0,
    kpis: {
      sessions: null,
      consents: w.consenting,
      withdrawn: null,
      profiles: w.profiles,
      questions: null,
      aiRoutedPct: null,
      hindiPct: null,
      voicePct: null,
      documentsRead: null,
      readinessPacks: w.readinessPacks,
      complianceChecklists: w.complianceChecklists,
      guardrailHolds: null,
      escalations: w.escalations.total,
      escalationsPickedUp: w.escalations.handled,
      referrals: w.referrals,
      advisedStepPct: w.advisedStepPct,
      timeToNextActionMin: null,
      timeToNextActionChangePct: w.timeToNextActionChangePct,
      satisfactionPct: null,
      feedbackCount: 0,
    },
    byIntent: [],
    byDecision: [],
    partners: w.partners,
    audit: [],
    targets,
  };
}
