// Grading interativo G1–G5 (landing UX Pilot): rótulos/descrições da
// Aferi Spec (packages/spec) e fatores reais da configuração de preços.
"use client";

import { useState } from "react";

type Grade = "G1" | "G2" | "G3" | "G4" | "G5";

const GRADES: Record<
  Grade,
  { label: string; description: string; factor: string; bullets: string[] }
> = {
  G1: {
    label: "Como novo",
    description: "Sem sinais visíveis de uso, funciona como novo.",
    factor: "×1,00",
    bullets: ["Sem riscos ou manchas", "Saúde da bateria ≥ 90%", "Tudo funciona como novo"],
  },
  G2: {
    label: "Muito bom",
    description: "Marcas leves de uso, visíveis só de perto; tudo funciona.",
    factor: "×0,88",
    bullets: ["Riscos leves, só sob luz direta", "Saúde da bateria 80–89%", "Marcas leves de uso"],
  },
  G3: {
    label: "Bom",
    description: "Marcas visíveis de uso, funciona bem.",
    factor: "×0,74",
    bullets: ["Riscos visíveis, sem trinca", "Saúde 70–79%", "Sinais de uso moderado"],
  },
  G4: {
    label: "Regular",
    description: "Desgaste evidente ou um defeito funcional relevante; ainda utilizável.",
    factor: "×0,58",
    bullets: ["Trinca no vidro, toque funciona", "Saúde da bateria < 70%", "Amassados ou desgaste evidente"],
  },
  G5: {
    label: "Para peças",
    description: "Dano grave, falha importante ou bloqueio; valor residual de peças.",
    factor: "×0,38",
    bullets: ["Tela quebrada ou sem imagem", "Não segura carga", "Valor de peças e reciclagem"],
  },
};

const ORDER: Grade[] = ["G1", "G2", "G3", "G4", "G5"];

export default function GradingSection() {
  const [grade, setGrade] = useState<Grade>("G3");
  const info = GRADES[grade];

  return (
    <div>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Graus de grading">
        {ORDER.map((g) => (
          <button
            key={g}
            type="button"
            role="tab"
            aria-selected={grade === g}
            onClick={() => setGrade(g)}
            className={`rounded-full px-5 py-2 text-sm font-semibold transition-colors ${
              grade === g ? "bg-uv text-white" : "bg-uv-bg text-uv-ink hover:bg-uv-soft"
            }`}
          >
            {g}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.7fr_1fr]">
        <div className="flex flex-col gap-6 rounded-[2rem] bg-uv-bg p-6 sm:flex-row sm:items-center sm:p-8">
          <div
            aria-hidden="true"
            className="flex h-56 w-32 shrink-0 items-center justify-center self-center rounded-[2rem] border-4 border-uv-dark bg-uv shadow-lg shadow-uv/30 sm:self-auto"
          >
            <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#ddd2ff" strokeWidth="1.8" strokeLinecap="round">
              <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
              <line x1="10.5" y1="18.5" x2="13.5" y2="18.5" />
            </svg>
          </div>
          <div key={grade} className="uxp-price">
            <h3 className="text-3xl font-bold text-uv">
              {grade} · {info.label}
            </h3>
            <p className="mt-1.5 text-[#4a4560]">{info.description}</p>
            <ul className="mt-4 space-y-2.5 text-sm font-medium">
              {info.bullets.map((b) => (
                <li key={b} className="flex items-center gap-2.5">
                  <span aria-hidden="true" className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-uv-soft text-uv">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                  </span>
                  {b}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="flex flex-col justify-center rounded-[2rem] bg-uv p-8 text-white">
          <p className="text-sm text-white/80">Fator de referência</p>
          <p key={grade} className="uxp-price mt-1 text-6xl font-bold">
            {info.factor}
          </p>
          <p className="mt-2 text-sm text-white/85">
            Multiplica a base de mercado do modelo.
          </p>
        </div>
      </div>
    </div>
  );
}
