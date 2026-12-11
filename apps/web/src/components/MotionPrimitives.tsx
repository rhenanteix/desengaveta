// Primitivas de movimento da landing: entrada suave ao rolar (once),
// barras animadas e respeito a prefers-reduced-motion. Sem dependências.
"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Reveal from "./Reveal";

/** Fade-up ao entrar na viewport (uma vez). Delega ao Reveal, que já
 *  respeita reduced-motion e nunca deixa conteúdo invisível. */
export function FadeUp({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <Reveal delay={delay} className={className}>
      {children}
    </Reveal>
  );
}

/** Observa um elemento uma única vez; com reduced-motion, visível já. */
export function useInViewOnce<T extends HTMLElement>(threshold = 0.35) {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold },
    );
    observer.observe(el);
    const fallback = window.setTimeout(() => setInView(true), 2500);
    return () => {
      observer.disconnect();
      window.clearTimeout(fallback);
    };
  }, [threshold]);
  return { ref, inView };
}

/** Barra de reputação/oferta: anima a largura ao entrar na viewport e
 *  transiciona suavemente quando o cenário (alvo) muda. */
export function AnimatedBar({
  widthPct,
  className = "bg-forest",
  delayMs = 0,
}: {
  widthPct: number;
  className?: string;
  delayMs?: number;
}) {
  const { ref, inView } = useInViewOnce<HTMLDivElement>();
  return (
    <div
      ref={ref}
      className="h-2 overflow-hidden rounded-full bg-paper dark:bg-stone-800"
      role="presentation"
    >
      <div
        className={`offer-bar h-full rounded-full ${className}`}
        style={{
          width: inView ? `${Math.min(100, Math.max(0, widthPct))}%` : "0%",
          transitionDelay: `${delayMs}ms`,
        }}
      />
    </div>
  );
}
