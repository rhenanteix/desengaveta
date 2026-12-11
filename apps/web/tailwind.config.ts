import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        honey: {
          DEFAULT: "#C98A4B",
          dark: "#A66A2E",
          light: "#E3B77E",
          soft: "#F3E3CE",
        },
        mint: {
          DEFAULT: "#5FB89A",
          dark: "#2F7D63",
          light: "#BFE6D6",
          soft: "#E2F3EC",
        },
        cream: "#FAF6F0",
        ink: "#2B2118",
      },
      borderRadius: {
        "2xl": "1rem",
        "3xl": "1.5rem",
      },
      fontFamily: {
        sans: [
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
