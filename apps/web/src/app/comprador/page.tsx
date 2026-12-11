// Portal do comprador (recondicionador, versão básica): lotes disponíveis
// e envio de lance. Sem pagamento automático.
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { t } from "@/lib/i18n";

interface AvailableLot {
  id: string;
  code: string;
  name: string;
  state: string;
  slug?: string;
  deviceCount: number;
  totalExpected: number;
  createdAt: string;
}

function brl(n: number): string {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function BuyerPage() {
  const router = useRouter();
  const [lots, setLots] = useState<AvailableLot[]>([]);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [messages, setMessages] = useState<Record<string, string>>({});
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const res = await fetch("/api/buyer/lots");
    if (res.status === 401) { router.push("/login"); return; }
    const data = await res.json();
    setLots(data.lots ?? []);
    setLoading(false);
  }, [router]);

  useEffect(() => { load(); }, [load]);

  async function bid(lotId: string) {
    const amount = Number(amounts[lotId]);
    if (!amount || amount <= 0) { setStatus("Informe um valor de lance válido."); return; }
    const res = await fetch("/api/buyer/bids", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lotId, amount, message: messages[lotId] }),
    });
    const data = await res.json();
    if (!res.ok) { setStatus(data?.error?.message ?? "erro"); return; }
    setStatus(`Lance de ${brl(amount)} enviado. A negociação segue por contato direto — sem pagamento automático.`);
    setAmounts((a) => ({ ...a, [lotId]: "" }));
  }

  if (loading) return <p className="mx-auto max-w-6xl px-4 py-10">{t.portals.loading}</p>;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10">
      <div>
        <h1 className="text-3xl font-bold">{t.portals.buyerTitle}</h1>
        <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">
          Lotes com proposta final disponível. O lance é apenas uma oferta —
          o pagamento e a entrega são combinados fora da plataforma nesta versão.
        </p>
      </div>
      {lots.length === 0 ? (
        <p className="card text-sm">{t.portals.noData}</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {lots.map((lot) => (
            <article key={lot.id} className="card flex flex-col gap-3">
              <h2 className="text-lg font-bold">{lot.code} — {lot.name}</h2>
              <p className="text-sm">Estado: {lot.state} · Aparelhos: {lot.deviceCount}</p>
              <p className="text-sm">Total esperado (pré-avaliação): <strong>{brl(lot.totalExpected)}</strong></p>
              {lot.slug && (
                <p className="text-sm">
                  <a className="font-semibold text-mint-dark underline" href={`/b2b/lotes/${lot.slug}`}>
                    Abrir book público do lote (resumo por grade + laudos)
                  </a>
                </p>
              )}
              <div>
                <label className="label" htmlFor={`bid-${lot.id}`}>Seu lance (R$)</label>
                <input
                  id={`bid-${lot.id}`}
                  type="number"
                  min={1}
                  className="input"
                  value={amounts[lot.id] ?? ""}
                  onChange={(e) => setAmounts((a) => ({ ...a, [lot.id]: e.target.value }))}
                />
              </div>
              <div>
                <label className="label" htmlFor={`msg-${lot.id}`}>Mensagem (opcional)</label>
                <input
                  id={`msg-${lot.id}`}
                  className="input"
                  value={messages[lot.id] ?? ""}
                  onChange={(e) => setMessages((m) => ({ ...m, [lot.id]: e.target.value }))}
                />
              </div>
              <button type="button" className="btn-primary self-start" onClick={() => bid(lot.id)}>
                Enviar lance
              </button>
            </article>
          ))}
        </div>
      )}
      {status && <p role="status" className="text-sm font-semibold">{status}</p>}
    </div>
  );
}
