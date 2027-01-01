// Validador público de IMEI: confere formato/dígito verificador via API
// (que não armazena o número) e leva aos canais oficiais para a consulta
// de restrição — essa só existe nos sites do governo, sem API pública.
"use client";

import { useState } from "react";

interface ValidationResult {
  valid: boolean;
  masked: string;
  message: string;
  officialLinks: { anatel: string; celularSeguro: string };
  tutorial: string;
}

export default function ImeiValidator({
  officialLinks,
}: {
  officialLinks: { anatel: string; celularSeguro: string };
}) {
  const [imei, setImei] = useState("");
  const [result, setResult] = useState<ValidationResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function validate() {
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const res = await fetch("/api/imei/validar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imei }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "Não foi possível validar.");
      setResult(data as ValidationResult);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível validar.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card">
      <h2 className="text-lg font-bold">Valide o formato e consulte você mesmo</h2>
      <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
        Disque <strong className="font-mono">*#06#</strong> no aparelho para ver o IMEI na
        tela. Em dual SIM, são dois IMEIs — consulte os dois. O número digitado aqui{" "}
        <strong>não fica armazenado</strong>.
      </p>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <input
          className="input font-mono"
          inputMode="numeric"
          placeholder="IMEI — 15 dígitos"
          value={imei}
          onChange={(e) => setImei(e.target.value)}
          aria-label="IMEI para validar"
          maxLength={25}
        />
        <button
          type="button"
          className="btn-primary shrink-0"
          onClick={() => void validate()}
          disabled={loading || imei.replace(/\D/g, "").length === 0}
        >
          {loading ? "Validando…" : "Validar IMEI"}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm font-semibold text-red-700">
          {error}
        </p>
      )}
      {result && (
        <div role="status" className="mt-4 rounded-2xl bg-stone-50 p-4 text-sm dark:bg-stone-800">
          <p className="font-semibold">
            {result.valid ? "Formato válido" : "Formato inválido"} ·{" "}
            <span className="font-mono">{result.masked}</span>
          </p>
          <p className="mt-1">{result.message}</p>
          <p className="mt-2 text-stone-600 dark:text-stone-300">{result.tutorial}</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <a
              className="btn-outline px-4 py-2 text-sm"
              href={result.officialLinks.anatel}
              target="_blank"
              rel="noreferrer"
            >
              Consultar na Anatel (Celular Legal)
            </a>
            <a
              className="btn-outline px-4 py-2 text-sm"
              href={result.officialLinks.celularSeguro}
              target="_blank"
              rel="noreferrer"
            >
              Consultar no Celular Seguro (gov.br)
            </a>
          </div>
        </div>
      )}
      {!result && (
        <div className="mt-4 flex flex-wrap gap-3 text-sm">
          <a
            className="font-semibold text-mint-dark underline"
            href={officialLinks.anatel}
            target="_blank"
            rel="noreferrer"
          >
            Anatel — Celular Legal
          </a>
          <a
            className="font-semibold text-mint-dark underline"
            href={officialLinks.celularSeguro}
            target="_blank"
            rel="noreferrer"
          >
            Celular Seguro / BNCR (login gov.br)
          </a>
        </div>
      )}
    </div>
  );
}
