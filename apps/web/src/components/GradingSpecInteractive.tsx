// Seção interativa do padrão aberto: seletor G1–G5 que atualiza
// critérios, fator de referência e a conta aberta na hora. Os fatores
// vêm da configuração versionada (props do servidor) — nunca inventados.
"use client";

import { useState } from "react";
import { GRADES, type Grade } from "@desengaveta/spec";
import { AnimatedBar } from "./MotionPrimitives";

const GRADE_ORDER: Grade[] = ["G1", "G2", "G3", "G4", "G5"];

interface GradeDetail {
  screen: string;
  body: string;
  battery: string;
  integrity: string;
}

// Resumo fiel aos critérios objetivos da Spec (@desengaveta/spec): cada
// linha descreve MANIFESTAÇÕES típicas daquele grade por subcritério.
const DETAILS: Record<Grade, GradeDetail> = {
  G1: {
    screen: "Perfeita, sem riscos ou manchas",
    body: "Sem sinais visíveis de uso",
    battery: "Saúde ≥ 90%",
    integrity: "IMEI regular, sem bloqueios, peças originais",
  },
  G2: {
    screen: "Riscos leves, visíveis sob luz direta",
    body: "Marcas leves, só de perto",
    battery: "Saúde entre 80–89%",
    integrity: "IMEI regular, sem bloqueios",
  },
  G3: {
    screen: "Riscos visíveis, sem trinca",
    body: "Marcas visíveis de uso",
    battery: "Saúde entre 70–79%",
    integrity: "Tudo desbloqueado; defeitos só cosméticos",
  },
  G4: {
    screen: "Trincada, mas toque e imagem funcionam",
    body: "Amassados e desgaste evidente",
    battery: "Saúde abaixo de 70% — reparo esperado",
    integrity: "Falha funcional relevante ou peça de terceiro",
  },
  G5: {
    screen: "Quebrada, sem toque ou sem imagem",
    body: "Danificada, torta ou com partes soltas",
    battery: "Inchada ou não segura carga",
    integrity: "Bloqueio, IMEI com restrição ou dano por líquido",
  },
};

export default function GradingSpecInteractive({
  gradeFactors,
}: {
  gradeFactors: Record<Grade, number>;
}) {
  const [grade, setGrade] = useState<Grade>("G3");
  const detail = DETAILS[grade];
  const factor = gradeFactors[grade] ?? 1;
  const factorPct = Math.round(factor * 100);

  return (
    <div className="flex flex-col gap-6">
      <div
        className="flex flex-wrap gap-2"
        role="radiogroup"
        aria-label="Escolha um grade para ver os critérios"
      >
        {GRADE_ORDER.map((g) => (
          <button
            key={g}
            type="button"
            role="radio"
            aria-checked={grade === g}
            onClick={() => setGrade(g)}
            className={`tnum rounded-full px-5 py-2.5 text-base font-extrabold transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.99] ${
              grade === g
                ? "bg-forest text-white shadow-md shadow-forest/20"
                : "bg-white text-inksoft ring-1 ring-line hover:ring-line-strong dark:bg-stone-900 dark:text-stone-300 dark:ring-stone-700"
            }`}
          >
            {g}
          </button>
        ))}
      </div>

      <div key={grade} className="dg-offer-in grid gap-6 md:grid-cols-[1.2fr_0.8fr]">
        <article className="card transition-all duration-200 hover:border-line-strong">
          <div className="flex flex-wrap items-baseline gap-3">
            <h3 className="tnum text-3xl font-black tracking-tight">{grade}</h3>
            <p className="text-lg font-bold">{GRADES[grade].label}</p>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-inksoft dark:text-stone-300">
            {GRADES[grade].description}
          </p>
          <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
            {(
              [
                ["Tela", detail.screen],
                ["Carcaça e bordas", detail.body],
                ["Bateria", detail.battery],
                ["Bloqueios, IMEI e integridade", detail.integrity],
              ] as const
            ).map(([label, value]) => (
              <div
                key={label}
                className="rounded-2xl bg-paper px-3 py-2.5 dark:bg-stone-800"
              >
                <dt className="text-[11px] font-bold uppercase tracking-wide text-muted">
                  {label}
                </dt>
                <dd className="mt-0.5 font-medium">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm text-inksoft dark:text-stone-300">
            O grade final é o <strong>pior subcritério</strong> — sem média que
            esconda defeito. Critérios completos em{" "}
            <a href="/spec" className="font-semibold text-forest underline dark:text-mint-light">
              /spec
            </a>
            .
          </p>
        </article>

        <article
          className="card flex flex-col gap-3 transition-all duration-200 hover:border-line-strong"
          aria-label="Fator de referência do grade"
        >
          <h3 className="font-bold">Fator de referência</h3>
          <p className="tnum font-mono text-4xl font-black tracking-tight text-forest dark:text-mint-light">
            ×{factor.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}
          </p>
          <AnimatedBar widthPct={factorPct} className="bg-forest" />
          <p className="text-sm leading-relaxed text-inksoft dark:text-stone-300">
            {factorPct}% da base de referência G1 na tabela de preços vigente
            (configuração versionada, pública). Na conta aberta ele aparece
            explicitamente — nada de caixa-preta.
          </p>
          <a
            href="/simulador"
            className="btn-primary mt-auto self-start px-5 py-3 text-sm"
          >
            Ver a conta no simulador
          </a>
        </article>
      </div>

      <article
        className="rounded-3xl bg-forest p-6 text-white shadow-lg shadow-forest/20 sm:p-8"
        aria-label="A conta aberta"
      >
        <h3 className="text-xl font-extrabold tracking-tight">A conta aberta</h3>
        <p className="tnum mt-3 font-mono text-sm font-semibold sm:text-base">
          Preço sugerido = Base de referência × Multiplicador do grade − Deduções
        </p>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-white/85">
          A base é a referência de mercado (classificados) da tabela vigente; o
          Índice Desengaveta compara com o que foi realmente pago em lotes
          concluídos; as deduções são pontuais e itemizadas — logística,
          reparo esperado, garantia, impostos e margem. Você vê os três lado
          a lado antes de aceitar qualquer oferta.
        </p>
      </article>
    </div>
  );
}
