import { NextResponse } from "next/server";
import { llmStatus } from "@/lib/providers/llm";
import { speechStatus } from "@/lib/providers/speech";
import { ocrStatus } from "@/lib/providers/ocr";
import { getKb, contentSetVersion } from "@/lib/kb/store";
import { RULES_VERSION } from "@/lib/rules/engine";

export const dynamic = "force-dynamic";

/** Public, non-secret status for the header badge and the client's choice of speech path. */
export async function GET() {
  const l = llmStatus();
  const s = speechStatus();
  const kb = await getKb();
  return NextResponse.json({
    mode: l.active === "rules_engine" ? "rules" : "ai",
    llm: { provider: l.active, model: l.active === "rules_engine" ? null : l.routerModel },
    stt: s.stt,
    tts: s.tts,
    ocr: ocrStatus().chain,
    contentVersion: contentSetVersion(kb),
    rulesVersion: RULES_VERSION,
  });
}
