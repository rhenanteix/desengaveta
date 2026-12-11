// Mascote: usa /public/brand/mascot.png quando o usuário fornecer a arte
// final; caso contrário, exibe o SVG de fallback (gaveta sorridente com um
// celular saindo da gaveta).
"use client";

import { useState } from "react";

export default function Mascot({
  size = 220,
  alt = "Mascote Desengaveta: uma gaveta de madeira sorridente com um celular saindo da gaveta",
}: {
  size?: number;
  alt?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!imgFailed) {
    return (
      <img
        src="/brand/mascot.png"
        alt={alt}
        width={size}
        height={size}
        style={{ width: size, height: "auto" }}
        onError={() => setImgFailed(true)}
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      role="img"
      aria-label={alt}
    >
      {/* corpo da gaveta */}
      <rect x="35" y="55" width="130" height="115" rx="14" fill="#C98A4B" stroke="#8A5A2B" strokeWidth="4" />
      <rect x="48" y="68" width="104" height="44" rx="8" fill="#E3B77E" stroke="#8A5A2B" strokeWidth="3" />
      {/* puxador */}
      <path d="M82 90 Q100 104 118 90" fill="none" stroke="#5FB89A" strokeWidth="7" strokeLinecap="round" />
      {/* gaveta inferior / rosto */}
      <rect x="48" y="122" width="104" height="38" rx="8" fill="#D9A05B" stroke="#8A5A2B" strokeWidth="3" />
      <circle cx="80" cy="140" r="6" fill="#2B2118" />
      <circle cx="120" cy="140" r="6" fill="#2B2118" />
      <circle cx="82" cy="138" r="2" fill="#fff" />
      <circle cx="122" cy="138" r="2" fill="#fff" />
      <path d="M88 150 Q100 158 112 150" fill="none" stroke="#2B2118" strokeWidth="3" strokeLinecap="round" />
      <circle cx="68" cy="148" r="4" fill="#E87A7A" opacity="0.7" />
      <circle cx="132" cy="148" r="4" fill="#E87A7A" opacity="0.7" />
      {/* braços */}
      <path d="M35 120 Q18 112 14 96" fill="none" stroke="#C98A4B" strokeWidth="9" strokeLinecap="round" />
      <path d="M165 120 Q182 112 186 96" fill="none" stroke="#C98A4B" strokeWidth="9" strokeLinecap="round" />
      {/* pernas */}
      <path d="M78 170 L78 184" stroke="#8A5A2B" strokeWidth="9" strokeLinecap="round" />
      <path d="M122 170 L122 184" stroke="#8A5A2B" strokeWidth="9" strokeLinecap="round" />
      {/* celular saindo da gaveta */}
      <g transform="rotate(-6 100 40)">
        <rect x="82" y="8" width="36" height="58" rx="7" fill="#3A3F4A" />
        <rect x="86" y="14" width="28" height="42" rx="4" fill="#DCEFF5" />
        <circle cx="94" cy="30" r="3.5" fill="#2B2118" />
        <circle cx="106" cy="30" r="3.5" fill="#2B2118" />
        <path d="M94 40 Q100 45 106 40" fill="none" stroke="#2B2118" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="90" cy="36" r="2" fill="#E87A7A" opacity="0.7" />
        <circle cx="110" cy="36" r="2" fill="#E87A7A" opacity="0.7" />
      </g>
    </svg>
  );
}
