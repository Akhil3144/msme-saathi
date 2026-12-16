import { NextResponse } from "next/server";
import { audit } from "@/lib/server/audit";
import { rateLimit } from "@/lib/server/ratelimit";
import { badSession, getSession, readJson } from "@/lib/server/msme";

export const dynamic = "force-dynamic";
const ALLOWED = new Set(["reminder", "plan_view", "pack_view", "market_view", "step_done"]);

/** Small client-side events (whitelisted types only). */
export async function POST(req: Request) {
  const limited = rateLimit(req, "events", 60);
  if (limited) return limited;
  const b = await readJson<{ sessionId: string; type: string; lang?: string; detail?: Record<string, unknown> }>(req, 4000);
  const s = await getSession(b?.sessionId);
  if (!s || !b) return badSession();
  if (!ALLOWED.has(b.type)) return NextResponse.json({ error: "Unknown event" }, { status: 400 });
  await audit({ sessionId: s.id, type: b.type, lang: b.lang === "en" ? "en" : "hi", partner: s.partner, detail: b.detail || null });
  return NextResponse.json({ ok: true });
}
