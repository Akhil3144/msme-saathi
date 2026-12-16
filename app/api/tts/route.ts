import { NextResponse } from "next/server";
import { getTTS } from "@/lib/providers/speech";
import { rateLimit } from "@/lib/server/ratelimit";
import { readJson } from "@/lib/server/msme";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: Request) {
  const limited = rateLimit(req, "tts", 30);
  if (limited) return limited;
  const tts = getTTS();
  if (!tts) return NextResponse.json({ error: "Server TTS not configured; browser speech is used" }, { status: 501 });
  const b = await readJson<{ text: string; lang?: string }>(req);
  const text = String(b?.text || "").slice(0, 1500);
  if (!text) return NextResponse.json({ error: "Empty" }, { status: 400 });
  try {
    const out = await tts.speak(text, b?.lang === "en" ? "en" : "hi");
    return new Response(new Uint8Array(out.audio), { headers: { "content-type": out.mime, "cache-control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
