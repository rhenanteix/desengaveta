import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // Design system 2026 (repaginação): editorial quente + verde floresta.
        // Os nomes históricos (mint/honey/cream/ink) são mantidos para não
        // quebrar as telas internas; os valores seguem a nova paleta.
        forest: {
          DEFAULT: "#0F4C3A",
          dark: "#0B392B",
          soft: "#E6F2ED",
        },
        success: "#157347",
        amber2: {
          DEFAULT: "#C87D16",
          dark: "#9A5F0E",
          soft: "#FDF4E6",
        },
        paper: "#EFECE4",
        line: {
          DEFAULT: "#E4E0D5",
          strong: "#C8C2B2",
        },
        inksoft: "#4A5550",
        muted: "#6E7A74",
        honey: {
          DEFAULT: "#C87D16",
          dark: "#9A5F0E",
          light: "#E7C69C",
          soft: "#FDF4E6",
        },
        mint: {
          DEFAULT: "#157347",
          dark: "#0F4C3A",
          light: "#A9DFC6",
          soft: "#E6F2ED",
        },
        sage: {
          DEFAULT: "#8FAE94",
          soft: "#EAF0E6",
        },
        clay: {
          DEFAULT: "#CE8266",
          soft: "#FDE7DC",
        },
        coral: { DEFAULT: "#D67A5C", dark: "#B44A2E", soft: "#FDE4DB" },
        grape: { DEFAULT: "#8E7AB5", dark: "#5F4396", soft: "#ECE4FA" },
        sky2: { DEFAULT: "#6FA0B8", dark: "#2E6E91", soft: "#E1F0F8" },
        berry: { DEFAULT: "#B37B9B", dark: "#96406A", soft: "#FAE4EF" },
        cream: "#F7F5EF",
        ink: "#121816",
        // Landing UX Pilot: violeta sobre lavanda claríssimo.
        uv: {
          DEFAULT: "#6C4CF1",
          dark: "#5838D6",
          light: "#B79CFF",
          soft: "#EDE9FF",
          bg: "#F5F3FF",
          ink: "#211D33",
        },
      },
      borderRadius: {
        "2xl": "1rem",
        "3xl": "1.5rem",
      },
      fontFamily: {
        sans: [
          "var(--font-jakarta)",
          "Plus Jakarta Sans",
          "Avenir Next",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
        mono: [
          "var(--font-jbmono)",
          "JetBrains Mono",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "monospace",
        ],
      },
    },
  },
  plugins: [],
};

export default config;
