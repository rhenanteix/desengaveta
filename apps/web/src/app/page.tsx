import Link from "next/link";
import HeroSection from "@/components/HeroSection";
import GradingSpecInteractive from "@/components/GradingSpecInteractive";
import B2BFleetSection from "@/components/B2BFleetSection";
import OpenSpecSection from "@/components/OpenSpecSection";
import FaqAccordion from "@/components/FaqAccordion";
import LeadForm from "@/components/LeadForm";
import CostBreakdown from "@/components/CostBreakdown";
import Mascot from "@/components/Mascot";
import { FadeUp } from "@/components/MotionPrimitives";
import { t } from "@/lib/i18n";
import { isPricesVerified, loadPricingConfig } from "@/lib/prices";

const STEP_ICONS = [
  "M6 3h12v18H6zM9 7h6M9 11h.01M12 11h.01M15 11h.01M9 15h.01M12 15h.01M15 15h.01",
  "M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3zm-2 8l2 2 4-4",
  "M4 7h16M4 17h16M7 12h10M15 5l2 2-2 2M9 15l-2 2 2 2" ,
  "M6 3h9l5 5v13a1 1 0 01-1 1H6a1 1 0 01-1-1V4a1 1 0 011-1zm3 9l2 2 4-4",
];

const STEPS = [
  {
    title: "Avaliação aberta & referência",
    text: "Simule um aparelho ou envie a planilha da frota. A referência sai explicada linha a linha — mercado, grade e deduções, sem caixa-preta.",
    href: "/simulador",
    hrefLabel: "Simular agora",
  },
  {
    title: "Vistoria técnica & apagamento",
    text: "Parceiros homologados conferem aparelho por aparelho (G1–G5), geram o laudo técnico e sanitizam os dados no padrão NIST 800-88.",
    href: "/spec",
    hrefLabel: "Ver os critérios",
  },
  {
    title: "Disputa & ofertas transparentes",
    text: "Compradores B2B disputam vendo o mesmo laudo — com confiabilidade após a vistoria e prazo de pagamento à mostra, lado a lado.",
    href: "/empresa",
    hrefLabel: "Enviar meu lote",
  },
  {
    title: "Pagamento, laudo e certificado",
    text: "Acerto combinado fora da plataforma, laudo público por aparelho e certificado de sanitização do lote pronto para auditoria.",
    href: "/verificar",
    hrefLabel: "Verificar um certificado",
  },
];

export default function HomePage() {
  const verified = isPricesVerified();
  const gradeFactors = loadPricingConfig().gradeFactors;
  return (
    <div className="overflow-x-clip">
      {/* Hero: proposta + card de ofertas (demonstração rotulada) */}
      <section
        className="relative bg-gradient-to-br from-forest-soft/70 via-cream to-amber2-soft/60 dark:from-stone-900 dark:via-stone-950 dark:to-stone-950"
        aria-labelledby="hero-title"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-28 -top-28 h-96 w-96 rounded-full bg-forest-soft blur-3xl dark:bg-forest/10"
        />
        <HeroSection verified={verified} />
      </section>

      {/* Faixa editorial com a proposta em frases curtas */}
      <div
        className="dg-marquee overflow-hidden bg-forest py-3"
        aria-label={t.marquee.join(". ")}
      >
        <div className="dg-marquee-track" aria-hidden="true">
          {[0, 1].map((copy) => (
            <span key={copy} className="flex shrink-0 items-center">
              {t.marquee.map((phrase) => (
                <span
                  key={`${copy}-${phrase}`}
                  className="tnum flex items-center gap-3 px-5 text-sm font-semibold text-white/95"
                >
                  <span className="h-2 w-2 rounded-full bg-amber2" />
                  {phrase}
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>

      <div className="mx-auto flex max-w-6xl flex-col gap-24 px-4 py-20">
        {/* Como funciona na prática */}
        <section id="como-funciona" aria-labelledby="flow-title" className="scroll-mt-24">
          <FadeUp>
            <h2 id="flow-title" className="dg-title-accent text-3xl font-extrabold tracking-tight sm:text-4xl">
              Como funciona na prática
            </h2>
            <p className="mt-3 max-w-2xl text-lg leading-relaxed text-inksoft dark:text-stone-300">
              Quatro passos, um padrão só — do envio da planilha ao certificado,
              cada etapa com laudo verificável e conta aberta.
            </p>
          </FadeUp>
          <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, i) => (
              <FadeUp key={step.title} delay={i * 120}>
                <article className="card dg-lift group flex h-full flex-col gap-3 transition-all duration-200 hover:-translate-y-0.5">
                  <div className="flex items-center justify-between">
                    <span
                      aria-hidden="true"
                      className="flex h-12 w-12 items-center justify-center rounded-2xl bg-forest-soft text-forest transition-transform duration-300 group-hover:scale-110 dark:bg-forest-soft/20 dark:text-mint-light"
                    >
                      <svg
                        viewBox="0 0 24 24"
                        className="h-6 w-6"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d={STEP_ICONS[i]} />
                      </svg>
                    </span>
                    <span className="tnum font-mono text-sm font-bold text-muted">
                      Passo {i + 1}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold tracking-tight">{step.title}</h3>
                  <p className="flex-1 text-sm leading-relaxed text-inksoft dark:text-stone-300">
                    {step.text}
                  </p>
                  <Link
                    href={step.href}
                    className="font-semibold text-forest underline-offset-4 hover:underline dark:text-mint-light"
                  >
                    {step.hrefLabel} →
                  </Link>
                </article>
              </FadeUp>
            ))}
          </div>
        </section>

        {/* Padrão aberto G1–G5 interativo + conta aberta */}
        <section id="grading" aria-labelledby="grading-title" className="scroll-mt-24">
          <FadeUp>
            <h2 id="grading-title" className="dg-title-accent text-3xl font-extrabold tracking-tight sm:text-4xl">
              Padrão aberto G1–G5 &amp; preço explicado
            </h2>
            <p className="mt-3 max-w-2xl text-lg leading-relaxed text-inksoft dark:text-stone-300">
              Clique nos grades e veja os critérios de bancada e o fator de
              referência de cada um. É a mesma régua para pessoa física, frota
              e comprador — pública e versionada.
            </p>
          </FadeUp>
          <FadeUp delay={120}>
            <div className="mt-9">
              <GradingSpecInteractive gradeFactors={gradeFactors} />
            </div>
          </FadeUp>
          <div className="mt-9 grid items-start gap-5 md:grid-cols-2">
            <FadeUp>
              <CostBreakdown
                verified={verified}
                breakdown={{
                  resaleExpected: 1920,
                  logistics: 35,
                  expectedRepair: 0,
                  warranty: 58,
                  taxes: 115,
                  margin: 230,
                  offered: 1482,
                }}
              />
            </FadeUp>
            <FadeUp delay={120}>
              <div className="card dg-lift flex flex-col gap-3">
                <h3 className="text-lg font-bold tracking-tight">Exemplo ilustrativo</h3>
                <p className="text-sm leading-relaxed text-inksoft dark:text-stone-300">
                  Um aparelho com revenda esperada de{' '}
                  <span className="tnum font-semibold">R$ 1.920</span>, em bom
                  estado, chega a uma oferta de{' '}
                  <span className="tnum font-semibold">R$ 1.482</span> depois de
                  descontar logística, garantia, impostos e margem. Os números
                  exatos dependem do modelo, da grade e da tabela vigente — e
                  aparecem no simulador.
                </p>
                <p className="rounded-2xl bg-forest-soft px-4 py-3 text-sm font-semibold text-forest dark:bg-forest-soft/20 dark:text-mint-light">
                  Igual ou melhor que o declarado, o preço não cai. Pior, cada
                  desconto vem itemizado — nunca abaixo do piso.
                </p>
                <Link href="/simulador" className="btn-primary self-start">
                  {t.hero.ctaSimulator}
                </Link>
              </div>
            </FadeUp>
          </div>
        </section>

        {/* B2B: frotas e lotes */}
        <B2BFleetSection />

        {/* Código aberto & confiança */}
        <OpenSpecSection />

        {/* Contato + newsletter — sem login, sem cadastro */}
        <section
          id="contato"
          aria-labelledby="contact-title"
          className="scroll-mt-24 rounded-[2rem] border border-line bg-amber2-soft/60 p-6 dark:border-stone-700 dark:bg-stone-900 sm:p-10"
        >
          <FadeUp>
            <h2 id="contact-title" className="dg-title-accent text-3xl font-extrabold tracking-tight sm:text-4xl">
              {t.contact.title}
            </h2>
            <p className="mt-3 max-w-2xl text-lg leading-relaxed text-inksoft dark:text-stone-300">
              {t.contact.subtitle}
            </p>
          </FadeUp>
          <div className="mt-9 grid items-start gap-6 md:grid-cols-2">
            <FadeUp>
              <div id="interesse-b2b" className="scroll-mt-24">
                <LeadForm kind="contact" />
              </div>
            </FadeUp>
            <FadeUp delay={120}>
              <div className="flex flex-col gap-6">
                <div id="newsletter" className="scroll-mt-24">
                  <LeadForm kind="newsletter" />
                </div>
                <div className="card flex items-center gap-4">
                  <div className="dg-bob w-20 shrink-0 overflow-hidden rounded-3xl ring-1 ring-line dark:ring-stone-700">
                    <Mascot size={80} alt="" />
                  </div>
                  <p className="text-sm leading-relaxed text-inksoft dark:text-stone-300">
                    {t.contact.newsletterText} E se tiver um celular parado em
                    casa,{' '}
                    <Link
                      href="/simulador"
                      className="font-semibold text-forest underline-offset-4 hover:underline dark:text-mint-light"
                    >
                      simula aqui rapidinho
                    </Link>
                    .
                  </p>
                </div>
              </div>
            </FadeUp>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" aria-labelledby="faq-title" className="scroll-mt-24">
          <FadeUp>
            <h2 id="faq-title" className="dg-title-accent text-3xl font-extrabold tracking-tight sm:text-4xl">
              {t.faq.title}
            </h2>
          </FadeUp>
          <FaqAccordion />
        </section>
      </div>
    </div>
  );
}
