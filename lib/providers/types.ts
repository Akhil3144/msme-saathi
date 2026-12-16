import type { Lang } from "@/lib/types";

export interface LlmOpts {
  /** "router" = fast classification; "answer" = grounded generation / vision */
  tier?: "router" | "answer";
  maxTokens?: number;
}

export interface LLM {
  provider: string; // anthropic | azure_openai | openai_compatible
  model(tier: "router" | "answer"): string;
  region: string;
  json<T>(prompt: string, opts?: LlmOpts): Promise<T>;
  text(prompt: string, opts?: LlmOpts): Promise<string>;
  vision<T>(prompt: string, image: Buffer, mime: string): Promise<T>;
}

export interface STT {
  provider: string;
  transcribe(audio: Buffer, lang: Lang): Promise<string>;
}

export interface TTS {
  provider: string;
  speak(text: string, lang: Lang): Promise<{ audio: Buffer; mime: string }>;
}

export interface OcrResult {
  type: string; // kyc | udyam | bank | itr | gstc | cashflow | other
  legible: boolean;
  confidence: number;
  name?: string;
  period?: string;
  last4?: string;
}

export interface OCR {
  provider: string;
  read(image: Buffer, mime: string): Promise<OcrResult>;
}

/** Pull the first JSON object out of a model reply (tolerates code fences and preamble). */
export function parseJsonLoose<T>(s: string): T {
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("No JSON object in model output");
  return JSON.parse(s.slice(start, end + 1)) as T;
}
