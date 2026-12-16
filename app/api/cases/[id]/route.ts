import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";

export const dynamic = "force-dynamic";

/** MSME side: read own case (session id must match). */
export async function GET(req: Request, { params }: { params: { id: string } }) {
  const session = new URL(req.url).searchParams.get("session");
  const c = await db.case.findUnique({ where: { id: params.id }, include: { messages: { orderBy: { createdAt: "asc" } } } });
  if (!c || c.sessionId !== session) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({
    id: c.id,
    status: c.status,
    counsellor: c.counsellor,
    messages: c.messages.map((m) => ({ id: m.id, sender: m.sender, text: m.text, at: m.createdAt })),
  });
}
