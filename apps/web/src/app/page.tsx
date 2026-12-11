import Link from "next/link";
import Mascot from "@/components/Mascot";
import MascotBuddy from "@/components/MascotBuddy";
import AnimatedFlow from "@/components/AnimatedFlow";
import Reveal from "@/components/Reveal";
import LeadForm from "@/components/LeadForm";
import CostBreakdown from "@/components/CostBreakdown";
import LotDemoCard from "@/components/LotDemoCard";
import CountUp from "@/components/CountUp";
import HeroFloaters from "@/components/HeroFloaters";
import { t } from "@/lib/i18n";
import { isPricesVerified } from "@/lib/prices";
import { b2bBrand } from "@/lib/brands";

// Ícones simples (traço) dos produtos — sem biblioteca de ícones.
const PRODUCT_ICONS = [
  "M4 10h16v9a2 2 0 01-2 2H6a2 2 0 01-2-2v-9zm3-6h10l3 6H4l3-6zM9 15h6",
  "M4 7h16M4 12h16M4 17h10M18 15l2 2-2 2",
  "M6 3h9l5 5v13a1 1 0 01-1 1H6a1 1 0 01-1-1V4a1 1 0 011-1zm3 9h6M9 16h6",
  "M5 20V10M12 20V4M19 20v-7",
  "M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3zm-3 9l2 2 4-4",
];
// v4: cards neutros; cor só no ícone (suave) e na tag. Verde/mel
// principais, coral/violeta/azul como acentos pontuais.
const PRODUCT_TONES = [
  { icon: "bg-coral-soft text-coral-dark dark:bg-stone-800 dark:text-coral-soft", tag: "text-coral-dark dark:text-coral-soft" },
  { icon: "bg-mint-soft text-mint-dark dark:bg-stone-800 dark:text-mint-light", tag: "text-mint-dark dark:text-mint-light" },
  { icon: "bg-grape-soft text-grape-dark dark:bg-stone-800 dark:text-grape-soft", tag: "text-grape-dark dark:text-grape-soft" },
  { icon: "bg-honey-soft text-honey-dark dark:bg-stone-800 dark:text-honey-light", tag: "text-honey-dark dark:text-honey-light" },
  { icon: "bg-sky2-soft text-sky2-dark dark:bg-stone-800 dark:text-sky2-soft", tag: "text-sky2-dark dark:text-sky2-soft" },
];
const AUDIENCE_TONES = [
  "border-t-4 border-t-coral/70",
  "border-t-4 border-t-mint/70",
  "border-t-4 border-t-honey/80",
];

export default function HomePage() {
  const verified = isPricesVerified();
  return (
    <div className="overflow-x-clip">
      {/* Hero: simples de entender em 10 segundos, mascote interagindo. */}
      <section
        className="relative bg-gradient-to-br from-mint-soft/70 via-cream to-honey-soft/60 dark:from-stone-900 dark:via-stone-950 dark:to-stone-950"
        aria-labelledby="hero-title"
      >
        <div
          aria-hidden="true"
          className="dg-blob pointer-events-none absolute -right-28 -top-28 h-96 w-96 bg-mint-light/40 blur-3xl dark:bg-mint-dark/15"
        />
        <div
          aria-hidden="true"
          className="dg-blob pointer-events-none absolute -left-32 top-64 h-72 w-72 bg-honey-light/35 blur-3xl dark:bg-honey-dark/10"
        />
        <HeroFloaters />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-12 md:grid-cols-[1.05fr_0.95fr] md:pt-20">
          <div className="flex flex-col gap-5">
            <span className="badge dg-rise self-start">{t.hero.badge}</span>
            <h1
              id="hero-title"
              className="dg-rise dg-rise-1 text-4xl font-extrabold leading-[1.06] tracking-tight sm:text-5xl lg:text-[3.4rem]"
            >
              Celular parado na gaveta? Ele vale{" "}
              <span className="text-mint-dark dark:text-mint-light">mais</span> do
              que você imagina.
            </h1>
            <p className="dg-rise dg-rise-2 max-w-xl text-lg leading-relaxed text-stone-600 dark:text-stone-300">
              {t.hero.subtitle}
            </p>
            {!verified && (
              <p
                role="note"
                className="dg-rise dg-rise-2 max-w-xl rounded-2xl bg-white/80 px-4 py-3 text-sm font-semibold text-honey-dark ring-1 ring-honey-soft dark:bg-stone-900 dark:text-honey-light"
              >
                {t.hero.sampleNotice}
              </p>
            )}
            <div className="dg-rise dg-rise-3 flex flex-wrap items-center gap-3">
              <a
                href="#contato"
                className="btn-primary px-7 py-4 text-base"
              >
                {t.hero.ctaContact}
              </a>
              <a href="#como-funciona" className="btn-outline px-6 py-4 text-base">
                {t.hero.ctaHow}
              </a>
              <Link
                href="/simulador"
                className="font-semibold text-mint-dark underline-offset-4 hover:underline dark:text-mint-light"
              >
                {t.hero.ctaSimulator} →
              </Link>
            </div>
            <ul className="dg-rise dg-rise-3 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-stone-600 dark:text-stone-300">
              {t.hero.trust.map((item) => (
                <li key={item} className="flex items-center gap-1.5">
                  <span aria-hidden="true" className="text-mint-dark dark:text-mint-light">
                    ✓
                  </span>
                  {item}
                </li>
              ))}
            </ul>
            <dl className="dg-rise dg-rise-3 grid max-w-xl grid-cols-4 gap-3" aria-label="Números da demonstração ao lado">
              {[
                { value: 48, label: "aparelhos no lote demo", tone: "text-mint-dark dark:text-mint-light" },
                { value: 3, label: "ofertas disputando", tone: "text-honey-dark dark:text-honey-light" },
                { value: 6, label: "passos até o certificado", tone: "text-mint-dark dark:text-mint-light" },
                { value: 5, label: "grades no padrão aberto", tone: "text-honey-dark dark:text-honey-light" },
              ].map((stat) => (
                <div key={stat.label} className="rounded-2xl bg-white/80 px-3 py-3 text-center shadow-sm ring-1 ring-white dark:bg-stone-900/80 dark:ring-stone-700">
                  <dd className={`text-2xl font-extrabold sm:text-3xl ${stat.tone}`}>
                    <CountUp value={stat.value} />
                  </dd>
                  <dt className="mt-1 text-[11px] font-semibold leading-tight text-stone-500 dark:text-stone-400">{stat.label}</dt>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative dg-rise dg-rise-2 pt-36 sm:pt-40">
            <div className="absolute left-0 top-0 z-10 sm:left-4">
              <MascotBuddy size={124} />
            </div>
            <LotDemoCard />
          </div>
        </div>
      </section>

      {/* Faixa em movimento com a proposta em frases curtas. */}
      <div
        className="dg-marquee overflow-hidden bg-mint-dark py-3"
        aria-label={t.marquee.join(". ")}
      >
        <div className="dg-marquee-track" aria-hidden="true">
          {[0, 1].map((copy) => (
            <span key={copy} className="flex shrink-0 items-center">
              {t.marquee.map((phrase) => (
                <span
                  key={`${copy}-${phrase}`}
                  className="flex items-center gap-3 px-5 text-sm font-semibold text-white/95"
                >
                  <span className="h-2 w-2 rounded-full bg-honey-light" />
                  {phrase}
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>

      <div className="mx-auto flex max-w-6xl flex-col gap-24 px-4 py-20">
        {/* O que fazemos, em 10 segundos */}
        <section aria-labelledby="ten-seconds-title">
          <Reveal>
            <h2
              id="ten-seconds-title"
              className="dg-title-accent text-3xl font-extrabold tracking-tight sm:text-4xl"
            >
              {t.inTenSeconds.title}
            </h2>
            <p className="mt-3 max-w-2xl text-lg leading-relaxed text-stone-600 dark:text-stone-300">
              {t.inTenSeconds.subtitle}
            </p>
          </Reveal>
          <div className="mt-9 grid gap-5 md:grid-cols-3">
            {t.inTenSeconds.items.map((item, i) => (
              <Reveal key={item.title} delay={i * 120}>
                <article className={`card dg-lift h-full ${AUDIENCE_TONES[i % AUDIENCE_TONES.length]}`}>
                  <p className="badge">{item.tone}</p>
                  <h3 className="mt-4 text-xl font-bold">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                    {item.text}
                  </p>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Produtos */}
        <section id="produtos" aria-labelledby="products-title" className="scroll-mt-24">
          <Reveal>
            <h2
              id="products-title"
              className="dg-title-accent text-3xl font-extrabold tracking-tight sm:text-4xl"
            >
              {t.products.title}
            </h2>
            <p className="mt-3 max-w-2xl text-lg leading-relaxed text-stone-600 dark:text-stone-300">
              {t.products.subtitle}
            </p>
          </Reveal>
          <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {t.products.items.map((product, i) => (
              <Reveal key={product.name} delay={(i % 3) * 120}>
                <article className="card dg-lift group h-full">
                  <span
                    aria-hidden="true"
                    className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-transform duration-300 group-hover:scale-110 ${PRODUCT_TONES[i % PRODUCT_TONES.length].icon}`}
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
                      <path d={PRODUCT_ICONS[i % PRODUCT_ICONS.length]} />
                    </svg>
                  </span>
                  <h3 className="mt-4 text-lg font-bold">{product.name}</h3>
                  <p className={`text-xs font-bold uppercase tracking-wide ${PRODUCT_TONES[i % PRODUCT_TONES.length].tag}`}>
                    {product.tag}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                    {product.text}
                  </p>
                </article>
              </Reveal>
            ))}
            <Reveal delay={240}>
              <article className="dg-lift flex h-full flex-col justify-between gap-4 rounded-3xl bg-mint-dark p-6 text-white shadow-lg shadow-mint/20">
                <div>
                  <h3 className="text-lg font-bold">Não sabe por onde começar?</h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/90">
                    Conta pra gente o que você tem parado aí. A gente indica o
                    caminho — sem compromisso e sem cadastro.
                  </p>
                </div>
                <a
                  href="#contato"
                  className="btn self-start bg-white font-semibold text-mint-dark hover:bg-mint-soft"
                >
                  {t.hero.ctaContact}
                </a>
              </article>
            </Reveal>
          </div>
        </section>

        {/* Fluxo animado do lote */}
        <section id="como-funciona" aria-labelledby="flow-title" className="scroll-mt-24">
          <Reveal>
            <h2 id="flow-title" className="dg-title-accent text-3xl font-extrabold tracking-tight sm:text-4xl">
              {t.flow.title}
            </h2>
            <p className="mt-3 max-w-2xl text-lg leading-relaxed text-stone-600 dark:text-stone-300">
              {t.flow.subtitle}
            </p>
          </Reveal>
          <Reveal delay={120}>
            <AnimatedFlow />
          </Reveal>
        </section>

        {/* Cotação transparente */}
        <section aria-labelledby="quote-title">
          <Reveal>
            <h2 id="quote-title" className="dg-title-accent text-3xl font-extrabold tracking-tight sm:text-4xl">
              {t.quote.title}
            </h2>
            <p className="mt-3 max-w-2xl leading-relaxed text-stone-600 dark:text-stone-300">
              {t.quote.subtitle}
            </p>
          </Reveal>
          <div className="mt-9 grid items-start gap-5 md:grid-cols-2">
            <Reveal>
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
            </Reveal>
            <Reveal delay={120}>
              <div className="card dg-lift flex flex-col gap-3">
                <h3 className="text-lg font-bold">Exemplo ilustrativo</h3>
                <p className="text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                  Um aparelho com revenda esperada de R$ 1.920, em bom estado, chega a
                  uma oferta de R$ 1.482 depois de descontar logística, garantia,
                  impostos e margem. Os números exatos dependem do modelo, da grade
                  e da tabela de preços vigente — e aparecem no simulador.
                </p>
                <p className="rounded-2xl bg-mint-soft px-4 py-3 text-sm font-semibold text-mint-dark dark:bg-mint-dark/20 dark:text-mint-light">
                  Igual ou melhor que o declarado, o preço não cai. Pior, cada
                  desconto vem itemizado — nunca abaixo do piso.
                </p>
                <Link href="/simulador" className="btn-primary self-start">
                  {t.hero.ctaSimulator}
                </Link>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Para empresas — tom formal e confiável */}
        <section
          id="empresas"
          aria-labelledby="biz-title"
          className="scroll-mt-24 rounded-[2rem] bg-gradient-to-br from-mint-soft/80 to-honey-soft/50 p-8 ring-1 ring-mint-light/70 dark:from-mint-dark/20 dark:to-stone-900 dark:ring-stone-700 sm:p-10"
        >
          <Reveal>
            <h2 id="biz-title" className="dg-title-accent text-3xl font-extrabold tracking-tight sm:text-4xl">
              {t.business.title}
            </h2>
            <p className="mt-3 max-w-2xl leading-relaxed text-stone-700 dark:text-stone-200">
              {t.business.subtitle}
            </p>
            <ul className="mt-7 grid gap-3 sm:grid-cols-2">
              {t.business.points.map((point) => (
                <li
                  key={point}
                  className="flex gap-2 rounded-2xl bg-white/80 px-4 py-3 text-sm font-medium dark:bg-stone-900/70"
                >
                  <span aria-hidden="true" className="text-mint-dark dark:text-mint-light">
                    ✓
                  </span>
                  {point}
                </li>
              ))}
            </ul>
            <p className="mt-5 text-sm text-stone-600 dark:text-stone-300">
              {t.business.note}
            </p>
            <a href="#contato" className="btn-primary mt-6 px-7 py-4">
              {t.business.cta}
            </a>
          </Reveal>
        </section>

        {/* Quem ganha */}
        <section aria-labelledby="audiences-title">
          <Reveal>
            <h2
              id="audiences-title"
              className="dg-title-accent text-3xl font-extrabold tracking-tight sm:text-4xl"
            >
              {t.audiences.title}
            </h2>
          </Reveal>
          <div className="mt-9 grid gap-5 md:grid-cols-3">
            {t.audiences.items.map((item, i) => (
              <Reveal key={item.title} delay={i * 120}>
                <article className={`card dg-lift flex h-full flex-col gap-3 ${AUDIENCE_TONES[i % AUDIENCE_TONES.length]}`}>
                  <h3 className="text-lg font-bold">{item.title}</h3>
                  <p className="flex-1 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                    {item.text}
                  </p>
                  <a
                    href="#contato"
                    className="font-semibold text-mint-dark underline-offset-4 hover:underline dark:text-mint-light"
                  >
                    {item.cta} →
                  </a>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Código aberto */}
        <section id="codigo-aberto" aria-labelledby="oss-title" className="scroll-mt-24">
          <div className="grid items-center gap-8 md:grid-cols-[1fr_auto]">
            <Reveal>
              <h2 id="oss-title" className="dg-title-accent text-3xl font-extrabold tracking-tight sm:text-4xl">
                {t.openSource.title}
              </h2>
              <p className="mt-3 max-w-2xl leading-relaxed text-stone-600 dark:text-stone-300">
                {t.openSource.text}
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                {[t.openSource.spec, t.openSource.engine, t.openSource.workflow].map(
                  (item, i) => (
                    <span
                      key={item}
                      className={`badge px-4 py-2 text-sm ${
                        [
                          "bg-mint-soft text-mint-dark dark:bg-mint-dark/30 dark:text-mint-light",
                          "bg-honey-soft text-honey-dark dark:bg-stone-800 dark:text-honey-light",
                          "bg-sage-soft text-mint-dark dark:bg-stone-800 dark:text-mint-light",
                        ][i]
                      }`}
                    >
                      {item}
                    </span>
                  ),
                )}
              </div>
              <a
                href="https://github.com/rhenanteix/desengaveta"
                target="_blank"
                rel="noreferrer"
                className="btn-outline mt-7"
              >
                {t.openSource.cta} — {b2bBrand.name}
              </a>
            </Reveal>
            <Reveal delay={150}>
              <div className="relative mx-auto w-44 sm:w-52">
                <div
                  aria-hidden="true"
                  className="dg-spin-slow absolute -inset-3 rounded-full border-2 border-dashed border-honey-light/70 dark:border-stone-700"
                />
                <div className="dg-bob relative overflow-hidden rounded-[2rem] shadow-lg ring-1 ring-honey-soft">
                  <Mascot size={208} />
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Contato + newsletter — sem login, sem cadastro */}
        <section id="contato" aria-labelledby="contact-title" className="scroll-mt-24 rounded-[2rem] bg-gradient-to-br from-honey-soft/70 to-cream p-6 ring-1 ring-honey-soft dark:from-stone-900 dark:to-stone-900 dark:ring-stone-700 sm:p-10">
          <Reveal>
            <h2
              id="contact-title"
              className="dg-title-accent text-3xl font-extrabold tracking-tight sm:text-4xl"
            >
              {t.contact.title}
            </h2>
            <p className="mt-3 max-w-2xl text-lg leading-relaxed text-stone-600 dark:text-stone-300">
              {t.contact.subtitle}
            </p>
          </Reveal>
          <div className="mt-9 grid items-start gap-6 md:grid-cols-2">
            <Reveal>
              <div id="interesse-b2b" className="scroll-mt-24">
                <LeadForm kind="contact" />
              </div>
            </Reveal>
            <Reveal delay={120}>
              <div className="flex flex-col gap-6">
                <div id="newsletter" className="scroll-mt-24">
                  <LeadForm kind="newsletter" />
                </div>
                <div className="card flex items-center gap-4">
                  <div className="dg-bob w-20 shrink-0 overflow-hidden rounded-3xl ring-1 ring-honey-soft">
                    <Mascot size={80} alt="" />
                  </div>
                  <p className="text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                    {t.contact.newsletterText} E se tiver um celular parado em
                    casa,{" "}
                    <Link
                      href="/simulador"
                      className="font-semibold text-mint-dark underline-offset-4 hover:underline dark:text-mint-light"
                    >
                      simula aqui rapidinho
                    </Link>
                    .
                  </p>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" aria-labelledby="faq-title" className="scroll-mt-24">
          <Reveal>
            <h2 id="faq-title" className="dg-title-accent text-3xl font-extrabold tracking-tight sm:text-4xl">
              {t.faq.title}
            </h2>
          </Reveal>
          <div className="mt-9 flex flex-col gap-4">
            {t.faq.items.map((item, i) => (
              <Reveal key={item.q} delay={Math.min(i, 3) * 80}>
                <details className="card dg-lift group">
                  <summary className="cursor-pointer list-none font-semibold marker:hidden">
                    {item.q}
                    <span
                      aria-hidden="true"
                      className="float-right text-mint-dark transition-transform group-open:rotate-45 dark:text-mint-light"
                    >
                      +
                    </span>
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                    {item.a}
                  </p>
                </details>
              </Reveal>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
