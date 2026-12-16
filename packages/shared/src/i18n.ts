import ui from "../data/ui.json";
import type { Bi, Lang, Profile, Txt } from "./types";

export const T = ui.strings;
export const OPT = ui.options as Record<"stage" | "sector" | "udyam" | "turn" | "goal", Record<string, Bi>>;
export const DOCS = ui.documents as Record<string, Bi>;
export const PERSONAS = ui.personas as Record<string, Profile & { lang: Lang }>;

/** Pick the user's language from a bilingual object (or pass a plain string through). */
export function tx(o: Txt | null | undefined, lang: Lang): string {
  if (o == null) return "";
  if (typeof o === "string") return o;
  return o[lang] || o.en;
}

export function bi(en: string, hi: string): Bi {
  return { en, hi };
}

/** ₹ amount in Indian style: 500000 → "₹5 lakh" / "₹5 लाख". */
export function lakh(n: number, lang: Lang): string {
  if (n >= 100000) return "₹" + n / 100000 + (lang === "hi" ? " लाख" : " lakh");
  return "₹" + n.toLocaleString("en-IN");
}

export function inr(n: number): string {
  return "₹" + Math.round(n).toLocaleString("en-IN");
}

/** Reply language: a Devanagari question → Hindi; voice while the app is in Hindi → Hindi; otherwise the app language. */
export function replyLang(q: string, uiLang: Lang, channel?: string): Lang {
  if (/[\u0900-\u097F]/.test(q)) return "hi";
  if (channel === "voice" && uiLang === "hi") return "hi";
  return uiLang;
}
