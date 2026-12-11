// Simulador de cotação (sem login): marca > modelo > capacidade >
// questionário de estado (10 perguntas) > faixa + cascata.
// Não promete preço: é uma simulação com valores de exemplo quando a base
// não foi verificada.
"use client";

import { useEffect, useState } from "react";
import { t } from "@/lib/i18n";
import CostBreakdown, { brl, type Breakdown } from "./CostBreakdown";

type QuestionKey = keyof typeof t.simulator.questions;

const QUESTION_KEYS: QuestionKey[] = [
  "screen", "body", "edges", "cameras", "battery",
  "functions", "locks", "accessories", "liquid", "replacedParts",
];

// Valores enviados ao motor por pergunta (ordem = ordem das opções).
const ANSWER_VALUES: Record<QuestionKey, string[]> = {
  screen: ["excellent", "good", "fair", "cracked", "broken"],
  body: ["excellent", "good", "fair", "broken"],
  edges: ["excellent", "good", "fair", "broken"],
  cameras: ["excellent", "good", "fair", "broken"],
  battery: ["excellent", "good", "fair", "broken"],
  functions: ["excellent", "good", "fair"],
  locks: ["none", "screen_lock", "account_lock", "carrier_mdm_lock"],
  accessories: ["complete", "charger_cable", "device_only"],
  liquid: ["never", "light_no_damage", "damage"],
  replacedParts: ["no", "original_parts", "third_party_parts", "unknown"],
};

interface CatalogModel {
  brand: string;
  model: string;
  storage_gb: number;
}

interface QuoteResult {
  min: number;
  expected: number;
  max: number;
  currency: string;
  grade: string;
  breakdown: Breakdown;
  assumptions: string[];
  verified: boolean;
}

interface Comparison {
  marketAvgCents: number | null;
  indexMedianCents: number | null;
  indexCount: number;
  immediateOfferCents: number;
  baseG1Cents: number | null;
  gradeFactor: number | null;
  deductionsCents: number;
}

export default function Simulator() {
  const [brands, setBrands] = useState<string[]>([]);
  const [models, setModels] = useState<CatalogModel[]>([]);
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [storageGb, setStorageGb] = useState<number | "">("");
  const [acquiredYear, setAcquiredYear] = useState("");
  const [step, setStep] = useState<"device" | "questions" | "result">("device");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<QuoteResult | null>(null);
  const [comparison, setComparison] = useState<Comparison | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/simulate")
      .then((r) => r.json())
      .then((data) => {
        setBrands(data.brands ?? []);
        setModels(data.models ?? []);
      })
      .catch(() => setError(t.simulator.noPrice));
  }, []);

  const brandModels = models.filter((m) => m.brand === brand);
  const modelOptions = [...new Set(brandModels.map((m) => m.model))];
  const storageOptions = [
    ...new Set(
      brandModels.filter((m) => m.model === model).map((m) => m.storage_gb),
    ),
  ];

  const answeredCount = QUESTION_KEYS.filter((k) => answers[k]).length;

  async function calculate() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brand,
          model,
          storageGb: Number(storageGb),
          acquiredYear: acquiredYear ? Number(acquiredYear) : undefined,
          answers,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "erro");
      setResult(data.quote);
      setComparison(data.comparison ?? null);
      setStep("result");
    } catch (e) {
      setError(e instanceof Error ? e.message : t.forms.error);
    } finally {
      setLoading(false);
    }
  }

  function restart() {
    setStep("device");
    setAnswers({});
    setResult(null);
    setComparison(null);
    setBrand("");
    setModel("");
    setStorageGb("");
    setAcquiredYear("");
  }

  if (step === "result" && result) {
    return (
      <div className="flex flex-col gap-6">
        <div className="card">
          <h2 className="text-xl font-bold">{t.simulator.resultTitle}</h2>
          <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
            {brand} {model} · {storageGb} GB · Grade {result.grade}
          </p>
          <div className="mt-4 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-2xl bg-mint-soft p-4 dark:bg-mint-dark/20">
              <p className="text-xs font-semibold uppercase">{t.quote.min}</p>
              <p className="font-mono text-lg font-bold">{brl(result.min)}</p>
            </div>
            <div className="rounded-2xl bg-mint-soft p-4 ring-2 ring-mint-dark dark:bg-mint-dark/20">
              <p className="text-xs font-semibold uppercase">{t.quote.expected}</p>
              <p className="font-mono text-lg font-bold">{brl(result.expected)}</p>
            </div>
            <div className="rounded-2xl bg-mint-soft p-4 dark:bg-mint-dark/20">
              <p className="text-xs font-semibold uppercase">{t.quote.max}</p>
              <p className="font-mono text-lg font-bold">{brl(result.max)}</p>
            </div>
          </div>
          {result.assumptions?.length > 0 && (
            <div className="mt-4">
              <h3 className="font-semibold">{t.quote.assumptions}</h3>
              <ul className="mt-1 list-disc pl-5 text-sm text-stone-600 dark:text-stone-300">
                {result.assumptions.map((a, i) => <li key={i}>{a}</li>)}
              </ul>
            </div>
          )}
          <p className="mt-4 rounded-2xl bg-honey-soft px-3 py-2 text-sm dark:bg-honey-dark/20">
            {t.quote.plannedRule}
          </p>
        </div>
        <CostBreakdown breakdown={result.breakdown} verified={result.verified} />
        {comparison && (
          <div className="card">
            <h3 className="font-bold">Comparativo transparente</h3>
            <div className="mt-3 grid gap-3 text-center sm:grid-cols-3">
              <div className="rounded-2xl bg-stone-100 p-3 dark:bg-stone-800">
                <p className="text-xs font-semibold uppercase">Preço médio classificados</p>
                <p className="mt-1 font-mono text-lg font-bold">
                  {comparison.marketAvgCents !== null ? brl(comparison.marketAvgCents / 100) : "—"}
                </p>
                <p className="text-xs text-stone-500">Referência de mercado da tabela do grade</p>
              </div>
              <div className="rounded-2xl bg-mint-soft p-3 dark:bg-mint-dark/20">
                <p className="text-xs font-semibold uppercase">Índice Desengaveta</p>
                <p className="mt-1 font-mono text-lg font-bold">
                  {comparison.indexMedianCents !== null
                    ? brl(comparison.indexMedianCents / 100)
                    : "em formação"}
                </p>
                <p className="text-xs text-stone-500">
                  {comparison.indexCount > 0
                    ? `Mediana de ${comparison.indexCount} venda(s) concluída(s) deste modelo/grade`
                    : "Mediana dos preços realmente pagos — aparece após as primeiras vendas"}
                </p>
              </div>
              <div className="rounded-2xl bg-honey-soft p-3 dark:bg-honey-dark/20">
                <p className="text-xs font-semibold uppercase">Oferta imediata B2B</p>
                <p className="mt-1 font-mono text-lg font-bold">
                  {brl(comparison.immediateOfferCents / 100)}
                </p>
                <p className="text-xs text-stone-500">O que as empresas parceiras pagam hoje no lote</p>
              </div>
            </div>
            {comparison.baseG1Cents !== null && comparison.gradeFactor !== null && (
              <p className="mt-3 font-mono text-sm">
                Base G1 {brl(comparison.baseG1Cents / 100)} × fator{" "}
                {comparison.gradeFactor.toLocaleString("pt-BR")} (grade {result.grade}) − deduções{" "}
                {brl(comparison.deductionsCents / 100)} = oferta acima.
              </p>
            )}
            <p className="mt-2 text-sm">
              <a className="font-semibold text-mint-dark underline" href="/spec">
                Como funciona o padrão G1–G5
              </a>{" "}
              ·{" "}
              <a className="font-semibold text-mint-dark underline" href="/empresa">
                Tenho um lote desses aparelhos
              </a>
            </p>
          </div>
        )}
        <button type="button" onClick={restart} className="btn-outline self-start">
          {t.simulator.restart}
        </button>
      </div>
    );
  }

  if (step === "questions") {
    return (
      <div className="card flex flex-col gap-6">
        <h2 className="text-xl font-bold">{t.simulator.questionsTitle}</h2>
        <p className="text-sm text-stone-600 dark:text-stone-300">
          {answeredCount} de {QUESTION_KEYS.length} respondidas
        </p>
        {QUESTION_KEYS.map((key) => (
          <fieldset key={key}>
            <legend className="label">{t.simulator.questions[key]}</legend>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t.simulator.questions[key]}>
              {t.simulator.options[key].map((label, idx) => {
                const value = ANSWER_VALUES[key][idx];
                const selected = answers[key] === value;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setAnswers((a) => ({ ...a, [key]: value }))}
                    className={`rounded-2xl border px-3 py-2 text-sm font-medium ${
                      selected
                        ? "border-mint-dark bg-mint-soft text-mint-dark dark:bg-mint-dark/30"
                        : "border-stone-300 dark:border-stone-600"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}
        {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
        <div className="flex gap-3">
          <button type="button" onClick={() => setStep("device")} className="btn-outline">
            {t.simulator.back}
          </button>
          <button
            type="button"
            onClick={calculate}
            disabled={answeredCount < QUESTION_KEYS.length || loading}
            className="btn-primary"
          >
            {loading ? t.forms.sending : t.simulator.calculate}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="card flex flex-col gap-4">
      <h2 className="text-xl font-bold">{t.simulator.title}</h2>
      <p className="text-sm text-stone-600 dark:text-stone-300">{t.simulator.subtitle}</p>
      <div>
        <label className="label" htmlFor="sim-brand">{t.simulator.brand}</label>
        <select
          id="sim-brand"
          className="input"
          value={brand}
          onChange={(e) => { setBrand(e.target.value); setModel(""); setStorageGb(""); }}
        >
          <option value="">Selecione…</option>
          {brands.map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="sim-model">{t.simulator.model}</label>
        <select
          id="sim-model"
          className="input"
          value={model}
          disabled={!brand}
          onChange={(e) => { setModel(e.target.value); setStorageGb(""); }}
        >
          <option value="">Selecione…</option>
          {modelOptions.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="sim-storage">{t.simulator.storage}</label>
        <select
          id="sim-storage"
          className="input"
          value={storageGb}
          disabled={!model}
          onChange={(e) => setStorageGb(Number(e.target.value))}
        >
          <option value="">Selecione…</option>
          {storageOptions.map((s) => <option key={s} value={s}>{s} GB</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="sim-year">{t.simulator.acquiredYear}</label>
        <input
          id="sim-year"
          className="input"
          type="number"
          min={2008}
          max={new Date().getFullYear()}
          value={acquiredYear}
          onChange={(e) => setAcquiredYear(e.target.value)}
          placeholder="Ex.: 2022"
        />
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
      <button
        type="button"
        onClick={() => setStep("questions")}
        disabled={!brand || !model || !storageGb}
        className="btn-primary self-start"
      >
        {t.simulator.next}
      </button>
    </div>
  );
}
