import type { CSSProperties, ReactNode } from 'react';
import { Ball } from '@afrofoot/ui/football';

/**
 * Icons that move (release 0.129.0): the parts with a jr-… class play their movement inside a .jr-play element
 * (globals.css; started by JuniorTogether). A moving part never has a transform attribute itself: CSS would replace it.
 */
const line = { stroke: '#101510', strokeWidth: 3, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
const wait = (s: number): CSSProperties => ({ animationDelay: `${s}s` });

/** The world with a football's outline: 40 nationalities in one game. */
export const Globe = ({ r }: { r: number }) => (
  <g transform={`scale(${r / 40})`}>
    <circle r="38" fill="#fff" {...line} /><path d="M-22-27q14-8 20 2t-6 14q-14 4-16 12t-10-6q2-14 12-22zM12-34q18 6 22 22-8 8-16 2t-10-10 4-14zM2 8q14-6 20 2t-4 18-12 6-10-12 6-14z" fill="#3daf2c" />
    <circle r="38" fill="none" {...line} />
  </g>
);

const Head = ({ x, y, skin, hair, shirt, tint = '#7a4a21' }: { x: number; y: number; skin: string; hair: 'afro' | 'pony' | 'bun' | 'scarf' | 'short' | 'braids'; shirt: string; tint?: string }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M-17 40q0-24 17-24t17 24z" fill={shirt} {...line} />
    {hair === 'bun' ? <circle cx="3" cy="-17" r="7.5" fill={tint} {...line} strokeWidth={2.5} /> : null}
    {hair === 'pony' ? <path d="M8-12q18 0 14 24-10-4-12-14z" fill={tint} {...line} strokeWidth={2.5} /> : null}
    {hair === 'afro' ? <circle cy="-4" r="17" fill="#1d1d1d" /> : null}
    {hair === 'scarf' ? <path d="M-15 0q0-18 15-18T15 0v18h-30z" fill="#101510" /> : null}
    {hair === 'braids' ? <path d="M-10-4q-9 12-5 22M10-4q9 12 5 22" stroke="#1d1d1d" strokeWidth="6" strokeLinecap="round" fill="none" /> : null}
    <circle r={hair === 'scarf' ? 11 : 13} cy="1" fill={skin} {...line} strokeWidth={2.5} />
    {hair === 'pony' || hair === 'bun' ? <path d="M-13-1q0-14 13-14T13-1Q4-9-13-1z" fill={tint} /> : null}
    {hair === 'short' ? <path d="M-13-1q0-14 13-14T13-1Q0-8-13-1z" fill="#d18a2b" /> : null}
    {hair === 'braids' ? <path d="M-13-1q0-14 13-14T13-1Q0-9-13-1z" fill="#1d1d1d" /> : null}
    <circle cx="-4.5" cy="2" r="1.8" fill="#101510" /><circle cx="4.5" cy="2" r="1.8" fill="#101510" /><path d="M-4 7q4 3.5 8 0" fill="none" stroke="#101510" strokeWidth="2" strokeLinecap="round" />
  </g>
);

const Bubble = ({ x, y, w, fill, text, delay }: { x: number; y: number; w: number; fill: string; text: string; delay: number }) => (
  <g transform={`translate(${x} ${y})`}><g className="jr-puff" style={wait(delay)}>
    <path d={`M8 0H${w - 8}a8 8 0 0 1 8 8V24a8 8 0 0 1-8 8H24L14 40V32H8a8 8 0 0 1-8-8V8a8 8 0 0 1 8-8z`} fill={fill} {...line} strokeWidth={2.5} />
    <text x={w / 2} y="22" textAnchor="middle" fontWeight="900" fontSize="15" fill="#101510">{text}</text>
  </g></g>
);

const PICTURES = {
  cake: <>
    {[38, 60, 82].map((x, i) => <g key={x}><path d={`M${x} 26V44`} stroke="#fff" strokeWidth="8" strokeLinecap="round" /><path d={`M${x} 26V44`} {...line} strokeWidth={2} strokeDasharray="1 6" /><path className="jr-flame" style={wait(i * 0.15)} d={`M${x} 6q8 9 0 16q-8-7 0-16z`} fill="#ff8a1f" {...line} strokeWidth={2} /></g>)}
    <rect x="18" y="42" width="84" height="40" rx="10" fill="#fff" {...line} /><path d="M18 54q0-12 10-12h64q10 0 10 12-10 12-21 0-10 12-21 0-10 12-21 0-11 12-21 0z" fill="#3daf2c" {...line} /><path d="M8 84H112" {...line} strokeWidth={4} />
  </>,
  team: <>
    <g className="jr-hop" style={wait(0)}><Head x={26} y={36} skin="#8a5a3c" hair="afro" shirt="#fff" /></g>
    <g className="jr-hop" style={wait(0.3)}><Head x={94} y={36} skin="#f1c9a5" hair="short" shirt="#fff" /></g>
    <g className="jr-hop" style={wait(0.15)}><Head x={60} y={44} skin="#c98a5e" hair="scarf" shirt="#edf70f" /></g>
  </>,
  globe: <>
    <g transform="translate(60 48)"><g className="jr-spin"><Globe r={34} /></g></g>
    <g className="jr-puff" style={wait(0.5)}><path d="M12 40V12M12 13h22l-6 7 6 7H12" fill="#edf70f" {...line} strokeWidth={2.5} /></g>
    <g className="jr-puff" style={wait(0.7)}><path d="M108 40V12M108 13H86l6 7-6 7h22" fill="#ff8a1f" {...line} strokeWidth={2.5} /></g>
  </>,
  talk: <>
    <Bubble x={2} y={2} w={48} fill="#fff" text="Hei!" delay={0} /><Bubble x={58} y={2} w={60} fill="#3daf2c" text="Hello!" delay={0.2} />
    <Bubble x={2} y={47} w={58} fill="#3daf2c" text="Salut !" delay={0.4} /><Bubble x={66} y={47} w={52} fill="#fff" text="مرحبا" delay={0.6} />
  </>,
  womancoach: <>
    <g transform="translate(46 40) scale(1.2)"><Head x={0} y={0} skin="#5b3a29" hair="pony" shirt="#3daf2c" /></g>
    <g className="jr-wiggle"><path d="M80 46h30v9H98a13 13 0 1 1-18-3z" fill="#edf70f" {...line} strokeWidth={2.5} /><circle cx="88" cy="60" r="4.5" fill="#fff" {...line} strokeWidth={2} /></g>
    <path className="jr-puff" d="M92 34l-2-10M102 36l5-9M82 37l-6-7" {...line} />
  </>,
  friends: <>
    <g className="jr-hop"><Head x={26} y={38} skin="#5b3a29" hair="braids" shirt="#edf70f" /></g><g className="jr-hop" style={wait(0.25)}><Head x={94} y={38} skin="#f1c9a5" hair="short" shirt="#3daf2c" /></g>
    <path className="jr-puff" style={wait(0.3)} d="M60 56C44 44 44 32 52 31c5 0 7 3 8 6 1-3 3-6 8-6 8 1 8 13-8 25z" fill="#ff8a1f" {...line} strokeWidth={2.5} />
  </>,
  goal: <>
    <path d="M30 80V18H112V80" fill="#fff" {...line} strokeWidth={5} /><path d="M44 20V80M58 20V80M72 20V80M86 20V80M99 20V80M32 34H110M32 50H110M32 66H110" stroke="#101510" strokeWidth="1.4" opacity=".45" /><path d="M6 82H116" stroke="#3daf2c" strokeWidth="6" strokeLinecap="round" />
    <g transform="translate(72 64)"><g className="jr-roll"><Ball x={0} y={0} r={14} /></g></g>
  </>,
  girls: <>
    <g className="jr-hop"><Head x={26} y={36} skin="#c98a5e" hair="scarf" shirt="#3daf2c" /></g><g className="jr-hop" style={wait(0.3)}><Head x={94} y={36} skin="#f1c9a5" hair="pony" shirt="#3daf2c" /></g><g className="jr-hop" style={wait(0.15)}><Head x={60} y={44} skin="#5b3a29" hair="braids" shirt="#edf70f" /></g>
  </>,
  // the girls' page (release 0.175.0)
  invite: <>
    <g transform="translate(34 42) scale(1.15)"><Head x={0} y={0} skin="#c98a5e" hair="scarf" shirt="#3daf2c" /></g>
    <Bubble x={58} y={2} w={52} fill="#edf70f" text="Hei!" delay={0.1} />
    <g className="jr-hop" style={wait(0.4)}><g transform="translate(94 62) scale(.68)"><Head x={0} y={0} skin="#5b3a29" hair="braids" shirt="#fff" /></g></g>
  </>,
  support: <>
    <g transform="translate(36 40) scale(1.2)"><Head x={0} y={0} skin="#f1c9a5" hair="bun" tint="#e8bf52" shirt="#edf70f" /></g>
    <g className="jr-hop" style={wait(0.2)}><g transform="translate(86 60) scale(.72)"><Head x={0} y={0} skin="#c98a5e" hair="pony" tint="#1d1d1d" shirt="#3daf2c" /></g></g>
    <path className="jr-puff" style={wait(0.4)} d="M86 32C74 23 74 14 80 13c4 0 5 2 6 5 1-3 2-5 6-5 6 1 6 10-6 19z" fill="#ff8a1f" {...line} strokeWidth={2.5} />
  </>,
  diploma: <>
    <rect x="16" y="14" width="88" height="56" rx="8" fill="#fff" {...line} /><path d="M30 30H90M30 42H72M30 54H60" {...line} stroke="#3daf2c" strokeWidth={4} />
    <g className="jr-wiggle"><path d="M80 62l-6 22 11-6 11 6-6-22z" fill="#ff8a1f" {...line} strokeWidth={2.5} /><circle cx="85" cy="56" r="12" fill="#edf70f" {...line} strokeWidth={2.5} /><path d="M79 56l4 4 8-8" fill="none" {...line} /></g>
  </>,
  report: <>
    <rect x="22" y="10" width="76" height="74" rx="8" fill="#fff" {...line} /><path d="M46 10V5H74V10" fill="#edf70f" {...line} /><path d="M32 74H88" {...line} strokeWidth={2.5} />
    {[[36, 20, '#edf70f'], [54, 32, '#3daf2c'], [72, 44, '#3daf2c']].map(([x, h, c], i) => <rect key={x} className="jr-rise" style={wait(i * 0.2)} x={x} y={74 - Number(h)} width="13" height={h} rx="3" fill={String(c)} {...line} strokeWidth={2.5} />)}
  </>,
} satisfies Record<string, ReactNode>;

export const LivelyPicture = ({ name }: { name: keyof typeof PICTURES }) => (
  <svg aria-hidden="true" viewBox="0 0 120 90" direction="ltr" className="block w-full overflow-visible">{PICTURES[name]}</svg>
);
