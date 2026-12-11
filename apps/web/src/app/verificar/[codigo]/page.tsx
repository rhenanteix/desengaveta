// Página pública de verificação de certificado: confirma autenticidade
// sem expor dados pessoais.
"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { t } from "@/lib/i18n";

interface VerifyResult {
  valid: boolean;
  code?: string;
  lotCode?: string;
  deviceCount?: number;
  type?: string;
  issuedAt?: string;
}

export default function VerifyPage() {
  const params = useParams();
  const initial = typeof params.codigo === "string" ? params.codigo : "";
  const [code, setCode] = useState(initial);
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [loading, setLoading] = useState(false);

  async function runCheck(value: string) {
    const trimmed = value.trim();
    if (!trimmed) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/verify/${encodeURIComponent(trimmed)}`);
      setResult(await res.json());
    } catch {
      setResult({ valid: false });
    } finally {
      setLoading(false);
    }
  }

  // Quem abre /verificar/DG-XXXXXX (QR do certificado) vê o resultado
  // direto, sem precisar clicar — e o clique antes da hidratação, que
  // recarregaria a página sem verificar, também passa a funcionar.
  useEffect(() => {
    if (initial) void runCheck(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function check(e?: React.FormEvent) {
    e?.preventDefault();
    await runCheck(code);
  }

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6 px-4 py-10">
      <div>
        <h1 className="text-3xl font-bold">{t.verify.title}</h1>
        <p className="mt-2 text-stone-600 dark:text-stone-300">{t.verify.subtitle}</p>
      </div>
      <form onSubmit={check} className="card flex flex-col gap-4">
        <div>
          <label className="label" htmlFor="verify-code">{t.verify.code}</label>
          <input
            id="verify-code"
            className="input font-mono"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="DG-XXXXXX"
            autoComplete="off"
          />
        </div>
        <button type="submit" disabled={loading || !code.trim()} className="btn-primary self-start">
          {t.verify.check}
        </button>
      </form>
      {result && (
        <div className="card" role="status">
          {result.valid ? (
            <div className="flex flex-col gap-2">
              <p className="font-bold text-mint-dark">✓ {t.verify.valid}</p>
              <dl className="text-sm">
                <div className="flex justify-between"><dt>Código</dt><dd className="font-mono">{result.code}</dd></div>
                <div className="flex justify-between"><dt>{t.verify.lot}</dt><dd className="font-mono">{result.lotCode}</dd></div>
                <div className="flex justify-between"><dt>{t.verify.devicesCount}</dt><dd>{result.deviceCount}</dd></div>
                <div className="flex justify-between"><dt>{t.verify.type}</dt><dd>{result.type === "wipe" ? "Apagamento" : "Apagamento e destinação"}</dd></div>
                <div className="flex justify-between"><dt>{t.verify.issuedAt}</dt><dd>{result.issuedAt ? new Date(result.issuedAt).toLocaleDateString("pt-BR") : "—"}</dd></div>
              </dl>
            </div>
          ) : (
            <p className="font-semibold text-red-700">{t.verify.invalid}</p>
          )}
        </div>
      )}
    </div>
  );
}
