// Simulador do hero (landing UX Pilot): modelo + estado G1–G5 +
// armazenamento cotados de verdade via /api/simulate (motor real).
// Toggle Pessoa física/Empresa: empresa segue para o formulário de lote.
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";

type Grade = "G1" | "G2" | "G3" | "G4" | "G5";
const GRADES: Grade[] = ["G1", "G2", "G3", "G4", "G5"];
const STORAGE_CHOICES = [64, 128, 256];

// Mesmo mapeamento grade -> respostas usado no servidor (answersForGrade).
const GRADE_ANSWER: Record<Grade, string> = {
  G1: "excellent",
  G2: "good",
  G3: "fair",
  G4: "poor",
  G5: "broken",
};

function answersForGrade(grade: Grade): Record<string, string> {
  const value = GRADE_ANSWER[grade];
  return {
    screen: value,
    body: value,
    edges: value,
    cameras: value,
    battery: value,
    functions: value,
    locks: "none",
    accessories: "device_only",
    liquid: "never",
    replacedParts: "no",
  };
}

interface CatalogModel {
  brand: string;
  model: string;
  storage_gb: number;
}

const brl = (v: number) =>
  v.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  });

export default function HeroSimulator() {
  const [catalog, setCatalog] = useState<CatalogModel[]>([]);
  const [audience, setAudience] = useState<"person" | "company">("person");
  const [selected, setSelected] = useState("Apple|iPhone 13");
  const [grade, setGrade] = useState<Grade>("G3");
  const [storageGb, setStorageGb] = useState(128);
  const [price, setPrice] = useState<number | null>(null);
  const [verified, setVerified] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    fetch("/api/simulate")
      .then((r) => r.json())
      .then((data) => {
        const models: CatalogModel[] = data.models ?? [];
        setCatalog(models);
        setVerified(Boolean(data.verified));
        if (models.length && !models.some((m) => `${m.brand}|${m.model}` === selected)) {
          const first = models[0];
          setSelected(`${first.brand}|${first.model}`);
          setStorageGb(first.storage_gb);
        }
      })
      .catch(() => setError("Não foi possível carregar o catálogo agora."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const modelOptions = useMemo(() => {
    const seen = new Map<string, CatalogModel>();
    for (const m of catalog) {
      const key = `${m.brand}|${m.model}`;
      if (!seen.has(key)) seen.set(key, m);
    }
    return [...seen.entries()];
  }, [catalog]);

  const availableStorages = useMemo(
    () =>
      catalog
        .filter((m) => `${m.brand}|${m.model}` === selected)
        .map((m) => m.storage_gb),
    [catalog, selected],
  );

  const storageChoices = useMemo(
    () => [...new Set([...STORAGE_CHOICES, ...availableStorages])].sort((a, b) => a - b),
    [availableStorages],
  );

  useEffect(() => {
    if (!catalog.length) return;
    if (!availableStorages.includes(storageGb)) {
      if (availableStorages.length) setStorageGb(availableStorages[0]);
      return;
    }
    const [brand, model] = selected.split("|");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setLoading(true);
      fetch("/api/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brand,
          model,
          storageGb,
          declaredGrade: grade,
          answers: answersForGrade(grade),
        }),
      })
        .then(async (r) => {
          const data = await r.json();
          if (!r.ok) throw new Error(data?.error?.message ?? "erro");
          setPrice(data.quote.expected);
          setVerified(Boolean(data.quote.verified));
          setError("");
        })
        .catch((e) =>
          setError(e instanceof Error ? e.message : "Não foi possível cotar agora."),
        )
        .finally(() => setLoading(false));
    }, 200);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [catalog, selected, grade, storageGb, availableStorages]);

  const pill = (active: boolean) =>
    `rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors ${
      active
        ? "border-uv bg-uv text-white"
        : "border-[#ddd6f5] bg-white text-uv-ink hover:border-uv-light"
    }`;

  return (
    <div className="uxp-card p-6 sm:p-8" id="simulador-hero">
      <div
        className="grid grid-cols-2 rounded-full bg-uv-bg p-1.5"
        role="tablist"
        aria-label="Tipo de simulação"
      >
        {(
          [
            ["person", "Pessoa física"],
            ["company", "Empresa"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={audience === value}
            onClick={() => setAudience(value)}
            className={`rounded-full px-4 py-2.5 text-sm font-semibold transition-colors ${
              audience === value ? "bg-uv text-white shadow" : "text-uv-ink hover:text-uv"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-6">
        <label htmlFor="hero-model" className="mb-1.5 block text-sm font-semibold">
          Modelo
        </label>
        <select
          id="hero-model"
          className="uxp-input"
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
        >
          {modelOptions.length === 0 && <option value={selected}>iPhone 13</option>}
          {modelOptions.map(([key, m]) => (
            <option key={key} value={key}>
              {m.model}
            </option>
          ))}
        </select>
      </div>

      <fieldset className="mt-5">
        <legend className="mb-1.5 text-sm font-semibold">Estado do aparelho</legend>
        <div className="grid grid-cols-5 gap-2">
          {GRADES.map((g) => (
            <button
              key={g}
              type="button"
              aria-pressed={grade === g}
              onClick={() => setGrade(g)}
              className={pill(grade === g)}
            >
              {g}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-5">
        <legend className="mb-1.5 text-sm font-semibold">Armazenamento</legend>
        <div className="grid grid-cols-3 gap-2">
          {storageChoices.map((s) => {
            const available = availableStorages.includes(s);
            return (
              <button
                key={s}
                type="button"
                aria-pressed={storageGb === s}
                disabled={!available}
                title={available ? undefined : "Sem preço na tabela para este modelo"}
                onClick={() => setStorageGb(s)}
                className={`${pill(storageGb === s && available)} ${
                  available ? "" : "cursor-not-allowed opacity-40 hover:border-[#ddd6f5]"
                }`}
              >
                {s} GB
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="mt-6 flex items-end justify-between gap-4 rounded-3xl bg-uv px-6 py-5 text-white">
        <div>
          <p className="text-xs font-medium text-white/80">
            {audience === "company" ? "Preço estimado por aparelho" : "Preço estimado"}
          </p>
          <p
            key={price ?? "—"}
            className={`uxp-price text-4xl font-bold leading-tight ${loading ? "opacity-60" : ""}`}
            aria-live="polite"
          >
            {price !== null ? brl(price) : "R$ —"}
          </p>
        </div>
        <p className="pb-1 text-right text-xs leading-snug text-white/80">
          Base × fator do grau
          <br />− deduções
        </p>
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm font-semibold text-red-700">
          {error}
        </p>
      )}
      {!verified && (
        <p className="mt-3 text-xs text-[#7a7396]">
          Valores de exemplo: a tabela de preços ainda não foi verificada com dados reais.
        </p>
      )}

      {audience === "company" ? (
        <a href="#empresas" className="uxp-btn uxp-btn-lavender mt-5 w-full">
          Continuar com o lote da empresa
        </a>
      ) : (
        <Link href="/simulador" className="uxp-btn uxp-btn-lavender mt-5 w-full">
          Continuar com esta oferta
        </Link>
      )}
    </div>
  );
}
