// Código aberto & confiança: a régua é pública, o código também.
import Link from "next/link";
import Mascot from "./Mascot";
import { FadeUp } from "./MotionPrimitives";
import { t } from "@/lib/i18n";
import { b2bBrand } from "@/lib/brands";

const BADGES = [t.openSource.spec, t.openSource.engine, t.openSource.workflow];

export default function OpenSpecSection() {
  return (
    <section id="codigo-aberto" aria-labelledby="oss-title" className="scroll-mt-24">
      <div className="grid items-center gap-8 md:grid-cols-[1fr_auto]">
        <FadeUp>
          <h2 id="oss-title" className="dg-title-accent text-3xl font-extrabold tracking-tight sm:text-4xl">
            {t.openSource.title}
          </h2>
          <p className="mt-3 max-w-2xl leading-relaxed text-inksoft dark:text-stone-300">
            {t.openSource.text}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {BADGES.map((item) => (
              <span
                key={item}
                className="inline-flex items-center rounded-full bg-forest-soft px-4 py-2 text-sm font-semibold text-forest dark:bg-forest-soft/20 dark:text-mint-light"
              >
                {item}
              </span>
            ))}
          </div>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a
              href="https://github.com/rhenanteix/desengaveta"
              target="_blank"
              rel="noreferrer"
              className="btn-outline"
            >
              {t.openSource.cta} — {b2bBrand.name}
            </a>
            <Link
              href="/spec"
              className="font-semibold text-forest underline-offset-4 hover:underline dark:text-mint-light"
            >
              Ler a Spec G1–G5 →
            </Link>
          </div>
        </FadeUp>
        <FadeUp delay={150}>
          <div className="relative mx-auto w-44 sm:w-52">
            <div
              aria-hidden="true"
              className="dg-spin-slow absolute -inset-3 rounded-full border-2 border-dashed border-line-strong/60 dark:border-stone-700"
            />
            <div className="dg-bob relative overflow-hidden rounded-[2rem] shadow-lg ring-1 ring-line dark:ring-stone-700">
              <Mascot size={208} />
            </div>
          </div>
        </FadeUp>
      </div>
    </section>
  );
}
