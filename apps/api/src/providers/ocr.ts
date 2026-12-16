/**
 * Document reading. llm_vision asks the configured LLM to classify the image; tesseract runs offline OCR
 * (hin+eng) and classifies the text with keyword rules. If neither is available the client shows a manual type picker.
 */
import path from "node:path";
import fs from "node:fs";
import { getLLM } from "./llm";
import type { Bytes, OCR, OcrResult } from "@saathi/shared";
import { env, DATA_DIR } from "../env";

export const VISION_PROMPT = `This image was uploaded by an Indian micro-enterprise owner to a credit-readiness checklist. Identify the document.
Types: kyc (Aadhaar or PAN card), udyam (Udyam registration certificate), bank (bank statement or passbook), itr (income tax return or acknowledgement), gstc (GST registration certificate), cashflow (cash-flow statement), other.
legible=false if the image is blurred, dark or cut off. confidence is 0 to 1.
Return only JSON: {"type":"kyc|udyam|bank|itr|gstc|cashflow|other","legible":true,"confidence":0.0,"name":"holder or business name if visible else empty","period":"date or period if visible else empty","last4":"last 4 characters of any ID or account number, else empty"}.
Never return a full ID or account number.`;

class VisionOCR implements OCR {
  provider = "llm_vision";
  async read(image: Bytes, mime: string): Promise<OcrResult> {
    const llm = getLLM();
    if (!llm) throw new Error("no LLM configured");
    const r = await llm.vision<Record<string, unknown>>(VISION_PROMPT, image, mime);
    return {
      type: String(r.type || "other"),
      legible: r.legible !== false,
      confidence: Math.max(0, Math.min(1, Number(r.confidence) || 0)),
      name: r.name ? String(r.name) : undefined,
      period: r.period ? String(r.period) : undefined,
      last4: r.last4 ? String(r.last4) : r.doc_number_last4 ? String(r.doc_number_last4) : undefined,
    };
  }
}

/** Keyword classifier for OCR text (exported for tests). */
export function classifyText(raw: string): OcrResult {
  const t = raw.toLowerCase();
  const words = (t.match(/[a-zऀ-ॿ]{3,}/g) || []).length;
  const rules: [string, RegExp][] = [
    ["udyam", /udyam|उद्यम|registration certificate.*msme|msme registration/],
    ["itr", /income tax return|itr-?\d|acknowledg|assessment year|आयकर/],
    ["gstc", /gstin|goods and services tax|form gst reg|जीएसटी/],
    ["bank", /passbook|statement of account|account statement|ifsc|withdrawal|deposit|balance|पासबुक/],
    ["kyc", /aadhaar|आधार|unique identification|income tax department.*permanent account|permanent account number|\bpan\b/],
    ["cashflow", /cash[- ]?flow|नकदी/],
  ];
  const hit = rules.find(([, r]) => r.test(t));
  const legible = words >= 8;
  const name = (raw.match(/(?:name|नाम)\s*[:\-]\s*([A-Za-zऀ-ॿ .]{3,40})/i) || [])[1]?.trim();
  const period = (raw.match(/(?:period|assessment year|\ba\.y\.)[ \t]*[:\-]?[ \t]*([0-9A-Za-z][0-9A-Za-z\-\/ ]{3,29})/i) || [])[1]?.trim();
  // Prefer the identity number (PAN, then Aadhaar-style), then any long account-style number.
  const idMatch =
    raw.match(/\b[A-Z]{5}\d{4}[A-Z]\b/) || raw.match(/\b\d{4}[ \t]?\d{4}[ \t]?\d{4}\b/) || raw.match(/\b\d{9,18}\b/);
  return {
    type: hit ? hit[0] : "other",
    legible,
    confidence: !legible ? 0.3 : hit ? 0.8 : 0.5,
    name,
    period,
    last4: idMatch ? idMatch[0].replace(/\s/g, "").slice(-4) : undefined,
  };
}

class TesseractOCR implements OCR {
  provider = "tesseract";
  async read(image: Bytes): Promise<OcrResult> {
    const { createWorker } = await import("tesseract.js");
    const local = path.join(DATA_DIR, "tessdata");
    fs.mkdirSync(local, { recursive: true });
    const opts: Record<string, unknown> = { cachePath: local };
    if (fs.existsSync(path.join(local, "hin.traineddata.gz")) || fs.existsSync(path.join(local, "hin.traineddata"))) opts.langPath = local;
    const worker = await createWorker(["hin", "eng"], 1, opts);
    try {
      const { data } = await worker.recognize(Buffer.from(image));
      const r = classifyText(data.text || "");
      // Blend in Tesseract's own confidence so a blurry photo is caught.
      const tconf = (data.confidence || 0) / 100;
      if (tconf < 0.45) {
        r.legible = false;
        r.confidence = Math.min(r.confidence, tconf);
      }
      return r;
    } finally {
      await worker.terminate();
    }
  }
}

export function getOCRChain(): OCR[] {
  const want = env("OCR_PROVIDER", "llm_vision");
  const chain: OCR[] = [];
  if (want === "llm_vision" && getLLM()) chain.push(new VisionOCR());
  if (want === "tesseract" || want === "llm_vision") chain.push(new TesseractOCR());
  return chain;
}

export function ocrStatus() {
  const want = env("OCR_PROVIDER", "llm_vision");
  const chain = getOCRChain().map((o) => o.provider);
  return { requested: want, chain: chain.length ? chain : ["manual type picker"], note: "Manual type picker is always the last fallback" };
}
