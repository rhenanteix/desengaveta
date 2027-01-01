// Busca de IMEI da home mínima: valida formato/dígito verificador via
// POST /api/v1/imei/validate (não armazena o número) e, se válido, leva
// aos canais oficiais — restrição só se confere lá, sem API pública.
"use client";

import { useState } from "react";

interface ValidationResult {
  valid: boolean;
  masked: string;
  message: string;
  officialLinks: { anatel: string; celularSeguro: string };
}

export default function HomeImeiSearch() {
  const [imei, setImei] = useState("");
  const [result, setResult] = useState<ValidationResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading || imei.replace(/\D/g, "").length === 0) return;
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const res = await fetch("/api/v1/imei/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imei }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error?.message ?? "Não foi possível conferir agora. Tente de novo.");
      }
      setResult(data as ValidationResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível conferir agora. Tente de novo.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-2xl">
      <form
        onSubmit={(e) => void onSubmit(e)}
        className="relative"
        role="search"
        aria-label="Conferir IMEI"
      >
        <label htmlFor="imei-home" className="sr-only">
          IMEI do aparelho
        </label>
        <input
          id="imei-home"
          className="w-full rounded-full border border-white/20 bg-white py-4 pl-6 pr-36 text-base text-[#191228] shadow-[0_24px_70px_-18px_rgba(108,76,241,0.75)] outline-none transition placeholder:text-[#8a82ad] focus:border-[#b79cff] focus:ring-4 focus:ring-[#6c4cf1]/40 sm:py-5 sm:pl-8 sm:text-lg"
          inputMode="numeric"
          autoComplete="off"
          placeholder="Digite o IMEI para conferir"
          value={imei}
          onChange={(e) => setImei(e.target.value)}
          maxLength={25}
        />
        <button
          type="submit"
          disabled={loading || imei.replace(/\D/g, "").length === 0}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-[#6c4cf1] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#5838d6] disabled:cursor-not-allowed disabled:opacity-50 sm:px-7 sm:py-3 sm:text-base"
        >
          {loading ? "Conferindo…" : "Conferir"}
        </button>
      </form>

      <p className="mt-4 text-sm text-violet-200/70">
        Disque <strong className="font-mono text-violet-100">*#06#</strong> no aparelho para ver
        o IMEI na tela. Dual SIM tem dois — confira os dois. O número digitado{" "}
        <strong className="text-violet-100">não fica armazenado</strong>.
      </p>

      {error && (
        <p
          role="alert"
          className="mt-5 rounded-3xl border border-red-300/30 bg-red-500/10 px-5 py-4 text-left text-sm font-semibold text-red-100"
        >
          {error}
        </p>
      )}

      {result && (
        <div
          role="status"
          className="mt-5 rounded-3xl border border-white/15 bg-white/[0.07] px-5 py-5 text-left shadow-[0_24px_60px_-24px_rgba(0,0,0,0.7)] backdrop-blur sm:px-6"
        >
          <p className="flex flex-wrap items-center gap-2.5 font-bold text-white">
            <span
              aria-hidden="true"
              className={`flex h-7 w-7 items-center justify-center rounded-full text-sm ${
                result.valid ? "bg-emerald-400 text-emerald-950" : "bg-amber-300 text-amber-950"
              }`}
            >
              {result.valid ? "✓" : "!"}
            </span>
            {result.valid ? "IMEI válido" : "IMEI inválido"}
            <span className="font-mono text-sm font-semibold text-violet-200/80">
              {result.masked}
            </span>
          </p>
          <p className="mt-2 text-sm leading-relaxed text-violet-100/90">{result.message}</p>
          {result.valid && (
            <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
              <a
                className="flex-1 rounded-full bg-white px-5 py-3 text-center text-sm font-bold text-[#241547] transition hover:bg-violet-100"
                href={result.officialLinks.anatel}
                target="_blank"
                rel="noreferrer"
              >
                Consultar na Anatel — Celular Legal ↗
              </a>
              <a
                className="flex-1 rounded-full border border-white/35 px-5 py-3 text-center text-sm font-bold text-white transition hover:bg-white/10"
                href={result.officialLinks.celularSeguro}
                target="_blank"
                rel="noreferrer"
              >
                Consultar no Celular Seguro ↗
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
