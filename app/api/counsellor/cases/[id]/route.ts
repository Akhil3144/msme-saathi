import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { requireRole } from "@/lib/server/session";
import { publish } from "@/lib/server/bus";
import { audit } from "@/lib/server/audit";
import { readJson } from "@/lib/server/msme";
import { rateLimit } from "@/lib/server/ratelimit";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const limited = rateLimit(req, "counsellor", 60);
  if (limited) return limited;
  const u = await requireRole(["counsellor", "admin"]);
  if (u instanceof NextResponse) return u;
  const b = await readJson<{ action: "accept" | "reply" | "close"; text?: string }>(req);
  const c = await db.case.findUnique({ where: { id: params.id } });
  if (!c || !b) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const name = u.r === "admin" ? "Sunita Verma" : u.n;
  if (b.action === "accept") {
    if (c.status !== "open") return NextResponse.json({ error: "Already picked up" }, { status: 409 });
    await db.case.update({ where: { id: c.id }, data: { status: "in_progress", counsellor: name, acceptedAt: new Date() } });
    await audit({ sessionId: c.sessionId, type: "case_accepted", actor: u.u, partner: c.partner, detail: { caseId: c.id, minutesToPickup: Math.round((Date.now() - c.createdAt.getTime()) / 60000) } });
  } else if (b.action === "reply") {
    const text = String(b.text || "").trim().slice(0, 1000);
    if (!text || c.status !== "in_progress") return NextResponse.json({ error: "Cannot reply" }, { status: 400 });
    await db.caseMessage.create({ data: { caseId: c.id, sender: "counsellor", text } });
  } else if (b.action === "close") {
    await db.case.update({ where: { id: c.id }, data: { status: "resolved", closedAt: new Date() } });
    await audit({ sessionId: c.sessionId, type: "case_closed", actor: u.u, partner: c.partner, detail: { caseId: c.id } });
  } else return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  publish(`case:${c.id}`);
  publish("cases", { caseId: c.id });
  return NextResponse.json({ ok: true });
}
