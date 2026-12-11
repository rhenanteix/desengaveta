import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXTAUTH_URL ?? "http://localhost:3000"),
  title: {
    default: "Desengaveta — Compre, venda e troque seminovos com garantia",
    template: "%s · Desengaveta",
  },
  description:
    "Plataforma brasileira de recommerce e economia circular: compra, recondicionamento e venda de eletrônicos seminovos e usados com nota fiscal e garantia. Simule quanto vale seu aparelho e desengavete.",
  openGraph: {
    title: "Desengaveta — Compre, venda e troque seminovos com garantia",
    description:
      "Seminovos recondicionados com nota fiscal e garantia. Trade-in justo e cotação transparente para o seu próximo aparelho.",
    images: [
      {
        url: "/brand/og.jpg",
        width: 1200,
        height: 630,
        alt: "Desengaveta — Compre, venda e troque seminovos com garantia",
      },
    ],
    locale: "pt_BR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Desengaveta — Compre, venda e troque seminovos com garantia",
    description:
      "Recommerce brasileiro de seminovos recondicionados com nota fiscal, garantia e trade-in transparente.",
    images: ["/brand/og.jpg"],
  },
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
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
