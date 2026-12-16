import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { requireRole } from "@/lib/server/session";
import { audit } from "@/lib/server/audit";

export const dynamic = "force-dynamic";

/** "Start fresh count": counts start from now. Nothing is deleted; the audit log keeps everything. */
export async function POST() {
  const u = await requireRole(["sidbi_viewer", "admin"]);
  if (u instanceof NextResponse) return u;
  const now = String(Date.now());
  await db.setting.upsert({ where: { key: "epoch" }, update: { value: now }, create: { key: "epoch", value: now } });
  await audit({ type: "dashboard_reset", actor: u.u });
  return NextResponse.json({ ok: true, since: Number(now) });
}
