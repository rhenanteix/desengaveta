import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // Paleta v4: equilíbrio v2/v3 — verde e mel principais, coral/
        // violeta/azul só como acentos pontuais, saturação reduzida.
        // Tons escuros mantêm contraste AA.
        honey: {
          DEFAULT: "#C68A45",
          dark: "#8A5518",
          light: "#E7C69C",
          soft: "#F4E7D3",
        },
        mint: {
          DEFAULT: "#3E9A78",
          dark: "#1E6B4F",
          light: "#A9DFC6",
          soft: "#DFF3E8",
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
        cream: "#FFF9F1",
        ink: "#2E2620",
      },
      borderRadius: {
        "2xl": "1rem",
        "3xl": "1.5rem",
      },
      fontFamily: {
        sans: [
          "Avenir Next",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
      },
    },
  },
  plugins: [],
};

export default config;
