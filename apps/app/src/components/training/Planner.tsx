'use client';

import { useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { savePlan } from '@/app/actions/training-plan';
import { DRILLS, MAX_PARTS, PLAYERS, THEMES, drillById, suggest, type Part, type Theme } from '@/lib/drills';
import { DrillThumb } from './DrillPitch';
import { DownloadButton } from './Downloads';
import { DrillView, fill, type DrillText, type Ui } from './DrillView';
import { PartList } from './PartList';

export interface PlanSession { id: string; label: string; minutes: number; yes: number; roster: number; plan: { theme: Theme; players: number; parts: Part[] } | null }
const clamp = (n: number) => Math.min(PLAYERS.max, Math.max(PLAYERS.min, n));
const startPlayers = (s: PlanSession | undefined) => (s?.yes ? clamp(s.yes) : s?.roster ? clamp(s.roster) : 14);
const thumbStep: Record<Theme, number> = { press: 2, keep: 2, score: 2, free: 1, counter: 3, defend: 1, corner: 2, build: 2 };

function Save({ ui, saved, disabled }: { ui: Ui; saved: boolean; disabled: boolean }) {
  const { pending } = useFormStatus();
  return <button disabled={pending || disabled} className="min-h-12 grow sm:grow-0 rounded-full bg-accent px-6 font-display font-bold text-on-accent hover:brightness-110 disabled:opacity-50">{pending ? ui.saving : saved ? ui.update : ui.save}</button>;
}

/** Coach → Training ideas: theme → suggested training → change the parts → save it to an upcoming training. */
export function Planner({ sessions, first, texts, ui }: { sessions: PlanSession[]; first: string | null; texts: Record<string, DrillText>; ui: Ui }) {
  const s0 = sessions.find((s) => s.id === first);
  const [sid, setSid] = useState(s0?.id ?? '');
  const [theme, setTheme] = useState<Theme>(s0?.plan?.theme ?? 'press');
  const [players, setPlayers] = useState(s0?.plan?.players ?? startPlayers(s0));
  const [free, setFree] = useState(90);
  const [parts, setParts] = useState<Part[]>(s0?.plan?.parts ?? suggest('press', s0?.minutes ?? 90, startPlayers(s0)));
  const [open, setOpen] = useState(() => Math.max(0, parts.findIndex((p) => drillById(p.id)?.kind === 'drill')));
  const [pick, setPick] = useState<'swap' | 'add' | null>(null);
  const detail = useRef<HTMLElement>(null);

  const session = sessions.find((s) => s.id === sid);
  const length = session?.minutes ?? free;
  const total = parts.reduce((a, p) => a + p.min, 0);
  const part = parts[Math.min(open, parts.length - 1)]!, at = parts.indexOf(part), drill = drillById(part.id)!;
  const fresh = (t: Theme, m: number, n: number) => { const next = suggest(t, m, n); setParts(next); setOpen(1); setPick(null); };
  const chooseSession = (id: string) => {
    const s = sessions.find((x) => x.id === id);
    setSid(id); setPick(null);
    if (s?.plan) { setTheme(s.plan.theme); setPlayers(s.plan.players); setParts(s.plan.parts); setOpen(0); }
    else { const n = s ? startPlayers(s) : players; setPlayers(n); fresh(theme, s?.minutes ?? free, n); }
  };
  const edit = (f: (p: Part[]) => Part[], sel = at) => { setParts((p) => f([...p])); setOpen(sel); };
  const minutes = (d: number) => edit((p) => p.map((x, i) => (i === at ? { ...x, min: Math.min(90, Math.max(5, x.min + d)) } : x)));
  const choose = (id: string) => {
    if (pick === 'swap') edit((p) => p.map((x, i) => (i === at ? { id, min: x.min } : x)));
    else { const end = parts.findIndex((p) => ['free', 'cool'].includes(drillById(p.id)!.kind)), i = drillById(id)!.kind === 'warm' ? parts.filter((p) => drillById(p.id)!.kind === 'warm').length : end < 0 ? parts.length : end; edit((p) => { p.splice(i, 0, { id, min: 15 }); return p; }, i); }
    setPick(null);
    show();
  };
  const warms = [...DRILLS.filter((d) => d.kind === 'warm')].sort((a, b) => Number(b.theme === theme) - Number(a.theme === theme));
  const groups = [...(pick === 'swap' && drill.kind === 'warm' ? [] : [theme, ...THEMES.filter((k) => k !== theme)].map((k) => ({ key: k as string, title: ui[`th_${k}`], list: DRILLS.filter((d) => d.theme === k && d.kind !== 'warm') }))),
    ...(pick === 'swap' && drill.kind !== 'warm' ? [] : [{ key: 'warm', title: ui.warmups, list: warms }])];
  const show = () => requestAnimationFrame(() => { if (window.innerWidth < 1024) detail.current?.scrollIntoView({ block: 'start' }); });
  const chip = (on: boolean) => `min-h-11 rounded-full border-2 px-4 text-sm font-bold ${on ? 'border-fg bg-fg text-raised' : 'border-line bg-raised hover:border-fg'}`;
  const round = 'grid size-11 shrink-0 place-items-center rounded-full border-2 border-fg text-xl font-extrabold leading-none disabled:opacity-40';
  const small = 'min-h-11 rounded-full border-2 border-line px-4 text-sm font-bold hover:border-fg disabled:opacity-40';
  const card = 'rounded-card border border-line bg-raised p-4 sm:p-5';

  return (
    <>
      {sessions.length ? (
        <label className={`${card} grid gap-1.5 font-semibold`}>{ui.forSession}
          <select value={sid} onChange={(e) => chooseSession(e.target.value)} className="min-h-12 w-full rounded-control border border-line bg-raised px-3 font-normal" data-session-select>
            {sessions.map((s) => <option key={s.id} value={s.id}>{s.label}{s.plan ? ` (${ui.hasPlan})` : ''}</option>)}
            <option value="">{ui.justLooking}</option>
          </select></label>) : null}

      <section aria-label={ui.themes}>
        <ul className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
          {THEMES.map((k) => (
            <li key={k}><button type="button" data-theme-key={k} aria-pressed={theme === k} onClick={() => { setTheme(k); fresh(k, length, players); }}
              className={`grid h-full w-full content-start gap-2 rounded-card border-2 p-2 text-start font-bold leading-snug ${theme === k ? 'border-accent bg-accent/10' : 'border-line bg-raised hover:border-fg'}`}>
              <DrillThumb drill={DRILLS.find((d) => d.theme === k && d.kind === 'drill')!} step={thumbStep[k]} /><span className="px-1 pb-1">{ui[`th_${k}`]}</span></button></li>))}
        </ul>
      </section>

      <section className={`${card} flex flex-wrap items-center gap-x-6 gap-y-3`}>
        <div className="flex items-center gap-2.5 font-bold">{ui.players}
          <button type="button" className={round} aria-label={ui.fewer} disabled={players <= PLAYERS.min} onClick={() => setPlayers(players - 1)}>−</button>
          <output className="w-9 text-center font-display text-xl font-black tabular-nums" data-players>{players}</output>
          <button type="button" className={round} aria-label={ui.more} disabled={players >= PLAYERS.max} onClick={() => setPlayers(players + 1)}>+</button></div>
        {session ? <p className="text-sm text-muted">{fill(ui.saidYes, { n: session.yes })}</p>
          : <div role="group" aria-label={ui.length} className="flex flex-wrap gap-2">{[60, 75, 90].map((m) => <button key={m} type="button" aria-pressed={free === m} className={chip(free === m)} onClick={() => { setFree(m); fresh(theme, m, players); }}>{fill(ui.min, { n: m })}</button>)}</div>}
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[19rem_minmax(0,1fr)] lg:items-start">
        <section className={`${card} grid gap-3`} aria-labelledby="plan-h">
          <div className="flex items-baseline justify-between gap-2"><h2 id="plan-h" className="font-display text-lg font-extrabold">{ui.yourTraining}</h2>
            <span className={`text-sm font-bold ${total > length ? 'text-danger' : 'text-muted'}`} data-total>{fill(ui.total, { n: total, m: length })}</span></div>
          {total > length ? <p role="status" className="text-sm font-semibold text-danger">{ui.over}</p> : null}
          <PartList parts={parts} texts={texts} ui={ui} open={at} onOpen={(i) => { setOpen(i); setPick(null); show(); }} />
          <button type="button" className={small} disabled={parts.length >= MAX_PARTS} onClick={() => { setPick(pick === 'add' ? null : 'add'); show(); }} data-add>+ {ui.add}</button>
        </section>

        <section ref={detail} className={`${card} grid scroll-mt-20 grid-cols-[minmax(0,1fr)] gap-3`}>
          {pick ? (
            <>
              <div className="flex items-center justify-between gap-2"><h2 className="font-display text-lg font-extrabold">{ui.choose}</h2><button type="button" className={small} onClick={() => setPick(null)}>{ui.close}</button></div>
              {groups.map(({ key, title, list }) => (
                <div key={key}><h3 className="mb-1.5 text-sm font-bold text-muted">{title}</h3>
                  <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {list.map((d) => (
                      <li key={d.id}><button type="button" data-pick={d.id} onClick={() => choose(d.id)} className="grid h-full w-full content-start gap-1.5 rounded-xl border-2 border-line p-1.5 text-start text-sm font-bold leading-snug hover:border-fg">
                        <DrillThumb drill={d} step={1} /><span className="px-0.5">{texts[d.id]!.title}<span className="block text-xs font-semibold text-muted">{d.kind === 'warm' && d.theme ? ui[`th_${d.theme}`] : ui[`k_${d.kind}`]}</span></span></button></li>))}
                  </ul></div>))}
            </>
          ) : (
            <>
              <h2 className="font-display text-xl font-extrabold" data-title>{texts[part.id]!.title}</h2>
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex items-center gap-1.5"><button type="button" className={round} aria-label={ui.shorter} disabled={part.min <= 5} onClick={() => minutes(-5)}>−</button>
                  <span className="min-w-16 text-center font-bold tabular-nums" data-min>{fill(ui.min, { n: part.min })}</span>
                  <button type="button" className={round} aria-label={ui.longer} disabled={part.min >= 90} onClick={() => minutes(5)}>+</button></span>
                {drill.theme || drill.kind === 'warm' ? <button type="button" className={small} onClick={() => setPick('swap')} data-swap>{ui.swap}</button> : null}
                <button type="button" className={small} disabled={at === 0} onClick={() => edit((p) => { const [x] = p.splice(at, 1); p.splice(at - 1, 0, x!); return p; }, at - 1)} data-up>{ui.up}</button>
                <button type="button" className={small} disabled={parts.length < 2} onClick={() => edit((p) => { p.splice(at, 1); return p; }, Math.max(0, at - 1))} data-remove>{ui.remove}</button>
                <DownloadButton item={{ key: `x:${part.id}`, title: '', players, parts: [part] }} label={ui.dlDrill} ui={ui} />
              </div>
              <DrillView drill={drill} sides={part} onSides={(v) => edit((p) => p.map((x, i) => (i === at ? { id: x.id, min: x.min, ...(v ?? {}) } : x)))} text={texts[part.id]!} ui={ui} players={players} nav={{ at: at, titles: parts.map((p) => texts[p.id]!.title!), go: setOpen }} />
            </>)}
        </section>
      </div>

      <form action={savePlan} className="sticky bottom-20 z-10 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-raised p-3 shadow-lg md:bottom-2">
        <input type="hidden" name="session_id" value={sid} /><input type="hidden" name="theme" value={theme} /><input type="hidden" name="players" value={players} /><input type="hidden" name="parts" value={JSON.stringify(parts)} />
        <span className={`min-w-0 text-sm font-semibold ${session ? 'hidden sm:inline' : ''}`}>{session ? session.label : sessions.length ? ui.pickSession : ui.noUpcoming}</span>
        <DownloadButton item={{ key: sid || `t:${theme}`, title: session ? session.label : ui[`th_${theme}`]!, players, parts }} ui={ui} className="max-sm:flex-1" />
        {session ? <Save ui={ui} saved={!!session.plan} disabled={false} /> : null}
      </form>
    </>
  );
}
