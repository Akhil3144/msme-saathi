import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/server/ratelimit";
import { badSession, createCase, getSession, readJson } from "@/lib/server/msme";

export const dynamic = "force-dynamic";

/** "Yes, connect" on a gate card: create a referral case with consented context. */
export async function POST(req: Request) {
  const limited = rateLimit(req, "cases", 10);
  if (limited) return limited;
  const b = await readJson<{ sessionId: string; question?: string; lang?: string; channel?: string }>(req);
  const s = await getSession(b?.sessionId);
  if (!s || !b) return badSession();
  const c = await createCase(s.id, String(b.question || "").slice(0, 500), b.lang === "en" ? "en" : "hi", b.channel === "voice" ? "voice" : "text");
  return NextResponse.json(c);
}
