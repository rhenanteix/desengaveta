import Link from "next/link";
import { t } from "@/lib/i18n";
import { consumerBrand, b2bBrand, instagramUrl, instagramIsPlaceholder } from "@/lib/brands";

export default function Footer() {
  return (
    <footer className="border-t border-honey-soft bg-white dark:border-stone-700 dark:bg-stone-900">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3">
        <div>
          <p className="text-lg font-bold">{consumerBrand.name} · {b2bBrand.name}</p>
          <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">{t.footer.tagline}</p>
          <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">{b2bBrand.tagline}</p>
        </div>
        <nav aria-label="Links do rodapé" className="flex flex-col gap-2 text-sm">
          <Link href="/#produtos">{t.nav.products}</Link>
          <Link href="/#como-funciona">{t.nav.howItWorks}</Link>
          <Link href="/simulador">{t.nav.simulator}</Link>
          <Link href="/#contato">{t.nav.contact}</Link>
          <Link href="/#newsletter">{t.forms.newsletterTitle}</Link>
          <Link href="/privacidade">{t.footer.privacy}</Link>
          <Link href="/verificar">{t.footer.verify}</Link>
        </nav>
        <div className="text-sm">
          <p>
            Instagram:{" "}
            <a href={instagramUrl} target="_blank" rel="noreferrer" className="underline">
              @desengaveta
            </a>
            {instagramIsPlaceholder && " (perfil a confirmar)"}
          </p>
          <p className="mt-2 text-stone-500 dark:text-stone-400">{t.footer.legal}</p>
        </div>
      </div>
    </footer>
  );
}
