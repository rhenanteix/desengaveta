import type { Metadata } from "next";
import { notFound } from "next/navigation";
import LotOfferForm from "@/components/LotOfferForm";
import {
  ensureLotSlug,
  getBatchCertificateByLot,
  getDevicesOfLot,
  getInspection,
  getLotBySlug,
  getProposal,
  listOrgs,
  maskImei,
  opsStatusOfLot,
  passportStatusOfDevice,
} from "@/lib/store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Book de lote B2B — Desengaveta",
  description:
    "Resumo consolidado do lote vistoriado (grades G1–G5), laudos individuais e proposta fechada para compradores B2B.",
};

const BOOK_STATES = ["FINAL_PROPOSAL", "ACCEPTED", "PARTIALLY_ACCEPTED", "SETTLED", "CLOSED"];
const PRODUCT_LABEL =
  "Não compramos nem vendemos. Avaliamos com padrão aberto e mostramos as ofertas das empresas parceiras.";

function brl(n: number): string {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function LotBookPage({ params }: { params: { slug: string } }) {
  const lot = getLotBySlug(params.slug);
  if (!lot) notFound();
  ensureLotSlug(lot);

  if (!BOOK_STATES.includes(lot.state)) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <div className="card">
          <h1 className="text-2xl font-bold">Lote {lot.code} — ainda não está no book</h1>
          <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">
            Este lote aparece aqui quando todos os aparelhos forem vistoriados (INSPECTED).
            Status operacional: {opsStatusOfLot(lot)}.
          </p>
          <p className="mt-3 text-sm">{PRODUCT_LABEL}</p>
        </div>
      </div>
    );
  }

  const devices = getDevicesOfLot(lot.id);
  const company = listOrgs().find((o) => o.id === lot.orgId);
  const proposal = getProposal(lot.id);
  const cert = getBatchCertificateByLot(lot.id);

  const groups = new Map<string, { label: string; total: number; byGrade: Record<string, number> }>();
  for (const d of devices) {
    const key = `${d.brand}|${d.model}|${d.storageGb}`;
    const g = groups.get(key) ?? {
      label: `${d.brand} ${d.model} · ${d.storageGb} GB`,
      total: 0,
      byGrade: {},
    };
    const grade = d.inspectedGrade ?? d.declaredGrade ?? "—";
    g.total += 1;
    g.byGrade[grade] = (g.byGrade[grade] ?? 0) + 1;
    groups.set(key, g);
  }

  const totalValue =
    proposal?.items.reduce((s, i) => s + i.finalPrice, 0) ??
    devices.reduce((s, d) => s + (d.prequote?.expected ?? 0), 0);

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-10">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wide text-mint-dark">
          Book B2B — lote vistoriado
        </p>
        <h1 className="mt-2 text-3xl font-bold">
          {lot.code} — {lot.name}
        </h1>
        <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">
          {devices.length} aparelho(s) · Status operacional: {opsStatusOfLot(lot)}
          {company ? ` · Origem: ${company.name}` : ""}
        </p>
        <p className="mt-1 text-sm">{PRODUCT_LABEL}</p>
      </div>

      <section className="card" aria-label="Resumo consolidado por modelo e grade">
        <h2 className="font-bold">Resumo consolidado</h2>
        <ul className="mt-3 flex flex-col gap-2 text-sm">
          {[...groups.values()].map((g) => (
            <li key={g.label} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-stone-100 pb-2 dark:border-stone-800">
              <span className="font-semibold">{g.label}</span>
              <span>
                {g.total}× (
                {Object.entries(g.byGrade)
                  .sort(([a], [b]) => a.localeCompare(b))
                  .map(([grade, n]) => `${n} ${grade}`)
                  .join(", ")}
                )
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm">
          Valor de referência do lote: <strong>{brl(totalValue)}</strong>
        </p>
        {cert && (
          <p className="mt-2 text-sm">
            <a className="font-semibold text-mint-dark underline" href={`/certificado/${cert.batchHash}`}>
              Certificado de Sanitização NIST 800-88 deste lote ({cert.deviceCount} IMEIs)
            </a>
          </p>
        )}
      </section>

      <section className="card" aria-label="Aparelhos e laudos">
        <h2 className="font-bold">Aparelhos e laudos</h2>
        <ul className="mt-3 flex flex-col gap-2 text-sm">
          {devices.map((d) => {
            const insp = getInspection(d.id);
            return (
              <li
                key={d.id}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-2 dark:border-stone-800"
              >
                <span>
                  {d.brand} {d.model} · {d.storageGb} GB ·{" "}
                  <span className="font-mono text-xs">{maskImei(d.imei)}</span>
                </span>
                <span className="flex items-center gap-2">
                  {/* Só o status: o código do passaporte é capability e não
                      aparece em listagem (IMEI completo só no passaporte). */}
                  <span className="badge">
                    {passportStatusOfDevice(d).status === "emitido"
                      ? "Passaporte emitido"
                      : passportStatusOfDevice(d).status === "revogado"
                        ? "Passaporte revogado"
                        : "Sem passaporte"}
                  </span>
                  <span className="badge">{d.inspectedGrade ?? d.declaredGrade ?? "—"}</span>
                  {insp?.reportHash && (
                    <a
                      className="font-semibold text-mint-dark underline"
                      href={`/laudo/${insp.reportHash}`}
                    >
                      Ver laudo
                    </a>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card" id="proposta" aria-label="Proposta fechada">
        <h2 className="font-bold">Proposta para o lote inteiro</h2>
        <p className="mb-3 mt-1 text-sm text-stone-600 dark:text-stone-300">
          Compradores B2B cadastrados enviam uma proposta fechada para todos os aparelhos.
          Pagamento e entrega são combinados fora da plataforma nesta versão.
        </p>
        <LotOfferForm lotId={lot.id} />
      </section>
    </div>
  );
}
