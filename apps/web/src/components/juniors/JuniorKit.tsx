'use client';

import { useState } from 'react';
import type { Labels } from '@/components/forms/fields';
import { Ball } from './Football';

const ITEMS = ['jersey', 'boots', 'socks', 'ball'] as const;
type Item = (typeof ITEMS)[number];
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
  return <Ball x={60} y={56} r={46} />;
}

/** Where each thing sticks out of the bag, back to front. */
const PLACE: Record<Item, string> = {
  jersey: 'translate(96 6) scale(1.5) rotate(-6 60 55)', socks: 'translate(30 86) scale(1.05) rotate(-12 60 55)',
  boots: 'translate(222 66) scale(1.12) rotate(-14 60 55)', ball: 'translate(162 88) scale(.95)',
};
const BACK_TO_FRONT: Item[] = ['jersey', 'socks', 'boots', 'ball'];

/**
 * "Your child's kit" (release 0.137.0): the four things in every child's package. A tap packs one into the kit bag, a second
 * tap takes it out. Every name and text is in the page's HTML from the start; the bag is only play.
 */
export function JuniorKit({ labels }: { labels: Labels }) {
  const [packed, setPacked] = useState<Item[]>([]);
  const full = packed.length === ITEMS.length;
  const toggle = (k: Item) => setPacked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));
  return (
    <div className="mt-4 overflow-hidden rounded-[36px] bg-white text-ink-950 shadow-[0_6px_0_#d3dccd] md:grid md:grid-cols-[1fr_1.15fr]" data-juniors-kit={packed.length}>
      <div className="grid content-center justify-items-center gap-3 bg-[repeating-linear-gradient(90deg,#7fd06f_0_25%,#8fd983_25%_50%)] p-5">
        <svg key={full ? 'full' : 'open'} aria-hidden="true" viewBox="0 0 380 310" direction="ltr" className={`block h-auto w-full max-w-72 md:max-w-md ${full ? 'jr-play' : ''}`}>
          <g className="jr-jump">
            {BACK_TO_FRONT.map((k) => (
              <g key={k} transform={PLACE[k]} opacity={packed.includes(k) ? 1 : 0.22}>
                <g key={String(packed.includes(k))} className={packed.includes(k) ? 'jr-pop' : ''}><KitArt name={k} /></g>
              </g>
            ))}
            <path d="M66 178H314Q362 178 364 226V262Q364 300 326 300H54Q16 300 16 262V226Q18 178 66 178Z" fill="#edf70f" stroke="#101510" strokeWidth="6" strokeLinejoin="round" />
            <path d="M58 181Q42 238 58 297M322 181Q338 238 322 297" fill="none" stroke="#101510" strokeWidth="5" />
            <path d="M72 192H308" fill="none" stroke="#101510" strokeWidth="6" strokeDasharray="7 5" />
            <path d="M112 297V236Q112 212 136 212H244Q268 212 268 236V297" fill="none" stroke="#101510" strokeWidth="20" /><path d="M112 297V236Q112 212 136 212H244Q268 212 268 236V297" fill="none" stroke="#3daf2c" strokeWidth="10" />
            <text x="190" y="268" textAnchor="middle" fontSize="22" fontWeight="900" fill="#101510" className="font-display">AFRO FOOT</text>
          </g>
        </svg>
        <p aria-live="polite" className="rounded-full bg-white px-5 py-2.5 text-center font-display text-lg font-black" data-kit-status>
          {full ? labels.jr_kit_full : <>{labels.jr_kit_count} <bdi>{packed.length}/{ITEMS.length}</bdi></>}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 p-4 sm:gap-4 sm:p-6">
        {ITEMS.map((k, i) => {
          const on = packed.includes(k);
          return (
            <button key={k} type="button" aria-pressed={on} onClick={() => toggle(k)} data-kit={k}
              className={`relative flex min-w-0 flex-col items-center rounded-[24px] border-[3px] px-3 pb-4 pt-4 text-center transition-transform hover:-translate-y-1 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-pitch motion-reduce:transition-none ${on ? 'border-ink-950 bg-gold' : 'border-transparent bg-[#dff3da]'}`}>
              <span aria-hidden className={`absolute end-1.5 top-1.5 grid size-7 place-items-center rounded-full border-2 border-ink-950 font-black sm:end-2.5 sm:top-2.5 sm:size-8 ${on ? 'bg-accent' : 'bg-white'}`}>{on ? '✓' : '+'}</span>
              <svg aria-hidden="true" viewBox="0 0 120 110" className="block h-auto w-24 sm:w-32"><KitArt name={k} /></svg>
              <span className="mt-2 block font-display text-lg font-black leading-tight sm:text-xl">{labels[`jr_kit${i + 1}`]}</span>
              <span className="mt-1 block text-sm font-semibold sm:text-base">{labels[`jr_kit${i + 1}_v`]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
