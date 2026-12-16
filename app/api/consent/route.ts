import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { audit } from "@/lib/server/audit";
import { rateLimit } from "@/lib/server/ratelimit";
import { badSession, getSession, readJson } from "@/lib/server/msme";
import { removeFile } from "@/lib/server/crypto";
import { publish } from "@/lib/server/bus";

export const dynamic = "force-dynamic";
const CONSENT_VERSION = "consent-v1.0";
const PURPOSE = "Suggest the right checklists and next steps (profile-based guidance)";

export async function POST(req: Request) {
  const limited = rateLimit(req, "consent", 30);
  if (limited) return limited;
  const b = await readJson<{ sessionId: string; lang?: string; reminders?: boolean }>(req);
  const s = await getSession(b?.sessionId);
  if (!s || !b) return badSession();
  const c = await db.consent.create({
    data: { sessionId: s.id, purpose: PURPOSE, version: CONSENT_VERSION, lang: b.lang === "en" ? "en" : "hi", reminders: b.reminders !== false },
  });
  await audit({ sessionId: s.id, type: "consent", lang: c.lang, partner: s.partner, detail: { version: CONSENT_VERSION, reminders: c.reminders } });
  return NextResponse.json({ ok: true, consentId: c.id, version: CONSENT_VERSION, grantedAt: c.grantedAt });
}

/** Withdraw consent: deletes the profile, documents (and encrypted files), and logs it. */
export async function DELETE(req: Request) {
  const limited = rateLimit(req, "consent", 30);
  if (limited) return limited;
  const b = await readJson<{ sessionId: string }>(req);
  const s = await getSession(b?.sessionId);
  if (!s) return badSession();
  const docs = await db.document.findMany({ where: { sessionId: s.id } });
  docs.forEach((d) => removeFile(d.filePath));
  const nDocs = (await db.document.deleteMany({ where: { sessionId: s.id } })).count;
  const hadProfile = !!(await db.profile.findUnique({ where: { sessionId: s.id } }));
  await db.profile.deleteMany({ where: { sessionId: s.id } });
  await db.message.deleteMany({ where: { sessionId: s.id } });
  await db.consent.updateMany({ where: { sessionId: s.id, withdrawnAt: null }, data: { withdrawnAt: new Date() } });
  await audit({ sessionId: s.id, type: "consent_withdrawn", partner: s.partner, detail: { profileDeleted: hadProfile, documentsDeleted: nDocs } });
  publish("events");
  return NextResponse.json({ ok: true, profileDeleted: hadProfile, documentsDeleted: nDocs });
}
