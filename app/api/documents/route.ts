import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { rateLimit } from "@/lib/server/ratelimit";
import { badSession, getSession, purgeExpired } from "@/lib/server/msme";
import { encryptToDisk } from "@/lib/server/crypto";
import { applyReading, CHECKLIST_TYPES } from "@/lib/server/documents";
import { getOCRChain } from "@/lib/providers/ocr";
import type { OcrResult } from "@/lib/providers/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const MAX = 10 * 1024 * 1024;

export async function POST(req: Request) {
  const limited = rateLimit(req, "documents", 15);
  if (limited) return limited;
  const t0 = Date.now();
  if (Number(req.headers.get("content-length") || 0) > MAX + 100_000) return NextResponse.json({ error: "File is larger than 10 MB" }, { status: 413 });
  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Bad upload" }, { status: 400 });
  const s = await getSession(form.get("sessionId"));
  if (!s) return badSession();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No file" }, { status: 400 });
  if (file.size > MAX) return NextResponse.json({ error: "File is larger than 10 MB" }, { status: 413 });
  const mime = file.type || "application/octet-stream";
  if (!mime.startsWith("image/") && mime !== "application/pdf") return NextResponse.json({ error: "Please upload an image or a PDF" }, { status: 415 });
  const lang = form.get("lang") === "en" ? "en" : "hi";
  const expectRaw = String(form.get("expect") || "");
  const expect = CHECKLIST_TYPES.includes(expectRaw) ? expectRaw : null;

  await purgeExpired();
  const buf = Buffer.from(await file.arrayBuffer());
  const hours = process.env.DEMO_MODE === "false" ? 24 * 30 : 24;
  const doc = await db.document.create({
    data: { sessionId: s.id, typ: expect || "pending", status: "pending", method: "pending", mime, sizeBytes: buf.length, expiresAt: new Date(Date.now() + hours * 3600_000) },
  });
  const filePath = encryptToDisk(doc.id, buf);
  await db.document.update({ where: { id: doc.id }, data: { filePath } });

  // Read the document: provider chain (LLM vision → Tesseract), images only.
  let reading: OcrResult | null = null;
  let method = "";
  const errors: string[] = [];
  if (mime.startsWith("image/")) {
    for (const ocr of getOCRChain()) {
      try {
        reading = await ocr.read(buf, mime);
        method = ocr.provider === "llm_vision" ? "LLM vision (live)" : "Tesseract OCR (offline, hin+eng)";
        break;
      } catch (e) {
        errors.push(`${ocr.provider}: ${(e as Error).message.slice(0, 50)}`);
      }
    }
  }
  if (expect) {
    // Checklist button pre-selects the type; the reader (if any) still checks legibility.
    const r: OcrResult = reading ? { ...reading, type: expect, confidence: reading.legible ? Math.max(reading.confidence, 0.6) : reading.confidence } : { type: expect, legible: true, confidence: 1 };
    return NextResponse.json(await applyReading(doc.id, r, (method || "Manual tag") + " · type from checklist button", lang, t0));
  }
  if (!reading) {
    return NextResponse.json({
      needsType: true,
      uploadId: doc.id,
      cards: [{ type: "doc_picker", uploadId: doc.id }],
      note: mime === "application/pdf" ? "Manual tag (PDF)" : errors.length ? "Manual tag (reader unavailable: " + errors.join("; ") + ")" : "Manual tag (no reader configured)",
    });
  }
  return NextResponse.json(await applyReading(doc.id, reading, method, lang, t0));
}
