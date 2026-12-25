import { Ball } from './Football';

/**
 * Drawings for the juniors page (release 0.121.1, design "Sunny pitch"; yellow sky like the printed
 * posters since 0.132.0): the pitch and sun behind the hero, and four
 * children in the club's green and yellow kit (two girls, one with braids and one in a headscarf, and two boys), the
 * same kit for girls and boys. Decorative: the hero's text says the same.
 */
export function PitchBackdrop() {
  return (
    <>
    {/* from md: the pitch has a fixed height, so on a wide screen the text on the right stays on the yellow */}
    <svg aria-hidden="true" viewBox="0 0 1280 200" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 hidden h-[160px] w-full rtl:-scale-x-100 md:block">
      <path d="M0 45 C 330 15 760 40 1280 5 L1280 200 L0 200 Z" fill="#3DAF2C" />
      <path d="M640 200 L700 40 M520 200 L590 40" stroke="#ffffff" strokeWidth="4" vectorEffect="non-scaling-stroke" opacity=".55" />
    </svg>
    <svg aria-hidden="true" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMax slice" className="pointer-events-none absolute inset-0 h-full w-full rtl:-scale-x-100 md:hidden">
      <circle cx="1130" cy="120" r="70" fill="#ffffff" />
      <circle cx="1130" cy="120" r="96" fill="none" stroke="#ffffff" strokeWidth="6" strokeDasharray="14 18" />
      <path d="M0 570 C 330 490 760 560 1280 470 L1280 720 L0 720 Z" fill="#3DAF2C" />
      <path d="M640 720 L700 540 M520 720 L590 548" stroke="#ffffff" strokeWidth="4" opacity=".55" />
    </svg>
    </>
  );
}

const EYES = (x1: number, x2: number, y: number, r = 4) => <><circle cx={x1} cy={y} r={r} fill="#0b0b0b" /><circle cx={x2} cy={y} r={r} fill="#0b0b0b" /></>;
const SMILE = (x1: number, x2: number, y: number) => <path d={`M${x1} ${y} Q${(x1 + x2) / 2} ${y + 10} ${x2} ${y}`} stroke="#0b0b0b" strokeWidth="4" fill="none" strokeLinecap="round" />;

const KID = {
  // boy with an afro, green #5
  afro: (
    <>
      <ellipse cx="70" cy="226" rx="48" ry="8" fill="#1f7a14" opacity=".35" />
      <path d="M56 156 L44 220 M84 156 L106 214" stroke="#8a5a3c" strokeWidth="14" strokeLinecap="round" />
      <rect x="44" y="136" width="52" height="32" rx="10" fill="#0b0b0b" />
      <rect x="38" y="80" width="64" height="68" rx="20" fill="#3DAF2C" stroke="#ffffff" strokeWidth="4" />
      <text x="70" y="128" textAnchor="middle" fontFamily="Figtree, sans-serif" fontWeight="900" fontSize="26" fill="#ffffff">5</text>
      <path d="M42 94 L18 70 M98 94 L124 112" stroke="#8a5a3c" strokeWidth="12" strokeLinecap="round" />
      <circle cx="70" cy="50" r="28" fill="#8a5a3c" />
      <circle cx="70" cy="34" r="24" fill="#1d1d1d" /><circle cx="50" cy="44" r="14" fill="#1d1d1d" /><circle cx="90" cy="44" r="14" fill="#1d1d1d" />
      {EYES(62, 80, 56, 3.5)}{SMILE(60, 80, 68)}
    </>
  ),
  // girl with braids, yellow #7
  braids: (
    <>
      <ellipse cx="90" cy="288" rx="58" ry="10" fill="#1f7a14" opacity=".35" />
      <path d="M70 200 L55 280 M110 200 L135 270" stroke="#5b3a29" strokeWidth="16" strokeLinecap="round" />
      <rect x="58" y="175" width="64" height="40" rx="12" fill="#0b0b0b" />
      <rect x="52" y="100" width="76" height="86" rx="24" fill="#EDF70F" />
      <text x="90" y="160" textAnchor="middle" fontFamily="Figtree, sans-serif" fontWeight="900" fontSize="34" fill="#0b0b0b">7</text>
      <path d="M58 116 L20 150 M122 116 L160 90" stroke="#5b3a29" strokeWidth="14" strokeLinecap="round" />
      <circle cx="90" cy="70" r="36" fill="#5b3a29" />
      <path d="M58 58 C 60 20 120 20 122 58 C 112 40 70 40 58 58 Z" fill="#1d1d1d" />
      <path d="M60 60 C 40 80 40 110 50 130 M120 60 C 140 80 140 110 130 130" stroke="#1d1d1d" strokeWidth="10" strokeLinecap="round" fill="none" />
      {EYES(78, 102, 72)}{SMILE(78, 102, 88)}
    </>
  ),
  // girl in a headscarf, green #10
  scarf: (
    <>
      <ellipse cx="90" cy="306" rx="58" ry="10" fill="#1f7a14" opacity=".35" />
      <path d="M72 210 L68 298 M108 210 L118 298" stroke="#c98a5e" strokeWidth="16" strokeLinecap="round" />
      <rect x="58" y="185" width="64" height="40" rx="12" fill="#0b0b0b" />
      <rect x="52" y="110" width="76" height="86" rx="24" fill="#3DAF2C" stroke="#ffffff" strokeWidth="4" />
      <text x="90" y="170" textAnchor="middle" fontFamily="Figtree, sans-serif" fontWeight="900" fontSize="34" fill="#ffffff">10</text>
      <path d="M56 126 L28 80 M124 126 L152 80" stroke="#c98a5e" strokeWidth="14" strokeLinecap="round" />
      <path d="M50 78 C 50 20 130 20 130 78 L130 118 L50 118 Z" fill="#0b0b0b" />
      <circle cx="90" cy="80" r="30" fill="#c98a5e" />
      {EYES(80, 100, 80)}{SMILE(78, 102, 94)}
    </>
  ),
  // boy with red hair, yellow #3
  red: (
    <>
      <ellipse cx="80" cy="262" rx="52" ry="9" fill="#1f7a14" opacity=".35" />
      <path d="M64 180 L58 256 M96 180 L104 256" stroke="#f1c9a5" strokeWidth="15" strokeLinecap="round" />
      <rect x="50" y="158" width="60" height="36" rx="12" fill="#0b0b0b" />
      <rect x="44" y="92" width="72" height="78" rx="22" fill="#EDF70F" />
      <text x="80" y="146" textAnchor="middle" fontFamily="Figtree, sans-serif" fontWeight="900" fontSize="30" fill="#0b0b0b">3</text>
      <path d="M48 106 L22 138 M112 106 L138 138" stroke="#f1c9a5" strokeWidth="13" strokeLinecap="round" />
      <circle cx="80" cy="62" r="32" fill="#f1c9a5" />
      <path d="M48 60 C 46 20 114 20 112 56 C 100 44 70 40 48 60 Z" fill="#d18a2b" />
      {EYES(70, 90, 64)}{SMILE(68, 92, 78)}
    </>
  ),
} as const;

/** One of the four children, about 180 × 320 (the boy with the afro 140 × 240), feet at the bottom. */
export const Kid = ({ name }: { name: keyof typeof KID }) => KID[name];

/** The four children and a ball, about 720 × 340, to place in a drawing. */
export function Kids() {
  return (
    <>
      <g transform="translate(0 100)">{KID.afro}</g>
      <g transform="translate(130 30)">{KID.braids}</g>
      <g transform="translate(350 10)">{KID.scarf}</g>
      <g transform="translate(540 60)">{KID.red}</g>
      {/* the ball */}
      <ellipse cx="326" cy="329" rx="30" ry="6" fill="#1f7a14" opacity=".35" />
      <Ball x={324} y={300} r={27} />
    </>
  );
}

export const KidsPlaying = ({ className = '' }: { className?: string }) => (
  <svg aria-hidden="true" viewBox="0 0 720 340" className={className}><Kids /></svg>
);

/** A football for the facts. */
export const BallIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 56 56" className="size-14"><Ball x={28} y={28} r={25} /></svg>
);
