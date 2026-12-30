import { useId, type ReactNode } from 'react';

/**
 * The four children of the juniors' drawings in the real junior kits (release 0.146.1, idea C): two in the home kit, one
 * in the away kit and a girl in a headscarf as the goalkeeper, with gloves. Boots, socks and hands since 0.181.0 (option C). Faces, hair and poses are the ones from
 * 0.121.1. The crest is simplified so it stays readable when small. Decorative.
 */
const G = '#3DAF2C', Y = '#EDF70F', K = '#0b0b0b', W = '#ffffff';
/** base, pattern and trim, number, shorts, paw, sock and its band; `line` is an outline for the green kit on the green pitch */
const KITS = {
  home: { base: Y, pat: G, num: K, shorts: Y, paw: K, line: false, sock: Y, band: G },
  away: { base: G, pat: Y, num: W, shorts: G, paw: Y, line: true, sock: G, band: Y },
  keeper: { base: W, pat: G, num: K, shorts: '#141414', paw: G, line: false, sock: W, band: G },
} as const;

/** A boot's colour and its trim, by the shirt number, so that every child in a drawing has their own. */
const BOOTS = [[W, G], [K, Y], ['#ff8a1f', W]] as const;

const EYES = (x1: number, x2: number, y: number, r = 4) => <><circle cx={x1} cy={y} r={r} fill={K} /><circle cx={x2} cy={y} r={r} fill={K} /></>;
const SMILE = (x1: number, x2: number, y: number) => <path d={`M${x1} ${y} Q${(x1 + x2) / 2} ${y + 10} ${x2} ${y}`} stroke={K} strokeWidth="4" fill="none" strokeLinecap="round" />;

type Line = readonly [number, number, number, number];
type Child = {
  kit: keyof typeof KITS; n: number; skin: string; cx: number; shadow: Line; legs: readonly [Line, Line]; leg: number;
  shirt: Line; shorts: readonly [number, number, number]; arms: readonly [Line, Line]; arm: number; neck?: string; size: number; head: ReactNode;
};

const braided = (n: number, skin: string, hair: string): Child => ({
    kit: 'home', n, skin, cx: 90, shadow: [90, 288, 58, 10], legs: [[70, 200, 55, 280], [110, 200, 135, 270]], leg: 16,
    shirt: [52, 100, 76, 86], shorts: [174, 44, 68], arms: [[58, 116, 20, 150], [122, 116, 160, 90]], arm: 14, size: 27,
    head: <><circle cx="90" cy="70" r="36" fill={skin} /><path d="M58 58 C 60 20 120 20 122 58 C 112 40 70 40 58 58 Z" fill={hair} /><path d="M60 60 C 40 80 40 110 50 130 M120 60 C 140 80 140 110 130 130" stroke={hair} strokeWidth="10" strokeLinecap="round" fill="none" />{EYES(78, 102, 72)}{SMILE(78, 102, 88)}</>,
});
const ponytail = (n: number, skin: string, hair: string): Child => ({
    kit: 'away', n, skin, cx: 80, shadow: [80, 262, 52, 9], legs: [[64, 180, 58, 256], [96, 180, 104, 256]], leg: 15,
    shirt: [44, 92, 72, 78], shorts: [158, 40, 64], arms: [[48, 106, 22, 138], [112, 106, 138, 138]], arm: 13, size: 25,
    head: <><path d="M102 32C132 24 150 44 144 72C141 90 134 100 128 108C128 90 120 74 100 62Z" fill={hair} /><path d="M101 37L110 56" stroke={G} strokeWidth="7" strokeLinecap="round" /><circle cx="80" cy="62" r="32" fill={skin} /><path d="M48 60 C 46 20 114 20 112 56 C 100 44 70 40 48 60 Z" fill={hair} />{EYES(70, 90, 64)}{SMILE(68, 92, 78)}</>,
});

const CHILDREN = {
  // boy with an afro
  afro: {
    kit: 'away', n: 5, skin: '#8a5a3c', cx: 70, shadow: [70, 226, 48, 8], legs: [[56, 156, 44, 220], [84, 156, 106, 214]], leg: 14,
    shirt: [38, 80, 64, 68], shorts: [136, 34, 56], arms: [[42, 94, 18, 70], [98, 94, 124, 112]], arm: 12, size: 21,
    head: <><circle cx="70" cy="50" r="28" fill="#8a5a3c" /><circle cx="70" cy="34" r="24" fill="#1d1d1d" /><circle cx="50" cy="44" r="14" fill="#1d1d1d" /><circle cx="90" cy="44" r="14" fill="#1d1d1d" />{EYES(62, 80, 56, 3.5)}{SMILE(60, 80, 68)}</>,
  },
  // girls with braids in yellow and with a ponytail in green (release 0.176.0: two of each)
  braids: braided(7, '#5b3a29', '#1d1d1d'),
  blond: braided(8, '#f1c9a5', '#e0b040'),
  // girl in a headscarf, the goalkeeper
  scarf: {
    kit: 'keeper', n: 1, skin: '#c98a5e', cx: 90, shadow: [90, 306, 58, 10], legs: [[72, 210, 68, 298], [108, 210, 118, 298]], leg: 16,
    shirt: [52, 110, 76, 86], shorts: [184, 44, 68], arms: [[56, 126, 28, 80], [124, 126, 152, 80]], arm: 14, neck: K, size: 27,
    head: <><path d="M50 78 C 50 20 130 20 130 78 L130 118 L50 118 Z" fill={K} /><circle cx="90" cy="80" r="30" fill="#c98a5e" />{EYES(80, 100, 80)}{SMILE(78, 102, 94)}</>,
  },
  // boy with red hair
  red: {
    kit: 'home', n: 3, skin: '#f1c9a5', cx: 80, shadow: [80, 262, 52, 9], legs: [[64, 180, 58, 256], [96, 180, 104, 256]], leg: 15,
    shirt: [44, 92, 72, 78], shorts: [158, 40, 64], arms: [[48, 106, 22, 138], [112, 106, 138, 138]], arm: 13, size: 25,
    head: <><circle cx="80" cy="62" r="32" fill="#f1c9a5" /><path d="M48 60 C 46 20 114 20 112 56 C 100 44 70 40 48 60 Z" fill="#d18a2b" />{EYES(70, 90, 64)}{SMILE(68, 92, 78)}</>,
  },
  pony: ponytail(3, '#f1c9a5', '#d18a2b'),
  dark: ponytail(9, '#c98a5e', '#1d1d1d'),
} as const satisfies Record<string, Child>;
export type ChildName = keyof typeof CHILDREN;

/** The kits' pattern: triangles, steps, bars and dots. */
const Pattern = ({ id, bg, fg }: { id: string; bg: string; fg: string }) => (
  <pattern id={id} width="76" height="84" patternUnits="userSpaceOnUse" patternTransform="scale(.34) rotate(-58)">
    <rect width="76" height="84" fill={bg} />
    <path d="M2 42L20 2L38 42Z M44 2H74V34H60V18H44Z M0 48H76V55H0Z M36 60H72L54 84Z" fill={fg} />
    <circle cx="8" cy="65" r="4" fill={fg} /><circle cx="20" cy="65" r="4" fill={fg} /><circle cx="14" cy="76" r="4" fill={fg} />
  </pattern>
);

const Crest = ({ x, y, s }: { x: number; y: number; s: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-20 0H20V26Q18 44 0 54Q-18 44 -20 26Z" fill={K} stroke={W} strokeWidth="2.5" />
    <path d="M-19 1H0V9H-19Z" fill={G} /><path d="M0 1H19V9H0Z" fill={Y} />
    <path d="M-12 20Q0 12 12 20L8 36Q0 48 -8 36Z" fill={W} />
    <circle cx="-4.5" cy="26" r="1.9" fill={K} /><circle cx="4.5" cy="26" r="1.9" fill={K} /><path d="M-4 33H4L0 38Z" fill={K} />
  </g>
);

const Paw = ({ x, y, c }: { x: number; y: number; c: string }) => (
  <g transform={`translate(${x} ${y}) scale(.16)`} fill={c}>
    <path d="M0 -4C12 -4 22 10 20 20C18 30 8 26 0 26C-8 26 -18 30 -20 20C-22 10 -12 -4 0 -4Z" />
    <ellipse cx="-22" cy="-6" rx="7" ry="10" transform="rotate(-25 -22 -6)" /><ellipse cx="-8" cy="-19" rx="7.5" ry="11" />
    <ellipse cx="8" cy="-19" rx="7.5" ry="11" /><ellipse cx="22" cy="-6" rx="7" ry="10" transform="rotate(25 22 -6)" />
  </g>
);

/** A goalkeeper's glove at the end of an arm; `m` is 1 for the arm on the right of the drawing, -1 for the left. */
const FINGERS = 'M-10.5 -6V-19.5M-3.5 -6V-22.5M3.5 -6V-22.5M10.5 -6V-19.5';
const Glove = ({ x, y, turn, m }: { x: number; y: number; turn: number; m: 1 | -1 }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${m} 1)`} strokeLinecap="round" fill="none">
    <path d={`${FINGERS}M-11 6L-19 -5`} stroke={K} strokeWidth="11.5" /><rect x="-15" y="-10" width="30" height="26" rx="8" fill={K} />
    <path d={`${FINGERS}M-11 6L-19 -5`} stroke={W} strokeWidth="7.5" /><rect x="-12.5" y="-8" width="25" height="21" rx="6" fill={W} />
    <path d="M-10.5 -11V-18.5M-3.5 -11V-21.5M3.5 -11V-21.5M10.5 -11V-18.5" stroke={G} strokeWidth="3.4" /><rect x="-7" y="-4" width="14" height="10" rx="3" fill={G} />
    <rect x="-13" y="12" width="26" height="8" rx="3" fill={G} stroke={K} strokeWidth="2" />
  </g>
);

const d = ([x1, y1, x2, y2]: Line) => `M${x1} ${y1}L${x2} ${y2}`;
const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;
/** How far a hand at the end of an arm turns from pointing up. */
const turned = ([x1, y1, x2, y2]: Line) => r1((Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI + 90);
/** The part of a line between two shares of its length. */
const part = ([x1, y1, x2, y2]: Line, a: number, b: number): Line => [r1(x1 + (x2 - x1) * a), r1(y1 + (y2 - y1) * a), r1(x1 + (x2 - x1) * b), r1(y1 + (y2 - y1) * b)];

/** A long sock and a football boot at the end of a leg; the toe points to `m`, 1 for the right of the drawing. */
const Foot = ({ leg, w, m, sock, band, boot: [main, trim] }: { leg: Line; w: number; m: 1 | -1; sock: string; band: string; boot: (typeof BOOTS)[number] }) => (
  <>
    <path d={d(part(leg, 0.42, 1))} stroke={K} strokeWidth={w + 7} /><path d={d(part(leg, 0.45, 1))} stroke={sock} strokeWidth={w + 3} />
    <path d={d(part(leg, 0.51, 0.59))} stroke={band} strokeWidth={w + 3} />
    <g transform={`translate(${leg[2]} ${leg[3]}) scale(${r2((m * w) / 16)} ${r2(w / 16)})`} strokeLinejoin="round" strokeLinecap="round" fill="none">
      <path d="M-8 12V17M1 12V17M14 12V17M22 12V16" stroke={K} strokeWidth="4.6" />
      <path d="M-11 -8Q0 -4 10 -8Q12 -1 20 1Q29 3 29 11Q29 13 26 13H-10Q-13 13 -13 9Q-13 0 -11 -8Z" fill={main} stroke={K} strokeWidth="3.4" />
      <path d="M-12 10H27" stroke={trim} strokeWidth="2.8" /><path d="M-4 -3Q0 4 -5 8" stroke={trim} strokeWidth="3.6" />
      <path d="M9 -3L5 1M13.5 0L9.5 4M18.5 1.5L15 6" stroke={main === K ? W : K} strokeWidth="2.2" />
    </g>
  </>
);

/** An open hand at the end of an arm; the thumb points to the head when the arm is up and to the body when it hangs. */
const Hand = ({ arm, w, m, skin }: { arm: Line; w: number; m: 1 | -1; skin: string }) => (
  <g transform={`translate(${arm[2]} ${arm[3]}) rotate(${turned(arm)}) scale(${r2(((arm[3] < arm[1] ? -m : m) * w) / 14)} ${r2(w / 14)})`} stroke={skin} strokeLinecap="round" fill="none">
    <rect x="-9.5" y="-8" width="19" height="17" rx="7" fill={skin} stroke="none" />
    <path d="M-6.5 -5L-10.5 -15M-2 -6L-3.5 -19M3 -6L4 -18.5M6.8 -4L10.5 -14" strokeWidth="5" /><path d="M6 4L16 -2" strokeWidth="5.6" />
  </g>
);

/** One of the children, about 180 × 340 (the boy with the afro 140 × 250), feet at the bottom. */
export function Kid({ name }: { name: ChildName }) {
  // own ids for every drawing: a pattern inside a hidden drawing would not show in another one
  const id = `kid${useId().replace(/\W/g, '')}`;
  const c: Child = CHILDREN[name], kit = KITS[c.kit], { cx } = c;
  const [x, y, w, h] = c.shirt, r = r1(w * 0.2);
  const [top, tall, wide] = c.shorts, left = cx - wide / 2, right = cx + wide / 2, hem = top + tall;
  const shorts = `M${left} ${top}H${right}L${right + 4} ${hem}L${cx + 4} ${hem + 1}L${cx} ${r1(hem - tall * 0.38)}L${cx - 4} ${hem + 1}L${left - 4} ${hem}Z`;
  const sleeve = c.arm + 10, neck = r1(w * 0.21), neckY = r1(y + h * (c.neck ? 0.24 : 0.2));
  const collar = `M${r1(cx - neck)} ${y - 1}L${cx} ${neckY}L${r1(cx + neck)} ${y - 1}`;
  const dark = c.kit === 'keeper';
  const outline = { fill: 'none', stroke: W, strokeWidth: 6, strokeLinejoin: 'round' } as const;
  return (
    <>
      <defs>
        <Pattern id={`${id}p`} bg={kit.base} fg={kit.pat} /><Pattern id={`${id}q`} bg={kit.shorts} fg={kit.pat} />
        <clipPath id={`${id}s`}><path d={shorts} /></clipPath><clipPath id={`${id}t`}><rect x={x} y={y} width={w} height={h} rx={r} /></clipPath>
      </defs>
      <ellipse cx={c.shadow[0]} cy={c.shadow[1]} rx={c.shadow[2]} ry={c.shadow[3]} fill="#1f7a14" opacity=".35" />
      <path d={c.legs.map(d).join('')} stroke={c.skin} strokeWidth={c.leg} strokeLinecap="round" />
      {c.legs.map((leg, i) => <Foot key={i} leg={leg} w={c.leg} m={i ? 1 : -1} sock={kit.sock} band={kit.band} boot={BOOTS[c.n % 3]!} />)}

      {kit.line ? <path d={shorts} {...outline} /> : null}
      <g clipPath={`url(#${id}s)`}>
        <path d={shorts} fill={kit.shorts} />
        {[-1, 1].map((m) => {
          const a = cx + m * (wide / 2 - 11), b = cx + m * (wide / 2 - 8);
          return <g key={m}><path d={`M${a} ${top}L${b} ${hem + 2}H${cx + m * (wide / 2 + 9)}V${top}Z`} fill={`url(#${id}q)`} /><path d={`M${a} ${top}L${b} ${hem}`} stroke={kit.pat} strokeWidth="2.5" /></g>;
        })}
        <path d={`M${left - 9} ${hem - 1}H${right + 9}`} stroke={dark ? kit.pat : K} strokeWidth="8" />
        {dark ? null : <path d={`M${left - 9} ${hem - 6}H${right + 9}`} stroke={kit.pat} strokeWidth="2.5" />}
      </g>
      <Paw x={r1(cx + wide * 0.22)} y={hem - 15} c={kit.paw} />

      <path d={c.arms.map(d).join('')} stroke={c.skin} strokeWidth={c.arm} strokeLinecap="round" />
      {kit.line ? <><path d={c.arms.map((a) => d(part(a, 0, 0.58))).join('')} stroke={W} strokeWidth={sleeve + 6} /><rect x={x} y={y} width={w} height={h} rx={r} {...outline} /></> : null}
      {c.arms.map((a, i) => (
        <g key={i} strokeWidth={sleeve}>
          <circle cx={a[0]} cy={a[1]} r={sleeve / 2} fill={`url(#${id}p)`} />
          <path d={d(part(a, 0, 0.4))} stroke={`url(#${id}p)`} /><path d={d(part(a, 0.33, 0.4))} stroke={kit.pat} /><path d={d(part(a, 0.39, 0.5))} stroke={K} />
          {dark ? <Glove x={part(a, 0, 1.02)[2]} y={part(a, 0, 1.02)[3]} turn={turned(a)} m={i ? 1 : -1} /> : <Hand arm={a} w={c.arm} m={i ? 1 : -1} skin={c.skin} />}
        </g>
      ))}

      <g clipPath={`url(#${id}t)`}>
        <rect x={x} y={y} width={w} height={h} fill={kit.base} />
        {c.kit === 'away' ? <path d={[1, 3, 5, 7].map((i) => `M${x + (w * i) / 8} ${y}V${y + h}`).join('')} stroke="#36a026" strokeWidth={w / 16} /> : null}
        {[-1, 1].map((m) => (
          <path key={m} d={`M${r1(cx + m * w * 0.2)} ${y}Q${r1(cx + m * w * 0.34)} ${r1(y + h * 0.2)} ${r1(cx + m * w * 0.36)} ${r1(y + h * 0.42)}L${cx + m * (w / 2 + 4)} ${y + h / 2}V${y - 4}Z`} fill={`url(#${id}p)`} stroke={kit.pat} strokeWidth="3" />
        ))}
        {kit.line ? null : <path d={`M${x} ${y + h}H${x + w}`} stroke={G} strokeWidth="5" />}
      </g>
      <path d={collar} fill={c.neck ?? c.skin} stroke={kit.pat} strokeWidth="10" strokeLinejoin="round" />
      <path d={collar} fill={c.neck ?? c.skin} stroke={K} strokeWidth="6" strokeLinejoin="round" />
      <text x={cx} y={r1(y + h * 0.57)} textAnchor="middle" fontFamily="Figtree, sans-serif" fontWeight="900" fontSize={c.size} fill={kit.num} {...(kit.line ? { stroke: K, strokeWidth: 4, strokeLinejoin: 'round', style: { paintOrder: 'stroke' } } as const : {})}>{c.n}</text>
      <Crest x={cx} y={r1(y + h * 0.63)} s={r1(w * 0.0588) / 10} />
      {c.head}
    </>
  );
}
