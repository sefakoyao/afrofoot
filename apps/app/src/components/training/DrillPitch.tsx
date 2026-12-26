'use client';

import { useEffect, useRef, useState } from 'react';
import { ballAt, movesTo, stepsOf, type Drill, type Move, type Point } from '@/lib/drills';

/** Moving pitch drawing of an exercise. Each step: the arrows grow in the direction of the run or pass, then players and ball follow. */
const ARROWS = 1000, START = 750, END = 2300;
const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const mix = (a: Point, b: Point, q: number): Point => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q];
const f = (n: number) => n.toFixed(2);

export function Field({ view }: { view: Drill['view'] }) {
  const line = { fill: 'none', stroke: '#fff', strokeWidth: 0.6 };
  if (view === 'box') return <><rect width="100" height="64" fill="#83d172" /><rect x="20" y="5" width="60" height="54" fill="#a1e292" stroke="#fff" strokeWidth=".7" strokeDasharray="2 1.5" /></>;
  return (
    <>
      <rect width="100" height="64" fill="#8fd97f" />
      {[0, 2, 4].map((i) => <rect key={i} x={i * 20} width="20" height="64" fill="#83d172" />)}
      {view === 'open' ? [8, 50, 94].flatMap((x) => [6, 23, 41, 58].map((y) => <path key={`${x}-${y}`} d={`M${x} ${y - 1.6}l1.6 2.8h-3.2z`} fill="#EDF70F" stroke="#0b0b0b" strokeWidth=".35" />)) : null}
      {view === 'half' ? <><path d="M4 2H96V62H4zM4 13H28V51H4M4 23H12V41H4M28 26.5a8 8 0 0 1 0 11" {...line} /><path d="M4 26H1V38H4" fill="none" stroke="#0b0b0b" strokeWidth="1" /></> : null}
      {view === 'full' ? <><path d="M4 2H96V62H4zM50 2V62M4 17H18V47H4M96 17H82V47H96" {...line} /><circle cx="50" cy="32" r="8" {...line} /><path d="M4 26H1V38H4M96 26H99V38H96" fill="none" stroke="#0b0b0b" strokeWidth="1" /></> : null}
      {view === 'zones' ? <><rect x="4" y="2" width="14" height="60" fill="#EDF70F" fillOpacity=".55" /><rect x="82" y="2" width="14" height="60" fill="#fff" fillOpacity=".4" /><path d="M4 2H96V62H4zM18 2V62M82 2V62" {...line} /></> : null}
    </>
  );
}

const Player = ({ id, at, r = 3.1 }: { id: string; at: Point; r?: number }) => {
  const ours = id.startsWith('o');
  return (
    <g transform={`translate(${f(at[0])} ${f(at[1])})`} data-p={id}>
      <circle r={r} fill={ours ? '#EDF70F' : '#0b0b0b'} stroke="#0b0b0b" strokeWidth=".6" />
      <text y={r * 0.37} textAnchor="middle" fontSize={r * 1.08} fontWeight="800" fill={ours ? '#0b0b0b' : '#fff'}>{id.slice(1)}</text>
    </g>
  );
};
const Ball = ({ at }: { at: Point }) => <g transform={`translate(${f(at[0])} ${f(at[1])})`} data-ball><circle r="1.5" fill="#fff" stroke="#0b0b0b" strokeWidth=".5" /><circle r=".55" fill="#0b0b0b" /></g>;

function Arrow({ m, q, flow }: { m: Move; q: number; flow: number }) {
  const len = Math.hypot(m.to[0] - m.from[0], m.to[1] - m.from[1]), ux = (m.to[0] - m.from[0]) / len, uy = (m.to[1] - m.from[1]) / len;
  const gapA = m.kind === 'pass' ? 1.8 : 3.3, gapB = m.kind === 'pass' ? 1.9 : 3.7, full = len - gapA - gapB, now = full * q;
  if (full < 1 || now < 0.6) return null;
  const at = (d: number, side = 0): Point => [m.from[0] + ux * (gapA + d) - uy * side, m.from[1] + uy * (gapA + d) + ux * side];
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
  const s = Math.min(step, stepsOf(drill) - 1), ball = ballAt(drill, s);
  return (
    <svg viewBox="0 0 100 64" className="block w-full rounded-lg" style={{ direction: 'ltr' }} aria-hidden>
      <Field view={drill.view} />
      {movesTo(drill, s).map((m, i) => <Arrow key={i} m={m} q={1} flow={0} />)}
      {Object.entries(drill.p).map(([id, pos]) => <Player key={id} id={id} at={pos[s]!} r={3.7} />)}
      {ball ? <Ball at={ball} /> : null}
    </svg>
  );
}

export function DrillPitch({ drill, texts, ui }: { drill: Drill; texts: readonly string[]; ui: Record<string, string> }) {
  const n = stepsOf(drill);
  const [{ step, t }, set] = useState({ step: 0, t: END });
  const [playing, setPlaying] = useState(false);
  const still = useRef(false);
  useEffect(() => {
    still.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!still.current) { set({ step: 0, t: 0 }); setPlaying(true); }
  }, [drill.id]);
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

  const q = step === 0 ? 1 : ease((t - START) / (END - START)), grow = ease(t / ARROWS);
  const from = Math.max(0, step - 1), a = ballAt(drill, from), b = ballAt(drill, step);
  const btn = 'min-h-11 rounded-full border-2 border-fg px-4 text-sm font-extrabold';
  return (
    <div className="grid gap-2.5" data-drill={drill.id} data-step={step + 1}>
      <svg viewBox="0 0 100 64" className="block w-full rounded-xl" style={{ direction: 'ltr' }} role="img" aria-label={texts[step]}>
        <Field view={drill.view} />
        {movesTo(drill, step).map((m, i) => <Arrow key={`${step}-${i}`} m={m} q={grow} flow={playing ? t / 220 : 0} />)}
        {Object.entries(drill.p).map(([id, pos]) => <Player key={id} id={id} at={mix(pos[from]!, pos[step]!, q)} />)}
        {a && b ? <Ball at={mix(a, b, q)} /> : null}
      </svg>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-muted">
        <li className="flex items-center gap-1.5"><span className="size-3.5 rounded-full border border-black bg-[#EDF70F]" aria-hidden />{ui.ourTeam}</li>
        {Object.keys(drill.p).some((k) => k.startsWith('x')) ? <li className="flex items-center gap-1.5"><span className="size-3.5 rounded-full bg-black ring-1 ring-line" aria-hidden />{ui.opponents}</li> : null}
        {(['pass', 'run', 'dribble'] as const).filter((k) => Array.from({ length: n }, (_, i) => movesTo(drill, i)).some((ms) => ms.some((m) => m.kind === k))).map((k) => (
          <li key={k} className="flex items-center gap-1.5"><svg viewBox="0 0 18 5" className="w-9 rounded-sm bg-[#8fd97f]" style={{ direction: 'ltr' }} aria-hidden><Arrow m={{ kind: k, from: [-1, 2.5], to: [20, 2.5] }} q={1} flow={0} /></svg>{ui[k]}</li>))}
      </ul>
      <p className="min-h-[5.5rem] rounded-xl bg-gold p-3.5 text-[1.05rem] font-bold leading-snug text-ink-950 sm:min-h-[4.5rem]" data-say>{step + 1}. {texts[step]}</p>
      <div className="flex flex-wrap items-center gap-1 sm:gap-2">
        <button type="button" className={`${btn} min-w-[4.75rem] !px-2.5 sm:min-w-24`} onClick={() => { if (!playing) set((s) => (s.t >= END && s.step === n - 1 ? { step: 0, t: 0 } : s)); setPlaying(!playing); }}>{playing ? ui.pause : ui.play}</button>
        {texts.map((_, i) => (
          <button key={i} type="button" aria-label={ui.step!.replace('{n}', String(i + 1))} aria-current={i === step ? 'step' : undefined}
            onClick={() => { setPlaying(false); set({ step: i, t: still.current ? END : 0 }); }}
            className={`grid size-11 place-items-center rounded-full border-2 border-fg text-sm font-extrabold ${i === step ? 'bg-fg text-raised' : ''}`}>{i + 1}</button>))}
      </div>
    </div>
  );
}
