// Landing mínima (pedido do Rhenan, 2027-01-01): menu de soluções no
// topo, input de IMEI no centro e footer simples. Nada além disso —
// a página mostra o que vendemos: a camada de confiança do celular usado.
// Header/Footer globais não renderizam na home (ver Header/FooterSwitch).
import type { Metadata } from "next";
import Link from "next/link";
import HomeImeiSearch from "@/components/landing/HomeImeiSearch";
import { getDemoPassportCode } from "@/lib/store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Desengaveta — Usado, sim. No escuro, nunca.",
  description:
    "A camada de confiança do celular usado: IMEI conferido nos canais oficiais, passaporte digital do aparelho e garantia no papel. Confira o IMEI antes de pagar.",
};

const GITHUB_URL = "https://github.com/rhenanteix/desengaveta";

export default function HomePage() {
  const demoCode = getDemoPassportCode() ?? "EXEMPLO-DEMO";
  const solutions = [
    {
      label: "Procedência verificável",
      desc: "IMEI conferido na Anatel e no Celular Seguro",
      href: "/procedencia",
    },
    {
      label: "Passaporte digital",
      desc: "Exemplo de demonstração, com dados fictícios",
      href: `/passaporte/${demoCode}`,
    },
    {
      label: "API para parceiros",
      desc: "O selo Desengaveta dentro do seu sistema",
      href: "/documentacao/api",
    },
    {
      label: "Garantia do selo",
      desc: "12 meses + 7 dias, exigidos de quem vende",
      href: "/procedencia#garantia",
    },
    {
      label: "Avaliação neutra",
      desc: "Padrão aberto de conservação G1–G5",
      href: "/spec",
    },
  ];

  return (
    <div
      className="relative flex min-h-[100dvh] flex-col overflow-hidden text-white"
      style={{
        background:
          "radial-gradient(900px 620px at 85% -10%, rgba(139,92,246,0.42), transparent 60%)," +
          "radial-gradient(760px 560px at -10% 70%, rgba(45,212,191,0.16), transparent 60%)," +
          "linear-gradient(165deg, #17102e 0%, #241547 52%, #120c26 100%)",
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.35]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)",
          backgroundSize: "90px 90px",
          maskImage: "linear-gradient(180deg, black, transparent 72%)",
          WebkitMaskImage: "linear-gradient(180deg, black, transparent 72%)",
        }}
      />

      <header className="relative z-20 mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-6 sm:px-8">
        <Link href="/" className="text-xl font-extrabold tracking-tight" aria-label="Desengaveta — início">
          Desengaveta
        </Link>
        <nav aria-label="Navegação principal" className="flex items-center gap-2 sm:gap-3">
          <details className="group relative">
            <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.06] px-5 py-2.5 text-sm font-bold backdrop-blur transition hover:bg-white/10 [&::-webkit-details-marker]:hidden">
              Soluções
              <span aria-hidden="true" className="text-xs transition group-open:rotate-180">
                ▾
              </span>
            </summary>
            <div className="absolute right-0 top-[calc(100%+10px)] w-[min(86vw,340px)] rounded-3xl border border-white/15 bg-[#1d1338]/95 p-2 shadow-[0_32px_80px_-20px_rgba(0,0,0,0.8)] backdrop-blur">
              {solutions.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="block rounded-2xl px-4 py-3 transition hover:bg-white/[0.08]"
                >
                  <span className="block text-sm font-bold">{item.label}</span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-violet-200/70">
                    {item.desc}
                  </span>
                </Link>
              ))}
            </div>
          </details>
          <Link
            href="/documentacao/api"
            className="hidden rounded-full bg-white px-5 py-2.5 text-sm font-bold text-[#241547] transition hover:bg-violet-100 sm:inline-block"
          >
            API para parceiros
          </Link>
        </nav>
      </header>

      <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-5 py-14 text-center sm:px-8">
        <h1 className="text-5xl font-extrabold leading-[1.04] tracking-tight sm:text-7xl">
          Usado, sim.
          <br />
          <span className="bg-gradient-to-r from-[#c4b5fd] to-[#2dd4bf] bg-clip-text text-transparent">
            No escuro, nunca.
          </span>
        </h1>
        <p className="mt-6 max-w-2xl text-base leading-relaxed text-violet-100/85 sm:text-lg">
          A camada de confiança do celular usado: IMEI conferido, passaporte digital e garantia
          no papel — para você conferir tudo antes de pagar.
        </p>

        <div className="mt-10 flex w-full justify-center">
          <HomeImeiSearch />
        </div>

        <p className="mt-10 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-sm font-semibold text-violet-200/75">
          <Link href="/procedencia" className="transition hover:text-white">
            Procedência
          </Link>
          <span aria-hidden="true" className="text-violet-300/40">·</span>
          <Link href={`/passaporte/${demoCode}`} className="transition hover:text-white">
            Passaporte digital
          </Link>
          <span aria-hidden="true" className="text-violet-300/40">·</span>
          <Link href="/documentacao/api" className="transition hover:text-white">
            API para parceiros
          </Link>
          <span aria-hidden="true" className="text-violet-300/40">·</span>
          <Link href="/procedencia#garantia" className="transition hover:text-white">
            Garantia do selo
          </Link>
        </p>
      </main>

      <footer className="relative z-10 border-t border-white/10">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 px-5 py-6 text-center text-sm text-violet-200/65 sm:flex-row sm:px-8 sm:text-left">
          <p>
            <span className="font-bold text-white">Desengaveta</span> © {new Date().getFullYear()}{" "}
            — intermediário neutro: não vendemos celulares.
          </p>
          <nav aria-label="Links do rodapé" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 font-semibold">
            <Link href="/procedencia" className="transition hover:text-white">
              Procedência
            </Link>
            <Link href="/documentacao/api" className="transition hover:text-white">
              API
            </Link>
            <Link href="/privacidade" className="transition hover:text-white">
              Privacidade
            </Link>
            <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="transition hover:text-white">
              GitHub ↗
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
