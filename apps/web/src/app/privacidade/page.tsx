import type { Metadata } from "next";
import { t } from "@/lib/i18n";

export const metadata: Metadata = {
  title: "Política de privacidade",
  description: "Como o Desengaveta trata os seus dados pessoais.",
};

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-bold">{t.privacy.title}</h1>
      <p role="note" className="mt-4 rounded-2xl bg-honey-soft px-4 py-3 text-sm font-semibold text-honey-dark">
        {t.privacy.reviewNotice}
      </p>
      <div className="mt-6 flex flex-col gap-4 text-stone-700 dark:text-stone-200">
        <section>
          <h2 className="text-lg font-bold">1. Quais dados coletamos</h2>
          <p className="mt-1 text-sm">
            Coletamos apenas os dados que você informa nos formulários (nome,
            e-mail, telefone/WhatsApp e, no caso de empresas, dados do lote) e
            os dados necessários à vistoria dos aparelhos (IMEI e fotos do
            aparelho). IMEI e fotos são tratados como dados pessoais.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-bold">2. Para que usamos</h2>
          <p className="mt-1 text-sm">
            Os dados servem para responder ao seu contato, gerar cotações,
            conduzir a vistoria e a recompra de lotes e emitir laudos e
            certificados. Não vendemos os seus dados.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-bold">3. Consentimento</h2>
          <p className="mt-1 text-sm">
            Os formulários pedem consentimento explícito antes do envio. O
            texto do consentimento, a versão e a data/hora são registrados
            junto ao contato.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-bold">4. Retenção e exclusão</h2>
          <p className="mt-1 text-sm">
            Os dados são mantidos por um prazo configurável (padrão de 365
            dias) e depois eliminados. Você pode pedir a exportação ou a
            exclusão dos seus dados a qualquer momento pelo e-mail de contato
            ou pela exclusão do lead.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-bold">5. Cookies</h2>
          <p className="mt-1 text-sm">
            Não usamos cookies de terceiros. A análise de acesso, quando
            ativada, usa uma ferramenta sem cookies (Plausible) e é opcional.
          </p>
        </section>
        <p className="text-sm font-semibold">{t.footer.legal}</p>
      </div>
    </article>
  );
}
