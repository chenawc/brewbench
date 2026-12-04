/**
 * Hero illustration: a warm home coffee corner (espresso machine, grinder, pour-over on a scale,
 * gooseneck kettle) in morning light. Fixed colours: it's an image, so it looks the same in both
 * themes. Decorative; the hero copy carries the meaning.
 */
export function CounterIllustration({ className }: { className?: string }) {
  const ink = "#2B1D14";
  const roast = "#6B5444";
  const crema = "#C8743A";
  const cream = "#FAF6F0";
  const steel = "#E6DACA";
  const coffee = "#5A3420";

  return (
    <svg viewBox="0 0 560 400" className={className} role="presentation" aria-hidden focusable="false">
      <defs>
        <linearGradient id="cw-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F6EDE1" />
          <stop offset="1" stopColor="#EFE3D3" />
        </linearGradient>
        <radialGradient id="cw-sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#F3D38E" stopOpacity="0.75" />
          <stop offset="1" stopColor="#F3D38E" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="cw-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#D8BC98" />
          <stop offset="1" stopColor="#C9A87F" />
        </linearGradient>
      </defs>

      {/* Wall, arched window and morning light */}
      <rect width="560" height="400" fill="url(#cw-wall)" />
      <circle cx="455" cy="110" r="150" fill="url(#cw-sun)" />
      <path d="M392 210 V110 a63 63 0 0 1 126 0 V210 Z" fill={cream} stroke="#E8DAC6" strokeWidth="6" />
      <path d="M455 47 V210 M392 140 H518" stroke="#E8DAC6" strokeWidth="4" />
      {/* Light falling across the wall */}
      <path d="M392 210 L300 330 H480 L518 210 Z" fill="#F6DFA8" opacity="0.22" />

      {/* Shelf with cups and a plant */}
      <rect x="40" y="70" width="150" height="8" rx="4" fill={roast} opacity="0.55" />
      <path d="M60 70 h26 l-3 -22 h-20 Z" fill={cream} stroke={steel} strokeWidth="2" />
      <path d="M96 70 h26 l-3 -22 h-20 Z" fill={crema} opacity="0.85" />
      <rect x="140" y="50" width="26" height="20" rx="5" fill={roast} opacity="0.8" />
      <path d="M153 50 c-10 -14 -16 -22 -12 -32 c8 4 12 14 12 32 Z" fill="#7F9A7A" />
      <path d="M153 50 c8 -12 14 -20 22 -22 c0 10 -10 18 -22 22 Z" fill="#93AC8E" />

      {/* Counter */}
      <rect x="0" y="330" width="560" height="70" fill="url(#cw-wood)" />
      <rect x="0" y="328" width="560" height="6" fill="#E3CBAB" />
      <ellipse cx="160" cy="336" rx="110" ry="6" fill={ink} opacity="0.12" />
      <ellipse cx="320" cy="335" rx="44" ry="5" fill={ink} opacity="0.12" />
      <ellipse cx="460" cy="335" rx="90" ry="5" fill={ink} opacity="0.1" />

      {/* Espresso machine */}
      <g>
        <rect x="70" y="104" width="180" height="14" rx="5" fill={steel} />
        <rect x="88" y="94" width="20" height="12" rx="3" fill={cream} stroke={steel} strokeWidth="2" />
        <rect x="114" y="94" width="20" height="12" rx="3" fill={cream} stroke={steel} strokeWidth="2" />
        <rect x="70" y="116" width="180" height="214" rx="20" fill={crema} />
        <rect x="70" y="116" width="180" height="62" rx="20" fill="#D4844B" />
        <rect x="70" y="160" width="180" height="18" fill="#D4844B" />
        {/* Gauges */}
        <circle cx="128" cy="148" r="17" fill={cream} stroke={ink} strokeWidth="3" />
        <circle cx="192" cy="148" r="17" fill={cream} stroke={ink} strokeWidth="3" />
        <path d="M128 148 l8 -8 M192 148 l-6 -10" stroke={ink} strokeWidth="2.5" strokeLinecap="round" />
        {/* Group head + portafilter */}
        <rect x="134" y="196" width="52" height="20" rx="5" fill={steel} />
        <rect x="128" y="214" width="64" height="13" rx="6" fill={ink} />
        <rect x="186" y="217" width="64" height="8" rx="4" fill={ink} />
        {/* Espresso pouring into a cup */}
        <path d="M152 227 V266 M168 227 V266" stroke={coffee} strokeWidth="3" strokeLinecap="round" />
        <path d="M138 264 h44 v16 a14 14 0 0 1 -14 14 h-16 a14 14 0 0 1 -14 -14 Z" fill={cream} />
        <path d="M182 270 a8 8 0 0 1 0 14" stroke={cream} strokeWidth="4" fill="none" />
        {/* Drip tray */}
        <rect x="88" y="296" width="144" height="22" rx="6" fill={ink} opacity="0.85" />
        <path d="M100 302 H220 M100 308 H220 M100 314 H220" stroke={roast} strokeWidth="1.5" />
        {/* Steam wand */}
        <path d="M244 190 c14 0 16 10 16 26 V280" stroke={steel} strokeWidth="6" strokeLinecap="round" fill="none" />
        <circle cx="244" cy="190" r="6" fill={ink} />
      </g>

      {/* Grinder */}
      <g>
        <path d="M290 112 h62 l-10 54 h-42 Z" fill={cream} opacity="0.9" stroke={steel} strokeWidth="3" />
        <path d="M296 140 h50 l-5 26 h-40 Z" fill={coffee} opacity="0.9" />
        <circle cx="306" cy="144" r="3" fill="#8A5636" />
        <circle cx="318" cy="150" r="3" fill="#8A5636" />
        <circle cx="331" cy="143" r="3" fill="#8A5636" />
        <rect x="288" y="104" width="66" height="10" rx="5" fill={ink} />
        <rect x="292" y="166" width="58" height="164" rx="16" fill={ink} />
        <circle cx="321" cy="198" r="14" fill={crema} />
        <path d="M321 198 l0 -9" stroke={cream} strokeWidth="3" strokeLinecap="round" />
        <rect x="304" y="244" width="34" height="52" rx="9" fill={roast} />
        <rect x="312" y="272" width="18" height="22" rx="4" fill={steel} />
      </g>

      {/* Pour-over on a scale, with a gooseneck kettle pouring */}
      <g>
        <rect x="378" y="314" width="112" height="16" rx="6" fill={ink} />
        <rect x="418" y="319" width="32" height="6" rx="2" fill="#E2B45A" />
        <path d="M402 274 h64 a4 4 0 0 1 4 4 v14 a22 22 0 0 1 -22 22 h-28 a22 22 0 0 1 -22 -22 v-14 a4 4 0 0 1 4 -4 Z" fill={cream} opacity="0.75" stroke={steel} strokeWidth="2.5" />
        <path d="M404 296 h60 v2 a16 16 0 0 1 -16 14 h-28 a16 16 0 0 1 -16 -14 Z" fill={coffee} opacity="0.85" />
        <path d="M400 232 h68 l-20 40 h-28 Z" fill={cream} stroke={steel} strokeWidth="2.5" />
        <rect x="396" y="228" width="76" height="7" rx="3.5" fill={steel} />
        {/* Kettle */}
        <rect x="484" y="262" width="54" height="68" rx="16" fill={ink} />
        <rect x="492" y="252" width="38" height="12" rx="6" fill={ink} />
        <circle cx="511" cy="247" r="5" fill={crema} />
        <path d="M538 276 c16 0 16 36 0 36" stroke={ink} strokeWidth="6" fill="none" strokeLinecap="round" />
        <path d="M488 300 c-20 -6 -30 -40 -38 -62 l-4 -6" stroke={ink} strokeWidth="6" fill="none" strokeLinecap="round" />
        <path d="M449 233 c-3 4 -6 10 -8 20" stroke="#B9D4E4" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.9" />
      </g>

      {/* Steam */}
      <g stroke="#FFFFFF" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.8">
        <path d="M430 222 c-6 -10 6 -14 0 -24 c-5 -8 4 -12 2 -18" />
        <path d="M444 220 c-5 -8 5 -12 0 -20" />
      </g>
    </svg>
  );
}
