// Passaporte digital público do aparelho (capability pelo código/QR).
// noindex: o IMEI completo só aparece aqui, para quem tem o código do
// anúncio. Sem dados pessoais do dono anterior (LGPD).
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import OfficialChannels from "@/components/OfficialChannels";
import { formatDateTime } from "@/lib/provenance";
import { getPublicPassport } from "@/lib/store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Passaporte do aparelho — Desengaveta",
  description: "Procedência verificável: consultas oficiais, laudo, fotos e garantia do selo.",
  robots: { index: false, follow: false },
};

const TEST_LABEL: Record<string, string> = {
  touch: "Toque da tela",
  wifi: "Wi-Fi",
  bluetooth: "Bluetooth",
  speaker: "Alto-falante",
  mic: "Microfone",
  charging: "Carregamento",
  buttons: "Botões",
  fingerprint: "Biometria",
  cameras: "Câmeras",
};
const AREA_LABEL: Record<string, string> = {
  screen: "Tela",
  body: "Traseira / carcaça",
  edges: "Bordas",
  cameras: "Câmeras",
  battery: "Bateria",
  functions: "Funcionalidades",
  accessories: "Acessórios",
};

export default async function PassaportePage({ params }: { params: { codigo: string } }) {
  const passport = getPublicPassport(params.codigo);
  if (!passport) notFound();

  const host = headers().get("host") ?? "localhost:3000";
  const proto = headers().get("x-forwarded-proto") ?? "http";
  const passportUrl = `${proto}://${host}/passaporte/${passport.code}`;
  let qrDataUrl = "";
  try {
    qrDataUrl = await QRCode.toDataURL(passportUrl, { width: 220, margin: 1 });
  } catch {
    qrDataUrl = "";
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10">
      <div className="text-center">
        <p className="text-sm font-semibold uppercase tracking-wide text-mint-dark">
          Passaporte digital do aparelho
        </p>
        <h1 className="mt-2 text-3xl font-bold">{passport.deviceLabel}</h1>
        <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">
          Código <span className="font-mono font-semibold">{passport.code}</span> · Emitido
          em {formatDateTime(passport.issuedAt)} pela avaliação Desengaveta
        </p>
      </div>

      {passport.synthetic && (
        <p
          role="note"
          className="rounded-3xl border border-amber-300 bg-amber-50 px-5 py-4 text-center text-sm font-semibold text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100"
        >
          Demonstração — dados fictícios. Este passaporte de exemplo não é uma consulta real
          nem um aparelho real.
        </p>
      )}
      {passport.revokedAt && (
        <p
          role="alert"
          className="rounded-3xl border border-red-300 bg-red-50 px-5 py-4 text-center text-sm font-semibold text-red-900 dark:border-red-700 dark:bg-red-950 dark:text-red-100"
        >
          Passaporte revogado em {formatDateTime(passport.revokedAt)}.
          {passport.revokeReason ? ` ${passport.revokeReason}` : ""} Não compre com base
          neste selo.
        </p>
      )}

      <section className="card flex flex-wrap items-center justify-between gap-4" aria-label="Grade e bateria">
        <div>
          <p className="text-sm font-semibold uppercase">Grade constatada</p>
          <p className="mt-1 text-2xl font-black text-mint-dark">{passport.gradeLabel}</p>
          <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
            {passport.batteryHealthPct !== undefined
              ? `Bateria: ${passport.batteryHealthPct}% de saúde${passport.batteryCycles !== undefined ? ` · ${passport.batteryCycles} ciclos` : ""}`
              : "Bateria não medida"}
          </p>
        </div>
        {qrDataUrl && (
          <figure className="text-center">
            {/* QR gerado no servidor para esta página */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qrDataUrl} alt="QR code deste passaporte" width={120} height={120} />
            <figcaption className="mt-1 text-xs text-stone-500">Escaneie para abrir</figcaption>
          </figure>
        )}
      </section>

      <section className="card" aria-label="IMEI e consultas oficiais">
        <h2 className="font-bold">IMEI e consultas oficiais</h2>
        <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
          Confira na tela do aparelho discando <strong className="font-mono">*#06#</strong>
          {passport.imeis.length > 1 ? " — dual SIM: os dois IMEIs abaixo" : ""}. As
          consultas foram feitas manualmente nos canais oficiais e registradas aqui; você
          pode repetir agora, de graça.
        </p>
        <ul className="mt-3 flex flex-col gap-2 text-sm">
          {passport.imeis.map((imei) => (
            <li key={imei} className="font-mono font-semibold">
              IMEI {imei}
            </li>
          ))}
        </ul>
        <ul className="mt-3 flex flex-col gap-2 text-sm">
          {passport.checks.map((check) => (
            <li
              key={`${check.source}-${check.imei}`}
              className="flex flex-wrap items-baseline justify-between gap-2 border-b border-stone-100 pb-2 dark:border-stone-800"
            >
              <span>
                <strong>{check.sourceLabel}</strong> · IMEI{" "}
                <span className="font-mono">{check.imeiMasked}</span>
                {check.synthetic ? " [demonstração]" : ""}
              </span>
              <span className="text-right">
                <span className="badge">{check.statusLabel}</span>
                <span className="mt-1 block text-xs text-stone-500 dark:text-stone-400">
                  {check.checkedAt
                    ? `${formatDateTime(check.checkedAt)}${check.checkedByLabel ? ` · ${check.checkedByLabel}` : ""}`
                    : "sem registro"}
                  {check.expired
                    ? ` · validade de ${passport.checkValidityDays} dias vencida — reconsulte`
                    : ""}
                </span>
                {check.evidenceUrl && (
                  <a
                    className="text-xs font-semibold text-mint-dark underline"
                    href={check.evidenceUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Ver evidência (print)
                  </a>
                )}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-stone-600 dark:text-stone-300">
          “Sem restrição na data da consulta” não é garantia absoluta de procedência — é o
          resultado das bases oficiais naquele momento. Reconsulte antes de pagar.
        </p>
        <div className="mt-4">
          <OfficialChannels officialLinks={passport.officialLinks} />
        </div>
      </section>

      {passport.photos.length > 0 && (
        <section aria-label="Fotos reais do aparelho">
          <h2 className="font-bold">Fotos do aparelho</h2>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {passport.photos.map((src, i) => (
              // Fotos são URLs do parceiro, já sem EXIF.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={`${src.slice(0, 40)}-${i}`}
                src={src}
                alt={`Foto ${i + 1} do aparelho`}
                className="w-full rounded-2xl object-cover"
                loading="lazy"
              />
            ))}
          </div>
          {passport.imeiPhotoUrl && (
            <figure className="mt-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={passport.imeiPhotoUrl}
                alt="Foto do IMEI na tela do aparelho (*#06#)"
                className="w-full rounded-2xl object-cover sm:max-w-sm"
                loading="lazy"
              />
              <figcaption className="mt-1 text-xs text-stone-500">
                IMEI na tela (*#06#) registrado na vistoria.
              </figcaption>
            </figure>
          )}
        </section>
      )}

      <section className="card" aria-label="Relatório do aparelho">
        <h2 className="font-bold">Relatório completo</h2>
        <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          {Object.entries(passport.gradesByArea).map(([area, grade]) => (
            <div
              key={area}
              className="flex items-center justify-between border-b border-stone-100 py-1 dark:border-stone-800"
            >
              <dt>{AREA_LABEL[area] ?? area}</dt>
              <dd className="badge">{grade}</dd>
            </div>
          ))}
          <div className="flex items-center justify-between border-b border-stone-100 py-1 dark:border-stone-800">
            <dt>Bloqueios (iCloud/Google/MDM)</dt>
            <dd className="font-semibold">
              {passport.locks.icloud || passport.locks.google || passport.locks.mdm
                ? "Sim"
                : "Nenhum"}
            </dd>
          </div>
          <div className="flex items-center justify-between border-b border-stone-100 py-1 dark:border-stone-800">
            <dt>Peças originais</dt>
            <dd className="font-semibold">
              {passport.originalParts === undefined
                ? "—"
                : passport.originalParts
                  ? "Sim"
                  : "Não"}
            </dd>
          </div>
          <div className="flex items-center justify-between border-b border-stone-100 py-1 dark:border-stone-800">
            <dt>Dados sanitizados</dt>
            <dd className="font-semibold">
              {passport.wiped
                ? `Sim${passport.wipeMethod ? ` (${passport.wipeMethod})` : ""}`
                : "Não"}
            </dd>
          </div>
          <div className="flex items-center justify-between border-b border-stone-100 py-1 dark:border-stone-800">
            <dt>Dano por líquido</dt>
            <dd className="font-semibold">{passport.liquidDamage ? "Sim" : "Não"}</dd>
          </div>
          <div className="flex items-center justify-between border-b border-stone-100 py-1 dark:border-stone-800">
            <dt>Nota fiscal de entrada</dt>
            <dd className="font-semibold">
              {passport.invoiceNumber ??
                (passport.invoiceAbsentDeclared ? "Ausência declarada" : "Não registrada")}
            </dd>
          </div>
        </dl>
        {Object.keys(passport.tests).length > 0 && (
          <p className="mt-3 text-sm">
            <strong>Testes:</strong>{" "}
            {Object.entries(passport.tests)
              .map(([key, ok]) => `${TEST_LABEL[key] ?? key} ${ok ? "✓" : "✗"}`)
              .join(" · ")}
          </p>
        )}
        {passport.replacedPartsDetail && (
          <p className="mt-2 text-sm">
            <strong>Peças trocadas:</strong> {passport.replacedPartsDetail}
          </p>
        )}
        {passport.notes && (
          <p className="mt-2 text-sm">
            <strong>Observações:</strong> {passport.notes}
          </p>
        )}
        {passport.reportHash && (
          <p className="mt-3 text-sm">
            <Link
              className="font-semibold text-mint-dark underline"
              href={`/laudo/${passport.reportHash}`}
            >
              Ver laudo técnico completo
            </Link>
          </p>
        )}
      </section>

      <section className="card" aria-label="Reparos e linha do tempo">
        <h2 className="font-bold">Passaporte — linha do tempo</h2>
        <ol className="mt-3 flex flex-col gap-2 text-sm">
          {passport.timeline.map((entry, i) => (
            <li key={`${entry.at}-${i}`} className="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
              <span className="shrink-0 font-mono text-xs text-stone-500 dark:text-stone-400">
                {formatDateTime(entry.at)}
              </span>
              <span>{entry.label}</span>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-sm">
          <strong>Destino:</strong> {passport.destinationLabel}
        </p>
        {passport.repairs.length === 0 && (
          <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
            Nenhum reparo registrado.
          </p>
        )}
      </section>

      <section className="card" aria-label="Garantia e certificado">
        <h2 className="font-bold">Garantia do selo</h2>
        <p className="mt-1 text-sm">{passport.warranty.text}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <a className="btn-primary" href={`/api/passaporte/${passport.code}/pdf`}>
            Baixar certificado (PDF)
          </a>
          <Link className="btn-outline" href="/procedencia">
            Como conferir o IMEI
          </Link>
        </div>
        <p className="mt-4 break-all font-mono text-xs text-stone-500 dark:text-stone-400">
          Hash SHA-256 do snapshot de emissão: {passport.hash}
        </p>
      </section>
    </div>
  );
}
