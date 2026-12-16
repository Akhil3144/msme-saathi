import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { publish } from "@/lib/server/bus";
import { rateLimit } from "@/lib/server/ratelimit";
import { readJson } from "@/lib/server/msme";
import { maskText } from "@/lib/guard/mask";

export const dynamic = "force-dynamic";

/** MSME → counsellor message on an accepted case. */
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const limited = rateLimit(req, "casemsg", 30);
  if (limited) return limited;
  const b = await readJson<{ sessionId: string; text: string }>(req);
  const c = await db.case.findUnique({ where: { id: params.id } });
  if (!b || !c || c.sessionId !== b.sessionId) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const text = maskText(String(b.text || "").trim()).slice(0, 1000);
  if (!text) return NextResponse.json({ error: "Empty" }, { status: 400 });
  await db.caseMessage.create({ data: { caseId: c.id, sender: "user", text } });
  publish(`case:${c.id}`);
  publish("cases", { caseId: c.id });
  return NextResponse.json({ ok: true });
}
