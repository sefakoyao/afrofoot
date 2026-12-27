'use client';

import { useMemo } from 'react';
import { DrillPitch, type DrillNav } from './DrillPitch';
import { sideLimits, sizing, stepsOf, withSides, type Drill, type Sides } from '@/lib/drills';

export type DrillText = Record<string, string>;
export type Ui = Record<string, string>;
export const fill = (s: string | undefined, v: Record<string, string | number>) => (s ?? '').replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

/** One exercise: goal, who plays where, the moving drawing, what to say, easier and harder. */
export function DrillView({ drill: plain, sides, onSides, text, ui, players, nav }: { drill: Drill; /** players a side, when changed */ sides?: Partial<Sides>; onSides?: (v: Sides | null) => void; text: DrillText; ui: Ui; players: number; nav?: DrillNav }) {
  const drill = useMemo(() => withSides(plain, { a: sides?.a, b: sides?.b }), [plain, sides?.a, sides?.b]);
  const lim = onSides ? sideLimits(plain) : null, now = drill.size && 'a' in drill.size ? drill.size : null, first = plain.size && 'a' in plain.size ? plain.size : null;
  const count = (key: 'a' | 'b', label: string | undefined) => {
    const [lo, hi] = lim![key], n = now![key], set = (v: number) => { const next = { a: now!.a, b: now!.b, [key]: v }; onSides!(next.a === first!.a && next.b === first!.b ? null : next); };
    const btn = 'grid size-11 shrink-0 place-items-center rounded-full border-2 border-fg text-xl font-extrabold leading-none disabled:opacity-40';
    return (
      <div role="group" aria-label={label} className="flex items-center gap-1.5" data-side={key}>
        <span className="min-w-20 text-sm font-semibold">{label}</span>
        <button type="button" className={btn} aria-label={`${label}: ${ui.fewer}`} disabled={n <= lo} onClick={() => set(n - 1)}>−</button>
        <output className="w-7 text-center font-display text-lg font-black tabular-nums">{n}</output>
        <button type="button" className={btn} aria-label={`${label}: ${ui.more}`} disabled={n >= hi} onClick={() => set(n + 1)}>+</button>
      </div>);
  };
  const z = sizing(drill, players);
  const steps = Array.from({ length: stepsOf(drill) }, (_, i) => text[`s${i + 1}`]!);
  const wall = drill.id === 'free_two', all = drill.size && 'l' in drill.size && !('a' in drill.size) ? drill.size : null, area = z ?? all;
  const fact = (label: string | undefined, children: React.ReactNode, wide = '') => <div className={`rounded-xl bg-surface p-2.5 ${wide}`}><dt className="text-xs font-semibold text-muted">{label}</dt><dd className="text-sm font-bold leading-snug">{children}</dd></div>;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <p className="text-muted">{text.goal}</p>
      {z && !z.ok ? <p role="status" className="rounded-xl bg-danger/10 p-3 text-sm font-semibold text-danger" data-toofew>{fill(ui.tooFew, { n: z.min })}</p> : null}
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3" data-facts>
        {fact(ui.players, z?.ok ? <>
          <span dir="auto">{fill(ui.v, { a: z.a, b: z.b })}{z.gk ? ` ${ui.keeper}` : ''}</span>
          {z.groups > 1 ? <span className="block">{fill(ui.groupsN, { n: z.groups })}</span> : null}
          {z.rest ? <span className="block text-xs font-semibold text-muted">{fill(ui.rest, { n: z.rest })}</span> : null}
        </> : z ? '–' : wall ? ui.turns : ui.everyone)}
        {area || wall ? fact(ui.area, area ? <span dir="auto">{fill(ui.size, { l: area.l, w: area.w })}</span> : ui.fromGoal) : null}
        {fact(ui.need, drill.needs.length ? drill.needs.map((k) => ui[`need_${k}`]).join(', ') : ui.need_nothing, area || wall ? 'col-span-2 sm:col-span-1' : '')}
      </dl>
      {lim && now ? (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl bg-surface p-2.5" data-sides>
          {count('a', ui.ourTeam)}{count('b', ui.opponents)}
          {drill !== plain ? <button type="button" data-sides-reset onClick={() => onSides!(null)} className="min-h-11 text-sm font-semibold underline underline-offset-2">{fill(ui.sidesReset, { v: fill(ui.v, { a: first!.a, b: first!.b }) })}</button> : null}
          <p className="w-full text-xs text-muted">{ui.sidesHint}{now.gk ? ` ${ui.sidesKeeper}` : ''}</p>
        </div>) : null}
      <DrillPitch drill={drill} texts={steps} ui={ui} title={text.title} nav={nav} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div><h4 className="font-display font-extrabold">{ui.say}</h4>
          <ul className="mt-1 list-disc ps-5">{Array.from({ length: drill.tips }, (_, i) => <li key={i}>{text[`t${i + 1}`]}</li>)}</ul></div>
        {text.easy ? <div className="grid content-start gap-2">
          <p><b className="block font-display font-extrabold">{ui.easy}</b>{text.easy}</p>
          <p><b className="block font-display font-extrabold">{ui.hard}</b>{text.hard}</p>
        </div> : null}
      </div>
      {drill.kind === 'game' ? <p className="text-sm text-muted">{ui.areaTip}</p> : null}
    </div>
  );
}
