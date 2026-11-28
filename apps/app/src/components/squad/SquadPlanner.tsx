'use client';

import { useActionState, useEffect, useMemo, useState, type DragEvent, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { analysePlan, saveSquadPlan, type AnalysisState, type SaveState } from '@/app/actions/squad';
import type { Formation, Line, Plan, PoolEntry, Status } from '@/lib/squad-plan';
import { fit, gaps, outlookOf, suggest, warnings, type Outlook } from '@/lib/squad-score';

/** Starter, back-up 1 and back-up 2 each have their own colour on the pitch; the outlook is the dot in front of the name. */
const DEPTH_STYLE = ['bg-ink-950 text-white ring-2 ring-white', 'bg-gold text-ink-950', 'bg-white text-ink-950'] as const;
const DEPTH_SWATCH = ['bg-ink-950', 'bg-gold', 'bg-white border border-line'] as const;
const DOT: Record<Outlook, string> = { confirmed: 'bg-accent ring-1 ring-white', likely: 'bg-gold ring-1 ring-ink-950/40', unsure: 'bg-muted', leaving: 'bg-danger', target: 'bg-ink-950 ring-1 ring-white' };
const LEVEL: Record<'ok' | 'warn' | 'gap', string> = { ok: 'bg-accent/15 text-pitch', warn: 'bg-gold text-ink-950', gap: 'bg-danger/10 text-danger' };
const surname = (n: string) => n.split(' ').slice(-1)[0] ?? n;
/** Formations are drawn for a whole pitch (goalkeeper 92, forwards 16); the planner keeps the team in its own half. */
const ownHalf = (y: number, role: string) => (role === 'GK' ? 91.5 : 54 + ((Math.min(Math.max(y, 14), 80) - 14) / 66) * 25);

/**
 * Every line of a football pitch, in metres (68 × 105, IFAB): touch and goal lines, halfway line, centre circle and
 * spot, penalty areas with their spots and arcs, goal areas, goals and corner arcs. Drawn over the stripes.
 */
function PitchLines() {
  const L = { fill: 'none', stroke: 'rgba(255,255,255,0.75)', strokeWidth: 2, vectorEffect: 'non-scaling-stroke' as const };
  const arc = Math.sqrt(9.15 ** 2 - 5.5 ** 2);   // where the penalty arc meets the penalty area
  return (
    <svg aria-hidden viewBox="0 0 68 105" preserveAspectRatio="none" overflow="visible" className="absolute inset-0 size-full" data-pitch-lines>
      <rect x="0.6" y="0.6" width="66.8" height="103.8" {...L} />
      <line x1="0.6" y1="52.5" x2="67.4" y2="52.5" {...L} />
      <circle cx="34" cy="52.5" r="9.15" {...L} /><circle cx="34" cy="52.5" r="0.45" fill="rgba(255,255,255,0.85)" />
      {[0, 1].map((end) => {
        const y = (v: number) => (end ? 105 - v : v);
        return (
          <g key={end}>
            <rect x="13.84" y={end ? 105 - 16.5 : 0.6} width="40.32" height={16.5 - (end ? 0.6 : 0)} {...L} />
            <rect x="24.84" y={end ? 105 - 5.5 : 0.6} width="18.32" height={5.5 - (end ? 0.6 : 0)} {...L} />
            <rect x="30.34" y={end ? 104.4 : -1.4} width="7.32" height="2" fill="rgba(255,255,255,0.35)" stroke="rgba(255,255,255,0.75)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
            <circle cx="34" cy={y(11)} r="0.45" fill="rgba(255,255,255,0.85)" />
            <path d={`M ${34 - arc} ${y(16.5)} A 9.15 9.15 0 0 ${end ? 1 : 0} ${34 + arc} ${y(16.5)}`} {...L} />
            <path d={`M 0.6 ${y(1.6)} A 1 1 0 0 ${end ? 1 : 0} 1.6 ${y(0.6)}`} {...L} />
            <path d={`M 66.4 ${y(0.6)} A 1 1 0 0 ${end ? 1 : 0} 67.4 ${y(1.6)}`} {...L} />
          </g>
        );
      })}
    </svg>
  );
}
type Board = Record<number, (string | null)[]>;

/**
 * Squad planner (migration 0076): the player pool with each player's outlook for the season, a pitch where every place has
 * a starter and two back-ups (drag a player, or tap a player and then a place), the gaps per line, warnings, the best
 * candidates for the chosen place with the reasons, and the assistant's analysis. Saved in one step.
 */
export function SquadPlanner({ teamId, teamName, year, formations, pool, plan, canAnalyse }: {
  teamId: string; teamName: string; year: number; formations: Formation[]; pool: PoolEntry[]; plan: Plan | null; canAnalyse: boolean;
}) {
  const t = useTranslations('squad');
  const byKey = useMemo(() => new Map(pool.map((p) => [p.key, p])), [pool]);
  const [formation, setFormation] = useState(plan?.formation ?? (formations.find((f) => f.code === '4-3-3') ?? formations[0])!.code);
  const [board, setBoard] = useState<Board>(() => {
    const b: Board = {};
    for (const s of plan?.slots ?? []) if (byKey.has(s.key)) (b[s.slot] ??= [null, null, null])[s.depth - 1] = s.key;
    return b;
  });
  const [statuses, setStatuses] = useState<Record<string, { status: Status; note: string }>>(plan?.statuses ?? {});
  const [notes, setNotes] = useState(plan?.notes ?? '');
  const [picked, setPicked] = useState<string | null>(null);        // a pool player chosen to place by tapping
  const [place, setPlace] = useState<number>(1);                     // the place whose suggestions are shown
  const [menu, setMenu] = useState<number | null>(null);             // the place whose menu (starter, back-ups) is open
  const [card, setCard] = useState<string | null>(null);             // the player whose card is open
  useEffect(() => { if (card === null) return; const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setCard(null); }; window.addEventListener('keydown', esc); return () => window.removeEventListener('keydown', esc); }, [card]);
  useEffect(() => { if (menu === null) return; const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(null); }; window.addEventListener('keydown', esc); return () => window.removeEventListener('keydown', esc); }, [menu]);
  const [filter, setFilter] = useState<{ line: Line | ''; outlook: Outlook | ''; q: string; scope: 'team' | 'all' }>({ line: '', outlook: '', q: '', scope: 'team' });
  const [dirty, setDirty] = useState(false);
  const [saved, save, saving] = useActionState<SaveState, FormData>(saveSquadPlan, { status: 'idle' });
  const [ai, analyse, analysing] = useActionState<AnalysisState, FormData>(analysePlan, { status: 'idle' });

  const form = formations.find((f) => f.code === formation) ?? formations[0]!;
  const roles = form.slots.map((s) => s.role);
  const st = statuses as Record<string, { status: Status }>;
  const cellsOf = (slot: number) => (board[slot] ?? [null, null, null]).map((k) => (k ? byKey.get(k) ?? null : null));
  const boardMap = useMemo(() => new Map(form.slots.map((s) => [s.slot, cellsOf(s.slot)])), [board, form]); // eslint-disable-line react-hooks/exhaustive-deps
  const onBoard = useMemo(() => new Set(Object.values(board).flat().filter((k): k is string => !!k)), [board]);
  const g = gaps(roles, pool, st), w = warnings(roles, boardMap, pool, st, year);
  const placeRole = form.slots.find((s) => s.slot === place)?.role ?? 'MF';
  // candidates: players not on the pitch yet (each player has one place: starter or back-up)
  const suggestions = suggest(pool, placeRole, st, onBoard, 4);

  const touch = () => setDirty(true);
  const put = (key: string, slot: number, depth: number) => {
    setBoard((b) => {
      const next: Board = { ...b };
      // each player has one place on the pitch: placed here, they leave wherever they were
      for (const [s, c] of Object.entries(next)) if (Number(s) !== slot && c.includes(key)) next[Number(s)] = c.map((k) => (k === key ? null : k));
      const cells = [...(next[slot] ?? [null, null, null])];
      const was = cells.indexOf(key);
      if (was >= 0) cells[was] = cells[depth] ?? null;            // moving within the place: swap
      cells[depth] = key;
      next[slot] = cells;
      return next;
    });
    setPicked(null); setPlace(slot); touch();
  };
  // the menu on a place: choose the starter or a back-up, or empty it
  const choose = (slot: number, depth: number, key: string) => (key ? put(key, slot, depth) : remove(slot, depth));
  const remove = (slot: number, depth: number) => { setBoard((b) => { const c = [...(b[slot] ?? [null, null, null])]; c[depth] = null; return { ...b, [slot]: c }; }); touch(); };
  const setOutlook = (key: string, status: Status | '') => {
    setStatuses((s) => { const n = { ...s }; if (status) n[key] = { status, note: s[key]?.note ?? '' }; else delete n[key]; return n; }); touch();
  };
  const changeFormation = (code: string) => {
    const next = formations.find((f) => f.code === code); if (!next) return;
    setBoard((b) => Object.fromEntries(Object.entries(b).filter(([s]) => Number(s) <= next.slots.length)));
    setFormation(code); setPlace(1); touch();
  };
  const drop = (e: DragEvent, slot: number, depth: number) => { e.preventDefault(); const k = e.dataTransfer.getData('text/plain'); if (byKey.has(k)) put(k, slot, depth); };

  const shown = pool.filter((p) => !onBoard.has(p.key) && (filter.scope === 'all' || p.inTeam || p.kind !== 'player' || statuses[p.key])
    && (!filter.line || p.line === filter.line || p.second === filter.line) && (!filter.outlook || outlookOf(p, st) === filter.outlook)
    && (!filter.q || p.name.toLowerCase().includes(filter.q.toLowerCase())))
    .sort((a, b) => Number(b.inTeam) - Number(a.inTeam) || (a.kind === 'player' ? 0 : 1) - (b.kind === 'player' ? 0 : 1) || a.name.localeCompare(b.name));

  // what is saved, and what the assistant reads (codes, not names)
  const payload = () => JSON.stringify({
    team: teamId, year, formation, notes,
    slots: Object.entries(board).flatMap(([slot, cells]) => cells.map((key, i) => (key ? { slot: Number(slot), depth: i + 1, key } : null)).filter(Boolean)),
    statuses: Object.entries(statuses).filter(([k]) => k.startsWith('p:')).map(([key, v]) => ({ key, status: v.status, note: v.note })),
  });
  const code = useMemo(() => { const m = new Map<string, string>(); let n = 0; for (const p of pool) if (p.inTeam || onBoard.has(p.key) || statuses[p.key] || p.kind !== 'player') m.set(p.key, `P${++n}`); return m; }, [pool, onBoard, statuses]);
  const facts = () => JSON.stringify({
    year, formation,
    places: form.slots.map((s) => { const c = board[s.slot] ?? []; return { place: s.slot, role: s.role, starter: c[0] ? code.get(c[0]) ?? null : null, backups: c.slice(1).filter((k): k is string => !!k).map((k) => code.get(k)!).filter(Boolean) }; }),
    players: [...code].map(([k, c]) => { const p = byKey.get(k)!; return { code: c, position: p.line, second: p.second, age: p.age, outlook: outlookOf(p, st), attendance: p.attendance?.rate ?? null, games: p.games, goals: p.goals, applicant: p.kind !== 'player' }; }).slice(0, 300),
  });
  const names = useMemo(() => new Map([...code].map(([k, c]) => [c, byKey.get(k)?.name ?? c])), [code, byKey]);
  const withNames = (s: string) => s.replace(/\bP(\d+)\b/g, (m) => names.get(m) ?? m);

  const chip = (p: PoolEntry, slot: number, depth: number) => {
    const o = outlookOf(p, st);
    return (
      <span draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', p.key)} title={`${p.name} · ${t(`o_${o}`)}`}
        className={`flex min-w-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold shadow ${DEPTH_STYLE[depth]}`} data-cell={`${slot}-${depth + 1}`} data-key={p.key} data-depth={depth + 1}>
        <span aria-hidden className={`size-2 shrink-0 rounded-full ${DOT[o]}`} />
        <button type="button" onClick={(e) => { e.stopPropagation(); setCard(p.key); }} className="min-w-0 truncate text-start hover:underline" aria-label={t('detailsFor', { name: p.name })} data-open-card={p.key}><bdi>{surname(p.name)}</bdi></button>
        <button type="button" onClick={(e) => { e.stopPropagation(); remove(slot, depth); }} aria-label={t('remove', { name: p.name })} className="ms-0.5 opacity-60 hover:opacity-100">×</button>
      </span>
    );
  };

  // the menu that opens from a place: three choices, players who fit the place first, players placed elsewhere left out
  const placeMenu = (slot: number, role: Line, x: number, y: number) => {
    const cells = board[slot] ?? [null, null, null];
    const free = pool.filter((p) => !onBoard.has(p.key) && outlookOf(p, st) !== 'leaving');
    const fits = free.filter((p) => p.line === role || p.second === role).sort((a, b) => (fit(b, role, outlookOf(b, st))?.score ?? 0) - (fit(a, role, outlookOf(a, st))?.score ?? 0));
    const others = free.filter((p) => !fits.includes(p) && p.kind === 'player' && role !== 'GK' && p.line !== 'GK').sort((a, b) => a.name.localeCompare(b.name));
    const label = (p: PoolEntry) => `${p.name}${p.kind !== 'player' ? ` (${t('o_target')})` : ''} · ${t(`o_${outlookOf(p, st)}`)}`;
    const side = x < 30 ? 'start-0' : x > 70 ? 'end-0' : 'left-1/2 -translate-x-1/2';
    return (
      <div role="dialog" aria-label={t('placeLabel', { role: t(`line_${role}`), n: slot })} className={`absolute z-30 grid w-72 max-w-[85vw] grid-cols-[minmax(0,1fr)] gap-2 rounded-card border border-line bg-raised p-3 text-start text-fg shadow-2xl ${side} ${y > 55 ? 'bottom-full mb-2' : 'top-full mt-2'}`} data-place-menu={slot}>
        <div className="flex min-w-0 items-center justify-between gap-2"><p className="min-w-0 truncate font-display font-extrabold">{t('line_' + role as 'line_GK')} · {slot}</p>
          <button type="button" onClick={() => setMenu(null)} aria-label={t('close')} className="grid size-7 shrink-0 place-items-center rounded-full border border-line hover:bg-surface" data-menu-close>×</button></div>
        {[0, 1, 2].map((d) => {
          const cur = cells[d] ? byKey.get(cells[d]!) : undefined;
          return (
            <label key={d} className="grid min-w-0 gap-1 text-xs font-bold">
              <span className="inline-flex items-center gap-1.5"><span aria-hidden className={`h-3 w-5 rounded-full ${DEPTH_SWATCH[d]}`} />{d ? t('backupLabel', { n: d }) : t('starterLabel')}</span>
              <select value={cells[d] ?? ''} onChange={(e) => choose(slot, d, e.target.value)} className="block min-h-9 w-full min-w-0 truncate rounded-control border border-line bg-raised px-2 text-sm font-normal" data-menu-select={d + 1}>
                <option value="">{t('nobody')}</option>
                {cur ? <option value={cur.key}>{label(cur)}</option> : null}
                {fits.length ? <optgroup label={t('fitsHere')}>{fits.map((p) => <option key={p.key} value={p.key}>{label(p)}</option>)}</optgroup> : null}
                {others.length ? <optgroup label={t('otherPlayers')}>{others.map((p) => <option key={p.key} value={p.key}>{label(p)}</option>)}</optgroup> : null}
              </select>
            </label>
          );
        })}
      </div>
    );
  };

  // where a player stands on the pitch (place and depth), if anywhere
  const spotOf = (key: string) => { for (const [slot, c] of Object.entries(board)) { const d = c.indexOf(key); if (d >= 0) return { slot: Number(slot), depth: d }; } return null; };
  const setNote = (key: string, note: string, p: PoolEntry) => {
    setStatuses((s) => ({ ...s, [key]: { status: s[key]?.status ?? (p.contractConfirmed ? 'confirmed' : 'unsure'), note: note.slice(0, 300) } })); touch();
  };
  const playerCard = () => {
    const p = card ? byKey.get(card) : undefined;
    if (!p) return null;
    const o = outlookOf(p, st), spot = spotOf(p.key);
    const slot = spot?.slot ?? place, role = form.slots.find((x) => x.slot === slot)?.role ?? placeRole;
    const f = fit(p, role, o);
    const fact = (label: string, value: ReactNode) => <div className="rounded-control bg-surface p-2.5"><dt className="text-[11px] font-bold uppercase tracking-wider text-muted">{label}</dt><dd className="mt-0.5 font-bold">{value}</dd></div>;
    return (
      <div className="fixed inset-0 z-[70] grid place-items-center p-4" data-player-card={p.key}>
        <button type="button" aria-label={t('close')} onClick={() => setCard(null)} className="absolute inset-0 bg-ink-950/50" tabIndex={-1} />
        <div role="dialog" aria-modal="true" aria-labelledby="card-h" className="relative grid max-h-[90vh] w-full max-w-md grid-cols-[minmax(0,1fr)] gap-4 overflow-y-auto rounded-card bg-raised p-5 shadow-2xl">
          <div className="flex items-start gap-3">
            <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-ink-950 font-display text-sm font-black text-white">{p.name.split(' ').map((x) => x[0]).slice(0, 2).join('').toUpperCase()}</span>
            <div className="min-w-0 flex-1">
              <h3 id="card-h" className="font-display text-xl font-extrabold leading-tight"><bdi>{p.name}</bdi></h3>
              <p className="mt-0.5 flex flex-wrap gap-1.5 text-xs">
                <span className="rounded-full bg-fg/10 px-2 py-0.5 font-bold">{p.line ? t(`one_${p.line}`) : '–'}{p.second ? ` / ${t(`one_${p.second}`)}` : ''}</span>
                {p.age != null ? <span className="rounded-full bg-fg/10 px-2 py-0.5 font-bold">{t('ageN', { n: p.age })}</span> : null}
                {p.kind !== 'player' ? <span className="rounded-full bg-ink-950 px-2 py-0.5 font-bold text-white">{t(`k_${p.kind}`)}{p.previousTeam ? ` · ${p.previousTeam}` : ''}</span> : null}
              </p>
            </div>
            <button type="button" onClick={() => setCard(null)} aria-label={t('close')} className="grid size-8 shrink-0 place-items-center rounded-full border border-line hover:bg-surface" data-card-close>×</button>
          </div>

          <div className="grid gap-1.5">
            <p className="text-xs font-black uppercase tracking-widest text-muted">{t('cardOutlook')}</p>
            {p.kind !== 'player' ? <p className="text-sm font-semibold"><span aria-hidden className={`me-1.5 inline-block size-2.5 rounded-full ${DOT.target}`} />{t('o_target')}</p>
              : p.contractConfirmed ? <p className="text-sm font-semibold text-pitch"><span aria-hidden className={`me-1.5 inline-block size-2.5 rounded-full ${DOT.confirmed}`} />{t('o_confirmed')} · {t('contractEnds', { date: p.contract?.endsOn ?? '' })}</p>
              : (
                <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('outlookFor', { name: p.name })}>
                  {(['confirmed', 'likely', 'unsure', 'leaving'] as const).map((x) => (
                    <button key={x} type="button" onClick={() => setOutlook(p.key, x)} aria-pressed={o === x} className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-bold ${o === x ? 'border-fg bg-fg text-white' : 'border-line hover:border-fg'}`} data-card-outlook={x}>
                      <span aria-hidden className={`size-2 rounded-full ${DOT[x]}`} />{t(`o_${x}`)}</button>
                  ))}
                </div>
              )}
            {p.kind === 'player' && p.contract && !p.contractConfirmed ? <p className="text-xs text-muted">{t('contractEnds', { date: p.contract.endsOn })}</p> : null}
          </div>

          <dl className="grid grid-cols-2 gap-2 text-sm">
            {fact(t('cardTraining'), p.attendance ? t('attSessions', { n: p.attendance.rate, sessions: p.attendance.sessions }) : t('noData'))}
            {fact(t('cardPalloliitto'), p.games || p.goals ? t('gamesN', { n: p.games, goals: p.goals }) : t('noData'))}
          </dl>

          <div className="grid gap-1.5 rounded-control border border-line p-3" data-card-fit>
            <p className="flex items-center justify-between gap-2 text-sm font-bold">{t('cardFit', { role: t(`line_${role}`), n: slot })}<span className="rounded-full bg-accent/15 px-2 text-xs font-black text-pitch">{f ? f.score : '–'}</span></p>
            <p className="text-xs text-muted">{f ? f.reasons.map((r) => t(r.key as 'r_main', { v: r.value ?? '' })).join(' · ') : t('cardNoFit')}</p>
          </div>

          <div className="grid gap-2" data-card-spot>
            <p className="text-sm font-semibold">{spot ? t(spot.depth ? 'cardBackupAt' : 'cardStarterAt', { n: spot.depth, role: t(`line_${role}`), place: slot }) : t('cardNotPlaced')}</p>
            <div className="flex flex-wrap gap-1.5">
              {[0, 1, 2].map((d) => (
                <button key={d} type="button" disabled={spot?.slot === slot && spot.depth === d} onClick={() => put(p.key, slot, d)} className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-line px-3 text-xs font-bold hover:border-accent disabled:opacity-40" data-card-place={d + 1}>
                  <span aria-hidden className={`h-2.5 w-4 rounded-full ${DEPTH_SWATCH[d]}`} />{d ? t('backupLabel', { n: d }) : t('starterLabel')}{spot ? null : ` · ${t(`short_${role}`)} ${slot}`}</button>
              ))}
              {spot ? <button type="button" onClick={() => { remove(spot.slot, spot.depth); }} className="min-h-8 rounded-full border border-danger px-3 text-xs font-bold text-danger hover:bg-danger/10" data-card-remove>{t('cardRemove')}</button> : null}
            </div>
          </div>

          {p.kind === 'player' ? (
            <label className="grid gap-1 text-sm font-semibold">{t('cardNote')}
              <textarea value={statuses[p.key]?.note ?? ''} onChange={(e) => setNote(p.key, e.target.value, p)} maxLength={300} rows={2} placeholder={t('cardNoteHint')} className="rounded-control border border-line bg-raised p-2 font-normal" data-card-note /></label>
          ) : null}
          <p className="text-[11px] text-muted">{t('cardPrivate')}</p>
        </div>
      </div>
    );
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,19rem)]" data-squad-planner>
      {/* ===== the pitch ===== */}
      <section className="grid content-start gap-3" aria-labelledby="board-h">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="board-h" className="font-display text-lg font-extrabold">{t('boardTitle', { team: teamName, year })}</h2>
          <select value={formation} onChange={(e) => changeFormation(e.target.value)} className="min-h-10 rounded-full border border-line bg-raised px-3 text-sm font-bold" aria-label={t('formation')} data-formation>
            {[11, 9, 8, 7, 5].map((n) => { const list = formations.filter((f) => f.format === n); return list.length ? <optgroup key={n} label={t('format', { n })}>{list.map((f) => <option key={f.code} value={f.code}>{f.code}</option>)}</optgroup> : null; })}
          </select>
        </div>
        {picked ? <p role="status" className="rounded-card bg-accent/15 p-2 text-sm font-semibold text-pitch">{t('pickHint', { name: byKey.get(picked)?.name ?? '' })}</p> : null}
        <div className="relative mx-auto aspect-[68/105] w-full max-w-[40rem] rounded-card shadow-inner" dir="ltr"
          style={{ background: 'repeating-linear-gradient(0deg, #2f8f22 0 7.1428%, #349a26 7.1428% 14.2857%)' }} data-pitch>
          <PitchLines />
          <span aria-hidden className="absolute left-1/2 top-[27%] -translate-x-1/2 rounded-full bg-black/25 px-3 py-0.5 text-[11px] font-bold uppercase tracking-widest text-white/80">{t('opponentHalf')}</span>
          {form.slots.map((raw) => {
            const s = { ...raw, y: ownHalf(raw.y, raw.role) };
            const cells = cellsOf(s.slot), starter = cells[0];
            const weak = !starter || ['unsure', 'leaving', 'target'].includes(starter ? outlookOf(starter, st) : 'unsure');
            return (
              <div key={s.slot} className="absolute flex w-[19%] -translate-x-1/2 -translate-y-[30%] flex-col items-center gap-0.5" style={{ left: `${s.x}%`, top: `${s.y}%`, zIndex: menu === s.slot ? 40 : undefined }} data-place={s.slot}>
                <button type="button" onClick={() => { if (picked) put(picked, s.slot, 0); else { setPlace(s.slot); setMenu(menu === s.slot ? null : s.slot); } }} onDragOver={(e) => e.preventDefault()} onDrop={(e) => drop(e, s.slot, 0)} aria-expanded={menu === s.slot}
                  className={`grid size-10 place-items-center rounded-full border-2 font-display text-xs font-black shadow-lg sm:size-11 ${place === s.slot ? 'border-gold ring-4 ring-gold/40' : 'border-white'} ${starter ? 'bg-ink-950 text-white' : weak ? 'border-dashed bg-white/20 text-white' : ''}`}
                  aria-label={t('placeLabel', { role: t(`line_${s.role}`), n: s.slot })} data-place-button={s.slot}>{t(`short_${s.role}`)}</button>
                {starter ? chip(starter, s.slot, 0) : <span className="rounded-full bg-black/40 px-2 text-[10px] font-bold text-white">{t('empty')}</span>}
                <div className="flex w-full justify-center gap-0.5">
                  {[1, 2].map((d) => cells[d] ? <div key={d} className="min-w-0 max-w-[50%] [&>span]:pe-1.5">{chip(cells[d]!, s.slot, d)}</div> : (
                    <button key={d} type="button" onClick={() => { if (picked) put(picked, s.slot, d); else { setPlace(s.slot); setMenu(s.slot); } }} onDragOver={(e) => e.preventDefault()} onDrop={(e) => drop(e, s.slot, d)}
                      className="rounded-full border border-dashed border-white/60 px-1.5 text-[10px] font-semibold text-white/80 hover:bg-white/10" data-backup-slot={`${s.slot}-${d + 1}`} title={t('backupN', { n: d })}>{t('backupShort', { n: d })}</button>
                  ))}
                </div>
                {menu === s.slot ? placeMenu(s.slot, s.role, s.x, s.y) : null}
              </div>
            );
          })}
        </div>
        <div className="grid gap-1 text-xs text-muted" data-legend>
          <p className="flex flex-wrap gap-3">{[0, 1, 2].map((d) => <span key={d} className="inline-flex items-center gap-1 font-semibold text-fg"><span aria-hidden className={`h-3 w-5 rounded-full ${DEPTH_SWATCH[d]}`} />{d ? t('backupLabel', { n: d }) : t('starterLabel')}</span>)}</p>
          <p className="flex flex-wrap gap-3">{(['confirmed', 'likely', 'unsure', 'leaving', 'target'] as const).map((o) => <span key={o} className="inline-flex items-center gap-1"><span aria-hidden className={`size-2.5 rounded-full ${DOT[o]}`} />{t(`o_${o}`)}</span>)}</p>
        </div>
        <label className="grid gap-1 text-sm font-semibold">{t('notes')}
          <textarea value={notes} onChange={(e) => { setNotes(e.target.value); touch(); }} maxLength={2000} rows={3} className="rounded-control border border-line bg-raised p-2 font-normal" /></label>
        <form action={(fd) => { fd.set('plan', payload()); setDirty(false); return save(fd); }} className="flex flex-wrap items-center gap-3">
          <button disabled={saving} className="min-h-11 rounded-full bg-accent px-6 font-display font-bold text-on-accent hover:brightness-110 disabled:opacity-60" data-save-plan>{saving ? t('saving') : t('save')}</button>
          {dirty ? <span className="text-sm font-semibold text-muted" data-unsaved>{t('unsaved')}</span>
            : saved.status === 'ok' ? <span role="status" className="text-sm font-semibold text-pitch" data-saved>{t('saved')}</span>
            : saved.status === 'error' ? <span role="alert" className="text-sm font-semibold text-danger" data-save-error={saved.error}>{t(`e_${saved.error}` as 'e_failed')}</span> : null}
        </form>
      </section>

      {/* ===== gaps, warnings, suggestions, analysis ===== */}
      <aside className="grid content-start gap-4 sm:grid-cols-2 xl:grid-cols-1">
        <section className="rounded-card border border-line bg-raised p-4" aria-labelledby="gaps-h" data-gaps>
          <h2 id="gaps-h" className="font-display text-lg font-extrabold">{t('gapsTitle')}</h2>
          <ul className="mt-2 grid gap-2">
            {g.map((x) => (
              <li key={x.line} className={`flex items-center justify-between gap-2 rounded-control px-3 py-2 text-sm ${LEVEL[x.level]}`} data-gap={x.line} data-level={x.level}>
                <span className="font-bold">{t(`line_${x.line}`)}</span>
                <span className="text-end text-xs font-semibold">{t('gapLine', { confirmed: x.confirmed, need: x.need })}{x.missing ? <> · <b>{t('missingN', { n: x.missing })}</b></> : null}</span>
              </li>
            ))}
          </ul>
        </section>
        {w.length ? (
          <section className="rounded-card border border-gold bg-gold/10 p-4" aria-labelledby="warn-h" data-warnings>
            <h2 id="warn-h" className="font-display text-lg font-extrabold">{t('warnTitle')}</h2>
            <ul className="mt-2 grid gap-1.5 text-sm">{w.map((x) => <li key={x.key} className="flex gap-2" data-warning={x.key}><span aria-hidden className="font-black text-danger">!</span>{t(x.key as 'w_keepers', x.values as Record<string, number>)}</li>)}</ul>
          </section>
        ) : null}
        <section className="rounded-card border border-line bg-raised p-4" aria-labelledby="sug-h" data-suggestions>
          <h2 id="sug-h" className="font-display text-lg font-extrabold">{t('sugTitle', { role: t(`line_${placeRole}`), n: place })}</h2>
          <p className="text-xs text-muted">{t('sugLead')}</p>
          {suggestions.length ? (
            <ol className="mt-2 grid gap-2">
              {suggestions.map((f, i) => (
                <li key={f.entry.key} className="grid gap-1 rounded-control border border-line p-2" data-suggestion={f.entry.key}>
                  <div className="flex items-center gap-2"><span className="grid size-6 place-items-center rounded-full bg-fg text-xs font-black text-white">{i + 1}</span>
                    <bdi className="min-w-0 flex-1 truncate font-bold">{f.entry.name}</bdi><span className="rounded-full bg-accent/15 px-2 text-xs font-black text-pitch">{f.score}</span></div>
                  <p className="text-[11px] text-muted">{f.reasons.map((r) => t(r.key as 'r_main', { v: r.value ?? '' })).join(' · ')}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {[0, 1, 2].map((d) => <button key={d} type="button" onClick={() => put(f.entry.key, place, d)} className="min-h-8 rounded-full border border-line px-2.5 text-xs font-bold hover:border-accent" data-place-as={d + 1}>{d ? t('asBackup', { n: d }) : t('asStarter')}</button>)}
                  </div>
                </li>
              ))}
            </ol>
          ) : <p className="mt-2 text-sm font-semibold text-danger" data-no-suggestions>{t('noCandidates')}</p>}
          {(() => { const s = cellsOf(place)[0]; const f = s ? fit(s, placeRole, outlookOf(s, st)) : null; return s ? <p className="mt-2 text-xs text-muted">{t('currentStarter', { name: s.name, score: f?.score ?? 0 })}</p> : null; })()}
        </section>
      </aside>
      {/* ===== the pool ===== */}
      <section className="grid content-start gap-3 rounded-card border border-line bg-raised p-4 xl:col-span-2" aria-labelledby="pool-h">
        <div className="flex items-center justify-between gap-2"><h2 id="pool-h" className="font-display text-lg font-extrabold">{t('pool')} <span className="text-sm font-semibold text-muted">{shown.length}</span></h2><span className="hidden text-xs text-muted sm:inline">{t('poolHint')}</span></div>
        <input type="search" value={filter.q} onChange={(e) => setFilter({ ...filter, q: e.target.value })} placeholder={t('search')} className="min-h-10 rounded-full border border-line bg-raised px-3 text-sm" />
        <div className="flex flex-wrap gap-1.5 text-xs font-bold">
          {(['', 'GK', 'DF', 'MF', 'FW'] as const).map((l) => <button key={l || 'all'} type="button" onClick={() => setFilter({ ...filter, line: l })} className={`min-h-8 rounded-full border px-2.5 ${filter.line === l ? 'border-fg bg-fg text-white' : 'border-line'}`} data-pool-line={l || 'all'}>{l ? t(`line_${l}`) : t('all')}</button>)}
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs font-bold">
          {(['', 'confirmed', 'likely', 'unsure', 'leaving', 'target'] as const).map((o) => <button key={o || 'all'} type="button" onClick={() => setFilter({ ...filter, outlook: o })} className={`inline-flex min-h-8 items-center gap-1 rounded-full border px-2.5 ${filter.outlook === o ? 'border-fg bg-fg text-white' : 'border-line'}`}>{o ? <span aria-hidden className={`size-2 rounded-full ${DOT[o]}`} /> : null}{o ? t(`o_${o}`) : t('all')}</button>)}
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={filter.scope === 'all'} onChange={(e) => setFilter({ ...filter, scope: e.target.checked ? 'all' : 'team' })} className="size-4 accent-accent" />{t('allClub')}</label>
        <ul className="grid max-h-[34rem] gap-2 overflow-y-auto pe-1 sm:grid-cols-[repeat(auto-fill,minmax(15rem,1fr))]" data-pool>
          {shown.map((p) => {
            const o = outlookOf(p, st);
            return (
              <li key={p.key} draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', p.key)} data-pool-entry={p.key}
                className={`grid gap-1 rounded-control border p-2 text-sm ${picked === p.key ? 'border-accent ring-2 ring-accent' : 'border-line'} ${onBoard.has(p.key) ? 'bg-surface' : 'bg-raised'}`}>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setPicked(picked === p.key ? null : p.key)} className="flex min-w-0 flex-1 items-center gap-2 text-start" aria-pressed={picked === p.key}>
                    <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${DOT[o]}`} />
                    <bdi className="truncate font-bold">{p.name}</bdi>
                  </button>
                  <span className="shrink-0 rounded-full bg-fg/10 px-1.5 text-[10px] font-black">{p.line ?? '–'}{p.second ? `/${p.second}` : ''}</span>
                  <button type="button" onClick={() => setCard(p.key)} aria-label={t('detailsFor', { name: p.name })} className="grid size-7 shrink-0 place-items-center rounded-full border border-line text-xs font-black hover:border-accent" data-open-card={p.key}>i</button>
                </div>
                <p className="flex flex-wrap gap-x-2 text-[11px] text-muted">
                  {p.age != null ? <span>{t('ageN', { n: p.age })}</span> : null}
                  {p.attendance ? <span>{t('attN', { n: p.attendance.rate })}</span> : null}
                  {p.games ? <span>{t('gamesN', { n: p.games, goals: p.goals })}</span> : null}
                  {p.kind !== 'player' ? <span className="font-semibold text-fg">{t(`k_${p.kind}`)}{p.previousTeam ? ` · ${p.previousTeam}` : ''}</span> : null}
                  {p.contractConfirmed ? <span className="font-semibold text-pitch">{t('contractOk')}</span> : p.contract ? <span>{t('contractEnds', { date: p.contract.endsOn })}</span> : null}
                </p>
                {p.kind === 'player' && !p.contractConfirmed ? (
                  <select value={statuses[p.key]?.status ?? ''} onChange={(e) => setOutlook(p.key, e.target.value as Status | '')} aria-label={t('outlookFor', { name: p.name })}
                    className="min-h-8 rounded-full border border-line bg-raised px-2 text-xs font-semibold" data-outlook={p.key}>
                    <option value="">{t('o_unset')}</option>{(['confirmed', 'likely', 'unsure', 'leaving'] as const).map((s) => <option key={s} value={s}>{t(`o_${s}`)}</option>)}
                  </select>
                ) : null}
              </li>
            );
          })}
        </ul>
        {onBoard.size ? (
          <details className="rounded-control bg-surface p-3" data-placed>
            <summary className="cursor-pointer text-sm font-semibold">{t('placedN', { n: onBoard.size })}</summary>
            <ul className="mt-2 grid gap-1.5 sm:grid-cols-[repeat(auto-fill,minmax(15rem,1fr))]">
              {[...onBoard].map((k) => byKey.get(k)).filter((p): p is PoolEntry => !!p).sort((a, b) => a.name.localeCompare(b.name)).map((p) => (
                <li key={p.key} className="flex items-center gap-2 text-sm" data-placed-entry={p.key}>
                  <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${DOT[outlookOf(p, st)]}`} /><button type="button" onClick={() => setCard(p.key)} className="min-w-0 flex-1 truncate text-start font-semibold hover:underline" data-open-card={p.key}><bdi>{p.name}</bdi></button>
                  {p.kind === 'player' && !p.contractConfirmed ? (
                    <select value={statuses[p.key]?.status ?? ''} onChange={(e) => setOutlook(p.key, e.target.value as Status | '')} aria-label={t('outlookFor', { name: p.name })} className="min-h-8 rounded-full border border-line bg-raised px-2 text-xs" data-outlook={p.key}>
                      <option value="">{t('o_unset')}</option>{(['confirmed', 'likely', 'unsure', 'leaving'] as const).map((x) => <option key={x} value={x}>{t(`o_${x}`)}</option>)}
                    </select>
                  ) : <span className="text-xs text-muted">{t(`o_${outlookOf(p, st)}`)}</span>}
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </section>

      <section className="rounded-card border border-line bg-raised p-4 xl:col-span-2" aria-labelledby="ai-h" data-analysis>
        <h2 id="ai-h" className="font-display text-lg font-extrabold">{t('aiTitle')}</h2>
        <p className="text-xs text-muted">{t('aiLead')}</p>
        {canAnalyse ? (
          <form action={(fd) => { fd.set('team', teamId); fd.set('facts', facts()); return analyse(fd); }} className="mt-2">
            <button disabled={analysing} className="min-h-10 rounded-full border-2 border-fg px-4 text-sm font-bold hover:bg-fg hover:text-white disabled:opacity-60" data-analyse>{analysing ? t('analysing') : t('analyse')}</button>
          </form>
        ) : <p className="mt-2 text-sm text-muted">{t('aiOff')}</p>}
        {ai.status === 'error' ? <p role="alert" className="mt-2 text-sm font-semibold text-danger">{t(`ai_${ai.error}` as 'ai_api')}</p> : null}
        {ai.status === 'ok' ? (
          <div className="mt-3 grid gap-3 text-sm md:grid-cols-2" data-analysis-result>
            <p className="font-semibold md:col-span-2">{withNames(ai.analysis.summary)}</p>
            {(['strengths', 'gaps', 'recruit', 'risks'] as const).map((k) => ai.analysis[k].length ? (
              <div key={k}><p className="text-xs font-black uppercase tracking-widest text-muted">{t(`ai_${k}`)}</p>
                <ul className="mt-1 grid list-disc gap-1 ps-5">{ai.analysis[k].map((x, i) => <li key={i}>{withNames(x)}</li>)}</ul></div>
            ) : null)}
          </div>
        ) : null}
      </section>
      {playerCard()}
    </div>
  );
}
