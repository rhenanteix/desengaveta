// Para empresas: página dedicada ao interesse B2B (lotes e frotas).
// Reusa o mesmo formulário da landing; o envio grava um lead B2B com
// consentimento registrado.
import LeadForm from "@/components/LeadForm";
import Mascot from "@/components/Mascot";

export const metadata = {
  title: "Para empresas — Desengaveta / Aferi Lotes",
  description:
    "Sua empresa tem celulares parados? Envie um lote, receba uma pré-avaliação transparente e um certificado de apagamento de dados.",
};

export default function EmpresasPage() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10">
      <div className="flex flex-wrap items-start gap-6">
        <Mascot size={120} />
        <div className="min-w-[240px] flex-1">
          <h1 className="text-3xl font-bold">Para empresas — lotes e frotas</h1>
          <p className="mt-2 text-stone-600 dark:text-stone-300">
            Troca de frota, aparelhos de ex-funcionários ou aparelhos parados na empresa: envie um
            lote, acompanhe a pré-avaliação e a vistoria e receba um certificado de apagamento de
            dados por aparelho. Quem compra são as empresas compradoras parceiras — nós avaliamos,
            precificamos com padrão aberto e organizamos as ofertas. Sem promessas de preço: você vê
            a conta antes de decidir.
          </p>
          <ul className="mt-4 list-disc pl-5 text-sm text-stone-600 dark:text-stone-300">
            <li>Pré-avaliação por aparelho, com faixa e cascata de custos.</li>
            <li>Preço travado: se o aparelho chegar como descrito, o valor não muda.</li>
            <li>Laudo de vistoria e certificado de apagamento verificável.</li>
          </ul>
        </div>
      </div>
      <div className="max-w-2xl">
        <LeadForm kind="b2b" />
      </div>
    </div>
  );
}
