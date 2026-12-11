// Fluxo animado do lote: avança sozinho, o mascote caminha pela linha
// de progresso e cada passo é clicável. Pausa no hover/foco e não
// auto-avança com prefers-reduced-motion.
"use client";

import { useEffect, useRef, useState } from "react";
import { t } from "@/lib/i18n";

const ICONS = [
  // enviar lote (caixa)
  "M4 8l8-4 8 4v8l-8 4-8-4V8zm0 0l8 4 8-4M12 12v8",
  // precificar (etiqueta)
  "M4 4h7l9 9-7 7-9-9V4zm3.5 3.5h.01",
  // ofertas (mãos/disputa)
  "M8 12h8M12 8v8M5 5a7 7 0 1014 0 7 7 0 00-14 0z",
  // vistoria (lupa)
  "M11 5a6 6 0 104.2 10.2L20 20M11 8v3l2 2",
  // escolher (check)
  "M5 13l4 4L19 7",
  // certificado (selo)
  "M12 4l2.2 2 3-.4 1 2.9 2.8 1.2-1.2 2.8 1.2 2.8-2.8 1.2-1 2.9-3-.4L12 21l-2.2-2-3 .4-1-2.9L3 15.3l1.2-2.8L3 9.7l2.8-1.2 1-2.9 3 .4L12 4z",
];

// v4: verde/mel alternando; coral só num acento pontual.
const STEP_TONES = [
  "bg-mint-dark",
  "bg-honey-dark",
  "bg-mint-dark",
  "bg-honey-dark",
  "bg-coral-dark",
  "bg-mint-dark",
];

export default function AnimatedFlow() {
  const steps = t.flow.steps;
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduced = useRef(false);

  useEffect(() => {
    reduced.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
  }, []);

  useEffect(() => {
    if (paused || reduced.current) return;
    const id = window.setInterval(
      () => setActive((a) => (a + 1) % steps.length),
      2400,
    );
    return () => window.clearInterval(id);
  }, [paused, steps.length]);

  const progress = (active / (steps.length - 1)) * 100;

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {/* Linha de progresso com o mascote caminhando */}
      <div className="relative mx-2 mb-10 mt-14 hidden md:block" aria-hidden="true">
        <div className="h-2 rounded-full bg-honey-soft dark:bg-stone-800" />
        <div
          className="dg-flow-progress absolute left-0 top-0 h-2 rounded-full bg-gradient-to-r from-mint to-honey"
          style={{ width: `${progress}%` }}
        />
        <div
          className="dg-flow-mascot absolute -top-12 -translate-x-1/2"
          style={{ left: `${progress}%` }}
        >
          <div className="dg-bob h-11 w-11 overflow-hidden rounded-2xl shadow-lg ring-2 ring-white dark:ring-stone-800">
            <img
              src="/brand/mascot.png"
              alt=""
              width={44}
              height={44}
              className="h-full w-full object-cover object-[center_30%]"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = "none";
              }}
            />
          </div>
        </div>
      </div>

      <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {steps.map((step, i) => {
          const isActive = i === active;
          return (
            <li key={step.title}>
              <button
                type="button"
                data-active={isActive}
                aria-current={isActive ? "step" : undefined}
                onClick={() => setActive(i)}
                className={`dg-flow-step card w-full text-left ${
                  isActive
                    ? "border-mint-light bg-mint-soft/50 dark:border-mint-dark dark:from-mint-dark/25 dark:bg-mint-dark/20"
                    : ""
                }`}
              >
                <span className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-colors ${
                      isActive
                        ? `${STEP_TONES[i]} scale-105 text-white shadow-md`
                        : "bg-honey-soft text-honey-dark dark:bg-stone-800 dark:text-honey-light"
                    }`}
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
                      <path d={ICONS[i]} />
                    </svg>
                  </span>
                  <span className="text-sm font-bold uppercase tracking-wide text-stone-500 dark:text-stone-400">
                    Passo {i + 1}
                  </span>
                </span>
                <span className="mt-3 block text-lg font-bold">{step.title}</span>
                <span className="mt-1.5 block text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                  {step.text}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <p className="mt-4 text-center text-xs text-stone-500 dark:text-stone-400">
        {t.flow.demoNote}
      </p>
    </div>
  );
}
