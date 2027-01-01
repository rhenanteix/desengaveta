import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  findInspectionByReportHash,
  getDevicesOfLot,
  getLot,
  listOrgs,
  maskImei,
  passportStatusOfDevice,
} from "@/lib/store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Laudo técnico — Desengaveta",
  description: "Laudo técnico público e verificável do aparelho (padrão aberto G1–G5).",
};

export default function LaudoPage({ params }: { params: { hash: string } }) {
  const inspection = findInspectionByReportHash(params.hash);
  if (!inspection || !inspection.finalized) notFound();
  const lot = getLot(inspection.lotId);
  const device = getDevicesOfLot(inspection.lotId).find((d) => d.id === inspection.deviceId);
  if (!device) notFound();
  const company = listOrgs().find((o) => o.id === (lot?.orgId ?? ""));
  const passport = passportStatusOfDevice(device);
  const tests = Object.entries(inspection.tests);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wide text-mint-dark">
          Laudo técnico público — padrão aberto
        </p>
        <h1 className="mt-2 text-3xl font-bold">
          {device.brand} {device.model} · {device.storageGb} GB
        </h1>
        <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">
          IMEI <span className="font-mono">{maskImei(device.imei)}</span>
          {lot ? ` · Lote ${lot.code}` : ""}
          {company ? ` · Empresa de origem: ${company.name}` : ""}
        </p>
      </div>

      <div className="card flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase">Grade final</p>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            O pior subcritério define o grade (sem média).
          </p>
        </div>
        <p className="text-5xl font-black text-mint-dark">{inspection.grade}</p>
      </div>

      <section className="card" aria-label="Checklist de bancada">
        <h2 className="font-bold">Checklist de bancada</h2>
        <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          {Object.entries(inspection.gradesByArea).map(([area, grade]) => (
            <div key={area} className="flex items-center justify-between border-b border-stone-100 py-1 dark:border-stone-800">
              <dt className="capitalize">{area}</dt>
              <dd className="badge">{grade}</dd>
            </div>
          ))}
          {inspection.batteryHealthPct !== undefined && (
            <div className="flex items-center justify-between border-b border-stone-100 py-1 dark:border-stone-800">
              <dt>Saúde da bateria</dt>
              <dd className="font-mono font-semibold">
                {inspection.batteryHealthPct}%
                {inspection.batteryCycles !== undefined
                  ? ` · ${inspection.batteryCycles} ciclos`
                  : ""}
              </dd>
            </div>
          )}
          <div className="flex items-center justify-between border-b border-stone-100 py-1 dark:border-stone-800">
            <dt>Passaporte de procedência</dt>
            <dd className="font-semibold">
              {passport.status === "emitido" ? (
                <a
                  className="text-mint-dark underline"
                  href={`/passaporte/${passport.code}`}
                >
                  Emitido{passport.synthetic ? " (demonstração)" : ""} — ver passaporte
                </a>
              ) : passport.status === "revogado" ? (
                "Revogado"
              ) : (
                "Ainda não emitido"
              )}
            </dd>
          </div>
          <div className="flex items-center justify-between border-b border-stone-100 py-1 dark:border-stone-800">
            <dt>Peças originais</dt>
            <dd className="font-semibold">
              {(inspection.originalParts ?? !inspection.replacedParts) ? "Sim" : "Não"}
            </dd>
          </div>
          <div className="flex items-center justify-between border-b border-stone-100 py-1 dark:border-stone-800">
            <dt>Dados sanitizados</dt>
            <dd className="font-semibold">
              {inspection.wiped
                ? `Sim${inspection.wipeMethod ? ` (${inspection.wipeMethod})` : ""}`
                : "Não"}
            </dd>
          </div>
          <div className="flex items-center justify-between border-b border-stone-100 py-1 dark:border-stone-800">
            <dt>Bloqueios</dt>
            <dd className="font-semibold">
              {inspection.locks.icloud || inspection.locks.google || inspection.locks.mdm
                ? "Sim — ver observações"
                : "Nenhum"}
            </dd>
          </div>
        </dl>
        {tests.length > 0 && (
          <p className="mt-3 text-sm text-stone-600 dark:text-stone-300">
            Testes: {tests.map(([k, ok]) => `${k} ${ok ? "✓" : "✗"}`).join(" · ")}
          </p>
        )}
        {inspection.notes && (
          <p className="mt-3 text-sm">
            <strong>Observações:</strong> {inspection.notes}
          </p>
        )}
      </section>

      {inspection.photos.length > 0 && (
        <section aria-label="Fotos da vistoria">
          <h2 className="font-bold">Fotos da vistoria</h2>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {inspection.photos.map((src) => (
              // Fotos são URLs externas já sem EXIF (responsabilidade do parceiro).
              // eslint-disable-next-line @next/next/no-img-element
              <img key={src} src={src} alt="Foto da vistoria" className="rounded-2xl object-cover" loading="lazy" />
            ))}
          </div>
        </section>
      )}

      <section className="card text-sm" aria-label="Autenticidade">
        <p>
          <strong>Avaliador:</strong> {inspection.inspectorName}
          {inspection.finalizedAt
            ? ` · Finalizado em ${new Date(inspection.finalizedAt).toLocaleString("pt-BR")}`
            : ""}
        </p>
        <p className="mt-2 break-all font-mono text-xs text-stone-500 dark:text-stone-400">
          Hash do laudo: {inspection.reportHash}
        </p>
        <p className="mt-2">
          <a className="font-semibold text-mint-dark underline" href="/spec">
            Como o grade G1–G5 é calculado
          </a>
        </p>
      </section>
    </div>
  );
}
