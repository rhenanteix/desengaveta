// Administração da plataforma: organizações, leads (+ export CSV),
// métricas de calibração, operação de lotes e retenção de dados.
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import LotTable, { lotStateLabel, type LotRow } from "@/components/LotTable";
import { t } from "@/lib/i18n";

interface Lead {
  id: string;
  kind: string;
  name?: string;
  company?: string;
  email: string;
  phone?: string;
  createdAt: string;
}

interface Metrics {
  divergence: { totalCompared: number; mismatches: number; mismatchRate: number | null; avgGradeDelta: number | null };
  acceptanceRate: number | null;
  avgHoursPerStage: Record<string, number | null>;
  inspectionCostPerDevice: number | null;
  totals: { lots: number; devices: number; leads: number; certificates: number };
}

type Tab = "leads" | "orgs" | "metrics" | "lots" | "retention";

export default function AdminPage() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("leads");
  const [leads, setLeads] = useState<Lead[]>([]);
  const [orgs, setOrgs] = useState<{ id: string; name: string; type: string; email: string }[]>([]);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [lots, setLots] = useState<LotRow[]>([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [orgName, setOrgName] = useState("");
  const [orgType, setOrgType] = useState("company");
  const [orgEmail, setOrgEmail] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteOrg, setInviteOrg] = useState("");
  const [inviteRole, setInviteRole] = useState("company");
  const [selectedLot, setSelectedLot] = useState("");
  const [seal, setSeal] = useState("");
  const [paymentRef, setPaymentRef] = useState("");
  const [partnerOrgId, setPartnerOrgId] = useState("");

  const loadAll = useCallback(async () => {
    const me = await fetch("/api/auth/me");
    if (me.status === 401) { router.push("/login"); return; }
    const [leadsRes, orgsRes, metricsRes, lotsRes] = await Promise.all([
      fetch("/api/admin/leads"),
      fetch("/api/admin/orgs"),
      fetch("/api/admin/metrics"),
      fetch("/api/lots"),
    ]);
    if (leadsRes.ok) setLeads((await leadsRes.json()).leads ?? []);
    if (orgsRes.ok) setOrgs((await orgsRes.json()).orgs ?? []);
    if (metricsRes.ok) setMetrics((await metricsRes.json()).metrics ?? null);
    if (lotsRes.ok) setLots((await lotsRes.json()).lots ?? []);
    setLoading(false);
  }, [router]);

  useEffect(() => { loadAll(); }, [loadAll]);

  async function call(url: string, method: string, body?: unknown) {
    setStatus("");
    const res = await fetch(url, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setStatus(data?.error?.message ?? "erro"); return null; }
    await loadAll();
    return data;
  }

  async function createOrg(e: React.FormEvent) {
    e.preventDefault();
    const data = await call("/api/admin/orgs", "POST", { name: orgName, type: orgType, email: orgEmail });
    if (data) { setStatus("Organização criada."); setOrgName(""); setOrgEmail(""); }
  }

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    const data = await call("/api/admin/invite", "POST", { orgId: inviteOrg, email: inviteEmail, role: inviteRole, name: inviteEmail });
    if (data) { setStatus(`Convite registrado para ${inviteEmail}. Em dev, o acesso é pelo link mágico na página de login.`); setInviteEmail(""); }
  }

  async function lotAction(path: string, body?: unknown) {
    if (!selectedLot) { setStatus("Selecione um lote."); return; }
    const data = await call(`/api/lots/${selectedLot}/${path}`, "POST", body ?? {});
    if (data) setStatus("Ação registrada.");
  }

  // Recebimento com conferência de IMEI: lê os aparelhos do lote e
  // confere cada um com o IMEI informado na importação. Divergências
  // viram pendência no servidor (cadeia de custódia).
  async function receiveLot() {
    if (!selectedLot) { setStatus("Selecione um lote."); return; }
    setStatus("");
    const res = await fetch(`/api/lots/${selectedLot}`);
    if (!res.ok) { setStatus("Não foi possível carregar o lote."); return; }
    const lot = await res.json();
    const items = (lot.devices ?? []).map((d: { id: string; imei: string }) => ({
      deviceId: d.id,
      imeiRead: d.imei,
    }));
    if (items.length === 0) { setStatus("O lote não tem aparelhos."); return; }
    const data = await call(`/api/lots/${selectedLot}/receive`, "POST", { items });
    if (data) setStatus("Recebimento registrado.");
  }

  if (loading) return <p className="mx-auto max-w-6xl px-4 py-10">{t.portals.loading}</p>;

  const tabs: { id: Tab; label: string }[] = [
    { id: "leads", label: t.portals.leads },
    { id: "orgs", label: t.portals.orgs },
    { id: "metrics", label: t.portals.metrics },
    { id: "lots", label: "Lotes e operação" },
    { id: "retention", label: t.portals.retention },
  ];

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10">
      <h1 className="text-3xl font-bold">{t.portals.adminTitle}</h1>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Seções da administração">
        {tabs.map((tabItem) => (
          <button
            key={tabItem.id}
            role="tab"
            aria-selected={tab === tabItem.id}
            onClick={() => setTab(tabItem.id)}
            className={`rounded-2xl border px-4 py-2 text-sm font-semibold ${tab === tabItem.id ? "border-mint-dark bg-mint-soft text-mint-dark" : "border-stone-300 dark:border-stone-600"}`}
          >
            {tabItem.label}
          </button>
        ))}
      </div>

      {tab === "leads" && (
        <div className="card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Leads ({leads.length})</h2>
            <a href="/api/admin/leads?format=csv" className="btn-outline px-4 py-2 text-sm">{t.misc.exportCsv}</a>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b">
                  <th scope="col" className="py-2 pr-3">Tipo</th>
                  <th scope="col" className="py-2 pr-3">Nome / Empresa</th>
                  <th scope="col" className="py-2 pr-3">E-mail</th>
                  <th scope="col" className="py-2 pr-3">Telefone</th>
                  <th scope="col" className="py-2 pr-3">Data</th>
                  <th scope="col" className="py-2"><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {leads.map((lead) => (
                  <tr key={lead.id} className="border-b border-stone-100 dark:border-stone-800">
                    <td className="py-2 pr-3">{lead.kind}</td>
                    <td className="py-2 pr-3">{lead.company ?? lead.name ?? "—"}</td>
                    <td className="py-2 pr-3">{lead.email}</td>
                    <td className="py-2 pr-3">{lead.phone ?? "—"}</td>
                    <td className="py-2 pr-3">{new Date(lead.createdAt).toLocaleDateString("pt-BR")}</td>
                    <td className="py-2">
                      <button
                        type="button"
                        className="font-semibold text-red-700 underline"
                        onClick={async () => {
                          const res = await fetch(`/api/leads/${lead.id}`, { method: "DELETE" });
                          if (res.ok) { setStatus("Lead excluído."); void loadAll(); }
                        }}
                      >
                        {t.misc.delete}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "orgs" && (
        <div className="grid gap-6 md:grid-cols-2">
          <form onSubmit={createOrg} className="card flex flex-col gap-3">
            <h2 className="text-lg font-bold">Criar organização</h2>
            <input className="input" placeholder="Nome" value={orgName} onChange={(e) => setOrgName(e.target.value)} required />
            <select className="input" value={orgType} onChange={(e) => setOrgType(e.target.value)}>
              <option value="company">Empresa vendedora</option>
              <option value="partner">Parceiro técnico</option>
              <option value="buyer">Comprador (recondicionador)</option>
              <option value="platform">Plataforma</option>
            </select>
            <input className="input" type="email" placeholder="E-mail" value={orgEmail} onChange={(e) => setOrgEmail(e.target.value)} required />
            <button type="submit" className="btn-primary self-start">Criar</button>
          </form>
          <form onSubmit={invite} className="card flex flex-col gap-3">
            <h2 className="text-lg font-bold">Convidar usuário por e-mail</h2>
            <select className="input" value={inviteOrg} onChange={(e) => setInviteOrg(e.target.value)} required>
              <option value="">Selecione a organização…</option>
              {orgs.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.type})</option>)}
            </select>
            <input className="input" type="email" placeholder="E-mail do convidado" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} required />
            <select className="input" value={inviteRole} onChange={(e) => setInviteRole(e.target.value)}>
              <option value="company">Empresa</option>
              <option value="partner">Parceiro</option>
              <option value="buyer">Comprador</option>
              <option value="admin">Admin</option>
            </select>
            <button type="submit" className="btn-primary self-start">Convidar</button>
          </form>
          <div className="card md:col-span-2">
            <h2 className="text-lg font-bold">Organizações</h2>
            <ul className="mt-3 flex flex-col gap-2 text-sm">
              {orgs.map((o) => (
                <li key={o.id} className="flex justify-between gap-3 border-b border-stone-100 pb-2 dark:border-stone-800">
                  <span><strong>{o.name}</strong> ({o.type})</span>
                  <span>{o.email}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {tab === "metrics" && metrics && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="card">
            <h2 className="text-lg font-bold">Calibração declarado × constatado</h2>
            <dl className="mt-3 flex flex-col gap-2 text-sm">
              <div className="flex justify-between"><dt>Aparelhos comparados</dt><dd>{metrics.divergence.totalCompared}</dd></div>
              <div className="flex justify-between"><dt>Divergências</dt><dd>{metrics.divergence.mismatches}</dd></div>
              <div className="flex justify-between"><dt>Taxa de divergência</dt><dd>{metrics.divergence.mismatchRate === null ? "—" : `${(metrics.divergence.mismatchRate * 100).toFixed(1)}%`}</dd></div>
              <div className="flex justify-between"><dt>Delta médio de grade</dt><dd>{metrics.divergence.avgGradeDelta === null ? "—" : metrics.divergence.avgGradeDelta.toFixed(2)}</dd></div>
              <div className="flex justify-between"><dt>Taxa de aceite da proposta final</dt><dd>{metrics.acceptanceRate === null ? "—" : `${(metrics.acceptanceRate * 100).toFixed(1)}%`}</dd></div>
              <div className="flex justify-between"><dt>Custo de vistoria / aparelho</dt><dd>{metrics.inspectionCostPerDevice === null ? "Sem custo configurado" : `R$ ${metrics.inspectionCostPerDevice}`}</dd></div>
            </dl>
          </div>
          <div className="card">
            <h2 className="text-lg font-bold">Tempo médio por etapa (horas)</h2>
            <dl className="mt-3 flex flex-col gap-2 text-sm">
              {Object.entries(metrics.avgHoursPerStage).map(([stage, hours]) => (
                <div key={stage} className="flex justify-between"><dt>{stage}</dt><dd>{hours === null ? "—" : hours.toFixed(1)}</dd></div>
              ))}
            </dl>
            <h3 className="mt-4 font-bold">Totais</h3>
            <dl className="mt-2 flex flex-col gap-2 text-sm">
              <div className="flex justify-between"><dt>Lotes</dt><dd>{metrics.totals.lots}</dd></div>
              <div className="flex justify-between"><dt>Aparelhos</dt><dd>{metrics.totals.devices}</dd></div>
              <div className="flex justify-between"><dt>Leads</dt><dd>{metrics.totals.leads}</dd></div>
              <div className="flex justify-between"><dt>Certificados</dt><dd>{metrics.totals.certificates}</dd></div>
            </dl>
            <a href="/api/admin/metrics?format=csv" className="btn-outline mt-4 px-4 py-2 text-sm">{t.misc.exportCsv}</a>
          </div>
        </div>
      )}

      {tab === "lots" && (
        <div className="flex flex-col gap-6">
          <div className="card">
            <h2 className="text-lg font-bold">Lotes</h2>
            <div className="mt-4">
              <LotTable lots={lots} onSelect={(lot) => setSelectedLot(lot.id)} />
            </div>
          </div>
          <div className="card flex flex-col gap-4">
            <h2 className="text-lg font-bold">Operação do lote selecionado</h2>
            <select className="input" value={selectedLot} onChange={(e) => setSelectedLot(e.target.value)}>
              <option value="">Selecione um lote…</option>
              {lots.map((l) => <option key={l.id} value={l.id}>{l.code} — {l.name} ({lotStateLabel(l.state)})</option>)}
            </select>
            <div className="flex flex-wrap gap-3">
              <input className="input max-w-xs" placeholder="Nº de lacre / volume" value={seal} onChange={(e) => setSeal(e.target.value)} />
              <button type="button" className="btn-outline" onClick={() => lotAction("collection", { seal, scheduledAt: new Date().toISOString() })}>
                {t.portals.scheduleCollection}
              </button>
              <button type="button" className="btn-outline" onClick={receiveLot}>
                {t.portals.receive}
              </button>
            </div>
            <div className="flex flex-wrap gap-3">
              <select className="input max-w-xs" value={partnerOrgId} onChange={(e) => setPartnerOrgId(e.target.value)}>
                <option value="">Atribuir parceiro…</option>
                {orgs.filter((o) => o.type === "partner").map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
              <button type="button" className="btn-outline" onClick={() => partnerOrgId && lotAction("assign", { partnerOrgId })}>
                {t.portals.assignPartner}
              </button>
            </div>
            <div className="flex flex-wrap gap-3">
              <input className="input max-w-xs" placeholder="Referência do pagamento" value={paymentRef} onChange={(e) => setPaymentRef(e.target.value)} />
              <button type="button" className="btn-outline" onClick={() => lotAction("settle", { paymentRef })}>{t.portals.settle}</button>
              <button type="button" className="btn-outline" onClick={() => lotAction("final-proposal")}>{t.portals.finalProposal}</button>
              <a className="btn-outline" href={selectedLot ? `/api/lots/${selectedLot}/certificate` : "#"} target="_blank" rel="noreferrer">
                {t.portals.issueCertificate} (PDF)
              </a>
            </div>
          </div>
        </div>
      )}

      {tab === "retention" && (
        <div className="card flex flex-col gap-4">
          <h2 className="text-lg font-bold">Retenção de dados</h2>
          <p className="text-sm text-stone-600 dark:text-stone-300">
            Prazo de retenção configurável (variável RETENTION_DAYS, padrão 365 dias).
            A limpeza remove leads mais antigos que o prazo. A exclusão de dados
            do titular também pode ser feita lead a lead na aba de leads.
          </p>
          <button
            type="button"
            className="btn-outline self-start"
            onClick={async () => {
              const data = await call("/api/admin/retention", "POST", {});
              if (data) setStatus(`Limpeza concluída: ${data.removed} lead(s) removido(s).`);
            }}
          >
            Executar limpeza de retenção
          </button>
        </div>
      )}

      {status && <p role="status" className="text-sm font-semibold">{status}</p>}
    </div>
  );
}
