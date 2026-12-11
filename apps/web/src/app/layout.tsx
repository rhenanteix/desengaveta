import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const jbMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "600"],
  variable: "--font-jbmono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXTAUTH_URL ?? "http://localhost:3000"),
  title: {
    default: "Desengaveta — Avaliamos seu celular com padrão aberto",
    template: "%s · Desengaveta",
  },
  description:
    "Não compramos nem vendemos. Avaliamos com padrão aberto (Aferi Spec G1–G5), mostramos a referência de preço explicada, as ofertas das empresas compradoras e um laudo verificável — e ajudamos você a escolher.",
  openGraph: {
    title: "Desengaveta — Não compramos nem vendemos. Avaliamos.",
    description:
      "Referência de preço explicada, ofertas reais das empresas parceiras, confiabilidade de cada comprador e laudo/certificado verificável. Para pessoas e empresas com aparelhos parados.",
    images: [
      {
        url: "/brand/og.jpg",
        width: 1200,
        height: 630,
        alt: "Desengaveta — Avaliamos seu celular com padrão aberto",
      },
    ],
    locale: "pt_BR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Desengaveta — Não compramos nem vendemos. Avaliamos.",
    description:
      "Padrão aberto de avaliação (G1–G5), cotação transparente e ofertas das empresas compradoras lado a lado.",
    images: ["/brand/og.jpg"],
  },
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${jakarta.variable} ${jbMono.variable}`}>
      <body className="flex min-h-screen flex-col bg-cream font-sans text-ink antialiased">
        <Header />
        <main id="conteudo" className="flex-1">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
