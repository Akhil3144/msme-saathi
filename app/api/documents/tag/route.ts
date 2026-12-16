import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { rateLimit } from "@/lib/server/ratelimit";
import { readJson } from "@/lib/server/msme";
import { applyReading, CHECKLIST_TYPES } from "@/lib/server/documents";

export const dynamic = "force-dynamic";

/** Manual type picker (PDFs, or when no reader is available). */
export async function POST(req: Request) {
  const limited = rateLimit(req, "doctag", 30);
  if (limited) return limited;
  const t0 = Date.now();
  const b = await readJson<{ sessionId: string; uploadId: string; type: string; lang?: string; note?: string }>(req);
  const doc = b ? await db.document.findUnique({ where: { id: String(b.uploadId) } }) : null;
  if (!b || !doc || doc.sessionId !== b.sessionId || doc.status !== "pending") return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!CHECKLIST_TYPES.includes(b.type)) return NextResponse.json({ error: "Unknown type" }, { status: 400 });
  return NextResponse.json(await applyReading(doc.id, { type: b.type, legible: true, confidence: 1 }, String(b.note || "Manual tag").slice(0, 80), b.lang === "en" ? "en" : "hi", t0));
}
