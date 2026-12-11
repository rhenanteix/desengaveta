// Cabeçalho da landing: navegação e contato. Sem login/cadastro aqui —
// os portais internos existem, mas não são promovidos na vitrine.
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { t } from "@/lib/i18n";
import { consumerBrand } from "@/lib/brands";

export default function Header() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem("dg-theme");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const isDark = saved ? saved === "dark" : prefersDark;
    setDark(isDark);
    document.documentElement.classList.toggle("dark", isDark);
  }, []);

  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    window.localStorage.setItem("dg-theme", next ? "dark" : "light");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-honey-soft bg-cream/90 backdrop-blur dark:border-stone-700 dark:bg-stone-900/90">
      <div aria-hidden="true" className="h-0.5 bg-gradient-to-r from-mint to-honey" />
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="flex shrink-0 items-center gap-2 whitespace-nowrap text-lg font-bold text-ink dark:text-cream sm:text-xl">
          <img src="/brand/mascot.png" alt="" width={40} height={40} className="dg-wiggle-hover h-10 w-10 rounded-2xl object-cover object-[center_30%] ring-1 ring-honey-soft" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
          <span>{consumerBrand.name}</span>
          <span className="badge hidden sm:inline-flex">{t.brand.b2b}</span>
        </Link>
        <nav aria-label="Navegação principal" className="hidden items-center gap-4 whitespace-nowrap text-[13px] font-medium lg:flex xl:gap-5 xl:text-sm">
          <Link href="/#produtos">{t.nav.products}</Link>
          <Link href="/#como-funciona">{t.nav.howItWorks}</Link>
          <Link href="/#empresas">{t.nav.business}</Link>
          <Link href="/simulador">{t.nav.simulator}</Link>
          <Link href="/#codigo-aberto">{t.nav.openSource}</Link>
          <Link href="/#faq">{t.nav.faq}</Link>
        </nav>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggle}
            aria-label={t.nav.toggleTheme}
            aria-pressed={dark}
            className="rounded-2xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-600"
          >
            {dark ? "☀️" : "🌙"}
          </button>
          <Link href="/#contato" className="btn-primary whitespace-nowrap px-3.5 py-2 text-sm sm:px-4">
            {t.nav.contact}
          </Link>
        </div>
      </div>
    </header>
  );
}
