import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { audit } from "@/lib/server/audit";
import { rateLimit } from "@/lib/server/ratelimit";
import { badSession, docsOf, getSession, readJson } from "@/lib/server/msme";
import { OPT } from "@/lib/i18n/ui";
import type { Profile } from "@/lib/types";

export const dynamic = "force-dynamic";

function clean(p: Partial<Profile>): Profile | null {
  const pick = (k: keyof typeof OPT, v: unknown) => (typeof v === "string" && OPT[k][v] ? v : null);
  const out = {
    name: String(p.name || "").replace(/[<>]/g, "").slice(0, 40) || "MSME",
    stage: pick("stage", p.stage),
    sector: pick("sector", p.sector),
    district: String(p.district || "").replace(/[<>]/g, "").slice(0, 60),
    udyam: pick("udyam", p.udyam),
    turn: pick("turn", p.turn),
    goal: pick("goal", p.goal),
  };
  if (!out.stage || !out.sector || !out.udyam || !out.turn || !out.goal || !out.district) return null;
  return out as Profile;
}

export async function POST(req: Request) {
  const limited = rateLimit(req, "profile", 30);
  if (limited) return limited;
  const b = await readJson<{ sessionId: string; profile: Partial<Profile> }>(req);
  const s = await getSession(b?.sessionId);
  if (!s || !b) return badSession();
  const consent = await db.consent.findFirst({ where: { sessionId: s.id, withdrawnAt: null } });
  if (!consent) return NextResponse.json({ error: "Consent is required before saving a profile" }, { status: 403 });
  const p = clean(b.profile || {});
  if (!p) return NextResponse.json({ error: "Profile is incomplete" }, { status: 400 });
  await db.profile.upsert({ where: { sessionId: s.id }, create: { sessionId: s.id, ...p }, update: p });
  await audit({ sessionId: s.id, type: "profile", lang: s.lang, partner: s.partner, detail: { sector: p.sector, stage: p.stage } });
  return NextResponse.json({ ok: true, profile: p, docs: await docsOf(s.id, p) });
}
