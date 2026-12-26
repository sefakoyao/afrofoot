'use client';

import { DrillPitch, type DrillNav } from './DrillPitch';
import { sizing, stepsOf, type Drill } from '@/lib/drills';

export type DrillText = Record<string, string>;
export type Ui = Record<string, string>;
export const fill = (s: string | undefined, v: Record<string, string | number>) => (s ?? '').replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

/** One exercise: goal, who plays where, the moving drawing, what to say, easier and harder. */
export function DrillView({ drill, text, ui, players, nav }: { drill: Drill; text: DrillText; ui: Ui; players: number; nav?: DrillNav }) {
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
