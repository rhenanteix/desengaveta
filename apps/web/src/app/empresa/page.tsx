// Portal da empresa: criar lote, importar CSV, pré-avaliação,
// aceitar/recusar, acompanhar estados e decidir a proposta final.
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import LotTable, { lotStateLabel, type LotRow } from "@/components/LotTable";
import { t } from "@/lib/i18n";

interface Device {
  id: string;
  imei: string;
  brand: string;
  model: string;
  storageGb: number;
  declaredGrade?: string;
  inspectedGrade?: string;
  mdmStatus: string;
  state: string;
  prequote?: { min: number; expected: number; max: number } | null;
  finalPrice?: number;
  decision?: string;
  imeiMismatch?: boolean;
}

interface LotDetail {
  id: string;
  code: string;
  name: string;
  state: string;
  partnerOrgId?: string;
  collection?: { scheduledAt?: string; seal?: string };
  devices: Device[];
  proposal?: {
    items: {
      deviceId: string;
      label: string;
      declaredGrade?: string;
      inspectedGrade?: string;
      preAccepted?: number;
      finalPrice: number;
      locked: boolean;
      reason: string;
      diffs: { criterion: string; declared: string; inspected: string }[];
      decision?: string;
    }[];
  } | null;
  settlement?: { estimatedTotal: number; finalTotal: number; platformFee: number; netAmount: number; paymentRef?: string } | null;
  prequote?: { totalMin: number; totalExpected: number; totalMax: number; alerts: { deviceId: string; message: string }[] } | null;
}

function brl(n: number): string {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function CompanyPage() {
  const router = useRouter();
  const [lots, setLots] = useState<LotRow[]>([]);
  const [selected, setSelected] = useState<LotDetail | null>(null);
  const [lotName, setLotName] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);

  const loadLots = useCallback(async () => {
    const res = await fetch("/api/lots");
    if (res.status === 401) { router.push("/login"); return; }
    const data = await res.json();
    setLots(data.lots ?? []);
    setLoading(false);
  }, [router]);

  const loadLot = useCallback(async (id: string) => {
    const res = await fetch(`/api/lots/${id}`);
    if (!res.ok) { setStatus("Não foi possível carregar o lote."); return; }
    setSelected(await res.json());
  }, []);

  useEffect(() => { loadLots(); }, [loadLots]);

  async function call(url: string, method: string, body?: unknown) {
    setStatus("");
    try {
      const res = await fetch(url, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "erro");
      return data;
    } catch (e) {
      setStatus(e instanceof Error ? e.message : t.forms.error);
      return null;
    }
  }

  async function createLot(e: React.FormEvent) {
    e.preventDefault();
    const data = await call("/api/lots", "POST", { name: lotName });
    if (data) { setLotName(""); await loadLots(); setStatus("Lote criado."); }
  }

  async function uploadCsv(lotId: string, file: File) {
    const form = new FormData();
    form.append("file", file);
    setStatus("");
    const res = await fetch(`/api/lots/${lotId}/import`, { method: "POST", body: form });
    const data = await res.json();
    if (!res.ok) { setStatus(data?.error?.message ?? "erro"); return; }
    setStatus(
      `Importados ${data.imported} aparelhos.` +
      (data.errors?.length ? ` ${data.errors.length} aviso(s)/erro(s) — veja o relatório.` : ""),
    );
    await loadLot(lotId);
    await loadLots();
  }

  async function act(url: string, body?: unknown) {
    const data = await call(url, "POST", body ?? {});
    if (data) {
      if (data.lot) await loadLot(data.lot.id);
      else if (selected) await loadLot(selected.id);
      await loadLots();
      setStatus("Ação registrada.");
    }
  }

  if (loading) return <p className="mx-auto max-w-6xl px-4 py-10">{t.portals.loading}</p>;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10">
      <div>
        <h1 className="text-3xl font-bold">{t.portals.companyTitle}</h1>
        <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">{t.portals.mdmWarning}</p>
      </div>

      <form onSubmit={createLot} className="card flex flex-wrap items-end gap-3">
        <div className="min-w-[220px] flex-1">
          <label className="label" htmlFor="lot-name">{t.portals.createLot} — {t.portals.lotName}</label>
          <input id="lot-name" className="input" value={lotName} onChange={(e) => setLotName(e.target.value)} required placeholder="Ex.: Frota de vendas — troca 2026" />
        </div>
        <button type="submit" className="btn-primary">{t.portals.createLot}</button>
      </form>

      {status && <p role="status" className="text-sm font-semibold">{status}</p>}

      <div className="card">
        <h2 className="text-lg font-bold">Meus lotes</h2>
        <div className="mt-4">
          <LotTable lots={lots} onSelect={(lot) => loadLot(lot.id)} />
        </div>
      </div>

      {selected && (
        <div className="card flex flex-col gap-5">
          <div>
            <h2 className="text-xl font-bold">{selected.code} — {selected.name}</h2>
            <p className="text-sm">Estado: <span className="badge">{lotStateLabel(selected.state)}</span></p>
          </div>

          {/* Importação */}
          {selected.state === "DRAFT" && (
            <div className="flex flex-col gap-3 rounded-2xl border border-stone-200 p-4 dark:border-stone-700">
              <h3 className="font-bold">{t.portals.importCsv}</h3>
              <a href="/lote-modelo.csv" download className="text-sm font-semibold text-mint-dark underline">
                {t.portals.downloadTemplate}
              </a>
              <input
                type="file"
                accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                aria-label="Planilha (CSV ou XLSX) do lote"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void uploadCsv(selected.id, f);
                  e.target.value = "";
                }}
              />
              <p className="text-xs text-stone-500 dark:text-stone-400">
                CSV ou XLSX com colunas modelo, capacidade, imei e observacao (marca e demais
                colunas do modelo são aceitas; IMEI validado por Luhn).
              </p>
              <button type="button" className="btn-primary self-start" onClick={() => act(`/api/lots/${selected.id}/submit`)}>
                Enviar lote para pré-avaliação
              </button>
            </div>
          )}

          {/* Aparelhos */}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b">
                  <th scope="col" className="py-2 pr-3">Aparelho</th>
                  <th scope="col" className="py-2 pr-3">IMEI</th>
                  <th scope="col" className="py-2 pr-3">Grade decl.</th>
                  <th scope="col" className="py-2 pr-3">MDM</th>
                  <th scope="col" className="py-2 pr-3">Estado</th>
                  <th scope="col" className="py-2 pr-3">Pré-avaliação</th>
                </tr>
              </thead>
              <tbody>
                {selected.devices.map((d) => (
                  <tr key={d.id} className="border-b border-stone-100 dark:border-stone-800">
                    <td className="py-2 pr-3">{d.brand} {d.model} {d.storageGb}GB</td>
                    <td className="py-2 pr-3 font-mono text-xs">{d.imei}{d.imeiMismatch ? " ⚠ divergente" : ""}</td>
                    <td className="py-2 pr-3">{d.declaredGrade ?? "—"}</td>
                    <td className="py-2 pr-3">{d.mdmStatus}</td>
                    <td className="py-2 pr-3">{d.state}</td>
                    <td className="py-2 pr-3">{d.prequote ? `${brl(d.prequote.min)} – ${brl(d.prequote.max)}` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pré-avaliação */}
          {selected.state === "SUBMITTED" && (
            <button type="button" className="btn-primary self-start" onClick={() => act(`/api/lots/${selected.id}/prequote`)}>
              {t.portals.prequote}
            </button>
          )}
          {selected.prequote && (
            <div className="rounded-2xl bg-mint-soft p-4 text-sm dark:bg-mint-dark/20">
              <p>Total estimado: <strong>{brl(selected.prequote.totalMin)} – {brl(selected.prequote.totalMax)}</strong> (esperado {brl(selected.prequote.totalExpected)})</p>
              {selected.prequote.alerts.map((a, i) => <p key={i} className="mt-1 text-honey-dark">⚠ {a.message}</p>)}
            </div>
          )}
          {selected.state === "PREQUOTED" && (
            <div className="flex gap-3">
              <button type="button" className="btn-primary" onClick={() => act(`/api/lots/${selected.id}/accept-prequote`, { accept: true })}>
                {t.portals.acceptPrequote}
              </button>
              <button type="button" className="btn-outline" onClick={() => act(`/api/lots/${selected.id}/accept-prequote`, { accept: false })}>
                {t.portals.rejectPrequote}
              </button>
            </div>
          )}

          {/* Proposta final */}
          {selected.proposal && (
            <div className="flex flex-col gap-3">
              <h3 className="font-bold">{t.portals.finalProposal}</h3>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead>
                    <tr className="border-b">
                      <th scope="col" className="py-2 pr-3">Aparelho</th>
                      <th scope="col" className="py-2 pr-3">Declarado</th>
                      <th scope="col" className="py-2 pr-3">Constatado</th>
                      <th scope="col" className="py-2 pr-3">Pré-aceito</th>
                      <th scope="col" className="py-2 pr-3">Final</th>
                      <th scope="col" className="py-2 pr-3">Preço travado?</th>
                      <th scope="col" className="py-2 pr-3">Decisão</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.proposal.items.map((item) => (
                      <tr key={item.deviceId} className="border-b border-stone-100 dark:border-stone-800">
                        <td className="py-2 pr-3">{item.label}</td>
                        <td className="py-2 pr-3">{item.declaredGrade ?? "—"}</td>
                        <td className="py-2 pr-3">{item.inspectedGrade ?? "—"}</td>
                        <td className="py-2 pr-3">{item.preAccepted !== undefined ? brl(item.preAccepted) : "—"}</td>
                        <td className="py-2 pr-3 font-semibold">{brl(item.finalPrice)}</td>
                        <td className="py-2 pr-3">{item.locked ? "Sim — travado" : "Não — ajustado"}</td>
                        <td className="py-2 pr-3">
                          {item.decision ? (
                            item.decision === "accepted" ? "Aceito" : "Recusado (devolução)"
                          ) : (
                            <span className="flex gap-2">
                              <button type="button" className="font-semibold text-mint-dark underline" onClick={() => act(`/api/lots/${selected.id}/decide`, { deviceId: item.deviceId, accept: true })}>{t.portals.accept}</button>
                              <button type="button" className="font-semibold text-red-700 underline" onClick={() => act(`/api/lots/${selected.id}/decide`, { deviceId: item.deviceId, accept: false })}>{t.portals.reject}</button>
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {selected.proposal.items.map((i) => i.reason).filter(Boolean).slice(0, 3).map((r, idx) => (
                <p key={idx} className="text-xs text-stone-500 dark:text-stone-400">{r}</p>
              ))}
              <button type="button" className="btn-primary self-start" onClick={() => act(`/api/lots/${selected.id}/decide`, { accept: true })}>
                {t.portals.decideAll}
              </button>
            </div>
          )}

          {/* Acerto e certificado */}
          {selected.settlement && (
            <div className="rounded-2xl bg-mint-soft p-4 text-sm dark:bg-mint-dark/20">
              <p>Acerto: estimado {brl(selected.settlement.estimatedTotal)} → final {brl(selected.settlement.finalTotal)} · comissão {brl(selected.settlement.platformFee)} · líquido {brl(selected.settlement.netAmount)}</p>
              {selected.settlement.paymentRef && <p>Pagamento: {selected.settlement.paymentRef}</p>}
            </div>
          )}
          {["ACCEPTED", "PARTIALLY_ACCEPTED", "SETTLED"].includes(selected.state) && (
            <div className="flex flex-wrap gap-3">
              <a className="btn-outline" href={`/api/lots/${selected.id}/certificate`} target="_blank" rel="noreferrer">
                {t.portals.downloadCertificate}
              </a>
              <button type="button" className="btn-outline" onClick={() => act(`/api/lots/${selected.id}/settle`, { paymentRef: `manual-${new Date().toISOString().slice(0, 10)}` })}>
                {t.portals.settle} (registro manual)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
