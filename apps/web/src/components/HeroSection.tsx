// Hero em duas colunas: proposta de valor + seletor rápido (PF × lote)
// ligado ao card de ofertas. Sem login/cadastro promovidos (Marco A).
"use client";

import { useState } from "react";
import Link from "next/link";
import HeroOfferCard, { type HeroMode } from "./HeroOfferCard";
import { t } from "@/lib/i18n";

const TRUST = [
  "Não compramos nem vendemos — avaliamos",
  "Referência de preço explicada",
  "Ofertas das empresas lado a lado",
  "Laudo e certificado verificável",
];

export default function HeroSection({ verified }: { verified: boolean }) {
  const [mode, setMode] = useState<HeroMode>("pf");
  const empresa = mode === "empresa";

  return (
    <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-12 md:grid-cols-[1.05fr_0.95fr] md:pt-20">
      <div className="flex flex-col gap-5">
        <span className="badge dg-rise self-start">
          Padrão aberto G1–G5 • Conta aberta • B2B e PF
        </span>
        <h1
          id="hero-title"
          className="dg-rise dg-rise-1 text-4xl font-extrabold leading-[1.06] tracking-tight sm:text-5xl lg:text-[3.4rem]"
        >
          Celular parado na gaveta? Veja{" "}
          <span className="text-forest dark:text-mint-light">quanto vale</span> de
          verdade — e coloque compradores na disputa.
        </h1>
        <p className="dg-rise dg-rise-2 max-w-xl text-lg leading-relaxed text-inksoft dark:text-stone-300">
          Não compramos nem vendemos. Avaliamos com o padrão aberto G1–G5,
          mostramos a referência explicada, a vistoria técnica com laudo e o
          certificado de apagamento — e você escolhe entre as ofertas.
        </p>
        {!verified && (
          <p
            role="note"
            className="dg-rise dg-rise-2 max-w-xl rounded-2xl bg-amber2-soft px-4 py-3 text-sm font-semibold text-amber2-dark ring-1 ring-line dark:bg-amber2-soft/15 dark:text-honey-light"
          >
            {t.hero.sampleNotice}
          </p>
        )}

        <div
          className="dg-rise dg-rise-3 inline-flex w-fit rounded-full bg-paper p-1 ring-1 ring-line dark:bg-stone-800 dark:ring-stone-700"
          role="radiogroup"
          aria-label="O que você quer avaliar"
        >
          {(
            [
              { value: "pf", label: "1 Aparelho" },
              { value: "empresa", label: "Lote de Empresa" },
            ] as { value: HeroMode; label: string }[]
          ).map((opt) => (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={mode === opt.value}
              onClick={() => setMode(opt.value)}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition-all duration-200 active:scale-[0.99] ${
                mode === opt.value
                  ? "bg-forest text-white shadow-sm"
                  : "text-inksoft hover:text-forest dark:text-stone-300 dark:hover:text-white"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="dg-rise dg-rise-3 flex flex-wrap items-center gap-3">
          {empresa ? (
            <>
              <Link href="/empresa" className="btn-primary px-7 py-4 text-base">
                Enviar lote B2B
              </Link>
              <Link href="/simulador" className="btn-outline px-6 py-4 text-base">
                Simular referência
              </Link>
            </>
          ) : (
            <>
              <Link href="/simulador" className="btn-primary px-7 py-4 text-base">
                Simular agora
              </Link>
              <a href="#contato" className="btn-outline px-6 py-4 text-base">
                Falar com a gente
              </a>
            </>
          )}
        </div>

        <ul className="dg-rise dg-rise-3 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-inksoft dark:text-stone-300">
          {TRUST.map((item) => (
            <li key={item} className="flex items-center gap-1.5">
              <span aria-hidden="true" className="font-bold text-success">
                ✓
              </span>
              {item}
            </li>
          ))}
        </ul>
      </div>

      <div className="dg-rise dg-rise-2">
        <HeroOfferCard mode={mode} />
      </div>
    </div>
  );
}
