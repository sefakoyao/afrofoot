'use client';

import { useState, type ReactNode } from 'react';
import type { Labels } from '@/components/forms/fields';

const line = { stroke: '#101510', strokeWidth: 3, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

function Ball({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${r / 20})`}>
      <circle r="20" fill="#fff" {...line} /><path d="M0-9 8.6-2.8 5.3 7.3-5.3 7.3-8.6-2.8Z" fill="#101510" />
      <path d="M0-9V-19M8.6-2.8 18-6M5.3 7.3 11 16M-5.3 7.3-11 16M-8.6-2.8-18-6" fill="none" {...line} strokeWidth={2} />
    </g>
  );
}

function Phone({ asleep }: { asleep: boolean }) {
  return (
    <>
      <rect x="-19" y="-34" width="38" height="68" rx="8" fill="#fff" {...line} />
      <rect x="-13" y="-25" width="26" height="46" rx="3" fill={asleep ? '#dff3da' : '#edf70f'} /><path d="M-4 28H4" {...line} />
      {asleep ? <path d="M-8-14q3 4 6 0M2-14q3 4 6 0M-3-5q3 3 6 0" fill="none" {...line} strokeWidth={2.4} /> : null}
    </>
  );
}

function Bag() {
  return (
    <>
      <path d="M-22-28q0-26 22-26t22 26" fill="none" {...line} strokeWidth={5} /><rect x="-52" y="-30" width="104" height="72" rx="16" fill="#3daf2c" {...line} />
      <path d="M-52-4H52" {...line} /><rect x="-14" y="-13" width="28" height="18" rx="5" fill="#edf70f" {...line} />
    </>
  );
}

const ICONS: ReactNode[] = [
  <><g transform="translate(74 30) rotate(14) scale(.62)"><Phone asleep /></g><g transform="translate(56 58) scale(.68)"><Bag /></g></>,
  <><circle cx="34" cy="24" r="12" fill="#8a5a3b" {...line} /><path d="M18 66q0-26 16-26t16 26z" fill="#edf70f" {...line} /><circle cx="86" cy="24" r="12" fill="#f1c9a5" {...line} /><path d="M70 66q0-26 16-26t16 26z" fill="#3daf2c" {...line} /><Ball x={60} y={68} r={13} /></>,
  <><path d="M16 14h62a8 8 0 0 1 8 8v24a8 8 0 0 1-8 8H42L28 68V54H16a8 8 0 0 1-8-8V22a8 8 0 0 1 8-8z" fill="#edf70f" {...line} /><path d="M24 28h44M24 40h28" {...line} /><circle cx="98" cy="48" r="10" fill="#8a5a3b" {...line} /><path d="M82 82q0-20 16-20t16 20z" fill="#3daf2c" {...line} /></>,
  <><path d="M44 22l6-10h22l6 10h18a8 8 0 0 1 8 8v40a8 8 0 0 1-8 8H26a8 8 0 0 1-8-8V30a8 8 0 0 1 8-8z" fill="#3daf2c" {...line} /><circle cx="61" cy="49" r="18" fill="#fff" {...line} /><path d="M53 50l6 6 11-13" fill="none" {...line} strokeWidth={4} /><circle cx="91" cy="34" r="3.5" fill="#edf70f" /></>,
];

/**
 * "Phones away, football on" (release 0.128.0): the button puts the phone to sleep in the bag and the ball rolls in; the
 * four rules beside it are always readable. They follow the Olympic Committee's digital recommendations for children's sport.
 */
export function JuniorScreenFree({ labels }: { labels: Labels }) {
  const [away, setAway] = useState(false);
  return (
    <div className="mt-4 overflow-hidden rounded-[36px] bg-white text-ink-950 shadow-[0_6px_0_#d3dccd] md:grid md:grid-cols-[1fr_1.15fr]" data-juniors-screen-free={away ? 'away' : 'out'}>
      <div className="grid content-center justify-items-center gap-3 bg-[repeating-linear-gradient(90deg,#7fd06f_0_25%,#8fd983_25%_50%)] p-5 md:min-h-[380px]">
        <svg aria-hidden="true" viewBox="0 0 440 290" className="block h-auto w-full max-w-72 md:max-w-md">
          <path d="M150 60q55-30 78 38" fill="none" {...line} strokeWidth={5} strokeDasharray="3 13" className={`transition-opacity motion-reduce:transition-none ${away ? 'opacity-0' : ''}`} />
          <g className={away ? 'jr-phone-away' : 'jr-phone-out'}><Phone asleep={away} /></g>
          <g transform="translate(238 190) scale(1.6)"><Bag /></g>
          <g className={`jr-ball ${away ? 'jr-ball-in' : ''}`}><Ball x={0} y={0} r={30} /></g>
        </svg>
        <button type="button" onClick={() => setAway(!away)} data-phone-button
          className={`min-h-12 rounded-full px-3 py-2.5 font-display text-[15px] font-black lg:px-6 lg:text-lg outline-none transition-colors focus-visible:ring-4 focus-visible:ring-[#25791a] motion-reduce:transition-none ${away ? 'bg-gold' : 'bg-white hover:bg-gold'}`}>
          {labels[away ? 'jr_sf_done' : 'jr_sf_btn']}
        </button>
        <span role="status" className="sr-only">{away ? labels.jr_sf_done : ''}</span>
      </div>
      <ul className="grid content-center gap-5 p-5 sm:p-7">
        {ICONS.map((icon, i) => (
          <li key={i} className="grid grid-cols-[62px_minmax(0,1fr)] items-center gap-4">
            <svg aria-hidden="true" viewBox="0 0 120 90" className="w-full">{icon}</svg>
            <div><h3 className="font-display text-lg font-extrabold leading-tight">{labels[`jr_sf${i + 1}`]}</h3><p className="mt-0.5 text-muted">{labels[`jr_sf${i + 1}_v`]}</p></div>
          </li>
        ))}
      </ul>
    </div>
  );
}
