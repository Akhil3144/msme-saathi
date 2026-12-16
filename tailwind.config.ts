import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  darkMode: ["class", '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        bg: "var(--bg)", surface: "var(--surface)", surface2: "var(--surface2)", ink: "var(--ink)", ink2: "var(--ink2)", ink3: "var(--ink3)",
        line: "var(--line)", blue: "var(--blue)", green: "var(--green)", amber: "var(--amber)", navy: "var(--navy)",
      },
      fontFamily: { sans: ["Inter", "Noto Sans Devanagari", "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
} satisfies Config;
