import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "API v1 de parceiro — Desengaveta",
  description:
    "Documentação da API de procedência verificável: chaves, IMEI, fotos sem EXIF, passaporte e garantia.",
};

const ROUTES: [string, string, string][] = [
  ["POST", "/api/v1/imei/validate", "Valida formato/Luhn do IMEI (público, não armazena)"],
  ["POST", "/api/v1/devices/{id}/provenance/checks", "Registra consulta manual no canal oficial"],
  ["POST", "/api/v1/devices/{id}/provenance/checks/run", "Provedor externo contratado (501 sem configuração)"],
  ["GET", "/api/v1/devices/{id}/provenance/checklist", "Checklist do selo"],
  ["POST", "/api/v1/devices/{id}/passport", "Emite o passaporte (checklist completo)"],
  ["GET", "/api/v1/passports/{codigo}", "Passaporte público sem PII"],
  ["POST", "/api/v1/devices/{id}/photos", "Upload de foto com remoção de EXIF"],
  ["GET", "/api/v1/photos/{id}", "Serve a foto limpa"],
  ["GET", "/api/v1/warranty/terms", "Termos vigentes da garantia (versão + hash)"],
  ["POST", "/api/v1/devices/{id}/warranty/accept", "Aceite dos termos pela vendedora parceira"],
  ["POST", "/api/v1/devices/{id}/warranty/sale", "Registra venda e prazos (7 dias / 12 meses)"],
  ["GET", "/api/v1/devices/{id}/warranty/term", "Termo de garantia em PDF"],
  ["POST/GET/PATCH", "/api/v1/devices/{id}/warranty/claims", "Acionamentos de garantia"],
  ["GET", "/api/v1/openapi.json", "OpenAPI 3.1 completo"],
];

export default function ApiDocsPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wide text-mint-dark">
          Para empresas parceiras
        </p>
        <h1 className="mt-2 text-3xl font-bold">API v1 — procedência verificável</h1>
        <p className="mt-2 text-stone-600 dark:text-stone-300">
          A Desengaveta é intermediário neutro: avalia o aparelho, registra a procedência e
          emite o passaporte digital. Quem vende e responde pela garantia é a empresa parceira.
          A autenticação é por chave de API da organização (<code>Authorization: Bearer dg_live_…</code>),
          com escopos por rota e isolamento entre organizações.
        </p>
      </div>

      <section className="card" aria-label="Consulta de IMEI">
        <h2 className="font-bold">Consulta de IMEI: a verdade primeiro</h2>
        <p className="mt-2 text-sm">
          Não existe API oficial pública da Anatel (Celular Legal, com captcha) nem do Celular
          Seguro/BNCR (login gov.br) — e contornar isso é proibido. Os caminhos legítimos são o{" "}
          <strong>registro manual assistido</strong> (a parceira consulta no canal oficial e
          registra fonte, status, data e evidência) e um <strong>provedor externo
          autorizado/contratado</strong> configurado no servidor. Sem provedor configurado, a
          rota de execução responde <code>501 provider_not_configured</code> com as instruções
          manuais. Nenhum resultado é inventado.
        </p>
      </section>

      <section className="card" aria-label="Rotas">
        <h2 className="font-bold">Rotas</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-stone-200 dark:border-stone-700">
                <th className="py-2 pr-3">Método</th>
                <th className="py-2 pr-3">Rota</th>
                <th className="py-2">O que faz</th>
              </tr>
            </thead>
            <tbody>
              {ROUTES.map(([method, path, desc]) => (
                <tr key={`${method} ${path}`} className="border-b border-stone-100 dark:border-stone-800">
                  <td className="py-2 pr-3 font-mono text-xs">{method}</td>
                  <td className="py-2 pr-3 font-mono text-xs">{path}</td>
                  <td className="py-2">{desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm">
          Especificação completa (auth, erros, exemplos):{" "}
          <a className="font-semibold text-mint-dark underline" href="/api/v1/openapi.json">
            /api/v1/openapi.json
          </a>
          . Erros seguem <code>{"{ error: { code, message, details? } }"}</code> e toda resposta
          traz <code>X-Request-Id</code>. POSTs que criam registro aceitam{" "}
          <code>Idempotency-Key</code>.
        </p>
      </section>

      <section className="card" aria-label="Exemplo">
        <h2 className="font-bold">Exemplo rápido</h2>
        <pre className="mt-3 overflow-x-auto rounded-xl bg-stone-100 p-4 text-xs dark:bg-stone-800">{`curl -X POST "$BASE/api/v1/devices/$DEVICE_ID/provenance/checks" \\
  -H "Authorization: Bearer $DG_API_KEY" \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: consulta-anatel-001" \\
  -d '{"imei":"490154203237518","source":"anatel","status":"sem-restricao"}'`}</pre>
        <p className="mt-3 text-sm">
          Fotos sobem em <code>multipart/form-data</code> e o EXIF (inclusive GPS) é removido no
          servidor antes de gravar. A garantia do selo (12 meses + 7 dias) é obrigação da
          vendedora parceira: o aceite dos termos vigentes é exigido para emitir o passaporte, e
          o texto é modelo pendente de revisão jurídica.
        </p>
      </section>
    </div>
  );
}
