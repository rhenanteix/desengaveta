// Proposta fechada do comprador B2B para o lote inteiro (M4). Reusa
// POST /api/buyer/bids (fluxo Bid existente); sem login de comprador,
// orienta o cadastro/entrar em vez de falhar em silêncio.
"use client";

import { useState } from "react";

function brl(n: number): string {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function LotOfferForm({ lotId }: { lotId: string }) {
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);
  const [needsLogin, setNeedsLogin] = useState(false);

  async function submit() {
    const value = Number(amount);
    if (!value || value <= 0) {
      setStatus("Informe um valor de proposta válido.");
      return;
    }
    setSending(true);
    setStatus("");
    try {
      const res = await fetch("/api/buyer/bids", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lotId, amount: value, message: message || undefined }),
      });
      const data = await res.json().catch(() => null);
      if (res.status === 401) {
        setNeedsLogin(true);
        setStatus("Entre com a sua conta de comprador B2B para enviar a proposta.");
        return;
      }
      if (!res.ok) throw new Error(data?.error?.message ?? "erro");
      setStatus(
        `Proposta de ${brl(value)} enviada para o lote inteiro. A negociação segue por contato direto — sem pagamento automático nesta versão.`,
      );
      setAmount("");
      setMessage("");
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Não foi possível enviar a proposta.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div>
        <label className="label" htmlFor="offer-amount">Sua proposta fechada (R$) — lote inteiro</label>
        <input
          id="offer-amount"
          className="input"
          type="number"
          min={1}
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Ex.: 85000"
        />
      </div>
      <div>
        <label className="label" htmlFor="offer-message">Mensagem (opcional)</label>
        <input
          id="offer-message"
          className="input"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Condições, prazo de retirada…"
        />
      </div>
      <button type="button" className="btn-primary self-start" disabled={sending} onClick={() => void submit()}>
        {sending ? "Enviando…" : "Enviar proposta para o lote"}
      </button>
      {needsLogin && (
        <p className="text-sm">
          <a className="font-semibold text-mint-dark underline" href="/login">Entrar como comprador</a>
        </p>
      )}
      {status && <p role="status" className="text-sm font-semibold">{status}</p>}
    </div>
  );
}
