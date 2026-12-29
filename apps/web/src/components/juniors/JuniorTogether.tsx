'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Kid } from './JuniorKids';
import { Ball } from '@afrofoot/ui/football';
import { Globe } from './LivelyPictures';

const CARD = 'mt-4 overflow-hidden rounded-[36px] bg-white text-ink-950 shadow-[0_6px_0_#d3dccd] md:grid';
export const PITCH = 'grid content-center justify-items-center gap-3 bg-[repeating-linear-gradient(90deg,#7fd06f_0_25%,#8fd983_25%_50%)] p-5';
export const BUTTON = 'min-h-12 rounded-full bg-white px-5 py-2.5 font-display text-[15px] font-black outline-none transition-colors hover:bg-gold focus-visible:ring-4 focus-visible:ring-[#25791a] motion-reduce:transition-none lg:px-6 lg:text-lg';

/** Counts up when the element first comes into view, and at every bump; a new number as the key plays the movement again. */
export function usePlay<T extends Element>() {
  const ref = useRef<T>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const o = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { setN((x) => x + 1); o.disconnect(); } }, { threshold: 0.6 });
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return { ref, n, bump: () => setN((x) => x + 1) };
}

/** A point with an icon that moves once when it comes into view, and again when pointed at or tapped. */
function Point({ icon, iconClass, className, children }: { icon: ReactNode; iconClass: string; className: string; children: ReactNode }) {
  const { ref, n, bump } = usePlay<HTMLLIElement>();
  return (
    <li ref={ref} onPointerEnter={bump} className={className} data-lively={n}>
      <span key={n} className={`block ${iconClass} ${n ? 'jr-play' : ''}`}>{icon}</span>
      {children}
    </li>
  );
}

/** "Why Afro Foot Club" (release 0.129.0): two children cheer beside a football world; the club's four numbers have icons. */
export function JuniorWhy({ facts, cheer }: { facts: { value: string; text: string; icon: ReactNode }[]; cheer: string }) {
  const { ref, n, bump } = usePlay<HTMLDivElement>();
  return (
    <div className={`${CARD} md:grid-cols-[1fr_1.15fr]`} data-juniors-why>
      <div ref={ref} className={PITCH}>
        <svg key={n} aria-hidden="true" viewBox="0 0 440 290" direction="ltr" className={`block h-auto w-full max-w-80 overflow-visible md:max-w-md ${n ? 'jr-play' : ''}`}>
          <path d="M6 14Q220 66 434 14" fill="none" stroke="#101510" strokeWidth="3" />
          {[[40, 21], [95, 30], [150, 36], [205, 39], [260, 38], [315, 34], [370, 26]].map(([x, y], i) => (
            <path key={x} className="jr-sway" style={{ animationDelay: `${i * 0.08}s` }} d={`M${x} ${y}h32l-16 28z`} fill={['#edf70f', '#fff', '#3daf2c', '#ff8a1f'][i % 4]} stroke="#101510" strokeWidth="3" strokeLinejoin="round" />
          ))}
          <g transform="translate(18 62) scale(.74)"><g className="jr-jump"><Kid name="braids" /></g></g>
          <g transform="translate(300 77) scale(.78)"><g className="jr-jump" style={{ animationDelay: '.2s' }}><Kid name="red" /></g></g>
          <g transform="translate(222 196)"><g className="jr-spin"><Globe r={56} /></g></g>
        </svg>
        <button type="button" onClick={bump} className={BUTTON} data-cheer>{cheer}</button>
      </div>
      <ul className="grid grid-cols-2 content-center gap-3 p-4 sm:gap-4 sm:p-6">
        {facts.map((f, i) => (
          <Point key={f.value} icon={f.icon} iconClass="w-24 sm:w-28" className={`rounded-[24px] p-4 ${i === 0 || i === 3 ? 'bg-gold' : 'bg-[#dff3da]'}`}>
            <span className="mt-2 block font-display text-4xl font-black">{f.value}</span><span className="block text-sm font-semibold">{f.text}</span>
          </Point>
        ))}
      </ul>
    </div>
  );
}

/** For girls and boys (release 0.129.0; no heading since 0.148.1): a girl and a boy pass the ball to each other at every tap. */
export function JuniorTogether({ points, pass }: { points: { title: string; text: string; icon: ReactNode }[]; pass: string }) {
  const [passes, setPasses] = useState(0);
  const right = passes % 2 === 1;
  return (
    <div className={`${CARD} md:grid-cols-[1.15fr_1fr]`} data-juniors-together={right ? 'boy' : 'girl'}>
      <div className={`${PITCH} md:order-2`}>
        <svg aria-hidden="true" viewBox="0 0 440 290" direction="ltr" className="block h-auto w-full max-w-80 overflow-visible md:max-w-md">
          <path d="M220 0V290" stroke="#fff" strokeWidth="5" opacity=".8" /><circle cx="220" cy="150" r="62" fill="none" stroke="#fff" strokeWidth="5" opacity=".8" />
          <g key={`g${passes}`} className={passes && right ? 'jr-play' : ''}><g transform="translate(0 6) scale(.86)"><g className="jr-jump"><Kid name="scarf" /></g></g></g>
          <g key={`b${passes}`} className={passes && !right ? 'jr-play' : ''}><g transform="translate(296 32) scale(.93)"><g className="jr-jump"><Kid name="afro" /></g></g></g>
          <g className={`jr-pass ${right ? 'jr-pass-right' : ''}`}><Ball x={0} y={0} r={22} /></g>
        </svg>
        <button type="button" onClick={() => setPasses(passes + 1)} className={BUTTON} data-pass-together>{pass}</button>
      </div>
      <ul className="grid content-center gap-5 p-5 sm:p-7">
        {points.map((x) => (
          <Point key={x.title} icon={x.icon} iconClass="w-full" className="grid grid-cols-[84px_minmax(0,1fr)] items-center gap-4">
            <div><h3 className="font-display text-lg font-extrabold leading-tight">{x.title}</h3><p className="mt-0.5 text-muted">{x.text}</p></div>
          </Point>
        ))}
      </ul>
    </div>
  );
}
