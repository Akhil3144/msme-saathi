import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { requireRole } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const u = await requireRole(["counsellor", "admin", "sidbi_viewer"]);
  if (u instanceof NextResponse) return u;
  const cases = await db.case.findMany({ orderBy: { createdAt: "desc" }, take: 50, include: { messages: { orderBy: { createdAt: "asc" } } } });
  return NextResponse.json({
    canAct: u.r === "counsellor" || u.r === "admin",
    cases: cases.map((c) => ({
      id: c.id,
      status: c.status,
      lang: c.lang,
      question: c.question,
      owner: c.owner,
      sla: c.sla,
      counsellor: c.counsellor,
      partner: c.partner,
      createdAt: c.createdAt,
      acceptedAt: c.acceptedAt,
      context: JSON.parse(c.context),
      messages: c.messages.map((m) => ({ id: m.id, sender: m.sender, text: m.text, at: m.createdAt })),
    })),
  });
}
