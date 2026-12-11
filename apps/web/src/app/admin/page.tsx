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
  divergence: {
    totalCompared: number;
    mismatches: number;
    mismatchRate: number | null;
    avgGradeDelta: number | null;
  };
  acceptanceRate: number | null;
  avgHoursPerStage: Record<string, number | null>;
  inspectionCostPerDevice: number | null;
  totals: { lots: number; devices: number; leads: number; certificates: number };
}

type Tab = "leads" | "orgs" | "metrics" | "lots" | "retention" | "pilot";

interface PilotRoundRow {
  id: string;
  name: string;
  objective: string;
  hypothesis: string;
  owner: string;
  changeDescription: string;
  isSynthetic: boolean;
  status: string;
  snapshot: {
    pricingConfigVersion: string;
    priceTableVersion: string;
    priceTableVerified: boolean;
  };
  createdAt: string;
}

interface PriceVersionsInfo {
  activeVersion: string;
  verified: boolean;
  versions: {
    version: string;
    status: string;
    source: string;
    reviewedBy: string | null;
    verified: boolean;
  }[];
  coverage: {
    totalDevices: number;
    covered: number;
    coveragePct: number | null;
    uncoveredLabels: string[];
  };
}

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
  const [rounds, setRounds] = useState<PilotRoundRow[]>([]);
  const [priceInfo, setPriceInfo] = useState<PriceVersionsInfo | null>(null);
  const [roundName, setRoundName] = useState("");
  const [roundChange, setRoundChange] = useState("");
  const [roundObjective, setRoundObjective] = useState("");
  const [roundHypothesis, setRoundHypothesis] = useState("");
  const [pvVersion, setPvVersion] = useState("");
  const [pvSource, setPvSource] = useState("");
  const [pvCsv, setPvCsv] = useState("");

  const loadAll = useCallback(async () => {
    const me = await fetch("/api/auth/me");
    if (me.status === 401) {
      router.push("/login");
      return;
    }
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
    const [roundsRes, pvRes] = await Promise.all([
      fetch("/api/admin/pilot-rounds"),
      fetch("/api/admin/price-versions"),
    ]);
    if (roundsRes.ok) setRounds((await roundsRes.json()).rounds ?? []);
    if (pvRes.ok) setPriceInfo(await pvRes.json());
    setLoading(false);
  }, [router]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function call(url: string, method: string, body?: unknown) {
    setStatus("");
    const res = await fetch(url, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setStatus(data?.error?.message ?? "erro");
      return null;
    }
    await loadAll();
    return data;
  }

  async function createOrg(e: React.FormEvent) {
    e.preventDefault();
    const data = await call("/api/admin/orgs", "POST", {
      name: orgName,
      type: orgType,
      email: orgEmail,
    });
    if (data) {
      setStatus("Organização criada.");
      setOrgName("");
      setOrgEmail("");
    }
  }

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    const data = await call("/api/admin/invite", "POST", {
      orgId: inviteOrg,
      email: inviteEmail,
      role: inviteRole,
      name: inviteEmail,
    });
    if (data) {
      setStatus(
        `Convite registrado para ${inviteEmail}. Em dev, o acesso é pelo link mágico na página de login.`,
      );
      setInviteEmail("");
    }
  }

  async function lotAction(path: string, body?: unknown) {
    if (!selectedLot) {
      setStatus("Selecione um lote.");
      return;
    }
    const data = await call(`/api/lots/${selectedLot}/${path}`, "POST", body ?? {});
    if (data) setStatus("Ação registrada.");
  }

  // Recebimento com conferência de IMEI: lê os aparelhos do lote e
  // confere cada um com o IMEI informado na importação. Divergências
  // viram pendência no servidor (cadeia de custódia).
  async function receiveLot() {
    if (!selectedLot) {
      setStatus("Selecione um lote.");
      return;
    }
    setStatus("");
    const res = await fetch(`/api/lots/${selectedLot}`);
    if (!res.ok) {
      setStatus("Não foi possível carregar o lote.");
      return;
    }
    const lot = await res.json();
    const items = (lot.devices ?? []).map((d: { id: string; imei: string }) => ({
      deviceId: d.id,
      imeiRead: d.imei,
    }));
    if (items.length === 0) {
      setStatus("O lote não tem aparelhos.");
      return;
    }
    const data = await call(`/api/lots/${selectedLot}/receive`, "POST", { items });
    if (data) setStatus("Recebimento registrado.");
  }

  async function createRound(e: React.FormEvent) {
    e.preventDefault();
    const data = await call("/api/admin/pilot-rounds", "POST", {
      name: roundName,
      changeDescription: roundChange,
      objective: roundObjective,
      hypothesis: roundHypothesis,
      owner: "",
    });
    if (data) {
      setStatus("Rodada criada com snapshot da configuração vigente.");
      setRoundName("");
      setRoundChange("");
      setRoundObjective("");
      setRoundHypothesis("");
    }
  }

  async function importPrices(e: React.FormEvent) {
    e.preventDefault();
    const data = await call("/api/admin/price-versions", "POST", {
      action: "import",
      version: pvVersion,
      source: pvSource,
      csv: pvCsv,
    });
    if (data) {
      const warns = (data.warnings ?? []).map((w: { message: string }) => w.message).join(" ");
      setStatus(`Tabela ${pvVersion} importada como DRAFT (${data.entries} entradas). ${warns}`);
      setPvVersion("");
      setPvCsv("");
    }
  }

  async function transitionPrice(version: string, to: string) {
    const reviewedBy =
      to === "PUBLISHED" ? prompt("Quem revisou esta tabela? (e-mail/nome do revisor)") : undefined;
    if (to === "PUBLISHED" && !reviewedBy) {
      setStatus("Publicar exige revisor registrado.");
      return;
    }
    const data = await call("/api/admin/price-versions", "POST", {
      action: "transition",
      version,
      to,
      reviewedBy,
    });
    if (data) setStatus(`Tabela ${version} → ${to}.`);
  }

  if (loading) return <p className="mx-auto max-w-6xl px-4 py-10">{t.portals.loading}</p>;

  const tabs: { id: Tab; label: string }[] = [
    { id: "leads", label: t.portals.leads },
    { id: "orgs", label: t.portals.orgs },
    { id: "metrics", label: t.portals.metrics },
    { id: "lots", label: "Lotes e operação" },
    { id: "pilot", label: "Piloto (Fase 3)" },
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
            <a href="/api/admin/leads?format=csv" className="btn-outline px-4 py-2 text-sm">
              {t.misc.exportCsv}
            </a>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b">
                  <th scope="col" className="py-2 pr-3">
                    Tipo
                  </th>
                  <th scope="col" className="py-2 pr-3">
                    Nome / Empresa
                  </th>
                  <th scope="col" className="py-2 pr-3">
                    E-mail
                  </th>
                  <th scope="col" className="py-2 pr-3">
                    Telefone
                  </th>
                  <th scope="col" className="py-2 pr-3">
                    Data
                  </th>
                  <th scope="col" className="py-2">
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {leads.map((lead) => (
                  <tr key={lead.id} className="border-b border-stone-100 dark:border-stone-800">
                    <td className="py-2 pr-3">{lead.kind}</td>
                    <td className="py-2 pr-3">{lead.company ?? lead.name ?? "—"}</td>
                    <td className="py-2 pr-3">{lead.email}</td>
                    <td className="py-2 pr-3">{lead.phone ?? "—"}</td>
                    <td className="py-2 pr-3">
                      {new Date(lead.createdAt).toLocaleDateString("pt-BR")}
                    </td>
                    <td className="py-2">
                      <button
                        type="button"
                        className="font-semibold text-red-700 underline"
                        onClick={async () => {
                          const res = await fetch(`/api/leads/${lead.id}`, { method: "DELETE" });
                          if (res.ok) {
                            setStatus("Lead excluído.");
                            void loadAll();
                          }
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
            <input
              className="input"
              placeholder="Nome"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              required
            />
            <select className="input" value={orgType} onChange={(e) => setOrgType(e.target.value)}>
              <option value="company">Empresa vendedora</option>
              <option value="partner">Parceiro técnico</option>
              <option value="buyer">Comprador (recondicionador)</option>
              <option value="platform">Plataforma</option>
            </select>
            <input
              className="input"
              type="email"
              placeholder="E-mail"
              value={orgEmail}
              onChange={(e) => setOrgEmail(e.target.value)}
              required
            />
            <button type="submit" className="btn-primary self-start">
              Criar
            </button>
          </form>
          <form onSubmit={invite} className="card flex flex-col gap-3">
            <h2 className="text-lg font-bold">Convidar usuário por e-mail</h2>
            <select
              className="input"
              value={inviteOrg}
              onChange={(e) => setInviteOrg(e.target.value)}
              required
            >
              <option value="">Selecione a organização…</option>
              {orgs.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name} ({o.type})
                </option>
              ))}
            </select>
            <input
              className="input"
              type="email"
              placeholder="E-mail do convidado"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              required
            />
            <select
              className="input"
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
            >
              <option value="company">Empresa</option>
              <option value="partner">Parceiro</option>
              <option value="buyer">Comprador</option>
              <option value="admin">Admin</option>
            </select>
            <button type="submit" className="btn-primary self-start">
              Convidar
            </button>
          </form>
          <div className="card md:col-span-2">
            <h2 className="text-lg font-bold">Organizações</h2>
            <ul className="mt-3 flex flex-col gap-2 text-sm">
              {orgs.map((o) => (
                <li
                  key={o.id}
                  className="flex justify-between gap-3 border-b border-stone-100 pb-2 dark:border-stone-800"
                >
                  <span>
                    <strong>{o.name}</strong> ({o.type})
                  </span>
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
              <div className="flex justify-between">
                <dt>Aparelhos comparados</dt>
                <dd>{metrics.divergence.totalCompared}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Divergências</dt>
                <dd>{metrics.divergence.mismatches}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Taxa de divergência</dt>
                <dd>
                  {metrics.divergence.mismatchRate === null
                    ? "—"
                    : `${(metrics.divergence.mismatchRate * 100).toFixed(1)}%`}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt>Delta médio de grade</dt>
                <dd>
                  {metrics.divergence.avgGradeDelta === null
                    ? "—"
                    : metrics.divergence.avgGradeDelta.toFixed(2)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt>Taxa de aceite da proposta final</dt>
                <dd>
                  {metrics.acceptanceRate === null
                    ? "—"
                    : `${(metrics.acceptanceRate * 100).toFixed(1)}%`}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt>Custo de vistoria / aparelho</dt>
                <dd>
                  {metrics.inspectionCostPerDevice === null
                    ? "Sem custo configurado"
                    : `R$ ${metrics.inspectionCostPerDevice}`}
                </dd>
              </div>
            </dl>
          </div>
          <div className="card">
            <h2 className="text-lg font-bold">Tempo médio por etapa (horas)</h2>
            <dl className="mt-3 flex flex-col gap-2 text-sm">
              {Object.entries(metrics.avgHoursPerStage).map(([stage, hours]) => (
                <div key={stage} className="flex justify-between">
                  <dt>{stage}</dt>
                  <dd>{hours === null ? "—" : hours.toFixed(1)}</dd>
                </div>
              ))}
            </dl>
            <h3 className="mt-4 font-bold">Totais</h3>
            <dl className="mt-2 flex flex-col gap-2 text-sm">
              <div className="flex justify-between">
                <dt>Lotes</dt>
                <dd>{metrics.totals.lots}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Aparelhos</dt>
                <dd>{metrics.totals.devices}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Leads</dt>
                <dd>{metrics.totals.leads}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Certificados</dt>
                <dd>{metrics.totals.certificates}</dd>
              </div>
            </dl>
            <a href="/api/admin/metrics?format=csv" className="btn-outline mt-4 px-4 py-2 text-sm">
              {t.misc.exportCsv}
            </a>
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
            <select
              className="input"
              value={selectedLot}
              onChange={(e) => setSelectedLot(e.target.value)}
            >
              <option value="">Selecione um lote…</option>
              {lots.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.code} — {l.name} ({lotStateLabel(l.state)})
                </option>
              ))}
            </select>
            <div className="flex flex-wrap gap-3">
              <input
                className="input max-w-xs"
                placeholder="Nº de lacre / volume"
                value={seal}
                onChange={(e) => setSeal(e.target.value)}
              />
              <button
                type="button"
                className="btn-outline"
                onClick={() =>
                  lotAction("collection", { seal, scheduledAt: new Date().toISOString() })
                }
              >
                {t.portals.scheduleCollection}
              </button>
              <button type="button" className="btn-outline" onClick={receiveLot}>
                {t.portals.receive}
              </button>
            </div>
            <div className="flex flex-wrap gap-3">
              <select
                className="input max-w-xs"
                value={partnerOrgId}
                onChange={(e) => setPartnerOrgId(e.target.value)}
              >
                <option value="">Atribuir parceiro…</option>
                {orgs
                  .filter((o) => o.type === "partner")
                  .map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
              </select>
              <button
                type="button"
                className="btn-outline"
                onClick={() => partnerOrgId && lotAction("assign", { partnerOrgId })}
              >
                {t.portals.assignPartner}
              </button>
            </div>
            <div className="flex flex-wrap gap-3">
              <input
                className="input max-w-xs"
                placeholder="Referência do pagamento"
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value)}
              />
              <button
                type="button"
                className="btn-outline"
                onClick={() => lotAction("settle", { paymentRef })}
              >
                {t.portals.settle}
              </button>
              <button
                type="button"
                className="btn-outline"
                onClick={() => lotAction("final-proposal")}
              >
                {t.portals.finalProposal}
              </button>
              <a
                className="btn-outline"
                href={selectedLot ? `/api/lots/${selectedLot}/certificate` : "#"}
                target="_blank"
                rel="noreferrer"
              >
                {t.portals.issueCertificate} (PDF)
              </a>
            </div>
          </div>
        </div>
      )}

      {tab === "pilot" && (
        <div className="flex flex-col gap-6">
          <div className="card flex flex-col gap-3">
            <h2 className="text-lg font-bold">Rodadas do piloto</h2>
            <p className="text-sm text-stone-600 dark:text-stone-300">
              Cada rodada copia a configuração vigente (spec, pricing-config e tabela de preços) e a
              congela nos lotes. Descreva o que muda e por quê — sem isso, a rodada não é criada.
              Rodadas/aparelhos sintéticos têm <code>is_synthetic=true</code> e ficam fora das
              métricas reais (Marco B).
            </p>
            <ul className="flex flex-col gap-2 text-sm">
              {rounds.map((r) => (
                <li key={r.id} className="border-b border-stone-100 pb-2 dark:border-stone-800">
                  <strong>{r.name}</strong> ({r.status}){r.isSynthetic ? " · sintética" : ""}
                  <span className="block text-stone-600 dark:text-stone-300">
                    Pricing {r.snapshot.pricingConfigVersion} · Preços{" "}
                    {r.snapshot.priceTableVersion}
                    {r.snapshot.priceTableVerified ? " (verificados)" : " (exemplo)"} —{" "}
                    {r.changeDescription}
                  </span>
                </li>
              ))}
              {rounds.length === 0 && <li>Nenhuma rodada ainda.</li>}
            </ul>
            <form onSubmit={createRound} className="mt-2 flex flex-col gap-3">
              <input
                className="input"
                placeholder="Nome da rodada (ex.: Rodada 2 — novo questionário de bateria)"
                value={roundName}
                onChange={(e) => setRoundName(e.target.value)}
                required
              />
              <input
                className="input"
                placeholder="Objetivo"
                value={roundObjective}
                onChange={(e) => setRoundObjective(e.target.value)}
              />
              <input
                className="input"
                placeholder="Hipótese testada (H1…H6)"
                value={roundHypothesis}
                onChange={(e) => setRoundHypothesis(e.target.value)}
              />
              <textarea
                className="input"
                rows={3}
                placeholder="O que muda nesta rodada e por quê? (obrigatório)"
                value={roundChange}
                onChange={(e) => setRoundChange(e.target.value)}
                required
              />
              <button type="submit" className="btn-primary self-start">
                Criar rodada
              </button>
            </form>
          </div>

          <div className="card flex flex-col gap-3">
            <h2 className="text-lg font-bold">Tabela de preços — versões e cobertura</h2>
            {priceInfo ? (
              <>
                <p className="text-sm text-stone-600 dark:text-stone-300">
                  Ativa: <strong>{priceInfo.activeVersion}</strong> —{" "}
                  {priceInfo.verified
                    ? "valores verificados (publicada e revisada)"
                    : "valores de exemplo (não verificada)"}
                  . Cobertura: {priceInfo.coverage.covered}/{priceInfo.coverage.totalDevices}{" "}
                  aparelhos com preço
                  {priceInfo.coverage.coveragePct === null
                    ? ""
                    : ` (${priceInfo.coverage.coveragePct.toFixed(1)}%)`}
                  .
                  {priceInfo.coverage.uncoveredLabels.length > 0 && (
                    <> Sem preço: {priceInfo.coverage.uncoveredLabels.join("; ")}.</>
                  )}
                </p>
                <ul className="flex flex-col gap-2 text-sm">
                  {priceInfo.versions.map((v) => (
                    <li
                      key={v.version}
                      className="flex flex-wrap items-center gap-2 border-b border-stone-100 pb-2 dark:border-stone-800"
                    >
                      <span>
                        <strong>{v.version}</strong> · {v.status} · {v.source}
                        {v.reviewedBy ? ` · revisada por ${v.reviewedBy}` : ""}
                      </span>
                      <span className="ml-auto flex gap-2">
                        {v.status === "DRAFT" && (
                          <button
                            type="button"
                            className="btn-outline px-3 py-1 text-xs"
                            onClick={() => transitionPrice(v.version, "IN_REVIEW")}
                          >
                            Enviar p/ revisão
                          </button>
                        )}
                        {v.status === "IN_REVIEW" && (
                          <button
                            type="button"
                            className="btn-outline px-3 py-1 text-xs"
                            onClick={() => transitionPrice(v.version, "PUBLISHED")}
                          >
                            Publicar (revisada)
                          </button>
                        )}
                        {v.status === "PUBLISHED" && (
                          <button
                            type="button"
                            className="btn-outline px-3 py-1 text-xs"
                            onClick={() => transitionPrice(v.version, "ARCHIVED")}
                          >
                            Arquivar
                          </button>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="text-sm">Sem informações de versões de preço.</p>
            )}
            <form onSubmit={importPrices} className="mt-2 flex flex-col gap-3">
              <p className="text-sm text-stone-600 dark:text-stone-300">
                Importar CSV como <strong>DRAFT</strong> (nada muda automaticamente). Colunas:
                brand,model,storage_gb,G1,G2,G3,G4,G5,source,collected_by[,collected_at,reviewed_by,notes].
                Fonte obrigatória — ver <code>docs/pilot/price-data-guide.md</code>.
              </p>
              <div className="flex flex-wrap gap-3">
                <input
                  className="input max-w-xs"
                  placeholder="Versão (ex.: v2026-12-coleta1)"
                  value={pvVersion}
                  onChange={(e) => setPvVersion(e.target.value)}
                  required
                />
                <input
                  className="input max-w-sm flex-1"
                  placeholder="Fonte da coleta (ex.: levantamento manual em lojas parceiras, 2026-12)"
                  value={pvSource}
                  onChange={(e) => setPvSource(e.target.value)}
                  required
                />
              </div>
              <textarea
                className="input font-mono text-xs"
                rows={6}
                placeholder={
                  "brand,model,storage_gb,G1,G2,G3,G4,G5,source,collected_by\nApple,iPhone 13,128,2550,2250,1900,1500,980,manual,coleta@exemplo.com"
                }
                value={pvCsv}
                onChange={(e) => setPvCsv(e.target.value)}
                required
              />
              <button type="submit" className="btn-primary self-start">
                Importar como rascunho
              </button>
            </form>
          </div>
        </div>
      )}

      {tab === "retention" && (
        <div className="card flex flex-col gap-4">
          <h2 className="text-lg font-bold">Retenção de dados</h2>
          <p className="text-sm text-stone-600 dark:text-stone-300">
            Prazo de retenção configurável (variável RETENTION_DAYS, padrão 365 dias). A limpeza
            remove leads mais antigos que o prazo. A exclusão de dados do titular também pode ser
            feita lead a lead na aba de leads.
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

      {status && (
        <p role="status" className="text-sm font-semibold">
          {status}
        </p>
      )}
    </div>
  );
}
