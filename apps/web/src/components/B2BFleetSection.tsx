// Seção B2B da landing: captação de frotas com triagem por parceiros
// técnicos, laudo, certificado de apagamento e destinação responsável.
// CTAs para rotas reais (/empresa, /spec, /verificar).
import Link from "next/link";
import { FadeUp } from "./MotionPrimitives";

const BENEFITS = [
  {
    audience: "TI / Operações",
    title: "Frota fora sem dor de cabeça",
    text: "Você envia a planilha do lote, a gente organiza coleta, triagem e vistoria com parceiros técnicos homologados — e devolve laudo por IMEI, não uma caixa de aparelhos.",
    points: ["Importação CSV/XLSX do inventário", "Pré-cotação em faixa por aparelho", "Coleta e recebimento conferidos por IMEI"],
  },
  {
    audience: "Financeiro / Patrimonial",
    title: "Baixa patrimonial com lastro",
    text: "Cada aparelho sai com grade G1–G5, preço de referência explicado e oferta disputada por compradores. O financeiro aprova com número auditável, não com achismo.",
    points: ["Referência × ofertas lado a lado", "Proposta final itemizada por aparelho", "Disputa transparente entre compradores"],
  },
  {
    audience: "Compliance / Jurídico",
    title: "Dados apagados, prova anexada",
    text: "Sanitização registrada no padrão NIST 800-88, com certificado público do lote e laudos verificáveis — o material que auditoria e cliente pedem, pronto.",
    points: ["Certificado NIST 800-88 por lote", "Laudo técnico público por aparelho", "Destinação responsável (revenda, peças, reciclagem)"],
  },
];

export default function B2BFleetSection() {
  return (
    <section
      id="empresas"
      aria-labelledby="biz-title"
      className="scroll-mt-24 rounded-[2rem] border border-line bg-paper p-6 dark:border-stone-700 dark:bg-stone-900 sm:p-10"
    >
      <FadeUp>
        <h2 id="biz-title" className="dg-title-accent text-3xl font-extrabold tracking-tight sm:text-4xl">
          Empresas &amp; lotes: frota parada vira processo, não problema
        </h2>
        <p className="mt-3 max-w-2xl leading-relaxed text-inksoft dark:text-stone-300">
          Aparelhos corporativos parados são inventário, risco de dados e custo
          de guarda. A Desengaveta avalia com padrão aberto, organiza a vistoria
          com parceiros técnicos e coloca compradores para disputar — com laudo
          e certificado em cada etapa.
        </p>
      </FadeUp>
      <div className="mt-9 grid gap-5 lg:grid-cols-3">
        {BENEFITS.map((b, i) => (
          <FadeUp key={b.title} delay={i * 120}>
            <article className="card flex h-full flex-col gap-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-line-strong">
              <p className="text-xs font-bold uppercase tracking-wide text-forest dark:text-mint-light">
                {b.audience}
              </p>
              <h3 className="text-xl font-bold tracking-tight">{b.title}</h3>
              <p className="text-sm leading-relaxed text-inksoft dark:text-stone-300">{b.text}</p>
              <ul className="mt-auto flex flex-col gap-1.5 text-sm">
                {b.points.map((p) => (
                  <li key={p} className="flex gap-2">
                    <span aria-hidden="true" className="font-bold text-success">✓</span>
                    {p}
                  </li>
                ))}
              </ul>
            </article>
          </FadeUp>
        ))}
      </div>
      <FadeUp delay={150}>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link href="/empresa" className="btn-primary px-7 py-4 text-base">
            Enviar lote B2B
          </Link>
          <Link href="/spec" className="btn-outline px-6 py-4 text-base">
            Ver a Spec G1–G5
          </Link>
          <Link
            href="/verificar"
            className="font-semibold text-forest underline-offset-4 hover:underline dark:text-mint-light"
          >
            Verificar um certificado →
          </Link>
        </div>
      </FadeUp>
    </section>
  );
}
