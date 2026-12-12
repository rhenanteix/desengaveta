import type { Metadata } from "next";
import Link from "next/link";
import Simulator from "@/components/Simulator";
import Reveal from "@/components/Reveal";
import { t } from "@/lib/i18n";
import { isPricesVerified } from "@/lib/prices";

export const metadata: Metadata = {
  title: "Simulador de cotação",
  description:
    "Avalie seu celular em 30 segundos: grade G1–G5 ao vivo, conta aberta linha a linha, termômetro de mercado real e ofertas das empresas que vendem o modelo. Sem cadastro, sem checkout.",
};

const CHECKS = ["Sem cadastro", "Sem checkout", "Conta aberta", "Mercado real (ML + Google)"];

export default function SimulatorPage() {
  const verified = isPricesVerified();
  return (
    <div className="uxp">
      <section className="mx-auto max-w-6xl px-4 pt-10 sm:px-6 lg:pt-14">
        <Reveal>
          <nav aria-label="Breadcrumb" className="text-sm font-medium text-[#6b6584]">
            <Link href="/" className="transition-colors hover:text-uv">
              Início
            </Link>
            <span aria-hidden="true" className="mx-2">
              ›
            </span>
            <span aria-current="page" className="text-uv">
              Simulador
            </span>
          </nav>
          <h1 className="mt-4 max-w-2xl text-[2.4rem] font-bold leading-[1.1] text-uv sm:text-5xl">
            Quanto vale seu aparelho parado? <span className="text-uv-light">Descubra em 30 segundos.</span>
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[#4a4560]">
            {t.simulator.subtitle}
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium">
            {CHECKS.map((item) => (
              <li key={item} className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="flex h-[18px] w-[18px] items-center justify-center rounded-full bg-uv p-0.5 text-white"
                >
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                </span>
                {item}
              </li>
            ))}
          </ul>
          {!verified && (
            <p
              role="note"
              className="mt-6 max-w-2xl rounded-3xl bg-uv-soft px-5 py-3.5 text-sm font-semibold text-uv-dark"
            >
              {t.misc.samplePricesWarning}
            </p>
          )}
        </Reveal>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-24 pt-8 sm:px-6" aria-label="Simulador de cotação">
        <Simulator />
      </section>
    </div>
  );
}
