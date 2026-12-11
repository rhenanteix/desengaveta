// Card interativo do hero: referência × ofertas dos compradores lado a
// lado. Dados SINTÉTICOS rotulados como demonstração — nenhum valor é
// promessa. O modo (PF/lote) troca o cenário com transição suave.
"use client";

import { AnimatedBar } from "./MotionPrimitives";
import { t } from "@/lib/i18n";

export type HeroMode = "pf" | "empresa";

interface Offer {
  buyer: string;
  value: string;
  reliability: number; // % demonstra
  term: string;
}

const PF_OFFERS: Offer[] = [
  { buyer: "Comprador A", value: "R$ 1.850", reliability: 94, term: "2 dias úteis" },
  { buyer: "Comprador B", value: "R$ 1.920", reliability: 81, term: "5 dias úteis" },
  { buyer: "Comprador C", value: "R$ 1.760", reliability: 97, term: "3 dias úteis" },
];

const BAR_TONES = ["bg-forest", "bg-amber2", "bg-success"];
const AVATAR_TONES = [
  "bg-forest-soft text-forest dark:bg-forest-soft/20 dark:text-mint-light",
  "bg-amber2-soft text-amber2-dark dark:bg-amber2-soft/20 dark:text-honey-light",
  "bg-paper text-inksoft dark:bg-stone-800 dark:text-cream",
];

export default function HeroOfferCard({ mode }: { mode: HeroMode }) {
  const empresa = mode === "empresa";
  const offers: Offer[] = empresa
    ? t.demo.offers.map((o) => ({
        buyer: o.buyer,
        value: o.value,
        reliability: Number.parseInt(o.reliability, 10) || 90,
        term: o.term,
      }))
    : PF_OFFERS;

  return (
    <article
      className="relative rounded-[2rem] border border-line bg-white p-6 shadow-xl shadow-forest/5 transition-all duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-2xl dark:border-stone-700 dark:bg-stone-900"
      aria-label="Exemplo ilustrativo de referência de preço e ofertas"
    >
      <span className="inline-flex items-center rounded-full bg-amber2-soft px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-amber2-dark dark:bg-amber2-soft/20 dark:text-honey-light">
        Demonstração • Base ilustrativa (sem promessa de preço)
      </span>

      <h2 className="mt-4 text-base font-extrabold tracking-tight">
        {empresa ? "Lote de exemplo • 48 aparelhos" : "Aparelho de exemplo • Android G2"}
      </h2>
      <p className="mt-1 text-sm text-muted dark:text-stone-400">
        {empresa
          ? "Como a frota enxerga a disputa entre compradores"
          : "Como um aparelho só enxerga a disputa entre compradores"}
      </p>

      <div className="mt-5 rounded-2xl bg-forest-soft p-4 dark:bg-forest-soft/15">
        <p className="text-xs font-semibold uppercase tracking-wide text-forest dark:text-mint-light">
          {empresa ? "Nossa referência (faixa estimada)" : "Nossa referência (faixa do grade)"}
        </p>
        <p className="tnum mt-1 text-2xl font-extrabold tracking-tight text-ink dark:text-cream">
          {empresa ? t.demo.referenceValue : "R$ 1.482 – R$ 1.920"}
        </p>
        <p className="mt-1 text-xs text-inksoft dark:text-stone-300">
          {empresa
            ? "Preço de referência da tabela, explicado linha a linha."
            : "Resale esperado dos classificados, menos deduções itemizadas."}
        </p>
      </div>

      <h3 className="mt-5 text-sm font-bold">Ofertas dos compradores</h3>
      <ul className="mt-3 flex flex-col gap-3" key={mode}>
        {offers.map((offer, i) => (
          <li
            key={offer.buyer}
            className="dg-offer-in rounded-2xl border border-line bg-white p-3 transition-all duration-200 hover:border-line-strong dark:border-stone-700 dark:bg-stone-900"
            style={{ animationDelay: `${i * 0.12}s` }}
          >
            <div className="flex items-baseline justify-between gap-3">
              <span className="flex items-center gap-2 font-semibold">
                <span
                  aria-hidden="true"
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${AVATAR_TONES[i % AVATAR_TONES.length]}`}
                >
                  {offer.buyer.slice(-1)}
                </span>
                {offer.buyer}
              </span>
              <span className="tnum font-mono text-lg font-bold text-forest dark:text-mint-light">
                {offer.value}
              </span>
            </div>
            <div className="mt-2">
              <AnimatedBar
                widthPct={offer.reliability}
                className={BAR_TONES[i % BAR_TONES.length]}
                delayMs={i * 120}
              />
            </div>
            <p className="tnum mt-2 text-xs text-muted dark:text-stone-400">
              <span className="font-semibold text-success">{offer.reliability}%</span>{" "}
              mantêm o preço após a vistoria · pagamento em {offer.term} · selo de
              confiabilidade verificável
            </p>
          </li>
        ))}
      </ul>

      <p className="mt-4 text-xs leading-relaxed text-muted dark:text-stone-400">
        Conta aberta: você vê a referência, cada oferta e o histórico de cada
        comprador antes de decidir — sem caixa-preta. Valores fictícios, só
        para mostrar o formato.
      </p>
    </article>
  );
}
