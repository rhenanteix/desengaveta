// Mascote interativo da landing: flutua, inclina seguindo o cursor,
// balança no hover e conversa — clique para ouvir a próxima frase.
"use client";

import { useEffect, useRef, useState } from "react";
import Mascot from "@/components/Mascot";

const PHRASES = [
  "Oi! Tem celular parado aí?",
  "A gente precifica. Quem compra disputa.",
  "Preço explicado, linha a linha.",
  "Laudo e certificado no final, tá?",
  "Clica de novo, vai. Eu gosto.",
];

export default function MascotBuddy({ size = 132 }: { size?: number }) {
  const [phrase, setPhrase] = useState(0);
  const [jumps, setJumps] = useState(0);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const reduced = useRef(false);

  useEffect(() => {
    reduced.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
  }, []);

  function onMove(e: React.MouseEvent<HTMLButtonElement>) {
    if (reduced.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: px * 6, y: -py * 5 });
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <p
        key={phrase}
        aria-live="polite"
        className="dg-speech relative max-w-[220px] rounded-2xl rounded-bl-md bg-white px-4 py-2.5 text-sm font-semibold text-ink shadow-md ring-1 ring-honey-soft dark:bg-stone-900 dark:text-cream dark:ring-stone-700"
      >
        {PHRASES[phrase]}
      </p>
      <button
        type="button"
        aria-label="Mascote Desengaveta — clique para conversar"
        onClick={() => {
          setPhrase((p) => (p + 1) % PHRASES.length);
          if (!reduced.current) setJumps((j) => j + 1);
        }}
        onMouseMove={onMove}
        onMouseLeave={() => setTilt({ x: 0, y: 0 })}
        className="group relative cursor-pointer rounded-[1.9rem] focus-visible:outline-none"
      >
        <span
          aria-hidden="true"
          className="dg-pulse-soft absolute inset-0 rounded-[1.9rem] bg-mint-light/45 dark:bg-mint-dark/25"
        />
        <span
          key={jumps}
          className={`dg-mascot-tilt dg-wiggle-hover relative block overflow-hidden rounded-[1.9rem] shadow-lg ring-4 ring-white dark:ring-stone-800 ${jumps > 0 ? "dg-jump" : "dg-bob"}`}
          style={{
            transform: `perspective(500px) rotateY(${tilt.x}deg) rotateX(${tilt.y}deg)`,
          }}
        >
          <Mascot size={size} alt="" />
        </span>
      </button>
    </div>
  );
}
