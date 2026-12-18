/**
 * Hindi ⇄ English translation and Hindi transliteration with the configured LLM (temperature 0, cached by text).
 * Never throws: on rate limits (HTTP 429) or any error it returns null and callers show only the original.
 */
import type { Lang } from "@saathi/shared";
import { getLLM } from "../providers/llm";

const DEVANAGARI = /[\u0900-\u097F]/;
const ARABIC = /[\u0600-\u06FF]/;
const HINGLISH = /\b(hai|hain|mujhe|mera|meri|mere|kya|kaise|kaun|chahiye|nahi|nahin|karna|karni|lena|leni|kitna|kitni|kahan|se|ka|ki|ke|ko|aur|bhi|hoga|milega|batao|bataiye)\b/gi;
const cache = new Map<string, string>();
const MAX_CACHE = 2000;

/** Hindi written in Latin letters (Hinglish), e.g. "mujhe loan chahiye". */
export function looksHinglish(text: string): boolean {
  if (DEVANAGARI.test(text)) return false;
  return (text.match(HINGLISH) || []).length >= 2;
}
export const hasArabic = (t: string) => ARABIC.test(t);
export const hasDevanagari = (t: string) => DEVANAGARI.test(t);

async function ask(key: string, prompt: string): Promise<string | null> {
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const llm = getLLM();
  if (!llm) return null;
  try {
    const out = (await llm.text(prompt, { tier: "router", maxTokens: 600 })).trim().replace(/^["“]|["”]$/g, "");
    if (!out) return null;
    if (cache.size > MAX_CACHE) cache.clear();
    cache.set(key, out);
    return out;
  } catch {
    return null; // 429 / timeout / no key: skip the second language silently
  }
}

/** Translate to `to`; returns the text unchanged if it is already in that language. */
export async function translate(text: string, to: Lang): Promise<string | null> {
  const t = (text || "").trim();
  if (!t) return "";
  const isHi = DEVANAGARI.test(t) || ARABIC.test(t) || looksHinglish(t);
  if (to === "hi" && DEVANAGARI.test(t)) return t;
  if (to === "en" && !isHi) return t;
  const prompt =
    to === "hi"
      ? `Translate into simple, natural spoken Hindi in Devanagari script. Keep numbers, ₹ amounts, case IDs and scheme names (Mudra, CGTMSE, GST, Udyam, GeM, ONDC) exactly. Output only the translation.\n\n${t}`
      : `Translate into simple Indian English. Keep numbers, ₹ amounts, case IDs and scheme names exactly. Output only the translation.\n\n${t}`;
  return ask(`${to}\u0000${t}`, prompt);
}

/** Urdu-script or Latin-letter Hindi → Devanagari (same words, no translation). */
export async function toDevanagari(text: string): Promise<string | null> {
  const t = (text || "").trim();
  if (!t || DEVANAGARI.test(t)) return t;
  return ask(
    `dev\u0000${t}`,
    `This is Hindi speech transcribed in Urdu script or Latin letters. Rewrite the same words in Hindi Devanagari script. Do not translate or add anything; keep English words like loan, GST, bank as they are in Devanagari or Latin. Output only the text.\n\n${t}`,
  );
}
