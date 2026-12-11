// Cabeçalho com navegação, alternância de tema claro/escuro e acesso à área restrita.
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
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-bold text-xl text-ink dark:text-cream">
          <img src="/brand/logo.png" alt="" width={36} height={36} className="h-9 w-9 rounded-xl object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
          <span>{consumerBrand.name}</span>
          <span className="badge hidden sm:inline-flex">{t.brand.b2b}</span>
        </Link>
        <nav aria-label="Navegação principal" className="hidden items-center gap-5 text-sm font-medium md:flex">
          <Link href="/simulador">{t.nav.simulator}</Link>
          <Link href="/#como-funciona">{t.nav.howItWorks}</Link>
          <Link href="/#empresas">{t.nav.business}</Link>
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
          <Link href="/login" className="btn-outline px-4 py-2 text-sm">
            {t.nav.login}
          </Link>
        </div>
      </div>
    </header>
  );
}
