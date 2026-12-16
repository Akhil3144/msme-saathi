import { useColorScheme } from "react-native";

export const light = {
  bg: "#F1F2FB",
  bg2: "#E6E9FB",
  surface: "#FFFFFF",
  surface2: "#F6F7FC",
  ink: "#0E1A3F",
  ink2: "#4B5576",
  ink3: "#8A92AD",
  line: "#E3E6F2",
  blue: "#2F5BEA",
  blueSoft: "#E8EEFF",
  green: "#16A34A",
  greenSoft: "#E7F7ED",
  amber: "#C27803",
  amberSoft: "#FFF4DC",
  red: "#C2410C",
  redSoft: "#FFECE3",
  navy: "#101C46",
  onNavy: "#FFFFFF",
};
export type Theme = typeof light;
export const dark: Theme = {
  bg: "#0D1124",
  bg2: "#141A36",
  surface: "#171D38",
  surface2: "#1D2444",
  ink: "#EEF1FF",
  ink2: "#B5BCD8",
  ink3: "#7D86A8",
  line: "#2A3256",
  blue: "#7B9BFF",
  blueSoft: "#1F2B5C",
  green: "#4ADE80",
  greenSoft: "#123222",
  amber: "#F5B544",
  amberSoft: "#3A2C0E",
  red: "#FB923C",
  redSoft: "#3B1C10",
  navy: "#2F5BEA",
  onNavy: "#FFFFFF",
};

export const R = 14; // card radius

export function useTheme(): Theme {
  return useColorScheme() === "dark" ? dark : light;
}

export const FONTS = {
  en: { 400: "Inter_400Regular", 500: "Inter_500Medium", 600: "Inter_600SemiBold", 700: "Inter_700Bold" },
  hi: { 400: "NotoSansDevanagari_400Regular", 500: "NotoSansDevanagari_500Medium", 600: "NotoSansDevanagari_600SemiBold", 700: "NotoSansDevanagari_700Bold" },
} as const;
export type Weight = 400 | 500 | 600 | 700;

const DEVANAGARI = /[ऀ-ॿ]/;
/** Pick the font by script, not just by app language, so mixed content never renders with a missing-glyph font. */
export function fontFor(text: string | undefined, lang: "hi" | "en", w: Weight = 400) {
  const hi = lang === "hi" || (text ? DEVANAGARI.test(text) : false);
  return (hi ? FONTS.hi : FONTS.en)[w];
}
