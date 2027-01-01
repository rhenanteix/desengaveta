// Painel de procedência do parceiro/admin (confiança radical): registra
// consultas oficiais feitas manualmente nos canais do governo, IMEI 2,
// nota fiscal, reparos, mostra o checklist do selo com o que falta e
// emite o passaporte digital quando estiver completo.
"use client";

import { useCallback, useEffect, useState } from "react";
import type { InspectionDevice } from "@/components/InspectionForm";

interface ChecklistItem {
  key: string;
  label: string;
  ok: boolean;
  detail: string;
}
interface ProvenanceState {
  device: {
    imei: string;
    imei2: string | null;
    invoiceNumber: string | null;
    invoiceAbsentDeclared: boolean;
    passport: { status: string; code?: string; synthetic?: boolean };
  };
  checklist: { complete: boolean; items: ChecklistItem[]; missing: string[] };
  checks: {
    id: string;
    imei: string;
    source: string;
    status: string;
    checkedAt: string;
    checkedByLabel: string;
    synthetic?: boolean;
  }[];
  repairs: { id: string; description: string; performedAt: string }[];
}

const SOURCE_LABEL: Record<string, string> = {
  anatel: "Anatel — Celular Legal",
  "celular-seguro": "Celular Seguro / BNCR",
};
const STATUS_LABEL: Record<string, string> = {
  "sem-restricao": "Sem restrição na data da consulta",
  "com-restricao": "Com restrição",
  inconclusivo: "Inconclusivo",
};

export default function ProvenancePanel({ device }: { device: InspectionDevice }) {
  const [state, setState] = useState<ProvenanceState | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  // Formulário de consulta
  const [checkImei, setCheckImei] = useState(device.imei);
  const [source, setSource] = useState("anatel");
  const [checkStatus, setCheckStatus] = useState("sem-restricao");
  const [evidenceUrl, setEvidenceUrl] = useState("");
  // Detalhes
  const [imei2, setImei2] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [invoiceAbsent, setInvoiceAbsent] = useState(false);
  // Reparo
  const [repair, setRepair] = useState("");
  const [repairOriginal, setRepairOriginal] = useState(true);

  const base = `/api/lots/${device.lotId}/devices/${device.id}/provenance`;

  const load = useCallback(async () => {
    const res = await fetch(base);
    if (!res.ok) {
      setStatus("Não foi possível carregar a procedência deste aparelho.");
      return;
    }
    const data = (await res.json()) as ProvenanceState;
    setState(data);
    setImei2(data.device.imei2 ?? "");
    setInvoiceNumber(data.device.invoiceNumber ?? "");
    setInvoiceAbsent(data.device.invoiceAbsentDeclared);
  }, [base]);

  useEffect(() => {
    setCheckImei(device.imei);
    void load();
  }, [device.id, device.imei, load]);

  async function post(path: string, payload: unknown, success: string) {
    setBusy(true);
    setStatus("");
    try {
      const res = await fetch(`${base}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const missing = data?.error?.details?.missing as string[] | undefined;
        throw new Error(
          missing?.length
            ? `Falta: ${missing.join("; ")}`
            : (data?.error?.message ?? "Não foi possível salvar."),
        );
      }
      setStatus(success);
      await load();
      return data;
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Não foi possível salvar.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  if (!state) {
    return (
      <section className="card" aria-label="Procedência do aparelho">
        <h3 className="text-lg font-bold">Procedência verificável</h3>
        <p className="mt-1 text-sm">{status || "Carregando…"}</p>
      </section>
    );
  }

  const passport = state.device.passport;

  return (
    <section className="card flex flex-col gap-5" aria-label="Procedência do aparelho">
      <div>
        <h3 className="text-lg font-bold">Procedência verificável — selo e passaporte</h3>
        <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
          A consulta oficial é manual (Anatel tem captcha; Celular Seguro exige gov.br).
          Consulte nos canais oficiais e registre aqui fonte, resultado e evidência. Em
          dual SIM, os dois IMEIs precisam das duas consultas.
        </p>
        <p className="mt-2 text-sm font-semibold">
          Passaporte:{" "}
          {passport.status === "emitido" ? (
            <>
              emitido{passport.synthetic ? " (demonstração)" : ""} —{" "}
              <a className="text-mint-dark underline" href={`/passaporte/${passport.code}`}>
                /passaporte/{passport.code}
              </a>
            </>
          ) : passport.status === "revogado" ? (
            "revogado (restrição registrada)"
          ) : (
            "ainda não emitido"
          )}
        </p>
      </div>

      <div>
        <h4 className="font-bold">Checklist do selo</h4>
        <ul className="mt-2 flex flex-col gap-1.5 text-sm">
          {state.checklist.items.map((item) => (
            <li key={item.key} className="flex gap-2">
              <span aria-hidden="true">{item.ok ? "✓" : "○"}</span>
              <span>
                <strong>{item.label}</strong> — {item.detail}
              </span>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="btn-primary mt-4"
          disabled={busy || !state.checklist.complete}
          title={
            state.checklist.complete
              ? undefined
              : "Complete o checklist para emitir o passaporte."
          }
          onClick={() => void post("/passport", {}, "Passaporte emitido.")}
        >
          Emitir passaporte digital
        </button>
        {!state.checklist.complete && (
          <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">
            Faltam {state.checklist.missing.length} item(ns) para o selo.
          </p>
        )}
      </div>

      <form
        className="flex flex-col gap-3 border-t border-stone-200 pt-4 dark:border-stone-700"
        onSubmit={(e) => {
          e.preventDefault();
          void post(
            "/checks",
            {
              imei: checkImei,
              source,
              status: checkStatus,
              evidenceUrl: evidenceUrl.trim() || undefined,
            },
            "Consulta registrada.",
          );
        }}
      >
        <h4 className="font-bold">Registrar consulta oficial</h4>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="prov-check-imei">IMEI consultado</label>
            <select
              id="prov-check-imei"
              className="input font-mono"
              value={checkImei}
              onChange={(e) => setCheckImei(e.target.value)}
            >
              <option value={state.device.imei}>{state.device.imei}</option>
              {state.device.imei2 && (
                <option value={state.device.imei2}>{state.device.imei2} (IMEI 2)</option>
              )}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="prov-check-source">Fonte oficial</label>
            <select
              id="prov-check-source"
              className="input"
              value={source}
              onChange={(e) => setSource(e.target.value)}
            >
              <option value="anatel">Anatel — Celular Legal</option>
              <option value="celular-seguro">Celular Seguro / BNCR (gov.br)</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="prov-check-status">Resultado</label>
            <select
              id="prov-check-status"
              className="input"
              value={checkStatus}
              onChange={(e) => setCheckStatus(e.target.value)}
            >
              <option value="sem-restricao">Sem restrição</option>
              <option value="com-restricao">Com restrição</option>
              <option value="inconclusivo">Inconclusivo</option>
            </select>
          </div>
        </div>
        <input
          className="input"
          type="url"
          placeholder="URL do print da consulta (opcional, sem dados pessoais)"
          value={evidenceUrl}
          onChange={(e) => setEvidenceUrl(e.target.value)}
          aria-label="URL da evidência da consulta"
        />
        <button type="submit" className="btn-outline self-start" disabled={busy}>
          Registrar consulta
        </button>
        {state.checks.length > 0 && (
          <ul className="text-sm text-stone-600 dark:text-stone-300">
            {state.checks.map((c) => (
              <li key={c.id}>
                {SOURCE_LABEL[c.source] ?? c.source} · IMEI {c.imei} ·{" "}
                {STATUS_LABEL[c.status] ?? c.status} ·{" "}
                {new Date(c.checkedAt).toLocaleString("pt-BR")} · {c.checkedByLabel}
                {c.synthetic ? " [demonstração]" : ""}
              </li>
            ))}
          </ul>
        )}
      </form>

      <form
        className="flex flex-col gap-3 border-t border-stone-200 pt-4 dark:border-stone-700"
        onSubmit={(e) => {
          e.preventDefault();
          void post(
            "/details",
            {
              imei2: imei2.trim() || null,
              invoiceNumber: invoiceAbsent ? null : invoiceNumber.trim() || null,
              invoiceAbsentDeclared: invoiceAbsent,
            },
            "Detalhes de procedência salvos.",
          );
        }}
      >
        <h4 className="font-bold">IMEI 2 e nota fiscal de entrada</h4>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="prov-imei2">IMEI 2 (dual SIM, se houver)</label>
            <input
              id="prov-imei2"
              className="input font-mono"
              inputMode="numeric"
              placeholder="15 dígitos — disque *#06#"
              value={imei2}
              onChange={(e) => setImei2(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="prov-invoice">Nota fiscal de entrada (nº)</label>
            <input
              id="prov-invoice"
              className="input"
              placeholder="Número da nota, quando existir"
              value={invoiceNumber}
              disabled={invoiceAbsent}
              onChange={(e) => setInvoiceNumber(e.target.value)}
            />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={invoiceAbsent}
            onChange={(e) => setInvoiceAbsent(e.target.checked)}
            className="h-4 w-4 accent-[#2F7D63]"
          />
          Ausência de nota fiscal declarada por quem entregou o aparelho
        </label>
        <button type="submit" className="btn-outline self-start" disabled={busy}>
          Salvar detalhes
        </button>
      </form>

      <form
        className="flex flex-col gap-3 border-t border-stone-200 pt-4 dark:border-stone-700"
        onSubmit={(e) => {
          e.preventDefault();
          void post(
            "/repairs",
            { description: repair, originalPart: repairOriginal },
            "Reparo registrado.",
          ).then(() => setRepair(""));
        }}
      >
        <h4 className="font-bold">Registrar reparo</h4>
        <input
          className="input"
          placeholder="Ex.: troca de tela por peça original"
          value={repair}
          onChange={(e) => setRepair(e.target.value)}
          aria-label="Descrição do reparo"
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={repairOriginal}
            onChange={(e) => setRepairOriginal(e.target.checked)}
            className="h-4 w-4 accent-[#2F7D63]"
          />
          Peça original do fabricante
        </label>
        <button type="submit" className="btn-outline self-start" disabled={busy || !repair.trim()}>
          Registrar reparo
        </button>
        {state.repairs.length > 0 && (
          <ul className="text-sm text-stone-600 dark:text-stone-300">
            {state.repairs.map((r) => (
              <li key={r.id}>
                {new Date(r.performedAt).toLocaleDateString("pt-BR")} — {r.description}
              </li>
            ))}
          </ul>
        )}
      </form>

      {status && (
        <p role="status" className="text-sm font-semibold">
          {status}
        </p>
      )}
    </section>
  );
}
