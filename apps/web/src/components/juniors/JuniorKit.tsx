'use client';

import { useState } from 'react';
import type { Labels } from '@/components/forms/fields';
import { Ball } from '@afrofoot/ui/football';

/** From the club: shirt, shorts and socks; from a sports shop: the rest (0.145.3). The number is the text's: jr_kit1… */
const FROM = { club: ['jersey', 'shorts', 'socks'], shop: ['boots', 'ball', 'bottle'] } as const;
const TEXT = { jersey: 1, boots: 2, socks: 3, ball: 4, bottle: 5, shorts: 6 } as const;
type Item = keyof typeof TEXT;
const COUNT = Object.keys(TEXT).length;
const INK = { stroke: '#101510', strokeWidth: 4, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

const Boot = () => (
  <g {...INK}>
    {[14, 28, 58, 72, 86].map((x) => <path key={x} d={`M${x} 56v7h7v-7z`} fill="#101510" strokeWidth="2" />)}
    <path d="M8 20Q5 14 10 15Q22 29 37 18Q50 29 76 33Q100 37 100 51Q100 57 92 57H12Q5 57 6 46Q9 32 8 20Z" fill="#3daf2c" />
    <path d="M6 48Q50 53 99 49Q99 57 92 57H12Q5 57 6 48Z" fill="#fff" />
    <path d="M27 47Q35 41 38 33M39 48Q48 43 52 36" fill="none" stroke="#edf70f" strokeWidth="5" />
    <path d="M45 21l-5 7M54 25l-5 7M63 28l-5 7" fill="none" stroke="#fff" strokeWidth="3.5" />
  </g>
);
const Sock = () => (
  <g {...INK}>
    <path d="M8 6H38V56Q38 62 45 65L60 72Q69 77 65 86Q62 93 52 92L22 87Q8 84 8 70Z" fill="#3daf2c" />
    <path d="M8 6H38V20H8Z" fill="#edf70f" /><path d="M8 30H38" fill="none" stroke="#edf70f" strokeWidth="5" strokeLinecap="butt" />
    <path d="M8 66Q20 68 21 86Q8 83 8 70ZM52 69L60 72Q69 77 65 86Q62 93 52 92L47 91Q45 77 52 69Z" fill="#edf70f" />
  </g>
);

const Shorts = () => (
  <g {...INK}>
    <path d="M24 14H96L110 92L68 98L60 54L52 98L10 92Z" fill="#3daf2c" />
    <path d="M24 14H96L98 28H22Z" fill="#edf70f" />
    <path d="M22 34L13 86M98 34L107 86" fill="none" stroke="#edf70f" strokeWidth="5" strokeLinecap="butt" />
    <path d="M60 30V54M55 28L50 40M65 28L70 40" fill="none" strokeWidth="3" />
  </g>
);

const Bottle = () => (
  <g {...INK}>
    <path d="M52 4H68Q71 4 71 8V18H49V8Q49 4 52 4Z" fill="#fff" />
    <path d="M42 18H78Q82 18 82 23V32H38V23Q38 18 42 18Z" fill="#edf70f" />
    <path d="M36 32H84Q88 44 84 56Q81 62 84 68Q88 76 88 84V96Q88 106 78 106H42Q32 106 32 96V84Q32 76 36 68Q39 62 36 56Q32 44 36 32Z" fill="#3daf2c" />
    <path d="M33 80H87V94H33Z" fill="#edf70f" /><path d="M46 41V52" fill="none" stroke="#fff" strokeWidth="5" />
  </g>
);

/** One thing of the kit, drawn in a 120 × 110 box. */
function KitArt({ name }: { name: Item }) {
  if (name === 'jersey') return (
    <g transform="translate(9 4) scale(.41)" stroke="#101510" strokeWidth="10" strokeLinejoin="round">
      <path d="M85 12L20 48L42 100L64 90V240H186V90L208 100L230 48L165 12C150 40 100 40 85 12Z" fill="#3daf2c" />
      <path d="M26 62L48 97M224 62L202 97" stroke="#edf70f" fill="none" />
      <path d="M85 12C100 40 150 40 165 12" fill="none" strokeWidth="23" /><path d="M85 12C100 40 150 40 165 12" fill="none" stroke="#edf70f" strokeWidth="11" strokeLinecap="round" />
      <text x="125" y="186" fontSize="104" fontWeight="900" textAnchor="middle" fill="#fff" stroke="none" className="font-display">7</text>
    </g>
  );
  if (name === 'boots') return <><g transform="translate(16 4) scale(.86)"><Boot /></g><g transform="translate(2 42) scale(.96)"><Boot /></g></>;
  if (name === 'socks') return <><g transform="translate(46 2)"><Sock /></g><g transform="translate(6 10)"><Sock /></g></>;
  if (name === 'shorts') return <Shorts />;
  if (name === 'bottle') return <Bottle />;
  return <Ball x={60} y={56} r={46} />;
}

/** Where each thing sticks out of the backpack, back to front; the bottle stands in its side pocket. */
const PLACE: Record<Item, string> = {
  jersey: 'translate(98 2) scale(1.5) rotate(-5 60 55)', shorts: 'translate(186 36) scale(.95) rotate(12 60 55)', socks: 'translate(66 76) rotate(-12 60 55)',
  boots: 'translate(196 66) scale(1.02) rotate(-24 60 55)', ball: 'translate(134 92) scale(.95)', bottle: 'translate(258 200) scale(1.06)',
};
const BACK_TO_FRONT: Item[] = ['jersey', 'shorts', 'socks', 'boots', 'ball', 'bottle'];

/** A child's backpack, drawn in front of the things in it: a side pocket, a front pocket and a friendly lion. */
const Backpack = () => (
  <g stroke="#101510" strokeWidth="6" strokeLinejoin="round" strokeLinecap="round">
    <path d="M296 292H352V354Q352 382 326 382H296Z" fill="#3daf2c" /><path d="M296 306H352" fill="none" strokeWidth="4" />
    <path d="M78 178Q190 202 302 178Q312 250 310 356Q309 404 262 404H118Q71 404 70 356Q68 250 78 178Z" fill="#edf70f" />
    <path d="M76 196Q190 220 304 196" fill="none" strokeWidth="4" strokeDasharray="6 9" />
    <path d="M100 340Q100 316 124 316H256Q280 316 280 340V362Q280 386 256 386H124Q100 386 100 362Z" fill="#3daf2c" />
    <path d="M118 336H250" fill="none" strokeWidth="5" strokeDasharray="6 7" /><path d="M254 336v16" fill="none" />
    <g strokeWidth="4.5" transform="translate(0 -1)">
      {Array.from({ length: 12 }, (_, i) => <circle key={i} cx={190 + Math.round(35 * Math.cos((i * Math.PI) / 6))} cy={260 + Math.round(35 * Math.sin((i * Math.PI) / 6))} r="12" fill="#ff8a1f" />)}
      <circle cx="190" cy="260" r="36" fill="#ff8a1f" stroke="none" />
      <circle cx="190" cy="262" r="29" fill="#ffd98a" />
      <path d="M184 266H196L190 273Z" fill="#101510" strokeWidth="3" /><path d="M190 273Q184 281 177 276M190 273Q196 281 203 276" fill="none" strokeWidth="3.5" />
      <circle cx="179" cy="256" r="3.8" fill="#101510" stroke="none" /><circle cx="201" cy="256" r="3.8" fill="#101510" stroke="none" />
    </g>
  </g>
);

/**
 * "What your child needs" (release 0.137.2): the six things families buy, the shirt, shorts and socks from the club and the rest from a shop. A tap packs one into the backpack, a second
 * tap takes it out. Every name and text is in the page's HTML from the start; the bag is only play.
 */
export function JuniorKit({ labels }: { labels: Labels }) {
  const [packed, setPacked] = useState<Item[]>([]);
  const full = packed.length === COUNT;
  const toggle = (k: Item) => setPacked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));
  return (
    <div className="mt-4 overflow-hidden rounded-[36px] bg-white text-ink-950 shadow-[0_6px_0_#d3dccd] md:grid md:grid-cols-[1fr_1.15fr]" data-juniors-kit={packed.length}>
      <div className="grid content-center justify-items-center gap-3 bg-[repeating-linear-gradient(90deg,#7fd06f_0_25%,#8fd983_25%_50%)] p-5">
        <svg key={full ? 'full' : 'open'} aria-hidden="true" viewBox="0 0 380 410" direction="ltr" className={`block h-auto w-full max-w-72 md:max-w-md ${full ? 'jr-play' : ''}`}>
          <g className="jr-jump">
            {['M92 196Q26 214 34 300Q38 356 84 372', 'M288 196Q354 214 346 300Q342 356 296 372'].map((d) => (
              <g key={d} fill="none" strokeLinecap="round"><path d={d} stroke="#101510" strokeWidth="26" /><path d={d} stroke="#3daf2c" strokeWidth="15" /></g>
            ))}
            <path d="M76 180Q78 150 190 150Q302 150 304 180Q190 206 76 180Z" fill="#25791a" stroke="#101510" strokeWidth="6" strokeLinejoin="round" />
            {BACK_TO_FRONT.map((k) => (
              <g key={k} transform={PLACE[k]} opacity={packed.includes(k) ? 1 : 0.22}>
                <g key={String(packed.includes(k))} className={packed.includes(k) ? 'jr-pop' : ''}><KitArt name={k} /></g>
              </g>
            ))}
            <Backpack />
          </g>
        </svg>
        <p aria-live="polite" className="rounded-full bg-white px-5 py-2.5 text-center font-display text-lg font-black" data-kit-status>
          {full ? labels.jr_kit_full : <>{labels.jr_kit_count} <bdi>{packed.length}/{COUNT}</bdi></>}
        </p>
      </div>
      <div className="grid content-center gap-6 p-4 sm:p-6">
        {(['club', 'shop'] as const).map((from) => (
          <div key={from} role="group" aria-labelledby={`kit-${from}`} data-kit-from={from}>
            <h3 id={`kit-${from}`} className="font-display text-xl font-black leading-tight sm:text-2xl">{labels[`jr_kit_${from}`]}</h3>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:gap-4">
              {FROM[from].map((k, i) => {
                const on = packed.includes(k), wide = i === 0;
                return (
                  <button key={k} type="button" aria-pressed={on} onClick={() => toggle(k)} data-kit={k}
                    className={`relative flex min-w-0 items-center rounded-[24px] border-[3px] p-3 transition-transform hover:-translate-y-1 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-pitch motion-reduce:transition-none ${wide ? 'col-span-2 gap-3 pe-10 text-start sm:gap-5' : 'flex-col pb-4 text-center'} ${on ? 'border-ink-950 bg-gold' : 'border-transparent bg-[#dff3da]'}`}>
                    <span aria-hidden className={`absolute end-1.5 top-1.5 grid size-7 place-items-center rounded-full border-2 border-ink-950 font-black sm:end-2.5 sm:top-2.5 sm:size-8 ${on ? 'bg-accent' : 'bg-white'}`}>{on ? '✓' : '+'}</span>
                    <svg aria-hidden="true" viewBox="0 0 120 110" className="block h-auto w-24 shrink-0"><KitArt name={k} /></svg>
                    <span className={wide ? 'min-w-0' : 'mt-2'}>
                      <span className="block font-display text-lg font-black leading-tight sm:text-xl">{labels[`jr_kit${TEXT[k]}`]}</span>
                      <span className="mt-1 block text-balance text-sm font-semibold sm:text-base">{labels[`jr_kit${TEXT[k]}_v`]}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
