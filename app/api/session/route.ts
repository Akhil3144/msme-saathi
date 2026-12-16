import { NextResponse } from "next/server";
import crypto from "crypto";
import { db } from "@/lib/db/client";
import { audit } from "@/lib/server/audit";
import { rateLimit } from "@/lib/server/ratelimit";
import { readJson } from "@/lib/server/msme";

export const dynamic = "force-dynamic";

/** Starts an anonymous MSME session (no login for MSMEs; consent comes next). */
export async function POST(req: Request) {
  const limited = rateLimit(req, "session", 30);
  if (limited) return limited;
  const b = (await readJson<{ lang?: string; persona?: string; partner?: string }>(req)) || {};
  const lang = b.lang === "en" ? "en" : "hi";
  const partner = ["A", "B", "C", "D"].includes(String(b.partner)) ? String(b.partner) : "A";
  const id = crypto.randomBytes(12).toString("base64url");
  await db.session.create({ data: { id, lang, partner, persona: typeof b.persona === "string" ? b.persona.slice(0, 20) : null } });
  await audit({ sessionId: id, type: "session", lang, partner, channel: "web" });
  return NextResponse.json({ sessionId: id });
}
