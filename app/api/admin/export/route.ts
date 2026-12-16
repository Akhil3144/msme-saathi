import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { requireRole } from "@/lib/server/session";
import { audit } from "@/lib/server/audit";

export const dynamic = "force-dynamic";

/** Exit / data-ownership: full export of profiles, cases, events and content in open JSON. No file contents, masked fields only. */
export async function GET() {
  const u = await requireRole(["admin"]);
  if (u instanceof NextResponse) return u;
  const [sessions, consents, profiles, documents, cases, caseMessages, messages, events, kb, kbHistory] = await Promise.all([
    db.session.findMany(),
    db.consent.findMany(),
    db.profile.findMany(),
    db.document.findMany({ select: { id: true, sessionId: true, typ: true, status: true, method: true, confidence: true, maskedFields: true, mime: true, sizeBytes: true, createdAt: true, expiresAt: true } }),
    db.case.findMany(),
    db.caseMessage.findMany(),
    db.message.findMany(),
    db.event.findMany(),
    db.kbItem.findMany(),
    db.kbVersionHistory.findMany(),
  ]);
  await audit({ type: "data_export", actor: u.u, detail: { events: events.length } });
  const body = {
    format: "msme-saathi-export/1",
    exportedAt: new Date().toISOString(),
    owner: "SIDBI",
    note: "Open JSON. Uploaded files are not included (encrypted, auto-deleted); ID numbers are masked.",
    sessions, consents, profiles, documents, cases, caseMessages, messages, events, kb, kbHistory,
  };
  return new NextResponse(JSON.stringify(body, null, 1), {
    headers: { "content-type": "application/json", "content-disposition": `attachment; filename="saathi-export-${new Date().toISOString().slice(0, 10)}.json"` },
  });
}
