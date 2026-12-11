"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

import { instagramUrl } from "@/lib/brands";

const links = [
  ["Vender / Trocar", "/#vender"],
  ["Comprar seminovo", "/#comprar"],
  ["Como funciona", "/#vitrine"],
  ["Para empresas", "/empresas"],
];

export default function Header() {
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const pathname = usePathname();
  const home = pathname === "/";
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem("dg-theme");
    } catch {
      /* Storage can be disabled. */
    }
    const next =
      !home && (saved ? saved === "dark" : matchMedia("(prefers-color-scheme: dark)").matches);
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
  }, [home]);
  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("dg-theme", next ? "dark" : "light");
    } catch {
      /* Keep the in-session preference. */
    }
  }
  return (
    <header className="site-header">
      <a href="#conteudo" className="skip-link">
        Pular para o conteúdo
      </a>
      <div className="header-inner">
        <Link
          href="/"
          aria-label="Desengaveta — início"
          className="brand-lockup"
          onClick={() => setOpen(false)}
        >
          <Image src="/brand/mascot.png" alt="" width={48} height={48} />
          <span>
            desengaveta<span className="brand-period">.</span>
          </span>
        </Link>
        <nav className="desktop-nav" aria-label="Navegação principal">
          {links.map(([label, href]) => (
            <Link key={href} href={href}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="header-actions">
          {!home && (
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Alternar tema claro/escuro"
              aria-pressed={dark}
              className="theme-toggle"
            >
              {dark ? "☀" : "☾"}
            </button>
          )}
          <a
            href={instagramUrl}
            target="_blank"
            rel="noreferrer"
            className="header-insta"
            aria-label="Instagram da Desengaveta (@desengaveta)"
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
            <span className="desktop-only-label">@desengaveta</span>
          </a>
          <Link href="/login" className="login-link">
            Entrar <span aria-hidden="true">↗</span>
          </Link>
          <a href="/#interesse-b2b" className="header-cta">
            Vamos conversar <span aria-hidden="true">↗</span>
          </a>
          <button
            type="button"
            className="menu-toggle"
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
          className="mobile-nav"
          aria-label="Navegação móvel"
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setOpen(false);
              document.querySelector<HTMLButtonElement>(".menu-toggle")?.focus();
            }
          }}
        >
          {links.map(([label, href]) => (
            <Link key={href} href={href} onClick={() => setOpen(false)}>
              {label}
            </Link>
          ))}
          <a href="/simulador" onClick={() => setOpen(false)}>
            Simular meu aparelho ↗
          </a>
          <a href={instagramUrl} target="_blank" rel="noreferrer" onClick={() => setOpen(false)}>
            Instagram @desengaveta ↗
          </a>
          <a href="/#interesse-b2b" onClick={() => setOpen(false)}>
            Vamos conversar ↗
          </a>
        </nav>
      )}
    </header>
  );
}
