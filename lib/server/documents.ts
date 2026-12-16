import { db } from "@/lib/db/client";
import { audit } from "./audit";
import { docsOf, getSession, profileOf } from "./msme";
import { getKb } from "@/lib/kb/store";
import { creditCard } from "@/lib/rules/engine";
import { maskFields } from "@/lib/guard/mask";
import { DOCS } from "@/lib/i18n/ui";
import type { OcrResult } from "@/lib/providers/types";
import type { Card, Lang, Trace } from "@/lib/types";

export const CHECKLIST_TYPES = ["kyc", "udyam", "bank", "itr", "gstc", "cashflow"];

/** Apply the reading result to a stored document: legibility gate, checklist-type gate, masking, tick. */
export async function applyReading(docId: string, r: OcrResult, method: string, lang: Lang, t0: number) {
  const doc = await db.document.findUniqueOrThrow({ where: { id: docId } });
  const s = await getSession(doc.sessionId);
  const hi = lang === "hi";
  let card: Card;
  let decision: string;
  let label: string;
  let status: string;
  const masked = maskFields({ name: r.name, period: r.period, last4: r.last4 });

  if (!r.legible || r.confidence < 0.6) {
    status = "unclear";
    decision = "low_confidence";
    label = `Unclear image (confidence ${r.confidence.toFixed(2)} < 0.60) → ask to retake`;
    card = {
      type: "doc_result",
      ok: false,
      text: {
        en: "The photo isn’t clear enough. Please retake it in good light with the whole page visible.",
        hi: "फ़ोटो साफ़ नहीं है। कृपया अच्छी रोशनी में, पूरा पन्ना दिखाते हुए दोबारा लें।",
      },
      details: [],
    };
  } else if (!CHECKLIST_TYPES.includes(r.type)) {
    status = "rejected";
    decision = "out_of_scope";
    label = "Not a checklist document → polite decline";
    card = {
      type: "doc_result",
      ok: false,
      text: {
        en: "This doesn’t look like a checklist document. Please send KYC, Udyam, a bank statement, an ITR or a GST certificate.",
        hi: "यह दस्तावेज़ आपकी ऋण-तत्परता सूची का हिस्सा नहीं लगता। कृपया केवाईसी, उद्यम, बैंक स्टेटमेंट, आयकर रिटर्न या जीएसटी प्रमाणपत्र भेजें।",
      },
      details: [],
    };
  } else {
    status = "recognised";
    decision = "rules_card";
    label = "Recognised: " + DOCS[r.type].en;
    const details = [
      masked.name ? (hi ? "नाम: " : "Name: ") + masked.name : null,
      masked.period ? (hi ? "अवधि: " : "Period: ") + masked.period : null,
      masked.last4 ? (hi ? "नंबर: " : "Number: ") + "XXXX-" + masked.last4 : null,
    ].filter(Boolean) as string[];
    card = {
      type: "doc_result",
      ok: true,
      text: {
        en: `Recognised: ${DOCS[r.type].en}. Added to your checklist.`,
        hi: `पहचाना गया: ${DOCS[r.type].hi}। आपकी चेकलिस्ट में जोड़ दिया गया।`,
      },
      details,
    };
  }
  await db.document.update({
    where: { id: doc.id },
    data: { typ: r.type, status, method, confidence: r.confidence, maskedFields: JSON.stringify(masked) },
  });
  const latencyMs = Date.now() - t0;
  await audit({
    sessionId: doc.sessionId,
    type: "doc",
    intent: "document_upload",
    decision,
    confidence: +r.confidence.toFixed(2),
    kbIds: "docs",
    provider: method,
    latencyMs,
    lang,
    channel: "upload",
    partner: s?.partner,
    detail: { doc: r.type, status, label },
  });
  const profile = profileOf(s);
  const docs = await docsOf(doc.sessionId, profile);
  const credit = status === "recognised" ? creditCard(profile, await getKb()) : undefined;
  const trace: Trace = {
    q: "[upload] " + (DOCS[r.type]?.en || r.type),
    router: method,
    provider: method,
    model: null,
    intent: "document_upload",
    confidence: r.confidence,
    sources: [],
    grounding: masked.last4 ? `ID masked server-side → XXXX-${masked.last4}; full number never stored` : "No ID number stored",
    decision,
    decisionLabel: label,
    latencyMs,
    steps: [
      { step: "file_check", result: `${doc.mime}, ${Math.round(doc.sizeBytes / 1024)} KB, encrypted at rest (AES-256-GCM), auto-delete ${doc.expiresAt.toISOString().slice(0, 16).replace("T", " ")} UTC`, ok: true },
      { step: "reader", result: `${method}: type=${r.type}, legible=${r.legible}, confidence=${r.confidence.toFixed(2)}`, ok: r.legible },
      { step: "policy", result: label, ok: status === "recognised" },
    ],
    lang,
    channel: "upload",
  };
  return { cards: [card], docs, trace, recognised: status === "recognised", type: r.type, creditCard: credit };
}
