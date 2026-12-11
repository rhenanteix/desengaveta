// Simulador & Indexador em etapas (sem login, sem checkout):
// Passo 0 categorias → 1 aparelho (+IMEI opcional) → 2 condições G1–G5
// ao vivo → 3 raio-X: nosso índice (conta aberta), termômetro de mercado
// real e empresas que vendem o modelo.
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { analyzeImei, calculateGrading, type DeviceConditions } from "@/lib/grading";
import { FadeUp } from "./MotionPrimitives";

interface CatalogModel { brand: string; model: string; storage_gb: number }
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

export default function Simulator() {
  const [step, setStep] = useState(0);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<string[]>([]);
  const [models, setModels] = useState<CatalogModel[]>([]);
  const [colors, setColors] = useState<string[]>([]);
  const [options, setOptions] = useState<Record<string, AreaOptions>>({});
  const [verified, setVerified] = useState(false);
  const [categoryNote, setCategoryNote] = useState("");

  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [storageGb, setStorageGb] = useState<number | "">("");
  const [color, setColor] = useState("");
  const [imei, setImei] = useState("");

  const [conditions, setConditions] = useState<DeviceConditions>(DEFAULT_CONDITIONS);
  const [batteryPct, setBatteryPct] = useState("");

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
      })
      .catch(() => setError("Não foi possível carregar o catálogo. Tente recarregar a página."));
  }, []);

  const liveConditions: DeviceConditions = useMemo(
    () => ({
      ...conditions,
      batteryPct: batteryPct !== "" && Number.isFinite(Number(batteryPct)) ? Number(batteryPct) : undefined,
    }),
    [conditions, batteryPct],
  );
  const live = useMemo(() => calculateGrading(liveConditions), [liveConditions]);
  const imeiInfo = useMemo(() => (imei.trim() ? analyzeImei(imei) : null), [imei]);

  const brandModels = models.filter((m) => m.brand === brand);
  const modelOptions = [...new Set(brandModels.map((m) => m.model))];
  const storageOptions = [...new Set(brandModels.filter((m) => m.model === model).map((m) => m.storage_gb))];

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
    setError("");
  }

  function setArea(area: keyof DeviceConditions, value: string) {
    setConditions((c) => ({ ...c, [area]: value }));
  }

  const areaSelect = (area: keyof DeviceConditions, specArea: string, label: string) => (
    <div key={area}>
      <label className="label" htmlFor={`cond-${area}`}>{label}</label>
      <select
        id={`cond-${area}`}
        className="input"
        value={String(conditions[area])}
        onChange={(e) => setArea(area, e.target.value)}
      >
        {(options[specArea]?.options ?? []).map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}{o.grade ? ` (${o.grade})` : ""}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Progresso */}
      <ol className="flex flex-wrap items-center gap-2" aria-label="Etapas da simulação">
        {STEP_LABELS.map((label, i) => (
          <li key={label} className="flex items-center gap-2">
            <span
              className={`tnum flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold ${
                step >= i ? "bg-forest text-white" : "bg-paper text-muted dark:bg-stone-800"
              }`}
              aria-current={step === i ? "step" : undefined}
            >
              {i + 1}
            </span>
            <span className={`text-sm font-semibold ${step >= i ? "text-forest dark:text-mint-light" : "text-muted"}`}>
              {label}
            </span>
            {i < STEP_LABELS.length - 1 && <span aria-hidden="true" className="mx-1 h-px w-6 bg-line-strong/60" />}
          </li>
        ))}
      </ol>

      {error && (
        <p role="alert" className="rounded-2xl bg-amber2-soft px-4 py-3 text-sm font-semibold text-amber2-dark dark:bg-amber2-soft/15 dark:text-honey-light">
          {error}
        </p>
      )}

      {step === 0 && (
        <FadeUp>
          <section className="card" aria-label="Passo 0 — categoria">
            <h2 className="text-xl font-bold tracking-tight">Passo 0 — O que você quer avaliar?</h2>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  disabled={!cat.active}
                  onClick={() => {
                    if (!cat.active) {
                      setCategoryNote(`"${cat.label}" entra no catálogo em breve — a estrutura já está pronta. Por enquanto, smartphones.`);
                      return;
                    }
                    setCategoryNote("");
                    setStep(1);
                  }}
                  className={`group flex flex-col items-center gap-2 rounded-3xl border p-5 transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.99] ${
                    cat.active
                      ? "border-forest bg-forest-soft/60 ring-1 ring-forest dark:bg-forest-soft/15"
                      : "cursor-not-allowed border-line bg-white opacity-70 dark:bg-stone-900"
                  }`}
                  aria-label={cat.active ? `Avaliar ${cat.label}` : `${cat.label} (em breve)`}
                >
                  <svg viewBox="0 0 24 24" className="h-9 w-9 text-forest dark:text-mint-light" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d={CATEGORY_ICONS[cat.id] ?? CATEGORY_ICONS.smartphone} />
                  </svg>
                  <span className="font-bold">{cat.label}</span>
                  {!cat.active && (
                    <span className="rounded-full bg-paper px-2 py-0.5 text-[11px] font-bold uppercase text-muted dark:bg-stone-800">
                      em breve
                    </span>
                  )}
                  {cat.active && <span className="text-xs font-semibold text-forest dark:text-mint-light">ativo no catálogo</span>}
                </button>
              ))}
            </div>
            {categoryNote && <p role="status" className="mt-4 text-sm font-medium text-inksoft dark:text-stone-300">{categoryNote}</p>}
            <p className="mt-4 text-sm text-muted">
              Sem cadastro e sem checkout: este simulador explica preço e mostra quem vende o modelo.
            </p>
          </section>
        </FadeUp>
      )}

      {step === 1 && (
        <FadeUp>
          <section className="card flex flex-col gap-4" aria-label="Passo 1 — aparelho">
            <h2 className="text-xl font-bold tracking-tight">Passo 1 — Qual é o aparelho?</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="sim-brand">Marca</label>
                <select id="sim-brand" className="input" value={brand} onChange={(e) => { setBrand(e.target.value); setModel(""); setStorageGb(""); }}>
                  <option value="">Selecione…</option>
                  {brands.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="sim-model">Modelo</label>
                <select id="sim-model" className="input" value={model} disabled={!brand} onChange={(e) => { setModel(e.target.value); setStorageGb(""); }}>
                  <option value="">Selecione…</option>
                  {modelOptions.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="sim-storage">Capacidade</label>
                <select id="sim-storage" className="input" value={storageGb} disabled={!model} onChange={(e) => setStorageGb(Number(e.target.value))}>
                  <option value="">Selecione…</option>
                  {storageOptions.map((s) => <option key={s} value={s}>{s} GB</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="sim-color">Cor <span className="font-normal text-muted">(opcional)</span></label>
                <select id="sim-color" className="input" value={color} onChange={(e) => setColor(e.target.value)}>
                  <option value="">Não informar</option>
                  {colors.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="label" htmlFor="sim-imei">IMEI <span className="font-normal text-muted">(opcional — validamos Luhn e identificamos o TAC)</span></label>
              <input
                id="sim-imei" className="input font-mono" inputMode="numeric"
                value={imei} onChange={(e) => setImei(e.target.value)}
                placeholder="15 dígitos (opcional)"
              />
              {imeiInfo && (
                <p className={`tnum mt-1 text-sm font-semibold ${imeiInfo.luhnValid ? "text-success" : "text-amber2-dark dark:text-honey-light"}`} role="status">
                  {imeiInfo.validLength
                    ? imeiInfo.luhnValid
                      ? `IMEI válido (Luhn ✓) · TAC ${imeiInfo.tac}`
                      : "15 dígitos, mas o dígito verificador (Luhn) não confere — confira os números."
                    : `${imeiInfo.digits.length}/15 dígitos…`}
                </p>
              )}
            </div>
            <div className="flex gap-3">
              <button type="button" className="btn-outline" onClick={() => setStep(0)}>Voltar</button>
              <button type="button" className="btn-primary" disabled={!brand || !model || !storageGb} onClick={() => setStep(2)}>
                Continuar: condições
              </button>
            </div>
          </section>
        </FadeUp>
      )}

      {step === 2 && (
        <FadeUp>
          <section className="card" aria-label="Passo 2 — condições">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <h2 className="text-xl font-bold tracking-tight">Passo 2 — Estado do aparelho (G1–G5 ao vivo)</h2>
              <div className="flex items-center gap-3 rounded-2xl bg-forest-soft px-4 py-3 dark:bg-forest-soft/20" aria-live="polite">
                <span className="tnum text-3xl font-black text-forest dark:text-mint-light">{live.grade}</span>
                <span className="tnum text-sm font-semibold text-forest dark:text-mint-light">
                  Técnico {live.technicalScore} · Cosmético {live.cosmeticScore}
                </span>
              </div>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {areaSelect("screen", "screen", "Tela")}
              {areaSelect("body", "body", "Carcaça / traseira")}
              {areaSelect("cameras", "cameras", "Câmeras e biometria")}
              {areaSelect("functions", "functional", "Funcionalidades")}
              {areaSelect("edges", "edges", "Bordas / laterais")}
              {areaSelect("accessories", "accessories", "Acessórios")}
              {areaSelect("replacedParts", "replacedParts", "Peças trocadas")}
              {areaSelect("liquidDamage", "liquidDamage", "Dano por líquido")}
              {areaSelect("imeiStatus", "imei", "IMEI (restrição)")}
              <div>
                <label className="label" htmlFor="cond-battery">Bateria</label>
                <select id="cond-battery" className="input" disabled={batteryPct !== ""} value={conditions.battery} onChange={(e) => setArea("battery", e.target.value)}>
                  {(options.battery?.options ?? []).map((o) => (
                    <option key={o.value} value={o.value}>{o.label}{o.grade ? ` (${o.grade})` : ""}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="cond-battery-pct">Saúde da bateria (%) <span className="font-normal text-muted">(se souber, sobrepõe o item acima)</span></label>
                <input id="cond-battery-pct" type="number" min={0} max={100} inputMode="numeric" className="input tnum" value={batteryPct} onChange={(e) => setBatteryPct(e.target.value)} placeholder="Ex.: 87" />
              </div>
              <fieldset>
                <legend className="label">Bloqueios ativos</legend>
                <div className="flex flex-wrap gap-4 text-sm">
                  {(["icloud", "google", "mdm"] as const).map((key) => (
                    <label key={key} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-[#0F4C3A]"
                        checked={conditions.locks[key]}
                        onChange={(e) => setConditions((c) => ({ ...c, locks: { ...c.locks, [key]: e.target.checked } }))}
                      />
                      {key === "icloud" ? "iCloud" : key === "google" ? "Google" : "MDM corporativo"}
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
            {live.reasons.length > 0 && (
              <div className="mt-5 rounded-2xl bg-paper px-4 py-3 dark:bg-stone-800" aria-live="polite">
                <p className="text-sm font-bold">O que definiu o {live.grade} agora:</p>
                <ul className="mt-1 list-disc pl-5 text-sm text-inksoft dark:text-stone-300">
                  {live.reasons.slice(0, 4).map((r) => <li key={r}>{r}</li>)}
                </ul>
              </div>
            )}
            <div className="mt-6 flex gap-3">
              <button type="button" className="btn-outline" onClick={() => setStep(1)}>Voltar</button>
              <button type="button" className="btn-primary" disabled={loading} onClick={() => void calculate()}>
                {loading ? "Buscando preços reais…" : "Ver raio-X de preço"}
              </button>
            </div>
          </section>
        </FadeUp>
      )}

      {step === 3 && result && (
        <FadeUp>
          <div className="flex flex-col gap-5">
            {/* Nosso índice — conta aberta */}
            <section className="card" aria-label="Nosso índice — conta aberta">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-wide text-forest dark:text-mint-light">
                    Nosso Índice {result.grading.grade} · T{result.grading.technicalScore.slice(1)} · C{result.grading.cosmeticScore.slice(1)}
                  </p>
                  <p className="tnum mt-2 text-4xl font-black tracking-tight">
                    {brl(result.valuation.minCents)} – {brl(result.valuation.maxCents)}
                  </p>
                  <p className="tnum mt-1 text-sm text-inksoft dark:text-stone-300">
                    Estimativa central: <strong>{brl(result.valuation.estimatedCents)}</strong>
                    {!verified && " · base de demonstração (não verificada)"}
                  </p>
                </div>
                <span className="tnum rounded-2xl bg-forest px-4 py-2 text-2xl font-black text-white">
                  {result.grading.grade}
                </span>
              </div>
              <h3 className="mt-5 font-bold">A conta, linha a linha</h3>
              <ul className="tnum mt-2 flex flex-col text-sm">
                {result.valuation.breakdown.map((line, i) => (
                  <li key={`${line.label}-${i}`} className="flex items-baseline justify-between gap-3 border-b border-line py-1.5 dark:border-stone-700">
                    <span>{line.label}</span>
                    <span className={`font-mono font-semibold ${line.amountCents < 0 ? "text-amber2-dark dark:text-honey-light" : "text-forest dark:text-mint-light"}`}>
                      {line.amountCents < 0 ? "−" : "+"}{brl(Math.abs(line.amountCents))}
                    </span>
                  </li>
                ))}
                <li className="flex items-baseline justify-between gap-3 py-2 font-bold">
                  <span>Estimativa justa (âncora: {result.valuation.anchorSource})</span>
                  <span className="font-mono">{brl(result.valuation.estimatedCents)}</span>
                </li>
              </ul>
              {result.grading.reasons.length > 0 && (
                <p className="mt-2 text-sm text-inksoft dark:text-stone-300">
                  <strong>Grades que mandaram no resultado:</strong> {result.grading.reasons.join(" · ")}
                </p>
              )}
              <p className="mt-2 text-xs text-muted">
                Referência transparente — não é oferta de compra. Quem compra são as empresas parceiras (inclusive as listadas abaixo).
              </p>
            </section>

            {/* Termômetro de mercado */}
            {marketStats && result.market && (
              <section className="card" aria-label="Termômetro de mercado">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-bold">Termômetro de mercado (dados reais)</h3>
                  <p className="tnum text-xs text-muted">
                    {marketStats.sampleSize} ofertas analisadas · atualizado em{" "}
                    {new Date(result.market.updatedAt).toLocaleString("pt-BR")}
                  </p>
                </div>
                {result.market.isStale ? (
                  <p className="mt-2 inline-block rounded-full bg-amber2-soft px-3 py-1 text-xs font-bold text-amber2-dark dark:bg-amber2-soft/20 dark:text-honey-light">
                    Fontes instáveis agora — mostrando o último snapshot salvo
                  </p>
                ) : (
                  <p className="mt-2 text-xs text-muted">
                    Fontes: {[
                      result.market.sources.mercadolivre ? "Mercado Livre" : null,
                      result.market.sources.serper ? "Google Shopping (Serper)" : null,
                      result.market.sources.catalog ? "canais homologados" : null,
                    ].filter(Boolean).join(" · ")}
                    {result.market.fromCache ? " · cache de 12h" : ""}
                  </p>
                )}
                <div className="mt-6 px-1">
                  <div className="relative h-3 rounded-full bg-gradient-to-r from-paper via-forest-soft to-forest dark:from-stone-800 dark:via-forest-soft/30">
                    {(() => {
                      const s = marketStats;
                      const pct = (v: number) =>
                        s.maxCents > s.minCents ? ((v - s.minCents) / (s.maxCents - s.minCents)) * 100 : 50;
                      return (
                        <>
                          <span className="absolute top-1/2 h-5 w-1.5 -translate-y-1/2 rounded bg-forest" style={{ left: `${pct(s.medianCents)}%` }} aria-hidden="true" />
                          <span className="tnum absolute -top-7 -translate-x-1/2 whitespace-nowrap text-xs font-bold text-forest dark:text-mint-light" style={{ left: `${pct(s.medianCents)}%` }}>
                            média {brl(s.avgCents)}
                          </span>
                        </>
                      );
                    })()}
                  </div>
                  <div className="tnum mt-3 flex justify-between text-sm">
                    <span>Menor<br /><strong>{brl(marketStats.minCents)}</strong></span>
                    <span className="text-center">Mediana<br /><strong>{brl(marketStats.medianCents)}</strong></span>
                    <span className="text-right">Maior<br /><strong>{brl(marketStats.maxCents)}</strong></span>
                  </div>
                </div>
              </section>
            )}

            {/* Empresas que vendem o modelo */}
            {result.market && result.market.companies.length > 0 && (
              <section className="card" aria-label="Empresas que vendem este modelo">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-bold">Empresas que vendem este modelo</h3>
                  <label className="flex items-center gap-2 text-sm">
                    Ordenar:
                    <select className="input !w-auto !py-1.5" value={sort} onChange={(e) => setSort(e.target.value as "asc" | "desc" | "alpha")} aria-label="Ordenar empresas">
                      <option value="asc">menor preço</option>
                      <option value="desc">maior preço</option>
                      <option value="alpha">A–Z</option>
                    </select>
                  </label>
                </div>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {companiesSorted.map((c, i) => (
                    <li key={`${c.companyName}-${c.url}-${i}`} className="dg-offer-in flex flex-col gap-2 rounded-2xl border border-line p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-line-strong dark:border-stone-700" style={{ animationDelay: `${Math.min(i, 8) * 60}ms` }}>
                      <div className="flex items-center gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(c.logoDomain)}&sz=64`}
                          alt="" width={28} height={28} loading="lazy"
                          className="h-7 w-7 rounded-md bg-white object-contain ring-1 ring-line dark:ring-stone-700"
                          onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                        />
                        <span className="min-w-0">
                          <span className="block truncate font-bold">{c.companyName}</span>
                          <span className="text-xs text-muted">
                            {c.source === "serper" ? "Google Shopping" : c.source === "mercadolivre" ? "Mercado Livre" : "Canal homologado"}
                          </span>
                        </span>
                        <span className="badge ml-auto shrink-0">{c.condition}</span>
                      </div>
                      <p className="line-clamp-2 text-sm text-inksoft dark:text-stone-300">{c.listingTitle}</p>
                      <div className="mt-auto flex items-center justify-between gap-3 pt-1">
                        <span className="tnum font-mono text-lg font-bold text-forest dark:text-mint-light">
                          {c.priceCents !== null ? brl(c.priceCents) : "Consulte na loja"}
                        </span>
                        <a
                          href={c.url} target="_blank" rel="noopener noreferrer"
                          className="btn-outline !px-3 !py-1.5 text-sm"
                          aria-label={`Ver oferta de ${c.companyName} na loja (abre em nova aba)`}
                        >
                          Ver oferta na loja ↗
                        </a>
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs text-muted">
                  Preços e disponibilidade são das próprias lojas, no momento da consulta. A Desengaveta não vende estes aparelhos — lista quem vende, para você comparar.
                </p>
              </section>
            )}

            {/* CTAs finais — sem checkout */}
            <div className="grid gap-5 md:grid-cols-2">
              <section className="card flex flex-col gap-3" aria-label="Simular outro aparelho">
                <h3 className="font-bold">Quer cotar outro aparelho?</h3>
                <p className="flex-1 text-sm text-inksoft dark:text-stone-300">
                  Compare modelos lado a lado com a mesma régua aberta — leva menos de um minuto.
                </p>
                <button type="button" className="btn-outline self-start" onClick={restart}>
                  Simular outro aparelho
                </button>
              </section>
              <section className="card flex flex-col gap-3 bg-paper dark:bg-stone-900" aria-label="Tem um lote desse modelo?">
                <h3 className="font-bold">Tem um lote desse modelo na sua empresa?</h3>
                <p className="flex-1 text-sm text-inksoft dark:text-stone-300">
                  Envie a planilha da frota: pré-cotação em faixa, vistoria com laudo e disputa entre compradores B2B.
                </p>
                <Link href="/empresa" className="btn-primary self-start">
                  Enviar lote B2B
                </Link>
              </section>
            </div>
          </div>
        </FadeUp>
      )}
    </div>
  );
}
