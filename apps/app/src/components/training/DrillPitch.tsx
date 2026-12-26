'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Ball as Football } from '@afrofoot/ui/football';
import { ballAt, movesTo, stepsOf, tracksOf, type Drill, type Move, type Point } from '@/lib/drills';
import { KitPattern, PlayerFigure } from './PlayerFigure';

/** Moving pitch drawing of an exercise. Each step: the arrows grow in the direction of the run or pass, then players and ball follow. */
const ARROWS = 1000, START = 750, END = 2300;
const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const mix = (a: Point, b: Point, q: number): Point => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q];
const f = (n: number) => n.toFixed(2);

const Cones = ({ at }: { at: readonly Point[] }) => at.map(([x, y]) => <path key={`${x}-${y}`} d={`M${x} ${y - 1.8}l1.8 3.2h-3.6z`} fill="#ff8a1f" stroke="#0b0b0b" strokeWidth=".35" />);

export function Field({ view }: { view: Drill['view'] }) {
  const line = { fill: 'none', stroke: '#fff', strokeWidth: 0.6 };
  if (view === 'box') return <><rect y="-8" width="100" height="9" fill="#83d172" /><rect width="100" height="64" fill="#83d172" /><rect x="20" y="5" width="60" height="54" fill="#a1e292" stroke="#fff" strokeWidth=".7" strokeDasharray="2 1.5" /></>;
  return (
    <>
      <rect y="-8" width="100" height="72" fill="#8fd97f" />
      {[0, 2, 4].map((i) => <rect key={i} x={i * 20} y="-8" width="20" height="72" fill="#83d172" />)}
      {view === 'open' ? <Cones at={[8, 50, 94].flatMap((x) => [6, 23, 41, 58].map((y): Point => [x, y]))} /> : null}
      {view === 'half' ? <><path d="M4 2H96V62H4zM4 13H28V51H4M4 23H12V41H4M28 26.5a8 8 0 0 1 0 11" {...line} /><path d="M4 26H1V38H4" fill="none" stroke="#0b0b0b" strokeWidth="1" /></> : null}
      {view === 'full' ? <><path d="M4 2H96V62H4zM50 2V62M4 17H18V47H4M96 17H82V47H96" {...line} /><circle cx="50" cy="32" r="8" {...line} /><path d="M4 26H1V38H4M96 26H99V38H96" fill="none" stroke="#0b0b0b" strokeWidth="1" /></> : null}
      {view === 'zones' ? <><rect x="4" y="2" width="14" height="60" fill="#EDF70F" fillOpacity=".55" /><rect x="82" y="2" width="14" height="60" fill="#fff" fillOpacity=".4" /><path d="M4 2H96V62H4zM18 2V62M82 2V62" {...line} /></> : null}
    </>
  );
}

type Moving = { keeper?: boolean; stride?: number; lean?: number; cheer?: number; hop?: number };
const AIR = -8; // a ball in the hands or at the head
/** Bigger players where there is room. */
const sizeOf = (d: Drill) => (d.view === 'plain' || d.view === 'open' ? 0.135 : 0.115);
const VIEW = '0 -8 100 72'; // room above the pitch for the heads of players at the far line
const Player = ({ id, at, pattern, size, ...how }: { id: string; at: Point; pattern: string; size: number } & Moving) => (
  <g transform={`translate(${f(at[0])} ${f(at[1] + 2)}) scale(${size})`} data-p={id}><PlayerFigure id={id} pattern={pattern} {...how} /></g>
);
/** Number 1 is a goalkeeper where there is a goal. */
const keeps = (d: Drill, id: string) => id.slice(1) === '1' && (d.view === 'half' || d.view === 'full');
/** Players further away are drawn first, so nobody in front is covered. */
const inOrder = (d: Drill, at: (pos: readonly Point[]) => Point) => Object.entries(d.p).map(([id, pos]) => ({ id, pos, at: at(pos) })).sort((a, b) => a.at[1] - b.at[1]);
const Ball = ({ at }: { at: Point }) => <g transform={`translate(${f(at[0])} ${f(at[1])})`} data-ball><Football x={0} y={0} r={1.9} /></g>;

function Arrow({ m, q, flow, air }: { m: Move; q: number; flow: number; air?: boolean }) {
  const len = Math.hypot(m.to[0] - m.from[0], m.to[1] - m.from[1]), low = m.kind === 'pass' ? (air ? AIR : 0) : 1.8, // runs: at the feet
     ux = (m.to[0] - m.from[0]) / len, uy = (m.to[1] - m.from[1]) / len;
  const gapA = m.kind === 'pass' ? 1.8 : 3.3, gapB = m.kind === 'pass' ? 1.9 : 3.7, full = len - gapA - gapB, now = full * q;
  if (full < 1 || now < 0.6) return null;
  const at = (d: number, side = 0): Point => [m.from[0] + ux * (gapA + d) - uy * side, m.from[1] + low + uy * (gapA + d) + ux * side];
  const head = Math.min(2.4, now), tip = at(now), l = at(now - head, 1.15), r = at(now - head, -1.15), stop = now - head * 0.8;
  const pts: Point[] = m.kind === 'dribble' ? Array.from({ length: Math.max(2, Math.ceil(stop / 0.35)) + 1 }, (_, i) => { const d = (stop * i) / Math.max(2, Math.ceil(stop / 0.35)); return at(d, Math.sin((d / 3) * Math.PI * 2) * 0.8); }) : [at(0), at(stop)];
  const d = `M${pts.map((p) => `${f(p[0])} ${f(p[1])}`).join('L')}`;
  return (
    <g data-arrow={m.kind}>
      <path d={d} fill="none" stroke="#fff" strokeWidth={m.kind === 'pass' ? 2 : 1.5} strokeOpacity=".85" />
      <path d={d} fill="none" stroke="#0b0b0b" strokeWidth={m.kind === 'pass' ? 1 : 0.7} strokeDasharray={m.kind === 'run' ? '1.7 1.1' : undefined} strokeDashoffset={m.kind === 'run' ? f(-flow) : undefined} />
      <path d={`M${f(tip[0])} ${f(tip[1])}L${f(l[0])} ${f(l[1])}L${f(r[0])} ${f(r[1])}z`} fill="#0b0b0b" stroke="#fff" strokeWidth=".35" />
    </g>
  );
}

/** A still picture for the cards. */
export function DrillThumb({ drill, step }: { drill: Drill; step: number }) {
  const lift = ([x, y]: Point): Point => [x, y + (drill.air ? AIR : 0)];
  const s = Math.min(step, stepsOf(drill) - 1), kit = `kit${useId().replace(/\W/g, '')}`;
  return (
    <svg viewBox={VIEW} className="block w-full rounded-lg" style={{ direction: 'ltr' }} aria-hidden>
      <KitPattern id={kit} /><Field view={drill.view} />{drill.cones ? <Cones at={drill.cones} /> : null}
      {movesTo(drill, s).map((m, i) => <Arrow key={i} m={m} q={1} flow={0} air={drill.air} />)}
      {inOrder(drill, (pos) => pos[s]!).map((x) => <Player key={x.id} id={x.id} at={x.at} pattern={kit} keeper={keeps(drill, x.id)} size={sizeOf(drill) + 0.01} />)}
      {tracksOf(drill).map((t, i) => <Ball key={i} at={lift(ballAt(drill, s, t)!)} />)}
    </svg>
  );
}

/** Full view: back to the exercise before, on to the next one. */
function Others({ nav: { at, titles, go }, ui }: { nav: DrillNav; ui: Record<string, string> }) {
  const next = titles[at + 1], arrow = (d: string) => <svg viewBox="0 0 16 16" className="size-5 shrink-0 rtl:-scale-x-100" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
  // aria-disabled, not disabled: the keyboard focus stays in the full view at the first and the last exercise.
  return (
    <div className="sticky bottom-0 mt-auto flex gap-2 bg-raised pt-1">
      <button type="button" data-prev-drill aria-label={titles[at - 1] ? `${ui.prevDrill}: ${titles[at - 1]}` : ui.prevDrill} aria-disabled={at === 0} onClick={() => { if (at > 0) go(at - 1); }}
        className={`grid min-h-12 w-12 shrink-0 place-items-center rounded-full border-2 border-fg ${at === 0 ? 'opacity-30' : ''}`}>{arrow('M13 8H3M7 3.5L2.5 8L7 12.5')}</button>
      <button type="button" data-next-drill aria-disabled={!next} onClick={() => { if (next) go(at + 1); }}
        className={`flex min-h-12 min-w-0 flex-1 items-center justify-between gap-2 rounded-full px-4 py-1 text-start text-sm font-bold leading-tight sm:text-base [@media(max-height:480px)]:text-sm ${next ? 'bg-accent text-on-accent hover:brightness-110' : 'border-2 border-line text-muted'}`}>
        <span className="min-w-0">{next ? <><span className="block text-xs">{ui.nextDrill}</span><span className="line-clamp-3">{next}</span></> : ui.lastDrill}</span>{next ? arrow('M3 8H13M9 3.5L13.5 8L9 12.5') : null}</button>
    </div>
  );
}

/** The other exercises of the same training, for going on without leaving the full view. */
export type DrillNav = { at: number; titles: readonly string[]; go: (i: number) => void };

export function DrillPitch({ drill, texts, ui, title, nav }: { drill: Drill; texts: readonly string[]; ui: Record<string, string>; title?: string; nav?: DrillNav }) {
  const n = stepsOf(drill);
  const [now, set] = useState({ step: 0, t: END });
  const step = Math.min(now.step, n - 1), t = now.t;
  const [playing, setPlaying] = useState(false);
  const [full, setFull] = useState(false);
  const box = useRef<HTMLDialogElement>(null);
  const still = useRef(false);
  useEffect(() => {
    still.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!still.current) { set({ step: 0, t: 0 }); setPlaying(true); }
  }, []);
  // Another exercise: start it from the beginning. The component stays, and so does the full view.
  const which = `${drill.id}-${nav?.at}`, [shown, setShown] = useState(which);
  if (shown !== which) { setShown(which); set({ step: 0, t: still.current ? END : 0 }); setPlaying(!still.current); }
  const hold = (step === 0 ? 900 : END + 900) + (texts[step]?.length ?? 0) * 45; // time to read the step
  const running = playing || t < END;
  useEffect(() => {
    if (!running) return;
    let raf = 0, last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(80, now - last); last = now;
      set((s) => (s.t + dt < hold ? { step: s.step, t: s.t + dt } : playing ? { step: (s.step + 1) % n, t: 0 } : { step: s.step, t: END }));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running, playing, hold, n]);

  // The full view is a modal dialog: Esc and Close leave it, and the exercise goes on where it was.
  useEffect(() => {
    if (!full) return;
    box.current?.showModal();
    const html = document.documentElement, before = html.style.overflow;
    html.style.overflow = 'hidden';
    return () => { html.style.overflow = before; };
  }, [full]);

  const q = step === 0 ? 1 : ease((t - START) / (END - START)), grow = ease(t / ARROWS);
  const from = Math.max(0, step - 1), kit = `kit${useId().replace(/\W/g, '')}`;
  const end = step === n - 1 ? drill.ball?.[step] : null, goal = Array.isArray(end) && (end[0] <= 3 || end[0] >= 97) && q === 1;
  const cheer = goal ? 0.5 + 0.5 * Math.abs(Math.sin((t - END) / 170)) : 0;
  const how = (id: string, pos: readonly Point[]): Moving => {
    const [x, y] = pos[from]!, [u, v] = pos[step]!, far = Math.hypot(u - x, v - y);
    if (goal && id.startsWith('o')) return { cheer: t > END + 60 || still.current ? cheer : 0 };
    const before = step > 1 && drill.air && tracksOf(drill).some((track) => track[from] === id);
    if (before && t > 250 && t < START + 250) return { hop: Math.sin((Math.PI * (t - 250)) / START) }; // jumps to head the ball
    return far < 1.5 || q === 0 || q === 1 ? {} : { stride: Math.sin((far * q) / 1.5) * Math.min(1, 8 * q * (1 - q)), lean: Math.max(-7, Math.min(7, (u - x) * 0.5)) };
  };
  const btn = 'min-h-11 rounded-full border-2 border-fg px-4 text-sm font-extrabold';
  const go = (i: number) => { setPlaying(false); set({ step: i, t: still.current ? END : 0 }); };
  const picture = (cls: string, kit: string) => (
      <svg viewBox={VIEW} className={cls} style={{ direction: 'ltr' }} role="img" aria-label={texts[step]}>
        <KitPattern id={kit} /><Field view={drill.view} />{drill.cones ? <Cones at={drill.cones} /> : null}
        {movesTo(drill, step).map((m, i) => <Arrow key={`${step}-${i}`} m={m} q={grow} flow={playing ? t / 220 : 0} air={drill.air} />)}
        {inOrder(drill, (pos) => mix(pos[from]!, pos[step]!, q)).map((x) => <Player key={x.id} id={x.id} at={x.at} pattern={kit} keeper={keeps(drill, x.id)} size={sizeOf(drill)} {...how(x.id, x.pos)} />)}
        {tracksOf(drill).map((track, i) => { const [x, y] = mix(ballAt(drill, from, track)!, ballAt(drill, step, track)!, q); return <Ball key={i} at={[x, y + (drill.air ? AIR - (track[from] === track[step] ? 0 : Math.sin(Math.PI * q) * 3) : 0)]} />; })}
      </svg>);
  const legend = (
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-muted">
        <li className="flex items-center gap-1.5"><svg viewBox="-30 -84 60 48" className="w-5" aria-hidden><path d="M-17 -80H17L30 -66L22 -58V-40H-22V-58L-30 -66Z" fill="#EDF70F" stroke="#0b0b0b" strokeWidth="3" /></svg>{ui.ourTeam}</li>
        {Object.keys(drill.p).some((k) => k.startsWith('x')) ? <li className="flex items-center gap-1.5"><svg viewBox="-30 -84 60 48" className="w-5" aria-hidden><path d="M-17 -80H17L30 -66L22 -58V-40H-22V-58L-30 -66Z" fill="#171717" stroke="#0b0b0b" strokeWidth="3" /></svg>{ui.opponents}</li> : null}
        {(['pass', 'run', 'dribble'] as const).filter((k) => Array.from({ length: n }, (_, i) => movesTo(drill, i)).some((ms) => ms.some((m) => m.kind === k))).map((k) => (
          <li key={k} className="flex items-center gap-1.5"><svg viewBox={k === 'pass' ? '0 0 18 5' : '0 1.8 18 5'} className="w-9 rounded-sm bg-[#8fd97f]" style={{ direction: 'ltr' }} aria-hidden><Arrow m={{ kind: k, from: [-1, 2.5], to: [20, 2.5] }} q={1} flow={0} /></svg>{ui[k]}</li>))}
      </ul>);
  const controls = (
      <>
        <button type="button" className={`${btn} min-w-[4.75rem] !px-2.5 sm:min-w-24`} onClick={() => { if (!playing) set((s) => (s.t >= END && s.step === n - 1 ? { step: 0, t: 0 } : s)); setPlaying(!playing); }}>{playing ? ui.pause : ui.play}</button>
        {texts.map((_, i) => (
          <button key={i} type="button" aria-label={ui.step!.replace('{n}', String(i + 1))} aria-current={i === step ? 'step' : undefined} onClick={() => go(i)}
            className={`grid size-11 place-items-center rounded-full border-2 border-fg text-sm font-extrabold ${i === step ? 'bg-fg text-raised' : ''}`}>{i + 1}</button>))}
      </>);
  return (
    <div className="grid gap-2.5" data-drill={drill.id} data-step={step + 1}>
      {picture('block w-full rounded-xl', kit)}
      {legend}
      <p className="min-h-[5.5rem] rounded-xl bg-gold p-3.5 text-[1.05rem] font-bold leading-snug text-ink-950 sm:min-h-[4.5rem]" data-say>{step + 1}. {texts[step]}</p>
      <div className="flex flex-wrap items-center gap-1 sm:gap-2">
        {controls}
        <button type="button" data-full onClick={() => setFull(true)} className={`${btn} inline-flex items-center justify-center gap-2 max-sm:mt-1 max-sm:w-full sm:ms-auto`}>
          <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9.5 2H14V6.5M14 2L9.5 6.5M6.5 14H2V9.5M2 14L6.5 9.5" /></svg>{ui.full}</button>
      </div>
      {full ? (
        <dialog ref={box} onClose={() => setFull(false)} aria-label={ui.full} data-fullview
          onKeyDown={(e) => {
            const other = e.key === 'PageDown' ? 1 : e.key === 'PageUp' ? -1 : 0;
            if (other && nav) { e.preventDefault(); if (nav.titles[nav.at + other]) nav.go(nav.at + other); return; }
            const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); go((step + d + n) % n); }
          }}
          className="m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-raised p-0 text-fg">
          <div className="flex h-full flex-col landscape:flex-row" style={{ padding: 'env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)' }}>
            <div className="min-h-0 min-w-0 bg-[#83d172] portrait:shrink-0 landscape:flex-1">{picture('block w-full portrait:h-auto landscape:h-full', `${kit}f`)}</div>
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 landscape:w-[clamp(15.5rem,26vw,26rem)] landscape:flex-none lg:p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="min-w-0 font-display font-extrabold leading-tight lg:text-xl" aria-live="polite" data-full-title>{nav ? <span className="block text-xs font-bold text-muted" dir="ltr">{nav.at + 1} / {nav.titles.length}</span> : null}{title}</p>
                <button type="button" autoFocus onClick={() => box.current?.close()} className={`${btn} shrink-0`}>{ui.close}</button>
              </div>
              <p className="rounded-xl bg-gold p-3.5 text-lg font-bold leading-snug text-ink-950 portrait:text-xl lg:p-5 lg:text-2xl [@media(max-height:480px)]:p-3 [@media(max-height:480px)]:text-base" data-say>{step + 1}. {texts[step]}</p>
              <div className="flex flex-wrap items-center gap-1.5 lg:gap-2">{controls}</div>
              <div className="[@media(max-height:480px)]:hidden">{legend}</div>
              <p className="text-sm text-muted sm:hidden landscape:hidden">{ui.turnPhone}</p>
              {nav && nav.titles.length > 1 ? <Others nav={nav} ui={ui} /> : null}
            </div>
          </div>
        </dialog>) : null}
    </div>
  );
}
