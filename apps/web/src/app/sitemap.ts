import type { Metadata } from "next";

const base = process.env.NEXTAUTH_URL ?? "http://localhost:3000";

export default function sitemap() {
  // /passaporte/[codigo] fica fora de propósito: é capability + noindex.
  const pages = ["", "/simulador", "/procedencia", "/privacidade", "/verificar", "/login"];
  return pages.map((p) => ({
    url: `${base}${p}`,
    lastModified: new Date(),
    changeFrequency: "weekly" as const,
    priority: p === "" ? 1 : 0.7,
  }));
}
