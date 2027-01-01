// Logo da landing recortada via CSS a partir de /brand/logo.png, que já
// está no repositório. A versão recortada em arquivo (logo-landing.png,
// 1110×368) é binária e não subiu pelo conector, então a home ficava sem
// logo em produção. Aqui reproduzimos exatamente esse recorte: a imagem
// original (1344×756) é ampliada para 121,1% da largura do contêiner e
// deslocada -10,45% / -52,7%, o que enquadra a janela (116, 194)–(1226, 562)
// da original — o mesmo enquadramento do PNG recortado, sem arquivo novo.
export default function LandingLogo({ className = "h-11 sm:h-12" }: { className?: string }) {
  return (
    <span
      className={`relative block aspect-[1110/368] overflow-hidden ${className}`}
    >
      <img
        src="/brand/logo.png"
        alt="desengaveta"
        width={1344}
        height={756}
        className="absolute left-[-10.45%] top-[-52.7%] w-[121.1%] max-w-none"
      />
    </span>
  );
}
