import Link from "next/link";
import { b2bBrand, consumerBrand, instagramUrl } from "@/lib/brands";
import { t } from "@/lib/i18n";
import { isPricesVerified } from "@/lib/prices";

export default function Footer() {
  return (
    <footer className="border-t border-line bg-white/70 dark:border-stone-700 dark:bg-stone-900/60">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-lg font-bold">
            {consumerBrand.name} · {b2bBrand.name}
          </p>
          <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">{t.footer.tagline}</p>
          <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">{b2bBrand.tagline}</p>
          <p className="mt-3 text-sm text-stone-600 dark:text-stone-300">
            Não compramos nem vendemos: avaliamos com padrão aberto e mostramos as ofertas das
            empresas.
          </p>
          <a
            href={instagramUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-block text-sm font-semibold text-mint-dark hover:underline dark:text-mint-light"
            aria-label="Instagram da Desengaveta"
          >
            ◎ @desengaveta <span aria-hidden="true">↗</span>
          </a>
        </div>
        <nav aria-label="Links do rodapé" className="flex flex-col gap-2 text-sm">
          <span className="font-bold uppercase tracking-wide text-stone-500">Navegação</span>
          <Link href="/#como-funciona">{t.nav.howItWorks}</Link>
          <Link href="/#grading">{t.nav.grading}</Link>
          <Link href="/#empresas">{t.nav.business}</Link>
          <Link href="/simulador">{t.nav.simulator}</Link>
          <Link href="/spec">Spec G1–G5 completa</Link>
          <Link href="/#codigo-aberto">{t.nav.openSource}</Link>
          <Link href="/#faq">{t.nav.faq}</Link>
        </nav>
        <nav aria-label="Fale com a gente" className="flex flex-col gap-2 text-sm">
          <span className="font-bold uppercase tracking-wide text-stone-500">Contato</span>
          <Link href="/#contato">{t.nav.contact}</Link>
          <Link href="/#newsletter">{t.forms.newsletterTitle}</Link>
          <Link href="/privacidade">{t.footer.privacy}</Link>
          <Link href="/verificar">{t.footer.verify}</Link>
          <a href="https://github.com/rhenanteix/desengaveta" target="_blank" rel="noreferrer">
            GitHub ↗
          </a>
        </nav>
        <div className="text-sm text-stone-600 dark:text-stone-300">
          <span className="font-bold uppercase tracking-wide text-stone-500">Preços</span>
          <p className="mt-2">
            {isPricesVerified()
              ? "Base de preços verificada publicada — metodologia aberta."
              : "Valores de exemplo enquanto a base verificada não é publicada. Nenhum preço aqui é promessa."}
          </p>
          <p className="mt-2">{t.footer.legal}</p>
        </div>
      </div>
      <div className="border-t border-line dark:border-stone-700">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-4 py-4 text-xs text-stone-500 dark:text-stone-400">
          <span>Desengaveta / Aferi · Tecnologia para novos ciclos.</span>
          <span>Feito no Brasil. De código aberto. ↗</span>
        </div>
      </div>
    </footer>
  );
}
