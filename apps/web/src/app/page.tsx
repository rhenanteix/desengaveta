import Link from "next/link";
import Mascot from "@/components/Mascot";
import LeadForm from "@/components/LeadForm";
import CostBreakdown from "@/components/CostBreakdown";
import { t } from "@/lib/i18n";
import { isPricesVerified } from "@/lib/prices";
import { consumerBrand, b2bBrand } from "@/lib/brands";

export default function HomePage() {
  const verified = isPricesVerified();
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-16 px-4 py-10">
      {/* Hero */}
      <section className="grid items-center gap-8 md:grid-cols-2" aria-labelledby="hero-title">
        <div className="flex flex-col gap-5">
          <span className="badge self-start">{t.hero.badge}</span>
          <h1 id="hero-title" className="text-4xl font-extrabold leading-tight sm:text-5xl">
            {t.hero.title}
          </h1>
          <p className="text-lg text-stone-600 dark:text-stone-300">{t.hero.subtitle}</p>
          {!verified && (
            <p role="note" className="rounded-2xl bg-honey-soft px-3 py-2 text-sm font-semibold text-honey-dark">
              {t.hero.sampleNotice}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <Link href="/simulador" className="btn-primary">{t.hero.ctaSimulator}</Link>
            <a href="#lista-de-espera" className="btn-honey">{t.hero.ctaWaitlist}</a>
            <a href="#empresas" className="btn-outline">{t.hero.ctaBusiness}</a>
          </div>
        </div>
        <div className="flex flex-col items-center gap-2">
          <Mascot size={260} />
          <p className="text-sm text-stone-500 dark:text-stone-400">
            {consumerBrand.name} · {consumerBrand.tagline}
          </p>
        </div>
      </section>

      {/* Como funciona */}
      <section id="como-funciona" aria-labelledby="how-title">
        <h2 id="how-title" className="text-3xl font-bold">{t.howItWorks.title}</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {t.howItWorks.steps.map((step) => (
            <article key={step.title} className="card">
              <h3 className="text-lg font-bold">{step.title}</h3>
              <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">{step.text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Cotação transparente */}
      <section aria-labelledby="quote-title">
        <h2 id="quote-title" className="text-3xl font-bold">{t.quote.title}</h2>
        <p className="mt-2 max-w-2xl text-stone-600 dark:text-stone-300">{t.quote.subtitle}</p>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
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
          <div className="card flex flex-col gap-3">
            <h3 className="text-lg font-bold">Exemplo ilustrativo</h3>
            <p className="text-sm text-stone-600 dark:text-stone-300">
              Um aparelho com revenda esperada de R$ 1.920, em bom estado, chega a
              uma oferta de R$ 1.482 depois de descontar logística, garantia,
              impostos e margem. Os números exatos dependem do modelo, da grade
              e da tabela de preços vigente — e aparecem no simulador.
            </p>
            <Link href="/simulador" className="btn-primary self-start">
              {t.hero.ctaSimulator}
            </Link>
          </div>
        </div>
      </section>

      {/* Para empresas */}
      <section id="empresas" aria-labelledby="biz-title" className="rounded-3xl bg-mint-soft p-8 dark:bg-mint-dark/20">
        <h2 id="biz-title" className="text-3xl font-bold">{t.business.title}</h2>
        <p className="mt-2 max-w-2xl text-stone-700 dark:text-stone-200">{t.business.subtitle}</p>
        <ul className="mt-6 grid gap-2 sm:grid-cols-2">
          {t.business.points.map((point) => (
            <li key={point} className="flex gap-2 text-sm font-medium">
              <span aria-hidden="true">✓</span> {point}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-stone-600 dark:text-stone-300">{t.business.note}</p>
        <a href="#interesse-b2b" className="btn-primary mt-6">{t.business.cta}</a>
      </section>

      {/* Código aberto */}
      <section id="codigo-aberto" aria-labelledby="oss-title">
        <h2 id="oss-title" className="text-3xl font-bold">{t.openSource.title}</h2>
        <p className="mt-2 max-w-2xl text-stone-600 dark:text-stone-300">{t.openSource.text}</p>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {[t.openSource.spec, t.openSource.engine, t.openSource.workflow].map((item) => (
            <div key={item} className="card text-sm font-semibold">{item}</div>
          ))}
        </div>
        <a
          href="https://github.com/rhenanteix/desengaveta"
          target="_blank"
          rel="noreferrer"
          className="btn-outline mt-6"
        >
          {t.openSource.cta} — {b2bBrand.name}
        </a>
      </section>

      {/* Formulários */}
      <section className="grid gap-6 md:grid-cols-2" aria-label="Formulários de contato">
        <div id="lista-de-espera"><LeadForm kind="waitlist" /></div>
        <div id="interesse-b2b"><LeadForm kind="b2b" /></div>
      </section>

      {/* FAQ */}
      <section id="faq" aria-labelledby="faq-title">
        <h2 id="faq-title" className="text-3xl font-bold">{t.faq.title}</h2>
        <div className="mt-6 flex flex-col gap-4">
          {t.faq.items.map((item) => (
            <details key={item.q} className="card">
              <summary className="cursor-pointer font-semibold">{item.q}</summary>
              <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">{item.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
