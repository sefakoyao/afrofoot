import { memo, type ReactNode } from 'react';

/**
 * The players in the training drawings (release 0.156.0): the club's yellow kit with its pattern, the goalkeeper in white
 * with gloves, opponents in black. Same style as the children on the juniors page. The number on the shirt is the one the
 * texts use. 0,0 is between the feet; about 124 tall before scaling.
 */
const G = '#3DAF2C', Y = '#EDF70F', K = '#0b0b0b', W = '#ffffff', EDGE = '#1f7a14';
const BROWN = ['#5b3a29', '#8a5a3c', '#c98a5e', '#f1c9a5'] as const, HAIR = '#1d1d1d';
const top = (c: string) => <path d="M-20 -100C-21 -127 21 -127 20 -100C12 -109 -12 -109 -20 -100Z" fill={c} />;
const LOOKS: readonly { skin: string; back?: ReactNode; hair: ReactNode }[] = [
  { skin: BROWN[0], hair: top(HAIR) },
  { skin: BROWN[1], back: <><circle cy="-110" r="19" fill={HAIR} /><circle cx="-15" cy="-104" r="11" fill={HAIR} /><circle cx="15" cy="-104" r="11" fill={HAIR} /></>, hair: <path d="M-18 -104C-14 -118 14 -118 18 -104C8 -110 -8 -110 -18 -104Z" fill={HAIR} /> },
  { skin: BROWN[3], hair: top('#b9772a') },
  { skin: BROWN[0], back: <path d="M-17 -108C-26 -98 -26 -86 -22 -78M17 -108C26 -98 26 -86 22 -78M-10 -112C-22 -104 -24 -92 -24 -88M10 -112C22 -104 24 -92 24 -88" stroke={HAIR} strokeWidth="6" strokeLinecap="round" fill="none" />, hair: top(HAIR) },
  { skin: BROWN[2], back: <circle cy="-121" r="8" fill={HAIR} />, hair: top(HAIR) },
  { skin: BROWN[1], hair: <path d="M-19 -94C-18 -72 18 -72 19 -94C10 -84 -10 -84 -19 -94Z" fill={HAIR} /> },
  { skin: BROWN[3], hair: <>{top('#3a2a1c')}<path d="M-19 -94C-18 -72 18 -72 19 -94C10 -84 -10 -84 -19 -94Z" fill="#3a2a1c" /></> },
];

/** Once in every drawing: the pattern of the club's kit. */
export const KitPattern = ({ id }: { id: string }) => (
  <defs>
    <pattern id={id} width="76" height="84" patternUnits="userSpaceOnUse" patternTransform="scale(.26) rotate(-58)">
      <rect width="76" height="84" fill={Y} />
      <path d="M2 42L20 2L38 42Z M44 2H74V34H60V18H44Z M0 48H76V55H0Z M36 60H72L54 84Z" fill={G} />
      <circle cx="8" cy="65" r="4" fill={G} /><circle cx="20" cy="65" r="4" fill={G} /><circle cx="14" cy="76" r="4" fill={G} />
    </pattern>
  </defs>
);

const SHIRT = 'M-17 -80H17Q26 -80 26 -70V-40H-26V-70Q-26 -80 -17 -80Z';
const Body = memo(function Body({ ours, n, pattern, keeper }: { ours: boolean; n: string; pattern: string; keeper: boolean }) {
  const look = LOOKS[(Number(n) + (ours ? 0 : 3)) % LOOKS.length]!, fill = `url(#${pattern})`;
  const base = !ours ? '#171717' : keeper ? W : Y, side = ours ? fill : '#3a3a3a';
  return (
    <>
      <path d="M-22 -44H22L25 -23H3L0 -31L-3 -23H-25Z" fill={!ours || keeper ? '#141414' : Y} stroke={ours ? EDGE : W} strokeWidth="1.6" />
      <path d={SHIRT} fill={base} />
      <path d="M-26 -40V-70Q-26 -80 -17 -80H-13Q-20 -66 -18 -40ZM26 -40V-70Q26 -80 17 -80H13Q20 -66 18 -40Z" fill={side} />
      <path d={SHIRT} fill="none" stroke={ours ? EDGE : W} strokeWidth="1.8" />
      {look.back}
      <circle cy="-97" r="19" fill={look.skin} />
      <path d="M-9 -80.5L0 -71L9 -80.5" fill={look.skin} stroke={ours ? K : W} strokeWidth="3" strokeLinejoin="round" />
      {look.hair}
      <circle cx="-7" cy="-96" r="2.5" fill={K} /><circle cx="7" cy="-96" r="2.5" fill={K} />
      <path d="M-7 -87Q0 -80.5 7 -87" stroke={Number(n) % 7 >= 5 ? W : K} strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <text y="-46" textAnchor="middle" fontSize={n.length > 1 ? 27 : 32} fontWeight="900" letterSpacing={n.length > 1 ? -1.5 : 0} fill={ours ? K : W}>{n}</text>
    </>
  );
});

const Limbs = memo(function Limbs({ ours, n, pattern, keeper, part }: { ours: boolean; n: string; pattern: string; keeper: boolean; part: 'leg' | 'arm' }) {
  const { skin } = LOOKS[(Number(n) + (ours ? 0 : 3)) % LOOKS.length]!;
  if (part === 'leg') return <><path d="M0 0V24" stroke={skin} strokeWidth="11" /><path d="M0 11V25" stroke={ours ? (keeper ? W : Y) : '#171717'} strokeWidth="12" /><ellipse cy="27.5" rx="8.5" ry="5" fill={K} /></>;
  return <>
    <path d="M0 0V27" stroke={skin} strokeWidth="9.5" strokeLinecap="round" />
    <path d="M0 0V11" stroke={ours ? EDGE : W} strokeWidth="16.5" strokeLinecap="round" /><path d="M0 0V10.5" stroke={ours ? `url(#${pattern})` : '#171717'} strokeWidth="14" strokeLinecap="round" />
    {ours ? <circle r="7" fill={`url(#${pattern})`} /> : null}
    {keeper ? <g><rect x="-8" y="21" width="16" height="17" rx="6" fill={W} stroke={K} strokeWidth="2.5" /><rect x="-4" y="26" width="8" height="6" rx="2" fill={G} /></g> : null}
  </>;
});

/** `stride` −1…1 swings legs and arms, `lean` tips the player towards the run, `cheer` 0…1 lifts the arms after a goal, `hop` 0…1 is a jump. */
export function PlayerFigure({ id, pattern, keeper = false, stride = 0, lean = 0, cheer = 0, hop = 0 }: { id: string; pattern: string; keeper?: boolean; stride?: number; lean?: number; cheer?: number; hop?: number }) {
  const ours = id.startsWith('o'), n = id.slice(1), it = { ours, n, pattern, keeper }, rest = keeper ? 48 : 22;
  const r = (v: number) => v.toFixed(1);
  return (
    <>
      <ellipse rx="26" ry="6" fill="#1f7a14" opacity=".4" />
      <g transform={`translate(0 ${r(-Math.abs(stride) * 4 - cheer * 9 - hop * 45)}) rotate(${r(lean)})`}>
        {([-1, 1] as const).map((m) => <g key={`l${m}`} transform={`translate(${m * 11} -30) rotate(${r(-m * 4 + m * stride * 24)}) scale(1 ${r(1 - Math.max(0, m * stride) * 0.25)})`}><Limbs {...it} part="leg" /></g>)}
        {([-1, 1] as const).map((m) => <g key={`a${m}`} transform={`translate(${m * 23} -70) rotate(${r(-m * (rest + cheer * 125) + stride * 32)})`}><Limbs {...it} part="arm" /></g>)}
        <Body {...it} />
      </g>
    </>
  );
}
