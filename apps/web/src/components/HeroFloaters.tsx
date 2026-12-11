// Dois chips discretos flutuando no hero (v4: sem parallax, sem
// bolinhas — movimento não compete com o texto). Decorativo
// (aria-hidden), escondido em telas pequenas e desligado com
// prefers-reduced-motion via CSS (.dg-float-a).

const CHIPS = [
  {
    text: "G1 · Excelente",
    className: "left-[2%] top-28",
  },
  {
    text: "Preço explicado ✓",
    className: "right-[3%] top-24",
  },
];

export default function HeroFloaters() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 hidden lg:block"
    >
      {CHIPS.map((chip) => (
        <span
          key={chip.text}
          className={`dg-float-a absolute rounded-full bg-white/85 px-3.5 py-1.5 text-[13px] font-semibold text-mint-dark shadow-sm ring-1 ring-mint-light/70 dark:bg-stone-900/85 dark:text-mint-light dark:ring-stone-700 ${chip.className}`}
        >
          {chip.text}
        </span>
      ))}
    </div>
  );
}
