import type { Metadata } from "next";
import { GRADES, GRADING_CRITERIA, type Grade } from "@desengaveta/spec";

export const metadata: Metadata = {
  title: "Padrão aberto G1–G5 — como avaliamos",
  description:
    "A classificação G1–G5 é aberta: cada aparelho é avaliado por subcritérios técnicos (tela, carcaça, bateria, câmeras, bloqueios e IMEI) e a pior área define o grade. Fórmula transparente, sem caixa-preta.",
};

const GRADE_ORDER: Grade[] = ["G1", "G2", "G3", "G4", "G5"];

export default function SpecPage() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-4 py-10">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wide text-mint-dark">Padrão aberto</p>
        <h1 className="mt-2 text-3xl font-bold">Classificação G1–G5</h1>
        <p className="mt-3 text-stone-600 dark:text-stone-300">
          Não compramos nem vendemos. Avaliamos cada aparelho com este padrão aberto: o grade
          final é o <strong>pior subcritério</strong> encontrado na vistoria — sem média que
          esconda defeito. A fórmula é pública:
        </p>
        <p className="mt-3 rounded-2xl bg-mint-soft px-4 py-3 font-mono text-sm font-semibold dark:bg-mint-dark/20">
          Preço sugerido = Base de referência × Multiplicador do grade − Deduções pontuais
          (logística, reparo esperado, garantia, impostos e margem).
        </p>
        <p className="mt-3 text-sm text-stone-600 dark:text-stone-300">
          Veja o cálculo aberto na <a className="font-semibold text-mint-dark underline" href="/simulador">calculadora</a> ou
          envie sua frota em <a className="font-semibold text-mint-dark underline" href="/empresa">Tenho um lote</a>.
        </p>
      </div>

      <section aria-label="Os cinco grades">
        <div className="grid gap-3 sm:grid-cols-5">
          {GRADE_ORDER.map((g) => (
            <div key={g} className="card text-center">
              <p className="text-2xl font-black">{g}</p>
              <p className="font-semibold">{GRADES[g].label}</p>
              <p className="mt-1 text-xs text-stone-600 dark:text-stone-300">{GRADES[g].description}</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-label="Subcritérios técnicos" className="flex flex-col gap-4">
        <h2 className="text-xl font-bold">Subcritérios da vistoria</h2>
        {Object.values(GRADING_CRITERIA).map((area) => (
          <article key={area.label} className="card">
            <h3 className="font-bold">{area.label}</h3>
            <ul className="mt-2 flex flex-col gap-1 text-sm">
              {area.options.map((opt) => (
                <li key={opt.value} className="flex flex-wrap items-baseline gap-2">
                  <span className="badge">{opt.grade}</span>
                  <span className="font-semibold">{opt.label}</span>
                  {opt.description && (
                    <span className="text-stone-600 dark:text-stone-300">— {opt.description}</span>
                  )}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </section>
    </div>
  );
}
