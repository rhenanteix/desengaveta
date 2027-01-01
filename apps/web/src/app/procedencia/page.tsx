// Página pública de procedência verificável (confiança radical).
// A Desengaveta é intermediário neutro: avalia, emite o selo/passaporte e
// exige a garantia da empresa vendedora parceira — não vende nem tem estoque.
import type { Metadata } from "next";
import Link from "next/link";
import ImeiValidator from "@/components/ImeiValidator";
import OfficialChannels from "@/components/OfficialChannels";
import { warrantyText } from "@/lib/provenance";
import type { Grade } from "@/lib/prices";
import { getDemoPassportCode } from "@/lib/store";
import { loadTrustPolicy } from "@/lib/trust-policy";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Procedência verificável — Desengaveta",
  description:
    "Aqui você não compra no escuro: consulte o IMEI você mesmo nos canais oficiais (Anatel e Celular Seguro) e veja o passaporte digital do aparelho.",
};

const SEAL_ITEMS = [
  "Duas consultas oficiais sem restrição e vigentes (Anatel + Celular Seguro/BNCR), para cada IMEI — dual SIM, os dois",
  "Laudo técnico finalizado no padrão aberto G1–G5",
  "Saúde da bateria medida (e ciclos, quando o aparelho informa)",
  "Fotos reais do aparelho específico — frente, verso, bordas e tela ligada, com riscos e marcas à mostra",
  "Foto do IMEI na tela, discando *#06#",
  "Sem bloqueios de iCloud, Google ou gestão corporativa (MDM)",
  "Dados sanitizados",
  "Nota fiscal de entrada registrada — ou ausência declarada por quem entregou",
];

export default function ProcedenciaPage() {
  const policy = loadTrustPolicy();
  const demoCode = getDemoPassportCode();

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-4 py-10">
      <div className="text-center">
        <p className="text-sm font-semibold uppercase tracking-wide text-mint-dark">
          Procedência verificável
        </p>
        <h1 className="mt-2 text-3xl font-bold sm:text-4xl">
          Aqui você não compra no escuro. Consulte o IMEI você mesmo.
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-stone-600 dark:text-stone-300">
          A Desengaveta não vende nem tem estoque: avaliamos o aparelho com padrão aberto,
          registramos as consultas oficiais e emitimos o passaporte digital. Quem vende é a
          empresa parceira — e o selo exige dela {policy.warrantyMonths} meses de garantia
          técnica + {policy.regretDays} dias de arrependimento sem burocracia.
        </p>
        {demoCode && (
          <p className="mt-4">
            <Link href={`/passaporte/${demoCode}`} className="btn-primary">
              Ver passaporte de exemplo (demonstração)
            </Link>
          </p>
        )}
      </div>

      <section aria-label="Como ver o IMEI">
        <h2 className="text-xl font-bold">1. Veja o IMEI na tela</h2>
        <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
          Disque <strong className="font-mono">*#06#</strong> no aparelho: o IMEI aparece na
          tela, sem precisar de chip. Em dual SIM aparecem dois IMEIs — os dois precisam ser
          consultados. Não confie só na caixa ou na etiqueta: confira na tela.
        </p>
      </section>

      <section aria-label="Canais oficiais de consulta">
        <h2 className="mb-3 text-xl font-bold">2. Consulte nos canais oficiais (grátis)</h2>
        <OfficialChannels officialLinks={policy.officialLinks} />
        <p className="mt-3 text-sm text-stone-600 dark:text-stone-300">
          Não existe consulta automática por API: a Anatel usa captcha e o Celular Seguro
          exige login gov.br. Por isso, no passaporte nós registramos a consulta feita
          manualmente pela empresa parceira (fonte, resultado e data/hora) — e você pode
          repetir a consulta na hora, pelos links acima.
        </p>
      </section>

      <ImeiValidator officialLinks={policy.officialLinks} />

      <section className="card" aria-label="Como funciona o selo">
        <h2 className="text-lg font-bold">3. O selo de procedência</h2>
        <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
          O passaporte digital só é emitido quando <strong>todos</strong> os itens abaixo
          estão cumpridos. Consulta vencida (mais de {policy.checkValidityDays} dias) pede
          reconsulta; consulta com restrição revoga o passaporte.
        </p>
        <ul className="mt-3 flex flex-col gap-2 text-sm">
          {SEAL_ITEMS.map((item) => (
            <li key={item} className="flex gap-2">
              <span aria-hidden="true" className="font-bold text-mint-dark">✓</span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
          {(Object.keys(policy.gradeLabels) as Grade[]).map((grade) => (
            <p key={grade} className="flex items-center gap-2">
              <span className="badge">{grade}</span> {policy.gradeLabels[grade]}
            </p>
          ))}
        </div>
      </section>

      <section id="garantia" className="card scroll-mt-24" aria-label="Garantia do selo">
        <h2 className="text-lg font-bold">Garantia exigida pelo selo</h2>
        <p className="mt-1 text-sm">{warrantyText(policy)}</p>
        <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">
          Aparelho com selo e garantia menor que isso não está cumprindo o padrão —
          desconfie e nos avise.
        </p>
      </section>

      <section className="card" aria-label="Limites honestos da consulta">
        <h2 className="text-lg font-bold">O que a consulta prova — e o que não prova</h2>
        <ul className="mt-2 flex flex-col gap-2 text-sm">
          <li>
            <strong>Prova:</strong> que, na data/hora registrada, aquele IMEI não constava
            com restrição nas bases oficiais consultadas.
          </li>
          <li>
            <strong>Não prova sozinha:</strong> procedência absoluta. “Sem restrição na data
            da consulta” não é garantia de que nunca haverá registro posterior — por isso a
            consulta tem validade de {policy.checkValidityDays} dias no selo e você pode
            reconsultar quando quiser.
          </li>
          <li>
            <strong>Privacidade:</strong> o passaporte mostra o aparelho, não o dono
            anterior — sem nome, CPF ou dados pessoais (LGPD). O IMEI completo só aparece na
            página do passaporte, acessada pelo código/QR do anúncio.
          </li>
        </ul>
      </section>
    </div>
  );
}
