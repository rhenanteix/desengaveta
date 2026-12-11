// FAQ em acordeão suave (um item aberto por vez, altura animada via
// grid-rows). Botões reais de verdade — teclado e leitor de tela felizes.
"use client";

import { useState } from "react";
import { t } from "@/lib/i18n";

export default function FaqAccordion() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  return (
    <div className="mt-9 flex flex-col gap-4">
      {t.faq.items.map((item, i) => {
        const open = openIndex === i;
        return (
          <div key={item.q} className="card !p-0 overflow-hidden transition-all duration-200 hover:border-line-strong">
            <h3>
              <button
                type="button"
                className="flex w-full items-center justify-between gap-3 px-6 py-5 text-left font-semibold transition-colors hover:text-forest dark:hover:text-mint-light"
                aria-expanded={open}
                aria-controls={`faq-panel-${i}`}
                id={`faq-button-${i}`}
                onClick={() => setOpenIndex(open ? null : i)}
              >
                {item.q}
                <span
                  aria-hidden="true"
                  className={`shrink-0 text-xl font-bold text-forest transition-transform duration-300 dark:text-mint-light ${open ? "rotate-45" : ""}`}
                >
                  +
                </span>
              </button>
            </h3>
            <div
              id={`faq-panel-${i}`}
              role="region"
              aria-labelledby={`faq-button-${i}`}
              className={`grid transition-[grid-template-rows] duration-300 ease-out ${
                open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
              }`}
            >
              <div className="overflow-hidden">
                <p className="px-6 pb-5 text-sm leading-relaxed text-inksoft dark:text-stone-300">
                  {item.a}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
