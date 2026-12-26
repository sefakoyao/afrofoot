import { Ball } from '@afrofoot/ui/football';
import { Kid } from './JuniorKids';

/**
 * Drawings for the juniors page (release 0.121.1, design "Sunny pitch"; yellow sky like the printed
 * posters since 0.132.0): the pitch and sun behind the hero, and the four children (JuniorKids) with a ball. Decorative: the hero's text says the same.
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

/** The four children and a ball, about 720 × 340, to place in a drawing. */
export function Kids() {
  return (
    <>
      <g transform="translate(0 100)"><Kid name="afro" /></g>
      <g transform="translate(130 30)"><Kid name="braids" /></g>
      <g transform="translate(350 10)"><Kid name="scarf" /></g>
      <g transform="translate(540 60)"><Kid name="red" /></g>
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
