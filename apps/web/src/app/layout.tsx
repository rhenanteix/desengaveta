import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXTAUTH_URL ?? "http://localhost:3000",
  ),
  title: {
    default: "Desengaveta — Dê vida ao que está guardado",
    template: "%s · Desengaveta",
  },
  description:
    "Tire o celular da gaveta: cotação transparente, padrão aberto de grading e recompra de lotes para empresas. Desengaveta / Aferi.",
  openGraph: {
    title: "Desengaveta — Dê vida ao que está guardado",
    description:
      "Cotação transparente e padrão aberto de grading para celulares usados. Para você e para a sua empresa.",
    images: [{ url: "/brand/og.jpg", width: 1200, height: 630, alt: "Desengaveta — Dê vida ao que está guardado" }],
    locale: "pt_BR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Desengaveta — Dê vida ao que está guardado",
    description:
      "Cotação transparente e padrão aberto de grading para celulares usados.",
    images: ["/brand/og.jpg"],
  },
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body className="flex min-h-screen flex-col bg-cream font-sans text-ink antialiased">
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
