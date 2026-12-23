'use client';

import { useEffect, useId, useMemo, useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { addAttendee, answerInline, remindNow, removeGuest, removeStaffAnswer } from '@/app/actions/events';

export type SheetReply = { player_id: string; name: string; availability: string; note: string | null };
export type SheetGuest = { id: string; name: string; applicant: boolean };
export type SheetCandidate = { key: string; name: string; group: 'player' | 'applicant' | 'staff' };
export type SheetStaff = { id: string; name: string; answer: 'yes' | 'maybe' | 'no' };
type Tab = 'all' | 'in' | 'out' | 'none';
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?';
const state = (a: string): 'in' | 'out' | 'none' => (a === 'yes' ? 'in' : a === 'no' ? 'out' : 'none');

/**
 * The replies of one training or game for admins and coaches (Events, agenda cards): a bottom sheet on a phone and a side
 * panel on a computer. Chips filter In / Out / No reply, a search box finds a player, and staff who may (admins, the team's
 * coaches) sign each player in or out with one tap (saved in place, no reload), add attendees and email the players who
 * have not replied. Notes are shown here, to staff only.
 */
export function RepliesSheet({ kind, event, title, when, rows, guests, staff, canRemoveStaff, canEdit, candidates, back, cancelled }: {
  kind: 'training' | 'game'; event: string; title: string; when: string; rows: SheetReply[]; guests: SheetGuest[]; staff: SheetStaff[]; canRemoveStaff: boolean;
  canEdit: boolean; candidates: SheetCandidate[]; back: string; cancelled: boolean;
}) {
  const t = useTranslations('events');
  const tav = useTranslations('availability');
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('all');
  const [q, setQ] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>(() => Object.fromEntries(rows.map((r) => [r.player_id, r.availability])));
  const [error, setError] = useState(false);
  const [, start] = useTransition();
  const headId = useId();

  useEffect(() => { setAnswers(Object.fromEntries(rows.map((r) => [r.player_id, r.availability]))); }, [rows]);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [open]);

  const list = useMemo(() => rows.map((r) => ({ ...r, availability: answers[r.player_id] ?? r.availability })).sort((a, b) => a.name.localeCompare(b.name)), [rows, answers]);
  const n = { in: list.filter((r) => state(r.availability) === 'in').length + guests.length, out: list.filter((r) => state(r.availability) === 'out').length, none: list.filter((r) => state(r.availability) === 'none').length };
  const shown = list.filter((r) => (tab === 'all' || state(r.availability) === tab) && (!q || r.name.toLocaleLowerCase().includes(q.toLocaleLowerCase())));
  const showGuests = (tab === 'all' || tab === 'in') && guests.filter((g) => !q || g.name.toLocaleLowerCase().includes(q.toLocaleLowerCase()));

  // coaches and staff are listed under the players, and not counted with them
  const showStaff = staff.filter((v) => (tab === 'all' || state(v.answer) === tab) && (!q || v.name.toLocaleLowerCase().includes(q.toLocaleLowerCase())));

  const answer = (player: string, value: 'yes' | 'no' | 'pending') => {
    const before = answers[player];
    setError(false);
    setAnswers((a) => ({ ...a, [player]: value }));
    start(async () => {
      const r = await answerInline({ kind, event, player, availability: value });
      if (!r.ok) { setAnswers((a) => ({ ...a, [player]: before ?? 'pending' })); setError(true); }
    });
  };

  const invited = new Set(rows.map((r) => `p:${r.player_id}`));
  const players = candidates.filter((c) => c.group === 'player' && !invited.has(c.key));
  const staffChoices = candidates.filter((c) => c.group === 'staff');
  const applicants = candidates.filter((c) => c.group === 'applicant');
  const chip = (k: Tab, label: string, count: number, tone: string) => (
    <button type="button" onClick={() => setTab(k)} aria-pressed={tab === k} data-sheet-tab={k}
      className={`inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-bold transition ${tab === k ? 'bg-fg text-raised' : `${tone}`}`}>
      {label}<span className={tab === k ? 'opacity-70' : 'opacity-80'}>{count}</span>
    </button>
  );

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} data-open-replies={event}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-fg/80 bg-raised px-4 text-sm font-bold hover:bg-fg hover:text-raised">
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18.5 14.8c1.7.8 2.7 2.6 3 5.2" /></svg>
        {t('replies')}
      </button>
      {open ? (
        <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-labelledby={headId} data-replies-sheet={event}>
          <button type="button" aria-label={t('close')} onClick={() => setOpen(false)} className="absolute inset-0 cursor-default bg-ink-950/50 backdrop-blur-[2px]" />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[90dvh] flex-col rounded-t-[28px] bg-raised shadow-2xl md:inset-y-0 md:start-auto md:end-0 md:max-h-none md:w-[30rem] md:rounded-none md:rounded-s-[28px]">
            <div className="mx-auto mt-2.5 h-1.5 w-12 shrink-0 rounded-full bg-line md:hidden" aria-hidden />
            <header className="flex items-start gap-3 px-5 pb-3 pt-3 md:pt-6">
              <div className="min-w-0 flex-1">
                <h2 id={headId} className="truncate font-display text-xl font-extrabold"><bdi>{title}</bdi></h2>
                <p className="text-sm text-muted">{when}</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label={t('close')} className="grid size-10 shrink-0 place-items-center rounded-full border border-line text-lg font-bold hover:border-fg" data-close-sheet>×</button>
            </header>
            <div className="grid gap-3 px-5 pb-3">
              <ReplyBar yes={n.in} no={n.out} none={n.none} />
              <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5" role="group" aria-label={t('filterBy')}>
                {chip('all', t('fAll'), list.length + guests.length, 'bg-surface')}
                {chip('in', t('tabIn'), n.in, 'bg-accent/15 text-pitch')}
                {chip('out', t('tabOut'), n.out, 'bg-danger/10 text-danger')}
                {chip('none', t('tabNone'), n.none, 'bg-line')}
              </div>
              <label className="relative block">
                <span className="sr-only">{t('searchPlayers')}</span>
                <svg viewBox="0 0 24 24" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
                <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchPlayers')} data-sheet-search
                  className="min-h-11 w-full rounded-full border border-line bg-surface pe-4 ps-9 text-[16px] outline-none focus:border-accent" />
              </label>
              {error ? <p role="alert" className="rounded-control bg-danger/10 px-3 py-2 text-sm font-semibold text-danger">{t('e_notYours')}</p> : null}
            </div>
            <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto overscroll-contain border-t border-line px-5" data-sheet-list>
              {shown.map((r) => {
                const s = state(r.availability);
                return (
                  <li key={r.player_id} className="flex items-center gap-3 py-2.5" data-sheet-player={r.name} data-sheet-state={s}>
                    <span aria-hidden className={`grid size-10 shrink-0 place-items-center rounded-full text-sm font-black ${s === 'in' ? 'bg-accent text-on-accent' : s === 'out' ? 'bg-danger/15 text-danger' : 'bg-surface text-muted'}`}>{initials(r.name)}</span>
                    <span className="grid min-w-0 flex-1 leading-tight">
                      <bdi className="truncate font-semibold">{r.name}</bdi>
                      {r.availability === 'maybe' || r.note ? (
                        <span className="truncate text-xs text-muted">{r.availability === 'maybe' ? <b className="me-1 text-fg">{tav('maybe')}</b> : null}{r.note ? <>“<bdi>{r.note}</bdi>”</> : null}</span>
                      ) : null}
                    </span>
                    {canEdit && !cancelled ? (
                      <span className="flex shrink-0 rounded-full border border-line p-0.5" role="group" aria-label={r.name}>
                        <button type="button" aria-pressed={s === 'in'} onClick={() => answer(r.player_id, s === 'in' ? 'pending' : 'yes')} aria-label={`${t('signIn')}: ${r.name}`} data-sheet-answer="yes"
                          className={`min-h-9 min-w-12 rounded-full px-3 text-xs font-black transition ${s === 'in' ? 'bg-accent text-on-accent' : 'text-muted hover:text-fg'}`}>{t('inShort')}</button>
                        <button type="button" aria-pressed={s === 'out'} onClick={() => answer(r.player_id, s === 'out' ? 'pending' : 'no')} aria-label={`${t('signOut')}: ${r.name}`} data-sheet-answer="no"
                          className={`min-h-9 min-w-12 rounded-full px-3 text-xs font-black transition ${s === 'out' ? 'bg-danger text-white' : 'text-muted hover:text-fg'}`}>{t('outShort')}</button>
                      </span>
                    ) : (
                      <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${s === 'in' ? 'bg-accent/15 text-pitch' : s === 'out' ? 'bg-danger/10 text-danger' : 'bg-line'}`}>{s === 'in' ? t('inShort') : s === 'out' ? t('outShort') : '–'}</span>
                    )}
                  </li>
                );
              })}
              {(showGuests || []).map((g) => (
                <li key={g.id} className="flex items-center gap-3 py-2.5" data-guest={g.name}>
                  <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-ink-950 text-sm font-black text-white">{initials(g.name)}</span>
                  <span className="grid min-w-0 flex-1 leading-tight"><bdi className="truncate font-semibold">{g.name}</bdi><span className="text-xs text-muted">{g.applicant ? t('guestApplicant') : t('guest')}</span></span>
                  {canEdit ? (
                    <form action={removeGuest}><input type="hidden" name="guest" value={g.id} /><input type="hidden" name="back" value={back} />
                      <button aria-label={t('removeGuest', { name: g.name })} className="grid size-9 place-items-center rounded-full border border-line hover:border-danger hover:text-danger" data-remove-guest>×</button></form>
                  ) : null}
                </li>
              ))}
              {showStaff.map((v) => { const s = state(v.answer); return (
                <li key={`s-${v.id}`} className="flex items-center gap-3 py-2.5" data-sheet-staff={v.name}>
                  <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-gold text-sm font-black text-ink-950">{initials(v.name)}</span>
                  <span className="grid min-w-0 flex-1 leading-tight"><bdi className="truncate font-semibold">{v.name}</bdi><span className="text-xs text-muted">{t('staffTag')}</span></span>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${s === 'in' ? 'bg-accent/15 text-pitch' : s === 'out' ? 'bg-danger/10 text-danger' : 'bg-line'}`}>{s === 'in' ? t('inShort') : s === 'out' ? t('outShort') : tav('maybe')}</span>
                  {canRemoveStaff ? (
                    <form action={removeStaffAnswer}><input type="hidden" name="event" value={event} /><input type="hidden" name="profile" value={v.id} /><input type="hidden" name="back" value={back} />
                      <button aria-label={t('removeGuest', { name: v.name })} className="grid size-9 place-items-center rounded-full border border-line hover:border-danger hover:text-danger" data-remove-staff>×</button></form>
                  ) : null}
                </li>); })}
              {!shown.length && !showStaff.length && !(showGuests || []).length ? <li className="py-8 text-center text-sm text-muted">{t('noOne')}</li> : null}
            </ul>
            {canEdit && !cancelled ? (
              <footer className="grid gap-2 border-t border-line bg-surface/60 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                <div className="flex flex-wrap items-center gap-2">
                  <RemindButton kind={kind} event={event} pending={n.none} />
                  <details className="group" data-add-attendee-sheet>
                    <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-1.5 rounded-full border border-line bg-raised px-4 text-sm font-bold hover:border-fg [&::-webkit-details-marker]:hidden">
                      <span aria-hidden className="text-lg leading-none">+</span>{t('addAttendee')}</summary>
                    <form action={addAttendee} className="mt-2 grid gap-2" data-add-attendee>
                      <input type="hidden" name="kind" value={kind} /><input type="hidden" name="event" value={event} /><input type="hidden" name="back" value={back} />
                      <select name="who" defaultValue="" className="min-h-11 rounded-control border border-line bg-raised px-2 text-[16px]" aria-label={t('addAttendee')} data-attendee-who>
                        <option value="">{t('choosePerson')}</option>
                        {staffChoices.length ? <optgroup label={t('staffTag')}>{staffChoices.map((c) => <option key={c.key} value={c.key}>{c.name}</option>)}</optgroup> : null}
                        {applicants.length ? <optgroup label={t('applicants')}>{applicants.map((c) => <option key={c.key} value={c.key}>{c.name}</option>)}</optgroup> : null}
                        {players.length ? <optgroup label={t('notInvited')}>{players.map((c) => <option key={c.key} value={c.key}>{c.name}</option>)}</optgroup> : null}
                        <option value="name">{t('walkIn')}</option>
                      </select>
                      <input name="name" maxLength={120} placeholder={t('walkInName')} className="min-h-11 rounded-control border border-line bg-raised px-2 text-[16px]" data-attendee-name />
                      <button className="min-h-10 justify-self-start rounded-full bg-accent px-4 text-sm font-bold text-on-accent hover:brightness-110" data-attendee-add>{t('addSignedIn')}</button>
                    </form>
                  </details>
                </div>
              </footer>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}

/** In / out / no reply as one bar, with the numbers under it. */
export function ReplyBar({ yes, no, none }: { yes: number; no: number; none: number }) {
  const t = useTranslations('events');
  const total = yes + no + none;
  const pct = (v: number) => `${total ? (v / total) * 100 : 0}%`;
  return (
    <div className="grid gap-1.5" data-reply-bar={`${yes}/${no}/${none}`}>
      <div className="flex h-2.5 overflow-hidden rounded-full bg-line" aria-hidden>
        <span className="bg-accent" style={{ width: pct(yes) }} />
        <span className="bg-danger" style={{ width: pct(no) }} />
      </div>
      <p className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs font-semibold text-muted">
        <span className="text-pitch"><b className="text-sm">{yes}</b> {t('barIn')}</span>
        <span className="text-danger"><b className="text-sm">{no}</b> {t('barOut')}</span>
        <span><b className="text-sm text-fg">{none}</b> {t('barNone')}</span>
        <span className="ms-auto">{t('barInvited', { count: total })}</span>
      </p>
    </div>
  );
}

/** Email the players who have not replied (each at most once per event); shows how many were sent. */
export function RemindButton({ kind, event, pending, compact = false }: { kind: 'training' | 'game'; event: string; pending: number; compact?: boolean }) {
  const t = useTranslations('events');
  const [busy, start] = useTransition();
  const [done, setDone] = useState<null | { ok: boolean; sent: number; code?: string }>(null);
  if (pending === 0) return null;
  const msg = !done ? null : !done.ok ? (done.code === 'notInstalled' ? t('remindNotInstalled') : done.code === 'notYours' ? t('e_notYours') : t('e_error'))
    : done.sent ? t('remindSent', { count: done.sent }) : t('remindNone');
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="button" disabled={busy || !!done?.ok} onClick={() => start(async () => setDone(await remindNow({ kind, event })))} data-remind={event}
        className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-sm font-bold transition disabled:opacity-60 ${done?.ok ? 'bg-surface text-muted' : 'bg-gold text-ink-950 hover:brightness-105'}`}>
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 21h4" /></svg>
        {done?.ok ? t('reminded') : compact ? t('remindShort', { count: pending }) : t('remindN', { count: pending })}
      </button>
      {msg ? <span role="status" className={`text-xs font-semibold ${done?.ok ? 'text-pitch' : 'text-danger'}`}>{msg}</span> : null}
    </span>
  );
}
