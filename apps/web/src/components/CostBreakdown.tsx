// Cascata de custos do motor de cotação, com aviso de valores de exemplo.
import { t } from "@/lib/i18n";

export interface Breakdown {
  resaleExpected: number;
  logistics: number;
  expectedRepair: number;
  warranty: number;
  taxes: number;
  margin: number;
  offered: number;
}

function brl(n: number): string {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

const BAR_TONES = ["bg-mint", "bg-sage", "bg-honey", "bg-mint-dark", "bg-honey-dark", "bg-coral"];

export default function CostBreakdown({
  breakdown,
  verified,
}: {
  breakdown: Breakdown;
  verified: boolean;
}) {
  const rows: [string, number, boolean][] = [
    [t.quote.resaleExpected, breakdown.resaleExpected, false],
    [t.quote.logistics, -breakdown.logistics, false],
    [t.quote.expectedRepair, -breakdown.expectedRepair, false],
    [t.quote.warranty, -breakdown.warranty, false],
    [t.quote.taxes, -breakdown.taxes, false],
    [t.quote.margin, -breakdown.margin, false],
  ];
  return (
    <div className="card dg-lift">
      <h3 className="text-lg font-bold">{t.quote.breakdownTitle}</h3>
      {!verified && (
        <p role="note" className="mt-2 rounded-2xl bg-honey-soft px-3 py-2 text-sm font-semibold text-honey-dark">
          {t.misc.samplePricesWarning}
        </p>
      )}
      <dl className="mt-4 flex flex-col gap-2 text-sm">
        {rows.map(([label, value, bold], i) => (
          <div key={label} className="border-b border-stone-100 pb-2 dark:border-stone-700">
            <div className="flex justify-between gap-4">
              <dt className={bold ? "font-bold" : ""}>{label}</dt>
              <dd className="font-mono">{brl(value)}</dd>
            </div>
            <div
              className="mt-1 h-1.5 overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800"
              aria-hidden="true"
            >
              <div
                className={`dg-bar h-full rounded-full ${BAR_TONES[i % BAR_TONES.length]}`}
                style={{
                  width: `${Math.min(100, Math.max(4, (Math.abs(value) / breakdown.resaleExpected) * 100))}%`,
                  animationDelay: `${i * 0.12}s`,
                }}
              />
            </div>
          </div>
        ))}
        <div className="flex justify-between gap-4 pt-1 text-base">
          <dt className="font-bold">{t.quote.offered}</dt>
          <dd className="font-mono font-bold text-mint-dark">{brl(breakdown.offered)}</dd>
        </div>
      </dl>
    </div>
  );
}

export { brl };
