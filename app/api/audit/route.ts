import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { requireRole } from "@/lib/server/session";
import { audit } from "@/lib/server/audit";
import type { Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

const COLS = ["ts", "sessionId", "type", "intent", "decision", "confidence", "kbIds", "contentVersion", "rulesVersion", "provider", "model", "latencyMs", "lang", "channel", "partner", "actor", "detail"] as const;

function csvCell(v: unknown): string {
  const s = v == null ? "" : v instanceof Date ? v.toISOString() : String(v);
  // Neutralise spreadsheet formula injection and quote.
  const safe = /^[=+\-@]/.test(s) ? "'" + s : s;
  return '"' + safe.replace(/"/g, '""') + '"';
}

export async function GET(req: Request) {
  const u = await requireRole(["sidbi_viewer", "admin"]);
  if (u instanceof NextResponse) return u;
  const p = new URL(req.url).searchParams;
  const where: Prisma.EventWhereInput = {};
  if (p.get("session")) where.sessionId = { startsWith: p.get("session")! };
  if (p.get("intent")) where.intent = p.get("intent")!;
  if (p.get("decision")) where.decision = p.get("decision")!;
  if (p.get("type")) where.type = p.get("type")!;
  const format = p.get("format");
  const rows = await db.event.findMany({ where, orderBy: { ts: "desc" }, take: format ? 100_000 : 300 });
  if (format === "csv" || format === "json") {
    await audit({ type: "audit_export", actor: u.u, detail: { format, rows: rows.length } });
    if (format === "json")
      return new NextResponse(JSON.stringify(rows, null, 1), { headers: { "content-type": "application/json", "content-disposition": 'attachment; filename="saathi-audit.json"' } });
    const csv = [COLS.join(","), ...rows.map((r) => COLS.map((c) => csvCell(r[c])).join(","))].join("\n");
    return new NextResponse(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="saathi-audit.csv"' } });
  }
  const facets = {
    intents: (await db.event.findMany({ distinct: ["intent"], select: { intent: true } })).map((r) => r.intent).filter(Boolean),
    decisions: (await db.event.findMany({ distinct: ["decision"], select: { decision: true } })).map((r) => r.decision).filter(Boolean),
    types: (await db.event.findMany({ distinct: ["type"], select: { type: true } })).map((r) => r.type),
  };
  return NextResponse.json({ rows, facets });
}
