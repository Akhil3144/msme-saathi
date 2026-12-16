import { NextResponse } from "next/server";
import { audit } from "@/lib/server/audit";
import { rateLimit } from "@/lib/server/ratelimit";
import { badSession, getSession, readJson } from "@/lib/server/msme";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const limited = rateLimit(req, "feedback", 30);
  if (limited) return limited;
  const b = await readJson<{ sessionId: string; up: boolean; intent?: string }>(req);
  const s = await getSession(b?.sessionId);
  if (!s || !b) return badSession();
  await audit({ sessionId: s.id, type: "feedback", intent: typeof b.intent === "string" ? b.intent.slice(0, 30) : null, decision: b.up ? "helpful" : "not_helpful", partner: s.partner });
  return NextResponse.json({ ok: true });
}
