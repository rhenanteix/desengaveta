// Cabeçalho da landing: navegação e contato. Sem login/cadastro aqui —
// os portais internos existem, mas não são promovidos na landing
// (posicionamento Marco A: avaliamos e orientamos; quem compra/vende são
// as empresas parceiras). Ver docs/decisions/0011-posicionamento-sem-vitrine.md.
"use client";

import Link from "next/link";
import { useState } from "react";
import { consumerBrand } from "@/lib/brands";
import { instagramUrl } from "@/lib/brands";
import { t } from "@/lib/i18n";

const links = [
  { label: t.nav.howItWorks, href: "/#como-funciona" },
  { label: t.nav.grading, href: "/#grading" },
  { label: t.nav.business, href: "/#empresas" },
  { label: t.nav.simulator, href: "/simulador" },
  { label: t.nav.openSource, href: "/#codigo-aberto" },
  { label: t.nav.faq, href: "/#faq" },
];

export default function Header() {
  const [open, setOpen] = useState(false);
  const instaHandle = (() => {
    try {
      return "@" + new URL(instagramUrl).pathname.replace(/\//g, "");
    } catch {
      return "@desengaveta";
    }
  })();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-cream/90 backdrop-blur transition-colors dark:border-stone-700 dark:bg-stone-900/90">
      <div aria-hidden="true" className="h-0.5 bg-gradient-to-r from-forest to-amber2" />
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-forest focus:px-4 focus:py-2 focus:text-white"
      >
        Pular para o conteúdo
      </a>
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 whitespace-nowrap text-lg font-bold text-ink dark:text-cream sm:text-xl"
          onClick={() => setOpen(false)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/mascot.png"
            alt=""
            width={40}
            height={40}
            className="dg-wiggle-hover h-10 w-10 rounded-2xl object-cover object-[center_30%] ring-1 ring-honey-soft"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = "none";
            }}
          />
          <span>{consumerBrand.name}</span>
          <span className="badge hidden sm:inline-flex">{t.brand.b2b}</span>
        </Link>
        <nav
          aria-label="Navegação principal"
          className="hidden items-center gap-4 whitespace-nowrap text-[13px] font-medium lg:flex xl:gap-5 xl:text-sm"
        >
          {links.map((link) => (
            <Link key={link.href} href={link.href}>
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2 sm:gap-3">
          <a
            href={instagramUrl}
            target="_blank"
            rel="noreferrer"
            className="hidden items-center gap-1.5 text-sm font-semibold hover:text-mint-dark sm:inline-flex dark:hover:text-mint-light"
            aria-label={`Instagram da Desengaveta (${instaHandle})`}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect
                x="2.5"
                y="2.5"
                width="19"
                height="19"
                rx="5.5"
                stroke="currentColor"
                strokeWidth="2"
              />
              <circle cx="12" cy="12" r="4.2" stroke="currentColor" strokeWidth="2" />
              <circle cx="17.4" cy="6.6" r="1.3" fill="currentColor" />
            </svg>
            <span className="hidden xl:inline">{instaHandle}</span>
          </a>
          <Link
            href="/simulador"
            className="btn-primary whitespace-nowrap px-3.5 py-2 text-sm sm:px-4"
          >
            Simular / Enviar lote
          </Link>
          <button
            type="button"
            className="btn-outline px-3 py-2 text-sm lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Fechar menu" : "Abrir menu"}
            onClick={() => setOpen(!open)}
          >
            {open ? "✕" : "☰"}
          </button>
        </div>
      </div>
      {open && (
        <nav
          id="mobile-nav"
          aria-label="Navegação móvel"
          className="mx-auto flex max-w-6xl flex-col gap-1 px-4 pb-4 lg:hidden"
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
          }}
        >
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-xl px-3 py-2 font-medium hover:bg-mint-soft dark:hover:bg-stone-800"
              onClick={() => setOpen(false)}
            >
              {link.label}
            </Link>
          ))}
          <Link
            href="/simulador"
            className="rounded-xl px-3 py-2 font-medium hover:bg-forest-soft dark:hover:bg-stone-800"
            onClick={() => setOpen(false)}
          >
            Simular / Enviar lote
          </Link>
          <a
            href="/#contato"
            className="rounded-xl px-3 py-2 font-medium hover:bg-forest-soft dark:hover:bg-stone-800"
            onClick={() => setOpen(false)}
          >
            {t.nav.contact}
          </a>
          <a
            href={instagramUrl}
            target="_blank"
            rel="noreferrer"
            className="rounded-xl px-3 py-2 font-medium hover:bg-mint-soft dark:hover:bg-stone-800"
            onClick={() => setOpen(false)}
          >
            Instagram {instaHandle} ↗
          </a>
        </nav>
      )}
    </header>
  );
}
