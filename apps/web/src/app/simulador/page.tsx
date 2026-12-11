import type { Metadata } from "next";
import Simulator from "@/components/Simulator";
import { t } from "@/lib/i18n";
import { isPricesVerified } from "@/lib/prices";

export const metadata: Metadata = {
  title: "Simulador de cotação",
  description:
    "Simule a cotação do seu celular usado: faixa estimada e cascata de custos transparente.",
};

export default function SimulatorPage() {
  const verified = isPricesVerified();
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10">
      <div>
        <h1 className="text-3xl font-bold">{t.simulator.title}</h1>
        <p className="mt-2 text-stone-600 dark:text-stone-300">{t.simulator.subtitle}</p>
        {!verified && (
          <p role="note" className="mt-3 rounded-2xl bg-honey-soft px-3 py-2 text-sm font-semibold text-honey-dark">
            {t.misc.samplePricesWarning}
          </p>
        )}
      </div>
      <Simulator />
    </div>
  );
}
