import { NextResponse } from "next/server";
import { getSTT } from "@/lib/providers/speech";
import { rateLimit } from "@/lib/server/ratelimit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Server speech-to-text (Bhashini / Azure). Body: 16 kHz mono WAV. ?lang=hi|en */
export async function POST(req: Request) {
  const limited = rateLimit(req, "stt", 20);
  if (limited) return limited;
  const stt = getSTT();
  if (!stt) return NextResponse.json({ error: "Server STT not configured; browser speech is used" }, { status: 501 });
  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.length > 3_000_000) return NextResponse.json({ error: "Recording too long" }, { status: 413 });
  const lang = new URL(req.url).searchParams.get("lang") === "en" ? "en" : "hi";
  try {
    return NextResponse.json({ text: await stt.transcribe(buf, lang), provider: stt.provider });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
