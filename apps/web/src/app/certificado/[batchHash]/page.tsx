import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getBatchCertificateByHash, getLot, listOrgs } from "@/lib/store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Certificado de Sanitização de Dados — Desengaveta",
  description:
    "Certificado público de sanitização (NIST 800-88) do lote: IMEIs apagados, responsável técnico e hash de integridade.",
};

export default function BatchCertificatePage({ params }: { params: { batchHash: string } }) {
  const cert = getBatchCertificateByHash(params.batchHash);
  if (!cert) notFound();
  const lot = getLot(cert.lotId);
  const company = listOrgs().find((o) => o.id === (lot?.orgId ?? ""));
  const responsible = listOrgs().find((o) => o.id === cert.responsibleOrgId);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wide text-mint-dark">
          Certificado de Sanitização de Dados
        </p>
        <h1 className="mt-2 text-3xl font-bold">Padrão NIST 800-88</h1>
        <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">
          {lot ? `Lote ${lot.code} — ${lot.name} · ` : ""}
          {company ? `Empresa de origem: ${company.name}` : ""}
        </p>
      </div>

      <section className="card text-sm" aria-label="Resumo do certificado">
        <dl className="flex flex-col gap-2">
          <div className="flex flex-wrap justify-between gap-2 border-b border-stone-100 pb-2 dark:border-stone-800">
            <dt className="font-semibold">Aparelhos sanitizados</dt>
            <dd className="font-mono">{cert.deviceCount}</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2 border-b border-stone-100 pb-2 dark:border-stone-800">
            <dt className="font-semibold">Responsável técnico</dt>
            <dd>{responsible?.name ?? cert.responsibleName}</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2 border-b border-stone-100 pb-2 dark:border-stone-800">
            <dt className="font-semibold">Emitido em</dt>
            <dd>{new Date(cert.issuedAt).toLocaleString("pt-BR")}</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2 border-b border-stone-100 pb-2 dark:border-stone-800">
            <dt className="font-semibold">Código</dt>
            <dd className="font-mono">{cert.code}</dd>
          </div>
          <div>
            <dt className="font-semibold">Hash de integridade</dt>
            <dd className="mt-1 break-all font-mono text-xs text-stone-500 dark:text-stone-400">
              {cert.hash}
            </dd>
          </div>
        </dl>
      </section>

      <section className="card" aria-label="IMEIs sanitizados">
        <h2 className="font-bold">IMEIs com dados apagados neste lote</h2>
        <ul className="mt-3 grid gap-1 font-mono text-sm sm:grid-cols-2">
          {cert.imeis.map((imei) => (
            <li key={imei}>✓ {imei}</li>
          ))}
        </ul>
        <p className="mt-3 text-sm">
          Verifique este certificado em{" "}
          <a className="font-semibold text-mint-dark underline" href={`/verificar/${cert.code}`}>
            /verificar/{cert.code}
          </a>
          .
        </p>
      </section>
    </div>
  );
}
