// Simulador & Indexador em etapas (sem login, sem checkout):
// Passo 0 categorias → 1 aparelho (+IMEI opcional) → 2 condições G1–G5
// ao vivo → 3 raio-X: nosso índice (conta aberta), termômetro de mercado
// real e empresas que vendem o modelo.
// Apresentação no design da landing (UX Pilot violeta/lavanda): cards
// rounded-3xl, botões pill, resumo sticky com estimativa ao vivo e
// condições em cards de opção — mesma lógica/APIs de antes.
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  analyzeImei,
  batteryOptionFromPct,
  calculateGrading,
  calculateOpenValuation,
  type DeviceConditions,
} from "@/lib/grading";
import type { PricingConfig } from "@/lib/prices";
import { FadeUp } from "./MotionPrimitives";

interface CatalogModel {
  brand: string;
  model: string;
  storage_gb: number;
  resale_expected_brl?: Partial<Record<string, number>>;
}
interface GradeOption { value: string; label: string; grade?: string }
interface AreaOptions { label: string; options: GradeOption[] }
interface Category { id: string; label: string; active: boolean }
interface BreakdownLine { label: string; amountCents: number }
interface Company {
  companyName: string; listingTitle: string; priceCents: number | null;
  condition: string; url: string; logoDomain: string; source: string;
}
interface SimResult {
  grading: { grade: string; technicalScore: string; cosmeticScore: string; reasons: string[] };
  valuation: {
    estimatedCents: number; minCents: number; maxCents: number;
    anchorSource: string; factor: number; breakdown: BreakdownLine[];
  };
  market: {
    stats: { minCents: number; medianCents: number; avgCents: number; maxCents: number; sampleSize: number; rawSampleSize?: number } | null;
    companies: Company[];
    sources: { mercadolivre: boolean; serper: boolean; catalog: boolean };
    isStale: boolean; fromCache: boolean; updatedAt: string; query: string;
  } | null;
}

const CATEGORY_ICONS: Record<string, string> = {
  smartphone: "M7 2h10a2 2 0 012 2v16a2 2 0 01-2 2H7a2 2 0 01-2-2V4a2 2 0 012-2zm5 18h.01",
  notebook: "M4 5h16v11H4zM2 19h20",
  smartwatch: "M9 3h6l1 3H8L9 3zm-1 3h8v12H8V6zm1 15h6l-1 3H9l1-3z",
  tablet: "M6 2h12a2 2 0 012 2v16a2 2 0 01-2 2H6a2 2 0 01-2-2V4a2 2 0 012-2zm5 18h.01",
  console: "M7 8h10a5 5 0 015 5v1a3 3 0 01-5.2 2L15 14H9l-1.8 2A3 3 0 012 14v-1a5 5 0 015-5zM7 12h.01M11 12h.01M16 11h.01M17.5 13.5h.01",
};

const CATEGORY_META: Record<string, { desc: string; cta: string }> = {
  smartphone: { desc: "iPhone, Galaxy, Moto, Redmi e mais — grade G1–G5 e preço justo em segundos.", cta: "Quero avaliar" },
  notebook: { desc: "Notebooks e ultrabooks para vender ou renovar a frota da empresa.", cta: "Quero avaliar" },
  smartwatch: { desc: "Apple Watch, Galaxy Watch e Wear OS com o mesmo padrão aberto.", cta: "Quero avaliar" },
  tablet: { desc: "iPad e tablets Android avaliados pelo estado real.", cta: "Quero avaliar" },
  console: { desc: "PlayStation, Xbox e Nintendo com conta aberta, sem mistério.", cta: "Quero avaliar" },
};

// Atalhos do catálogo (filtrados pelo que existe na tabela vigente).
const POPULAR: Array<[string, string]> = [
  ["Apple", "iPhone 13"],
  ["Apple", "iPhone 12"],
  ["Samsung", "Galaxy S22"],
  ["Motorola", "Moto G84"],
  ["Xiaomi", "Redmi Note 13"],
];

const GRADE_SEAL_BG: Record<string, string> = {
  G1: "#157347", G2: "#6C4CF1", G3: "#5838D6", G4: "#C87D16", G5: "#B3261E",
};
const GRADE_CHIP: Record<string, string> = {
  G1: "bg-[#e6f4ea] text-[#157347]",
  G2: "bg-uv-soft text-uv-dark",
  G3: "bg-uv-soft text-uv-dark",
  G4: "bg-[#fdf4e6] text-[#8a5a00]",
  G5: "bg-[#fdecec] text-[#b3261e]",
};

function brl(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

const DEFAULT_CONDITIONS: DeviceConditions = {
  screen: "visible_scratches", body: "visible_marks", edges: "visible_marks",
  cameras: "minor_fault", battery: "fair", functions: "one_feature_fault",
  accessories: "missing_all", replacedParts: "unknown", liquidDamage: "none",
  imeiStatus: "unknown", locks: { icloud: false, google: false, mdm: false },
};

const STEP_LABELS = ["Categoria", "Aparelho", "Condições", "Raio-X de preço"];

const CONDITION_AREAS: Array<{ area: keyof DeviceConditions; spec: string; label: string }> = [
  { area: "screen", spec: "screen", label: "Tela" },
  { area: "body", spec: "body", label: "Carcaça / traseira" },
  { area: "cameras", spec: "cameras", label: "Câmeras e biometria" },
  { area: "functions", spec: "functional", label: "Funcionalidades" },
  { area: "edges", spec: "edges", label: "Bordas / laterais" },
  { area: "accessories", spec: "accessories", label: "Acessórios" },
  { area: "replacedParts", spec: "replacedParts", label: "Peças trocadas" },
  { area: "liquidDamage", spec: "liquidDamage", label: "Dano por líquido" },
  { area: "imeiStatus", spec: "imei", label: "IMEI (restrição)" },
];

const LOCK_LABELS: Array<[keyof DeviceConditions["locks"], string]> = [
  ["icloud", "iCloud"],
  ["google", "Google"],
  ["mdm", "MDM corporativo"],
];

export default function Simulator() {
  const [step, setStep] = useState(0);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<string[]>([]);
  const [models, setModels] = useState<CatalogModel[]>([]);
  const [colors, setColors] = useState<string[]>([]);
  const [options, setOptions] = useState<Record<string, AreaOptions>>({});
  const [verified, setVerified] = useState(false);
  const [categoryNote, setCategoryNote] = useState("");
  const [pricingConfig, setPricingConfig] = useState<PricingConfig | null>(null);

  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [storageGb, setStorageGb] = useState<number | "">("");
  const [color, setColor] = useState("");
  const [imei, setImei] = useState("");

  const [conditions, setConditions] = useState<DeviceConditions>(DEFAULT_CONDITIONS);
  const [batteryPct, setBatteryPct] = useState("");
  const [batteryUsePct, setBatteryUsePct] = useState(false);

  const [result, setResult] = useState<SimResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sort, setSort] = useState<"asc" | "desc" | "alpha">("asc");

  useEffect(() => {
    fetch("/api/simulate")
      .then((r) => r.json())
      .then((data) => {
        setCategories(data.categories ?? []);
        setBrands(data.brands ?? []);
        setModels(data.models ?? []);
        setColors(data.colors ?? []);
        setOptions(data.gradingOptions ?? {});
        setVerified(Boolean(data.verified));
        setPricingConfig(data.pricingConfig ?? null);
      })
      .catch(() => setError("Não foi possível carregar o catálogo. Tente recarregar a página."));
  }, []);

  useEffect(() => {
    if (step === 3) return;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);

  const liveConditions: DeviceConditions = useMemo(
    () => ({
      ...conditions,
      batteryPct:
        batteryUsePct && batteryPct !== "" && Number.isFinite(Number(batteryPct))
          ? Number(batteryPct)
          : undefined,
    }),
    [conditions, batteryPct, batteryUsePct],
  );
  const live = useMemo(() => calculateGrading(liveConditions), [liveConditions]);
  const imeiInfo = useMemo(() => (imei.trim() ? analyzeImei(imei) : null), [imei]);

  const brandModels = models.filter((m) => m.brand === brand);
  const modelOptions = [...new Set(brandModels.map((m) => m.model))];
  const storageOptions = [...new Set(brandModels.filter((m) => m.model === model).map((m) => m.storage_gb))];

  const popularModels = useMemo(() => {
    const byKey = new Map<string, CatalogModel>();
    for (const m of models) {
      const key = `${m.brand}|${m.model}`;
      if (!byKey.has(key)) byKey.set(key, m);
    }
    return POPULAR.map(([b, m]) => byKey.get(`${b}|${m}`)).filter((m): m is CatalogModel => Boolean(m));
  }, [models]);

  // Estimativa ao vivo no resumo sticky: mesmo motor do servidor, com a
  // base G1 do catálogo (o raio-X final troca a âncora pela mediana real).
  const liveValuation = useMemo(() => {
    if (!pricingConfig || !storageGb) return null;
    const entry = models.find(
      (m) => m.brand === brand && m.model === model && m.storage_gb === Number(storageGb),
    );
    const baseG1 = entry?.resale_expected_brl?.G1;
    if (!baseG1) return null;
    return calculateOpenValuation({
      marketStats: null,
      catalogBaseG1Cents: Math.round(baseG1 * 100),
      grading: live,
      conditions: liveConditions,
      config: pricingConfig,
    });
  }, [pricingConfig, models, brand, model, storageGb, live, liveConditions]);

  const marketStats = result?.market?.stats ?? null;

  const companiesSorted = useMemo(() => {
    const list = [...(result?.market?.companies ?? [])];
    if (sort === "alpha") return list.sort((a, b) => a.companyName.localeCompare(b.companyName));
    return list.sort((a, b) => {
      const av = a.priceCents ?? Number.POSITIVE_INFINITY;
      const bv = b.priceCents ?? Number.POSITIVE_INFINITY;
      return sort === "asc" ? av - bv : bv - av;
    });
  }, [result, sort]);

  async function calculate() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: "smartphone", brand, model, storageGb: Number(storageGb),
          color: color || undefined, imei: imei.trim() || undefined,
          conditions: liveConditions,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error?.message ?? "Não foi possível calcular agora.");
      setResult(data as SimResult);
      setStep(3);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível calcular agora.");
    } finally {
      setLoading(false);
    }
  }

  function restart() {
    setStep(0);
    setResult(null);
    setBrand(""); setModel(""); setStorageGb(""); setColor(""); setImei("");
    setConditions(DEFAULT_CONDITIONS);
    setBatteryPct("");
    setBatteryUsePct(false);
    setError("");
  }

  function pickPopular(entry: CatalogModel) {
    setBrand(entry.brand);
    setModel(entry.model);
    const storages = [...new Set(models.filter((m) => m.brand === entry.brand && m.model === entry.model).map((m) => m.storage_gb))];
    setStorageGb(storages[0] ?? entry.storage_gb);
    setCategoryNote("");
    setStep(1);
  }

  function setArea(area: keyof DeviceConditions, value: string) {
    setConditions((c) => ({ ...c, [area]: value }));
  }

  function toggleBatteryPct(on: boolean) {
    setBatteryUsePct(on);
    if (on && batteryPct === "") setBatteryPct("85");
  }

  const batteryPctNum = batteryPct !== "" && Number.isFinite(Number(batteryPct)) ? Math.min(100, Math.max(0, Number(batteryPct))) : 85;
  const batteryBandLabel = (options.battery?.options ?? []).find(
    (o) => o.value === batteryOptionFromPct(batteryPctNum),
  )?.label;

  // Grupo de opções como cards/radio (mesmas respostas da Spec).
  const areaGroup = (area: keyof DeviceConditions, specArea: string, label: string) => {
    const current = String(conditions[area]);
    return (
      <fieldset key={area}>
        <legend className="mb-2 text-sm font-semibold">{label}</legend>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
          {(options[specArea]?.options ?? []).map((o) => {
            const active = current === o.value;
            return (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setArea(area, o.value)}
                className={`flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-sm font-medium transition-all duration-200 active:scale-[0.98] ${
                  active
                    ? "border-uv bg-uv text-white shadow-md shadow-uv/30"
                    : "border-[#ddd6f5] bg-white hover:border-uv-light hover:shadow-sm"
                }`}
              >
                {o.label}
                {o.grade && (
                  <span
                    className={`tnum rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      active ? "bg-white/25 text-white" : GRADE_CHIP[o.grade] ?? "bg-uv-soft text-uv-dark"
                    }`}
                  >
                    {o.grade}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </fieldset>
    );
  };

  const deviceLine =
    brand && model
      ? `${model}${storageGb ? ` · ${storageGb} GB` : ""}${color ? ` · ${color}` : ""}`
      : "Nenhum aparelho selecionado ainda";

  const summaryAside = (
    <aside className="uxp-card p-6 lg:sticky lg:top-24" aria-label="Resumo da simulação">
      <p className="text-xs font-bold uppercase tracking-widest text-uv">Seu resumo</p>
      <p className="mt-3 font-bold leading-snug">{deviceLine}</p>
      <p className="mt-1 text-sm text-[#6b6584]">
        {brand ? `${brand}${color ? ` · ${color}` : ""}` : "Escolha uma categoria para começar"}
      </p>

      <div className="mt-5 flex items-center gap-4">
        <span
          key={live.grade}
          aria-hidden="true"
          className="dg-pop tnum flex h-16 w-16 shrink-0 items-center justify-center rounded-[1.25rem] text-2xl font-black text-white shadow-lg"
          style={{ backgroundColor: GRADE_SEAL_BG[live.grade] ?? "#6C4CF1", boxShadow: "0 12px 24px -12px rgba(33,29,51,0.5)" }}
        >
          {live.grade}
        </span>
        <div aria-live="polite">
          <p className="tnum font-bold">
            Técnico {live.technicalScore} · Cosmético {live.cosmeticScore}
          </p>
          <p className="mt-0.5 text-sm text-[#6b6584]">Grade ao vivo, a cada resposta</p>
        </div>
      </div>

      <div className="mt-6 rounded-3xl bg-uv px-5 py-4 text-white">
        <p className="text-xs font-medium text-white/80">Estimativa ao vivo</p>
        {liveValuation ? (
          <>
            <p key={liveValuation.estimatedCents} className="uxp-price tnum mt-1 text-3xl font-bold leading-tight" aria-live="polite">
              {brl(liveValuation.estimatedCents)}
            </p>
            <p className="tnum mt-1 text-sm text-white/85">
              faixa {brl(liveValuation.minCents)} – {brl(liveValuation.maxCents)}
            </p>
          </>
        ) : (
          <p className="mt-1 text-sm leading-relaxed text-white/85">
            Informe marca, modelo e capacidade para ver a estimativa aqui.
          </p>
        )}
      </div>
      <p className="mt-3 text-xs leading-relaxed text-[#7a7396]">
        Prévia com a base da tabela vigente. No raio-X final, a âncora vira a mediana de mercado real (ML + Google Shopping).
      </p>
      <p className="mt-4 border-t border-uv-soft pt-4 text-sm font-medium text-uv-dark">
        {step === 0 && "Passo 1 de 4 — escolha a categoria."}
        {step === 1 && "Passo 2 de 4 — identifique o aparelho."}
        {step === 2 && "Passo 3 de 4 — conte o estado real dele."}
      </p>
    </aside>
  );

  const popularChips = popularModels.length > 0 && (
    <div className="mt-6">
      <p className="text-sm font-semibold">
        Ou comece por um popular <span className="font-normal text-[#6b6584]">(1 toque)</span>
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {popularModels.map((m) => (
          <button
            key={`${m.brand}|${m.model}`}
            type="button"
            onClick={() => pickPopular(m)}
            className="rounded-full border border-[#ddd6f5] bg-white px-4 py-2 text-sm font-medium transition-all duration-200 hover:-translate-y-0.5 hover:border-uv hover:text-uv hover:shadow-md hover:shadow-uv/15 active:scale-[0.98]"
            aria-label={`Avaliar ${m.model} (${m.brand})`}
          >
            {m.model}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Progresso */}
      <div>
        <ol className="flex flex-wrap items-center gap-2" aria-label="Etapas da simulação">
          {STEP_LABELS.map((label, i) => (
            <li key={label} className="flex items-center gap-2">
              <span
                className={`tnum flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold transition-colors ${
                  step >= i ? "bg-uv text-white shadow-md shadow-uv/30" : "border border-[#ddd6f5] bg-white text-[#6b6584]"
                }`}
                aria-current={step === i ? "step" : undefined}
              >
                {i + 1}
              </span>
              <span className={`text-sm font-semibold ${step >= i ? "text-uv" : "text-[#6b6584]"}`}>{label}</span>
              {i < STEP_LABELS.length - 1 && <span aria-hidden="true" className="mx-1 h-px w-6 bg-[#ddd6f5]" />}
            </li>
          ))}
        </ol>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#e4defc]" role="presentation">
          <div
            className="h-full rounded-full bg-uv transition-all duration-500 ease-out"
            style={{ width: `${((step + 1) / STEP_LABELS.length) * 100}%` }}
          />
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-3xl bg-[#fdecec] px-5 py-3.5 text-sm font-semibold text-[#b3261e]">
          {error}
        </p>
      )}

      {step === 3 && result ? (
        <FadeUp>
          <div className="flex flex-col gap-5">
            {/* Nosso índice — conta aberta */}
            <section className="uxp-card p-6 sm:p-8" aria-label="Nosso índice — conta aberta">
              <div className="flex flex-wrap items-start justify-between gap-5">
                <div>
                  <p className="text-sm font-bold uppercase tracking-widest text-uv">
                    Nosso Índice {result.grading.grade} · T{result.grading.technicalScore.slice(1)} · C{result.grading.cosmeticScore.slice(1)}
                  </p>
                  <p className="tnum uxp-price mt-3 text-4xl font-bold tracking-tight text-uv sm:text-5xl">
                    {brl(result.valuation.minCents)} – {brl(result.valuation.maxCents)}
                  </p>
                  <p className="tnum mt-2 text-[#4a4560]">
                    Estimativa central: <strong className="text-uv-ink">{brl(result.valuation.estimatedCents)}</strong>
                    {!verified && " · base de demonstração (não verificada)"}
                  </p>
                </div>
                <span
                  aria-hidden="true"
                  className="dg-pop tnum flex h-24 w-24 shrink-0 items-center justify-center rounded-[2rem] text-5xl font-black text-white shadow-xl shadow-uv/40"
                  style={{ backgroundColor: GRADE_SEAL_BG[result.grading.grade] ?? "#6C4CF1" }}
                >
                  {result.grading.grade}
                </span>
              </div>
              <h3 className="mt-6 font-bold">A conta, linha a linha</h3>
              <ul className="tnum mt-2 flex flex-col text-sm">
                {result.valuation.breakdown.map((line, i) => (
                  <li key={`${line.label}-${i}`} className="flex items-baseline justify-between gap-3 border-b border-uv-soft py-1.5">
                    <span>{line.label}</span>
                    <span className={`font-mono font-semibold ${line.amountCents < 0 ? "text-[#b3261e]" : "text-uv"}`}>
                      {line.amountCents < 0 ? "−" : "+"}{brl(Math.abs(line.amountCents))}
                    </span>
                  </li>
                ))}
                <li className="flex items-baseline justify-between gap-3 py-2 font-bold">
                  <span>Estimativa justa (âncora: {result.valuation.anchorSource})</span>
                  <span className="font-mono text-uv">{brl(result.valuation.estimatedCents)}</span>
                </li>
              </ul>
              {result.grading.reasons.length > 0 && (
                <p className="mt-2 text-sm text-[#4a4560]">
                  <strong>Grades que mandaram no resultado:</strong> {result.grading.reasons.join(" · ")}
                </p>
              )}
              <p className="mt-2 text-xs text-[#7a7396]">
                Referência transparente — não é oferta de compra. Quem compra são as empresas parceiras (inclusive as listadas abaixo).
              </p>
            </section>

            {/* Termômetro de mercado */}
            {marketStats && result.market && (
              <section className="uxp-card p-6 sm:p-8" aria-label="Termômetro de mercado">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-bold">Termômetro de mercado (dados reais)</h3>
                  <p className="tnum text-xs text-[#7a7396]">
                    {marketStats.sampleSize} ofertas analisadas · atualizado em{" "}
                    {new Date(result.market.updatedAt).toLocaleString("pt-BR")}
                  </p>
                </div>
                {result.market.isStale ? (
                  <p className="mt-3 inline-block rounded-full bg-[#fdf4e6] px-3 py-1 text-xs font-bold text-[#8a5a00]">
                    Fontes instáveis agora — mostrando o último snapshot salvo
                  </p>
                ) : (
                  <p className="mt-2 text-xs text-[#7a7396]">
                    Fontes: {[
                      result.market.sources.mercadolivre ? "Mercado Livre" : null,
                      result.market.sources.serper ? "Google Shopping (Serper)" : null,
                      result.market.sources.catalog ? "canais homologados" : null,
                    ].filter(Boolean).join(" · ")}
                    {result.market.fromCache ? " · cache de 12h" : ""}
                  </p>
                )}
                <div className="mt-10 px-1">
                  <div className="relative h-3.5 rounded-full bg-gradient-to-r from-uv-light via-uv to-uv-dark">
                    {(() => {
                      const s = marketStats;
                      const pct = (v: number) =>
                        Math.min(100, Math.max(0, s.maxCents > s.minCents ? ((v - s.minCents) / (s.maxCents - s.minCents)) * 100 : 50));
                      return (
                        <>
                          <span className="absolute top-1/2 h-6 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow ring-2 ring-uv" style={{ left: `${pct(s.medianCents)}%` }} aria-hidden="true" />
                          <span className="tnum absolute -top-8 -translate-x-1/2 whitespace-nowrap text-xs font-bold text-uv" style={{ left: `${pct(s.medianCents)}%` }}>
                            mediana {brl(s.medianCents)}
                          </span>
                          <span className="absolute top-1/2 h-6 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-uv-ink shadow ring-2 ring-white" style={{ left: `${pct(result.valuation.estimatedCents)}%` }} aria-hidden="true" />
                          <span className="tnum absolute -bottom-8 -translate-x-1/2 whitespace-nowrap text-xs font-bold text-uv-ink" style={{ left: `${pct(result.valuation.estimatedCents)}%` }}>
                            sua estimativa {brl(result.valuation.estimatedCents)}
                          </span>
                        </>
                      );
                    })()}
                  </div>
                  <div className="tnum mt-12 flex justify-between text-sm">
                    <span>Menor<br /><strong>{brl(marketStats.minCents)}</strong></span>
                    <span className="text-center">Média<br /><strong>{brl(marketStats.avgCents)}</strong></span>
                    <span className="text-right">Maior<br /><strong>{brl(marketStats.maxCents)}</strong></span>
                  </div>
                </div>
              </section>
            )}

            {/* Empresas que vendem o modelo */}
            {result.market && result.market.companies.length > 0 && (
              <section className="uxp-card p-6 sm:p-8" aria-label="Empresas que vendem este modelo">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-bold">Empresas que vendem este modelo</h3>
                  <label className="flex items-center gap-2 text-sm font-medium">
                    Ordenar:
                    <select className="uxp-input !w-auto !py-2" value={sort} onChange={(e) => setSort(e.target.value as "asc" | "desc" | "alpha")} aria-label="Ordenar empresas">
                      <option value="asc">menor preço</option>
                      <option value="desc">maior preço</option>
                      <option value="alpha">A–Z</option>
                    </select>
                  </label>
                </div>
                <ul className="mt-5 grid gap-4 sm:grid-cols-2">
                  {companiesSorted.map((c, i) => (
                    <li key={`${c.companyName}-${c.url}-${i}`} className="dg-offer-in uxp-lift flex flex-col gap-2 rounded-3xl border border-[#e7e2fb] bg-white p-5 shadow-sm shadow-uv/10" style={{ animationDelay: `${Math.min(i, 8) * 60}ms` }}>
                      <div className="flex items-center gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(c.logoDomain)}&sz=64`}
                          alt="" width={40} height={40} loading="lazy"
                          className="h-10 w-10 rounded-xl bg-white object-contain ring-1 ring-[#e7e2fb]"
                          onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                        />
                        <span className="min-w-0">
                          <span className="block truncate font-bold">{c.companyName}</span>
                          <span className="text-xs text-[#7a7396]">
                            {c.source === "serper" ? "Google Shopping" : c.source === "mercadolivre" ? "Mercado Livre" : "Canal homologado"}
                          </span>
                        </span>
                        <span className="ml-auto shrink-0 rounded-full bg-uv-soft px-3 py-1 text-xs font-bold text-uv-dark">{c.condition}</span>
                      </div>
                      <p className="line-clamp-2 text-sm text-[#4a4560]">{c.listingTitle}</p>
                      <div className="mt-auto flex items-center justify-between gap-3 pt-1">
                        <span className="tnum text-xl font-bold text-uv">
                          {c.priceCents !== null ? brl(c.priceCents) : "Consulte na loja"}
                        </span>
                        <a
                          href={c.url} target="_blank" rel="noopener noreferrer"
                          className="uxp-btn uxp-btn-outline !px-4 !py-2 text-sm"
                          aria-label={`Ver oferta de ${c.companyName} na loja (abre em nova aba)`}
                        >
                          Ver oferta na loja ↗
                        </a>
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-xs text-[#7a7396]">
                  Preços e disponibilidade são das próprias lojas, no momento da consulta. A Desengaveta não vende estes aparelhos — lista quem vende, para você comparar.
                </p>
              </section>
            )}

            {/* CTAs finais — sem checkout */}
            <div className="grid gap-5 md:grid-cols-2">
              <section className="uxp-card flex flex-col gap-3 p-6 sm:p-8" aria-label="Simular outro aparelho">
                <h3 className="font-bold">Quer cotar outro aparelho?</h3>
                <p className="flex-1 text-sm leading-relaxed text-[#4a4560]">
                  Compare modelos lado a lado com a mesma régua aberta — leva menos de um minuto.
                </p>
                <button type="button" className="uxp-btn uxp-btn-outline self-start" onClick={restart}>
                  Simular outro aparelho
                </button>
              </section>
              <section className="flex flex-col gap-3 rounded-[1.75rem] bg-uv p-6 text-white shadow-xl shadow-uv/30 sm:p-8" aria-label="Tem um lote desse modelo?">
                <h3 className="font-bold">Tem um lote desse modelo na sua empresa?</h3>
                <p className="flex-1 text-sm leading-relaxed text-white/85">
                  Envie a planilha da frota: pré-cotação em faixa, vistoria com laudo e disputa entre compradores B2B.
                </p>
                <Link href="/empresa" className="uxp-btn uxp-btn-lavender self-start">
                  Enviar lote B2B
                </Link>
              </section>
            </div>
          </div>
        </FadeUp>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0">
            {step === 0 && (
              <FadeUp>
                <section aria-label="Passo 1 — categoria">
                  <h2 className="text-3xl font-bold text-uv">Categorias disponíveis para avaliação</h2>
                  <p className="mt-2 max-w-xl text-[#4a4560]">
                    Toque em uma categoria para identificarmos e avaliarmos o aparelho — sem cadastro e sem checkout.
                  </p>
                  <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {categories.map((cat) => {
                      const meta = CATEGORY_META[cat.id];
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          aria-disabled={!cat.active}
                          aria-label={cat.active ? `Avaliar ${cat.label}` : `${cat.label} (em breve)`}
                          onClick={() => {
                            if (!cat.active) {
                              setCategoryNote(`"${cat.label}" entra no catálogo em breve — a estrutura já está pronta. Por enquanto, smartphones.`);
                              return;
                            }
                            setCategoryNote("");
                            setStep(1);
                          }}
                          className={`uxp-card uxp-lift group flex flex-col items-start gap-3 p-6 text-left ${cat.active ? "" : "opacity-75"}`}
                        >
                          <span className="dg-blob flex h-16 w-16 items-center justify-center bg-uv-soft text-uv transition-colors group-hover:bg-uv group-hover:text-white">
                            <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d={CATEGORY_ICONS[cat.id] ?? CATEGORY_ICONS.smartphone} />
                            </svg>
                          </span>
                          <span className="text-lg font-bold">{cat.label}</span>
                          <span className="text-sm leading-relaxed text-[#4a4560]">{meta?.desc ?? ""}</span>
                          <span className="mt-auto pt-1">
                            {cat.active ? (
                              <span className="text-sm font-bold text-uv transition-transform duration-200 group-hover:translate-x-1 inline-block">
                                {meta?.cta ?? "Quero avaliar"} →
                              </span>
                            ) : (
                              <span className="inline-block rounded-full bg-uv-bg px-3 py-1 text-xs font-bold uppercase tracking-wide text-uv-dark">
                                em breve
                              </span>
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {categoryNote && (
                    <p role="status" className="mt-4 rounded-3xl bg-uv-soft px-5 py-3.5 text-sm font-medium text-uv-dark">
                      {categoryNote}
                    </p>
                  )}
                  {popularChips}
                </section>
              </FadeUp>
            )}

            {step === 1 && (
              <FadeUp>
                <section className="uxp-card flex flex-col gap-5 p-6 sm:p-8" aria-label="Passo 2 — aparelho">
                  <div>
                    <h2 className="text-2xl font-bold text-uv">Qual é o aparelho?</h2>
                    <p className="mt-1.5 text-sm text-[#4a4560]">Marca, modelo e capacidade. O IMEI é opcional — validamos na hora.</p>
                  </div>
                  {popularChips}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-sm font-semibold" htmlFor="sim-brand">Marca</label>
                      <select id="sim-brand" className="uxp-input" value={brand} onChange={(e) => { setBrand(e.target.value); setModel(""); setStorageGb(""); }}>
                        <option value="">Selecione…</option>
                        {brands.map((b) => <option key={b} value={b}>{b}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-sm font-semibold" htmlFor="sim-model">Modelo</label>
                      <select id="sim-model" className="uxp-input" value={model} disabled={!brand} onChange={(e) => { setModel(e.target.value); setStorageGb(""); }}>
                        <option value="">Selecione…</option>
                        {modelOptions.map((m) => <option key={m} value={m}>{m}</option>)}
                      </select>
                    </div>
                  </div>
                  <fieldset>
                    <legend className="mb-2 text-sm font-semibold">Capacidade</legend>
                    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Capacidade">
                      {storageOptions.length === 0 && <p className="text-sm text-[#7a7396]">Selecione o modelo primeiro.</p>}
                      {storageOptions.map((s) => {
                        const active = Number(storageGb) === s;
                        return (
                          <button
                            key={s}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => setStorageGb(s)}
                            className={`tnum rounded-2xl border px-4 py-2.5 text-sm font-medium transition-all duration-200 active:scale-[0.98] ${
                              active ? "border-uv bg-uv text-white shadow-md shadow-uv/30" : "border-[#ddd6f5] bg-white hover:border-uv-light"
                            }`}
                          >
                            {s} GB
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold" htmlFor="sim-color">
                      Cor <span className="font-normal text-[#7a7396]">(opcional)</span>
                    </label>
                    <select id="sim-color" className="uxp-input" value={color} onChange={(e) => setColor(e.target.value)}>
                      <option value="">Não informar</option>
                      {colors.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold" htmlFor="sim-imei">
                      IMEI <span className="font-normal text-[#7a7396]">(opcional — validamos Luhn e identificamos o TAC)</span>
                    </label>
                    <input
                      id="sim-imei" className="uxp-input font-mono" inputMode="numeric"
                      value={imei} onChange={(e) => setImei(e.target.value)}
                      placeholder="15 dígitos (opcional)"
                    />
                    {imeiInfo && (
                      <p className={`tnum mt-1.5 text-sm font-semibold ${imeiInfo.luhnValid ? "text-[#157347]" : "text-[#b3261e]"}`} role="status">
                        {imeiInfo.validLength
                          ? imeiInfo.luhnValid
                            ? `IMEI válido (Luhn ✓) · TAC ${imeiInfo.tac}`
                            : "15 dígitos, mas o dígito verificador (Luhn) não confere — confira os números."
                          : `${imeiInfo.digits.length}/15 dígitos…`}
                      </p>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-3">
                    <button type="button" className="uxp-btn uxp-btn-outline" onClick={() => setStep(0)}>Voltar</button>
                    <button type="button" className="uxp-btn uxp-btn-primary" disabled={!brand || !model || !storageGb} onClick={() => setStep(2)}>
                      Continuar: condições
                    </button>
                  </div>
                </section>
              </FadeUp>
            )}

            {step === 2 && (
              <FadeUp>
                <section className="uxp-card p-6 sm:p-8" aria-label="Passo 3 — condições">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <h2 className="text-2xl font-bold text-uv">Como está o aparelho?</h2>
                      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[#4a4560]">
                        Toque nas opções reais — a grade G1–G5 e a estimativa atualizam na hora, no resumo ao lado.
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5 rounded-full bg-uv-soft px-4 py-2" aria-live="polite">
                      <span
                        key={live.grade}
                        className="dg-pop tnum flex h-9 w-9 items-center justify-center rounded-xl text-sm font-black text-white"
                        style={{ backgroundColor: GRADE_SEAL_BG[live.grade] ?? "#6C4CF1" }}
                      >
                        {live.grade}
                      </span>
                      <span className="tnum text-sm font-semibold text-uv-dark">
                        T{live.technicalScore.slice(1)} · C{live.cosmeticScore.slice(1)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-6 flex flex-col gap-6">
                    {CONDITION_AREAS.slice(0, 4).map(({ area, spec, label }) => areaGroup(area, spec, label))}

                    {/* Bateria: pills ou saúde (%) medida com slider */}
                    <fieldset>
                      <legend className="mb-2 text-sm font-semibold">Bateria</legend>
                      {batteryUsePct ? (
                        <div className="rounded-3xl bg-uv-bg px-5 py-4">
                          <div className="flex items-center justify-between gap-3">
                            <label className="text-sm font-medium" htmlFor="cond-battery-slider">
                              Saúde da bateria
                            </label>
                            <span className="tnum rounded-full bg-white px-3 py-1 text-sm font-bold text-uv-dark shadow-sm">
                              {batteryPctNum}%{batteryBandLabel ? ` · ${batteryBandLabel}` : ""}
                            </span>
                          </div>
                          <input
                            id="cond-battery-slider"
                            type="range"
                            min={0}
                            max={100}
                            step={1}
                            value={batteryPctNum}
                            onChange={(e) => setBatteryPct(e.target.value)}
                            className="mt-3 w-full"
                            style={{ accentColor: "#6C4CF1" }}
                            aria-label="Saúde da bateria em porcentagem"
                          />
                          <div className="tnum mt-1 flex justify-between text-xs text-[#7a7396]">
                            <span>0%</span><span>50%</span><span>70%</span><span>90%</span><span>100%</span>
                          </div>
                          <p className="mt-2 text-xs leading-relaxed text-[#6b6584]">
                            Faixas da Spec: ≥90% excelente · ≥80% boa · ≥70% razoável · ≥50% ruim · &lt;50% quebrado.
                            A saúde medida sobrescreve o item de bateria no grading.
                          </p>
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Bateria">
                          {(options.battery?.options ?? []).map((o) => {
                            const active = conditions.battery === o.value;
                            return (
                              <button
                                key={o.value}
                                type="button"
                                role="radio"
                                aria-checked={active}
                                onClick={() => setArea("battery", o.value)}
                                className={`flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-sm font-medium transition-all duration-200 active:scale-[0.98] ${
                                  active
                                    ? "border-uv bg-uv text-white shadow-md shadow-uv/30"
                                    : "border-[#ddd6f5] bg-white hover:border-uv-light hover:shadow-sm"
                                }`}
                              >
                                {o.label}
                                {o.grade && (
                                  <span className={`tnum rounded-full px-2 py-0.5 text-[11px] font-bold ${active ? "bg-white/25 text-white" : GRADE_CHIP[o.grade] ?? "bg-uv-soft text-uv-dark"}`}>
                                    {o.grade}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      <button
                        type="button"
                        aria-pressed={batteryUsePct}
                        onClick={() => toggleBatteryPct(!batteryUsePct)}
                        className={`mt-3 flex items-center gap-2.5 rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
                          batteryUsePct ? "border-uv bg-uv-soft text-uv-dark" : "border-[#ddd6f5] bg-white text-[#4a4560] hover:border-uv-light"
                        }`}
                      >
                        <span aria-hidden="true" className={`relative h-5 w-9 rounded-full transition-colors ${batteryUsePct ? "bg-uv" : "bg-[#ddd6f5]"}`}>
                          <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${batteryUsePct ? "left-[18px]" : "left-0.5"}`} />
                        </span>
                        {batteryUsePct ? "Usando a saúde medida (%)" : "Sei a saúde da bateria (%)"}
                      </button>
                    </fieldset>

                    {CONDITION_AREAS.slice(4).map(({ area, spec, label }) => areaGroup(area, spec, label))}

                    <fieldset>
                      <legend className="mb-2 text-sm font-semibold">Bloqueios ativos</legend>
                      <div className="grid gap-2 sm:grid-cols-3">
                        {LOCK_LABELS.map(([key, label]) => {
                          const active = conditions.locks[key];
                          return (
                            <button
                              key={key}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setConditions((c) => ({ ...c, locks: { ...c.locks, [key]: !c.locks[key] } }))}
                              className={`flex items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold transition-all duration-200 active:scale-[0.98] ${
                                active
                                  ? "border-[#b3261e] bg-[#fdecec] text-[#b3261e] shadow-sm"
                                  : "border-[#ddd6f5] bg-white hover:border-uv-light"
                              }`}
                            >
                              {label}
                              <span className={`text-xs font-bold ${active ? "text-[#b3261e]" : "text-[#7a7396]"}`}>
                                {active ? "Ativo" : "Não"}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <p className="mt-2 text-xs text-[#7a7396]">Bloqueio de conta ou MDM impede o uso normal e derruba a grade — conte só se estiver ativo de verdade.</p>
                    </fieldset>
                  </div>

                  {live.reasons.length > 0 && (
                    <div className="mt-6 rounded-3xl bg-uv-soft/70 px-5 py-4" aria-live="polite">
                      <p className="text-sm font-bold text-uv-dark">O que definiu o {live.grade} agora:</p>
                      <ul className="mt-1.5 list-disc pl-5 text-sm leading-relaxed text-[#4a4560]">
                        {live.reasons.slice(0, 4).map((r) => <li key={r}>{r}</li>)}
                      </ul>
                    </div>
                  )}

                  <div className="mt-6 flex flex-wrap gap-3">
                    <button type="button" className="uxp-btn uxp-btn-outline" onClick={() => setStep(1)}>Voltar</button>
                    <button type="button" className="uxp-btn uxp-btn-primary" disabled={loading} onClick={() => void calculate()}>
                      {loading ? "Buscando preços reais…" : "Ver raio-X de preço"}
                    </button>
                  </div>
                </section>
              </FadeUp>
            )}
          </div>
          {summaryAside}
        </div>
      )}
    </div>
  );
}
