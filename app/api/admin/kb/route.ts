/**
 * Content console: edit → submit → approve → publish. Publishing creates a new version that answers cite immediately.
 * Four-eyes: the approver must be a different user from the editor (admin can do both for the demo).
 */
import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { requireRole } from "@/lib/server/session";
import { audit } from "@/lib/server/audit";
import { invalidateKb } from "@/lib/kb/store";
import { publish } from "@/lib/server/bus";
import { readJson } from "@/lib/server/msme";

export const dynamic = "force-dynamic";

function bump(v: string): string {
  const m = v.match(/^v(\d+)\.(\d+)$/);
  return m ? `v${m[1]}.${Number(m[2]) + 1}` : v + ".1";
}

export async function GET() {
  const u = await requireRole(["content_editor", "content_approver", "admin", "sidbi_viewer"]);
  if (u instanceof NextResponse) return u;
  const items = await db.kbItem.findMany({ orderBy: { id: "asc" } });
  const history = await db.kbVersionHistory.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json({ role: u.r, user: u.u, items, history });
}

type Body = {
  action: "draft" | "submit" | "approve" | "reject" | "publish";
  itemId?: string;
  draftId?: string;
  titleEn?: string; titleHi?: string; textEn?: string; textHi?: string; source?: string; url?: string;
  needsVerification?: boolean;
  note?: string;
};

export async function POST(req: Request) {
  const u = await requireRole(["content_editor", "content_approver", "admin"]);
  if (u instanceof NextResponse) return u;
  const b = await readJson<Body>(req, 20_000);
  if (!b) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const canEdit = u.r === "content_editor" || u.r === "admin";
  const canApprove = u.r === "content_approver" || u.r === "admin";
  const clip = (s: unknown, n: number) => String(s ?? "").replace(/[<>]/g, "").trim().slice(0, n);

  if (b.action === "draft") {
    if (!canEdit) return NextResponse.json({ error: "Only content editors can draft" }, { status: 403 });
    const item = await db.kbItem.findUnique({ where: { id: String(b.itemId) } });
    if (!item) return NextResponse.json({ error: "Unknown item" }, { status: 404 });
    const url = clip(b.url ?? item.url, 300);
    if (!/^https:\/\//.test(url)) return NextResponse.json({ error: "Source URL must be https" }, { status: 400 });
    const d = await db.kbVersionHistory.create({
      data: {
        itemId: item.id, version: bump(item.version), status: "draft",
        source: clip(b.source ?? item.source, 120), url,
        titleEn: clip(b.titleEn ?? item.titleEn, 120), titleHi: clip(b.titleHi ?? item.titleHi, 120),
        textEn: clip(b.textEn ?? item.textEn, 1500), textHi: clip(b.textHi ?? item.textHi, 1500),
        needsVerification: b.needsVerification ?? item.needsVerification, editedBy: u.u, note: clip(b.note, 300) || null,
      },
    });
    await audit({ type: "kb_draft", actor: u.u, kbIds: `${item.id}@${d.version}` });
    return NextResponse.json({ ok: true, draft: d });
  }

  const d = await db.kbVersionHistory.findUnique({ where: { id: String(b.draftId) } });
  if (!d) return NextResponse.json({ error: "Unknown draft" }, { status: 404 });
  const step = async (from: string, to: string, extra: Record<string, unknown> = {}) => {
    if (d.status !== from) return NextResponse.json({ error: `Draft is ${d.status}, expected ${from}` }, { status: 409 });
    await db.kbVersionHistory.update({ where: { id: d.id }, data: { status: to, ...extra } });
    await audit({ type: "kb_" + b.action, actor: u.u, kbIds: `${d.itemId}@${d.version}` });
    return NextResponse.json({ ok: true });
  };
  if (b.action === "submit") {
    if (!canEdit) return NextResponse.json({ error: "Only content editors can submit" }, { status: 403 });
    return step("draft", "submitted");
  }
  if (b.action === "approve" || b.action === "reject") {
    if (!canApprove) return NextResponse.json({ error: "Only content approvers can approve" }, { status: 403 });
    if (d.editedBy === u.u && u.r !== "admin") return NextResponse.json({ error: "Four-eyes rule: you cannot approve your own edit" }, { status: 403 });
    return step("submitted", b.action === "approve" ? "approved" : "rejected", { approvedBy: u.u });
  }
  if (b.action === "publish") {
    if (!canApprove) return NextResponse.json({ error: "Only content approvers can publish" }, { status: 403 });
    if (d.status !== "approved") return NextResponse.json({ error: `Draft is ${d.status}, expected approved` }, { status: 409 });
    const today = new Date().toISOString().slice(0, 10);
    await db.$transaction([
      db.kbVersionHistory.updateMany({ where: { itemId: d.itemId, status: "published" }, data: { status: "superseded" } }),
      db.kbVersionHistory.update({ where: { id: d.id }, data: { status: "published", publishedAt: new Date() } }),
      db.kbItem.update({
        where: { id: d.itemId },
        data: { version: d.version, status: "approved", source: d.source, url: d.url, titleEn: d.titleEn, titleHi: d.titleHi, textEn: d.textEn, textHi: d.textHi, reviewedOn: today, needsVerification: d.needsVerification },
      }),
    ]);
    invalidateKb();
    publish("kb");
    await audit({ type: "kb_publish", actor: u.u, kbIds: `${d.itemId}@${d.version}`, contentVersion: d.version });
    return NextResponse.json({ ok: true, version: d.version });
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
