// Visual do produto na landing: como a empresa enxerga a disputa pelo lote.
// Dados SINTÉTICOS e rotulados como demonstração — nenhum comprador ou
// valor real é exibido aqui.
import { t } from "@/lib/i18n";

const BAR_WIDTHS = ["92%", "100%", "86%"];
// v4: cores suaves por comprador, sem bordas gritantes.
const OFFER_TONES = [
  { avatar: "bg-mint-soft text-mint-dark", bar: "bg-mint" },
  { avatar: "bg-honey-soft text-honey-dark", bar: "bg-honey" },
  { avatar: "bg-sage-soft text-mint-dark", bar: "bg-sage" },
];

export default function LotDemoCard() {
  return (
    <div
      className="dg-lift relative rounded-[2rem] border border-mint-light/70 bg-white p-6 shadow-xl shadow-mint/10 dark:border-stone-700 dark:bg-stone-900 dark:shadow-none"
      aria-label={t.demo.subtitle}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-extrabold">{t.demo.title}</h2>
        <span className="badge">{t.demo.badge}</span>
      </div>
      <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
        {t.demo.subtitle}
      </p>

      <div className="mt-5 rounded-2xl bg-mint-soft/80 p-4 dark:bg-mint-dark/25">
        <p className="text-xs font-semibold uppercase tracking-wide text-mint-dark dark:text-mint-light">
          {t.demo.referenceLabel}
        </p>
        <p className="mt-1 text-2xl font-extrabold text-ink dark:text-cream">
          {t.demo.referenceValue}
        </p>
      </div>

      <h3 className="mt-5 text-sm font-bold">{t.demo.offersTitle}</h3>
      <ul className="mt-3 flex flex-col gap-3">
        {t.demo.offers.map((offer, i) => (
          <li
            key={offer.buyer}
            className="dg-offer-in rounded-2xl border border-stone-200/80 bg-white p-3 dark:border-stone-700 dark:bg-stone-900"
            style={{ animationDelay: `${0.25 + i * 0.35}s` }}
          >
            <div className="flex items-baseline justify-between gap-3">
              <span className="flex items-center gap-2 font-semibold">
                <span aria-hidden="true" className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-extrabold ${OFFER_TONES[i % OFFER_TONES.length].avatar}`}>
                  {offer.buyer.slice(-1)}
                </span>
                {offer.buyer}
              </span>
              <span className="font-mono text-lg font-bold text-mint-dark dark:text-mint-light">
                {offer.value}
              </span>
            </div>
            <div
              className="mt-2 h-2 overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800"
              aria-hidden="true"
            >
              <div
                className={`dg-bar h-full rounded-full ${OFFER_TONES[i % OFFER_TONES.length].bar}`}
                style={{
                  width: BAR_WIDTHS[i] ?? "80%",
                  animationDelay: `${0.45 + i * 0.35}s`,
                }}
              />
            </div>
            <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">
              {offer.reliability} {t.demo.reliability} · {t.demo.paymentTerm}{" "}
              {offer.term}
            </p>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
        {t.demo.note}
      </p>
    </div>
  );
}
