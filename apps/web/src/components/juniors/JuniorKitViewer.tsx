'use client';

import Image from 'next/image';
import { useLocale } from 'next-intl';
import { useId, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import type { Labels } from '@/components/forms/fields';

/** The four junior kits (pictures in public/images/kits, 1000 × 1720): the panel's colour, the two dots and the colour of the name. */
const KITS = {
  home: { text: 'jr_tk_home', panel: '#c9e8c1', dots: ['#edf70f', '#3daf2c'], ink: '#141414' },
  away: { text: 'jr_tk_away', panel: '#f6fbb0', dots: ['#3daf2c', '#edf70f'], ink: '#f4f5f6' },
  'keeper-home': { text: 'jr_tk_kh', panel: '#c9e8c1', dots: ['#ffffff', '#3daf2c'], ink: '#141414' },
  'keeper-away': { text: 'jr_tk_ka', panel: '#dff3da', dots: ['#141414', '#edf70f'], ink: '#f4f5f6' },
} as const;
type Kit = keyof typeof KITS;
const ALL = Object.keys(KITS) as Kit[];
const MAX_NAME = 12;
/** The widest a name may be on the back, in the picture's own pixels. */
const NAME_WIDTH = 500;
const NAME_SIZE = 72;

/** The name between the crest and the number; a long one gets smaller letters. */
function ShirtName({ name, ink, faint }: { name: string; ink: string; faint: boolean }) {
  const ref = useRef<SVGTextElement>(null);
  const [size, setSize] = useState(NAME_SIZE);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.setAttribute('font-size', String(NAME_SIZE));
      const next = Math.min(NAME_SIZE, (NAME_SIZE * NAME_WIDTH) / Math.max(el.getComputedTextLength(), 1));
      el.setAttribute('font-size', String(next));
      setSize(next);
    };
    fit();
    let on = true;
    void document.fonts?.ready.then(() => { if (on) fit(); });
    return () => { on = false; };
  }, [name]);
  return (
    <svg aria-hidden="true" viewBox="0 0 1000 1720" className="absolute inset-0 size-full">
      <text ref={ref} x="500" y="388" textAnchor="middle" fontSize={size} fontWeight="900" fill={ink} opacity={faint ? 0.45 : 0.96} className="font-display" data-shirt-name>{name}</text>
    </svg>
  );
}

/**
 * "Our team kit" (release 0.146.0): the four junior kits. A tap or a sideways drag turns the kit round, and a child can
 * write a name on the back. The name is only drawn here in the browser: it is never sent or saved.
 */
export function JuniorKitViewer({ labels }: { labels: Labels }) {
  const id = useId();
  const locale = useLocale();
  const [kit, setKit] = useState<Kit>('home');
  const [name, setName] = useState('');
  const [angle, setAngle] = useState(0); // always a multiple of 180; it goes on in the direction of the drag
  const [drag, setDrag] = useState<number | null>(null);
  const [ready, setReady] = useState(false); // the first picture is here: now fetch the other kits, so changing does not blink
  const from = useRef<number | null>(null);
  const moved = useRef(false);

  const back = Math.abs(angle / 180) % 2 === 1;
  const it = KITS[kit];
  const shown = name.trim().toLocaleUpperCase(locale);
  const down = (e: PointerEvent) => { from.current = e.clientX; moved.current = false; };
  const move = (e: PointerEvent) => {
    if (from.current === null) return;
    const dx = e.clientX - from.current;
    if (!moved.current && Math.abs(dx) < 8) return;
    if (!moved.current) { moved.current = true; e.currentTarget.setPointerCapture(e.pointerId); }
    setDrag(Math.max(-180, Math.min(180, dx * 0.8)));
  };
  const up = () => {
    if (from.current !== null && drag !== null && Math.abs(drag) > 45) setAngle(angle + (drag > 0 ? 180 : -180));
    from.current = null;
    setDrag(null);
  };
  const turn = () => { if (moved.current) { moved.current = false; return; } setAngle(angle + 180); };
  const write = (v: string) => { setName(Array.from(v.replace(/[^\p{L}\p{M}\s'’.-]/gu, '')).slice(0, MAX_NAME).join('')); if (!back) setAngle(angle + 180); };

  return (
    <div className="mt-4 overflow-hidden rounded-[36px] bg-white text-ink-950 shadow-[0_6px_0_#d3dccd] md:grid md:grid-cols-[1.1fr_1fr] md:grid-rows-[auto_1fr]" data-kit-viewer={kit} data-side={back ? 'back' : 'front'}>
      {/* on phones the name box stands above the kit, so the keyboard does not cover the shirt */}
      <div className="p-5 sm:p-7 md:col-start-2 md:row-start-1 md:pb-0">
        <label htmlFor={id} className="block font-display text-xl font-black leading-tight sm:text-2xl">{labels.jr_tk_name}</label>
        <input id={id} value={name} onChange={(e) => write(e.target.value)} onFocus={() => { if (!back) setAngle(angle + 180); }} maxLength={MAX_NAME} autoComplete="off" autoCapitalize="characters" spellCheck={false} enterKeyHint="done"
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} aria-describedby={`${id}-hint`} placeholder={labels.jr_tk_ph}
          className="mt-3 block min-h-14 w-full rounded-2xl border-[3px] border-ink-950 bg-white px-4 font-display text-xl font-extrabold text-ink-950 placeholder:text-[#5d665a] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-pitch" data-kit-name />
        <p id={`${id}-hint`} className="mt-2 text-sm font-semibold sm:text-base">{labels.jr_tk_hint}</p>
      </div>
      <div dir="ltr" className="relative md:col-start-1 md:row-span-2 md:row-start-1 md:content-center grid justify-items-center px-4 pb-6 pt-7 transition-colors motion-reduce:transition-none" style={{ background: it.panel }}>
        <button type="button" onClick={turn} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label={labels[back ? 'jr_tk_front' : 'jr_tk_back']}
          className="relative block aspect-[1000/1720] w-[min(64%,300px)] cursor-grab touch-pan-y select-none rounded-3xl [perspective:1100px] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-pitch active:cursor-grabbing">
          <span className={`absolute inset-0 block [transform-style:preserve-3d] ${drag === null ? 'transition-transform duration-700 ease-out motion-reduce:transition-none' : ''}`} style={{ transform: `rotateY(${angle + (drag ?? 0)}deg)` }}>
            {ALL.filter((k) => k === kit || ready).map((k) => (['front', 'back'] as const).map((side) => (
              <span key={k + side} className={`absolute inset-0 [backface-visibility:hidden] ${k === kit ? 'block' : 'invisible'}`} style={{ transform: side === 'back' ? 'rotateY(180deg)' : 'rotateY(0deg)' }}>
                <Image src={`/images/kits/${k}-${side}.webp`} alt={k === kit && (side === 'back') === back ? `${labels[KITS[k].text]}, ${labels[side === 'back' ? 'jr_tk_sb' : 'jr_tk_sf']}` : ''} fill sizes="300px" loading={ready ? 'eager' : 'lazy'} onLoad={() => setReady(true)} draggable={false} className="object-contain" />
                {side === 'back' && k === kit ? <ShirtName name={shown || labels.jr_tk_ph || ''} ink={it.ink} faint={!shown} /> : null}
              </span>
            )))}
          </span>
        </button>
        {kit.startsWith('keeper') ? ['left', 'right'].map((s) => (
          <Image key={kit + s} src={`/images/kits/${kit}-glove.webp`} alt="" width={300} height={426} className={`pointer-events-none absolute bottom-24 h-auto w-[15%] max-w-[72px] ${s === 'left' ? 'left-[4%] sm:left-[8%]' : 'right-[4%] -scale-x-100 sm:right-[8%]'}`} />
        )) : null}
        <button type="button" onClick={() => setAngle(angle + 180)} className="mt-5 inline-flex min-h-12 items-center gap-2.5 rounded-full border-[3px] border-ink-950 bg-white px-5 font-display text-lg font-extrabold leading-tight hover:bg-gold" data-kit-turn>
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20 12a8 8 0 1 1-2.6-5.9M20 3v5h-5" /></svg>
          {labels[back ? 'jr_tk_front' : 'jr_tk_back']}
        </button>
      </div>

      <div className="grid content-start gap-6 p-5 sm:p-7 md:col-start-2 md:row-start-2">
        <div role="group" aria-labelledby={`${id}-kits`}>
          <h3 id={`${id}-kits`} className="font-display text-xl font-black leading-tight sm:text-2xl">{labels.jr_tk_pick}</h3>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {ALL.map((k) => (
              <button key={k} type="button" aria-pressed={k === kit} onClick={() => setKit(k)} data-kit-pick={k}
                className={`flex min-h-16 min-w-0 flex-col items-start justify-center gap-2 rounded-[20px] border-[3px] p-3 text-start font-display font-extrabold leading-tight focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-pitch sm:flex-row sm:items-center sm:justify-start sm:gap-3 ${k === kit ? 'border-ink-950 bg-gold' : 'border-transparent bg-[#dff3da] hover:border-ink-950'}`}>
                <span aria-hidden className="flex shrink-0">{KITS[k].dots.map((c, i) => <span key={c} className={`size-6 rounded-full border-2 border-ink-950 ${i ? '-ms-2' : ''}`} style={{ background: c }} />)}</span>
                <span className="min-w-0">{labels[KITS[k].text]}</span>
              </button>
            ))}
          </div>
        </div>
        <p className="text-sm font-semibold sm:text-base">{labels.jr_tk_note}{kit.startsWith('keeper') ? ` ${labels.jr_tk_glove}` : ''}</p>
      </div>
    </div>
  );
}
