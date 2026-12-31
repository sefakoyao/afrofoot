import type { Metadata } from 'next';
import { Ball } from '@afrofoot/ui/football';
import { BirthdayCards } from '@/components/birthday/BirthdayCards';
import { MonthQuizCard } from '@/components/quiz/MonthQuizCard';
import { myMonthQuiz } from '@/lib/month-quiz';
import { EditWebsite } from '@/components/content/EditWebsite';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { LOCALE_LABELS, TIME_ZONE, isLocale } from '@afrofoot/i18n';
import { EventSignup } from '@/components/EventSignup';
import { NextReply } from '@/components/NextReply';
import { ReplyForm } from '@/components/ReplyForm';
import { ResultBanner } from '@/components/ResultBanner';
import { TaskIcon } from '@/components/TaskIcon';
import { claimTask, releaseTask } from '@/app/actions/tasks';
import { loadEventTasks, loadTaskTypes, taskName } from '@/lib/tasks';
import { LineupView, type LineupSlot } from '@/components/match/LineupView';
import { requireArea } from '@/lib/auth';
import { mapsLinkFor } from '@/lib/locations';
import { getSupabase } from '@/lib/supabase/server';
import { helsinkiToday, helsinkiToIso } from '@/lib/time';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('me'))('tabCalendar') };
}

type Event = { id: string; event_type: 'practice' | 'game' | 'friendly' | 'event'; team_season_id: string | null; title: string; division: string | null; starts_at: string; ends_at: string; location_id: string | null; status: string;
  meet_at: string | null; meeting_point: string | null; kind: string | null; description: string | null; reply_by?: string | null };
type Mate = { display_name: string; availability: 'pending' | 'yes' | 'no' | 'maybe'; is_me: boolean };
type Reply = { availability: 'pending' | 'yes' | 'no' | 'maybe'; note: string | null };
type Place = { id: string; name: string; address: string | null; city: string | null; maps_url: string | null; directions: string | null; transit: string | null; parking: string | null };

const TYPE_STYLE: Record<Event['event_type'], string> = { practice: 'bg-accent/20 text-pitch', game: 'bg-ink-950 text-white', friendly: 'bg-line text-fg', event: 'bg-fg/10 text-fg' };
const CANCELLED = new Set(['cancelled', 'postponed']);

/**
 * Calendar tab: every training, match and friendly of the player's teams (view team_schedule, migration 0015 — the database
 * only returns events of the player's own teams). One month at a time, grouped by day, Helsinki time; "next up" on top.
 */
export default async function CalendarTab({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const member = await requireArea('me');
  const sp = await searchParams;
  const [t, tav, tq, tp, rawLocale, supabase] = await Promise.all([getTranslations('me'), getTranslations('availability'), getTranslations('quiz'), getTranslations('places'), getLocale(), getSupabase()]);
  const tag = isLocale(rawLocale) ? LOCALE_LABELS[rawLocale].intl : 'en-GB';
  const today = helsinkiToday();
  const wanted = typeof sp.m === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.m) ? sp.m : today.slice(0, 7);
  const [y, mo] = wanted.split('-').map(Number) as [number, number];
  const monthStart = `${wanted}-01`;
  const nextMonth = new Date(Date.UTC(y, mo, 1)).toISOString().slice(0, 7), prevMonth = new Date(Date.UTC(y, mo - 2, 1)).toISOString().slice(0, 7);
  const from = helsinkiToIso(monthStart, '00:00'), to = helsinkiToIso(`${nextMonth}-01`, '00:00');

  // Two rounds of parallel reads (each Supabase call is a network round trip; in a row they made the tab feel slow).
  const [{ data: monthData }, { data: nextData }, { data: me }, { data: holdData }] = supabase ? await Promise.all([
    // cancelled events are left out of the player's list; postponed ones stay, marked, until they get a new date
    supabase.from('team_schedule').select('*').gte('starts_at', from).lt('starts_at', to).neq('status', 'cancelled').order('starts_at'),
    // the next four: the first is "Next up" (Alternative A home card), the others "Coming up"; and this week for the week strip
    supabase.from('team_schedule').select('*').gte('starts_at', new Date().toISOString()).not('status', 'in', '(cancelled,postponed)').order('starts_at').limit(12),
    // My replies (sign in / out): RLS returns only the player's own rows (migration 0008); rows exist for roster players.
    supabase.from('players').select('id').eq('profile_id', member.id).maybeSingle(),
    // 0174: overdue fees pause signing up (not signing in)
    supabase.rpc('my_fee_hold'),
  ]) : [{ data: [] }, { data: [] }, { data: null }, { data: null }];
  const hold = holdData === true;
  // 0.118.2: the teams the player is in now. A team the player left (or an archived record, migration 0084) still shows
  // its past events, but no longer its coming ones: there is nothing to answer there.
  const { data: nowRows } = supabase && me ? await supabase.from('team_players').select('team_season_id').eq('player_id', me.id).is('left_on', null) : { data: [] };
  const inTeamNow = new Set(((nowRows ?? []) as { team_season_id: string }[]).map((r) => r.team_season_id));
  const nowIsoStart = new Date().toISOString();
  const current = (e: Event) => !e.team_season_id || inTeamNow.has(e.team_season_id) || e.starts_at < nowIsoStart;
  const events = ((monthData as Event[] | null) ?? []).filter(current);
  const upcoming = ((nextData as Event[] | null) ?? []).filter(current).slice(0, 4);
  const next = upcoming[0] ?? null;
  const coming = upcoming.slice(1);
  const all = [...events, ...upcoming];
  const placeIds = [...new Set(all.map((e) => e.location_id).filter((x): x is string => !!x))];
  const teamIds = [...new Set(all.map((e) => e.team_season_id).filter((x): x is string => !!x))];
  const practiceIds = all.filter((e) => e.event_type === 'practice').map((e) => e.id), matchIds = all.filter((e) => e.event_type === 'game' || e.event_type === 'friendly').map((e) => e.id);
  const none = Promise.resolve({ data: [] });
  // Match day details (migration 0031): protocol times; once the coach publishes the lineup, RLS (squad_players_read) returns the whole
  // squad, and names come from team_roster (teammates' names and shirt numbers only).
  type MatchInfo = { id: string; meet_at: string | null; meeting_point: string | null; warmup_at: string | null; briefing_at: string | null; squad_published: boolean;
    tactic_style: string | null; formation: string | null; game_plan: string | null; goals_for: number | null; goals_against: number | null; live_state: string };
  type SquadRow = { match_id: string; player_id: string; status: 'starter' | 'substitute' | 'not_selected'; slot: number | null; shirt_number: number | null; captain: boolean };
  const [{ data: places }, { data: teams }, { data: sessReplies }, { data: matchReplies }, { data: matchInfo }, { data: squadRows }, { data: roster }, { data: formations }] = supabase ? await Promise.all([
    // 0039's how-to-get-there fields only where installed: an older database is read without them
    placeIds.length ? supabase.from('locations').select('id, name, address, city, maps_url, directions, transit, parking').in('id', placeIds)
      .then((r) => (r.error ? supabase.from('locations').select('id, name, address, city, maps_url').in('id', placeIds) : r)) : none,
    teamIds.length ? supabase.from('team_seasons').select('id, teams(name)').in('id', teamIds) : none,
    me && practiceIds.length ? supabase.from('session_attendance').select('session_id, availability, note').eq('player_id', me.id).in('session_id', practiceIds) : none,
    me && matchIds.length ? supabase.from('match_availability').select('match_id, availability, note').eq('player_id', me.id).in('match_id', matchIds) : none,
    matchIds.length ? supabase.from('matches').select('id, meet_at, meeting_point, warmup_at, briefing_at, squad_published, tactic_style, formation, game_plan, goals_for, goals_against, live_state').in('id', matchIds) : none,
    matchIds.length ? supabase.from('match_squad').select('match_id, player_id, status, slot, shirt_number, captain').in('match_id', matchIds).neq('status', 'not_selected') : none,
    matchIds.length && teamIds.length ? supabase.from('team_roster').select('team_season_id, player_id, display_name, jersey_number').in('team_season_id', teamIds) : none,
    matchIds.length ? supabase.from('formations').select('code, slots') : none,
  ]) : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }, { data: [] }, { data: [] }, { data: [] }, { data: [] }];
  const reply = new Map<string, Reply>([
    ...((sessReplies ?? []) as (Reply & { session_id: string })[]).map((r) => [r.session_id, r] as const),
    ...((matchReplies ?? []) as (Reply & { match_id: string })[]).map((r) => [r.match_id, r] as const),
  ]);
  // how many teammates are in / out / waiting (counts only; migration 0069)
  const countIds = [next, ...coming].filter((e): e is Event => !!e && e.event_type !== 'event').map((e) => e.id);
  const { data: countRows } = supabase && countIds.length ? await supabase.rpc('event_reply_counts', { p_ids: countIds }) : { data: [] };
  const counts = new Map(((countRows ?? []) as { event_id: string; yes: number; no: number; maybe: number; pending: number }[]).map((c) => [c.event_id, c]));
  // who is coming: teammates' names and answers, no notes (migration 0091); upcoming trainings and games only. Without
  // 0091 the call fails and the counts above stay on their own.
  const whoIds = [...new Set([...countIds, ...events.filter((e) => e.event_type !== 'event' && e.starts_at > new Date().toISOString() && !CANCELLED.has(e.status)).map((e) => e.id)])];
  const { data: whoRows } = supabase && whoIds.length ? await supabase.rpc('event_teammates', { p_ids: whoIds }).then((r) => (r.error ? { data: [] } : r)) : { data: [] };
  const who = new Map<string, Mate[]>();
  for (const w of (whoRows ?? []) as (Mate & { event_id: string })[]) who.set(w.event_id, [...(who.get(w.event_id) ?? []), w]);
  const squad = new Map<string, SquadRow[]>();
  for (const r of (squadRows ?? []) as SquadRow[]) squad.set(r.match_id, [...(squad.get(r.match_id) ?? []), r]);
  const role = new Map([...squad].map(([mid, rows]) => [mid, rows.find((r) => r.player_id === me?.id)] as const).filter(([, r]) => !!r) as [string, SquadRow][]);
  const rosterRows = (roster ?? []) as { team_season_id: string; player_id: string; display_name: string; jersey_number: number | null }[];
  const nameOf = new Map(rosterRows.map((r) => [r.player_id, r.display_name]));
  const shirtOf = new Map(rosterRows.map((r) => [r.player_id, r.jersey_number]));
  const slotsOf = new Map(((formations ?? []) as { code: string; slots: LineupSlot[] }[]).map((f) => [f.code, f.slots]));
  const info = new Map(((matchInfo as MatchInfo[] | null) ?? []).map((x) => [x.id, x]));
  // the quiz of the month (0155): on the home page until passed
  const monthQuiz = await myMonthQuiz(supabase);
  const [tmatch, tev, tt] = await Promise.all([getTranslations('match'), getTranslations('events'), getTranslations('tasks')]);
  // 0099: club events open for sign-up that this member can see (club_events_read), and their own answers (not tryouts: those take applications)
  type OpenEvent = { id: string; kind: string; title: string; starts_at: string; signup_closes_at: string | null; locations: { name: string } | null };
  const [{ data: openRows }, { data: myRows }] = supabase ? await Promise.all([
    supabase.from('club_events').select('id, kind, title, starts_at, signup_closes_at, locations(name)').eq('signup_open', true).eq('status', 'scheduled').neq('kind', 'tryout')
      .gt('starts_at', new Date().toISOString()).order('starts_at').limit(6).then((r) => (r.error ? { data: [] } : r)),
    supabase.from('event_signups').select('event_id, answer').eq('profile_id', member.id).then((r) => (r.error ? { data: [] } : r)),
  ]) : [{ data: [] }, { data: [] }];
  const nowMs = Date.now();
  const openEvents = ((openRows ?? []) as unknown as OpenEvent[]).filter((e) => !e.signup_closes_at || Date.parse(e.signup_closes_at) > nowMs);
  const myAnswers = new Map(((myRows ?? []) as { event_id: string; answer: 'yes' | 'no' }[]).map((r) => [r.event_id, r.answer]));
  // 0062: game-day and training tasks of these events (RLS: the team's own), the task types and who does each
  const [taskRows, taskTypes] = supabase ? await Promise.all([loadEventTasks(supabase, matchIds, practiceIds), loadTaskTypes(supabase, true)]) : [[], []];
  const taskType = new Map(taskTypes.map((x) => [x.id, x]));
  const doers = [...new Set(taskRows.map((k) => k.player_id).filter((x): x is string => !!x && x !== me?.id))];
  const { data: doerRows } = supabase && doers.length && teamIds.length ? await supabase.from('team_roster').select('player_id, display_name').in('team_season_id', teamIds).in('player_id', doers) : { data: [] };
  const doerName = new Map(((doerRows ?? []) as { player_id: string; display_name: string }[]).map((r) => [r.player_id, r.display_name]));
  const tasksOf = new Map<string, typeof taskRows>();
  for (const k of taskRows) { const ev = (k.match_id ?? k.session_id)!; tasksOf.set(ev, [...(tasksOf.get(ev) ?? []), k]); }
  const nowIso = new Date().toISOString();
  const dayTime = new Intl.DateTimeFormat(tag, { weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: TIME_ZONE });
  const place = new Map(((places as Place[] | null) ?? []).map((p) => [p.id, p]));
  const teamName = new Map(((teams as unknown as { id: string; teams: { name: string } }[] | null) ?? []).map((x) => [x.id, x.teams.name]));
  const manyTeams = teamName.size > 1;

  const dayKey = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(new Date(iso));
  const dayLabel = new Intl.DateTimeFormat(tag, { weekday: 'long', day: 'numeric', month: 'long', timeZone: TIME_ZONE });
  const hm = new Intl.DateTimeFormat(tag, { hour: '2-digit', minute: '2-digit', timeZone: TIME_ZONE });
  const monthLabel = new Intl.DateTimeFormat(tag, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, mo - 1, 1)));
  const byDay = new Map<string, Event[]>();
  for (const e of events) byDay.set(dayKey(e.starts_at), [...(byDay.get(dayKey(e.starts_at)) ?? []), e]);

  const title = (e: Event) => (e.event_type === 'practice' || e.event_type === 'event' ? e.title : t('vs', { opponent: e.title }));
  const Where = ({ e }: { e: Event }) => {
    const p = e.location_id ? place.get(e.location_id) : null;
    if (!p) return null;
    const text = [p.name, p.address, p.city].filter(Boolean).join(', ');
    const link = mapsLinkFor(p); // the saved link, or a Google Maps search from the address
    const where = link
      ? <a href={link} target="_blank" rel="noopener noreferrer" className="text-pitch underline underline-offset-2" data-maps-link>{text}</a>
      : <span>{text}</span>;
    // Directions written on the Places page (coaches and admins), only when there are some
    const how = ([['directions', p.directions], ['transit', p.transit], ['parking', p.parking]] as const).filter(([, v]) => v);
    if (!how.length) return where;
    return (
      <>
        {where}
        <details className="mt-1" data-how-to-get-there>
          <summary className="cursor-pointer text-sm font-semibold text-pitch">{tp('howToGetThere')}</summary>
          <dl className="mt-1 grid gap-1 text-sm">
            {how.map(([k, v]) => <div key={k}><dt className="inline font-semibold">{tp(k)}: </dt><dd className="inline whitespace-pre-line">{v}</dd></div>)}
          </dl>
        </details>
      </>
    );
  };
  const REPLY_STYLE: Record<Reply['availability'], string> = { yes: 'bg-accent/20 text-pitch', no: 'bg-danger/10 text-danger', maybe: 'bg-line text-fg', pending: 'bg-line text-muted' };
  const ReplyBox = ({ e, r }: { e: Event; r: Reply }) => {
    // replies close at the deadline (migration 0048), at the latest when the event starts
    const closesAt = e.reply_by && e.reply_by < e.starts_at ? e.reply_by : e.starts_at;
    const open = e.status === 'scheduled' && closesAt > nowIso;
    const deadline = e.reply_by && e.status === 'scheduled' && e.starts_at > nowIso ? (
      <p className={`text-xs font-semibold ${open ? 'text-muted' : 'text-danger'}`} data-reply-by={open ? 'open' : 'closed'}>
        {open ? t('replyBy', { when: dayTime.format(new Date(e.reply_by)) }) : t('repliesClosed')}
      </p>
    ) : null;
    const label = <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${REPLY_STYLE[r.availability]}`} data-reply-state={r.availability}>{r.availability === 'pending' ? t('noReply') : tav(r.availability)}</span>;
    if (!open) return <>{deadline}{r.availability === 'pending' ? null : <p className="text-sm">{t('yourReply')}: {label}{r.note ? <span className="ms-2 text-muted">“{r.note}”</span> : null}</p>}</>;
    return <>{deadline}<ReplyForm eventId={e.id} kind={e.event_type} availability={r.availability} note={r.note} eventLabel={title(e)} hold={hold} /></>;
  };
  const MatchDay = ({ e, open }: { e: Event; open: boolean }) => {
    const x = info.get(e.id);
    if (!x) return null;
    const steps = ([['meet', x.meet_at], ['warmup', x.warmup_at], ['briefing', x.briefing_at]] as const).filter(([, at]) => at);
    const mine = role.get(e.id);
    const upcoming = x.live_state === 'not_started' && !CANCELLED.has(e.status) && e.starts_at > nowIso;
    const rows = squad.get(e.id) ?? [];
    const slots = x.formation ? slotsOf.get(x.formation) : undefined;
    const lineup = x.squad_published && slots && rows.some((r) => r.status === 'starter') ? (
      <LineupView slots={slots} label={tmatch('pitch')} benchLabel={tmatch('bench')} youLabel={tmatch('you')}
        starters={rows.filter((r) => r.status === 'starter' && r.slot).map((r) => ({ slot: r.slot!, name: nameOf.get(r.player_id) ?? '–', shirt: r.shirt_number ?? shirtOf.get(r.player_id) ?? null, captain: r.captain, me: r.player_id === me?.id }))}
        bench={rows.filter((r) => r.status === 'substitute').map((r) => ({ name: nameOf.get(r.player_id) ?? '–', shirt: r.shirt_number ?? shirtOf.get(r.player_id) ?? null, captain: r.captain, me: r.player_id === me?.id }))} />
    ) : null;
    return (
      <div className="mt-1 grid gap-2" data-matchday>
        {x.live_state === 'full_time' || (x.live_state !== 'not_started' && x.goals_for !== null) ? (
          <p className="font-display text-2xl font-black tabular-nums" dir="ltr" data-result>{x.goals_for ?? 0}–{x.goals_against ?? 0}
            {x.live_state !== 'full_time' ? <span className="ms-2 rounded-full bg-danger px-2 py-0.5 align-middle text-xs font-bold text-white">{tmatch('liveBadge')}</span> : null}</p>
        ) : null}
        {x.squad_published ? (
          <div className="grid gap-2 rounded-card bg-surface p-3 text-sm" data-my-role={mine?.status ?? 'not_selected'}>
            <p className="font-semibold">{tmatch(`myRole_${mine?.status ?? 'not_selected'}`)}{mine?.captain ? ` · ${tmatch('youCaptain')}` : ''}</p>
            {x.tactic_style ? <p>{tmatch(`style_${x.tactic_style}`)}{x.formation ? <span className="ms-1 text-muted" dir="ltr">({x.formation})</span> : null}</p> : null}
            {x.game_plan ? <p className="whitespace-pre-line text-muted">{x.game_plan}</p> : null}
            {lineup ? (
              <details open={open} className="group" data-lineup-details>
                <summary className="cursor-pointer font-semibold text-pitch">{tmatch('seeLineup')}</summary>
                <div className="mt-2">{lineup}</div>
              </details>
            ) : null}
          </div>
        ) : upcoming ? (
          <div className="flex items-center gap-3 rounded-card border-2 border-dashed border-line p-3 text-sm text-muted" data-lineup-placeholder>
            <svg viewBox="0 0 34 50" className="h-12 w-8 shrink-0" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="1" y="1" width="32" height="48" rx="3" /><path d="M1 25h32" /><circle cx="17" cy="25" r="5" /><path d="M10 1v7h14V1M10 49v-7h14v7" /></svg>
            <p><span className="block font-semibold text-fg">{tmatch('lineupPendingTitle')}</span>{tmatch('lineupPendingText')}</p>
          </div>
        ) : null}
        {steps.length && !CANCELLED.has(e.status) ? (
          <ol className="flex flex-wrap gap-2 text-sm" aria-label={tmatch('protocolTitle')} data-player-protocol>
            {steps.map(([k, at]) => <li key={k} className="rounded-full bg-surface px-3 py-1"><span className="text-muted">{tmatch(`step_${k}`)}</span> <b dir="ltr">{hm.format(new Date(at!))}</b>{k === 'meet' && x.meeting_point ? <> · <bdi>{x.meeting_point}</bdi></> : null}</li>)}
            <li className="rounded-full bg-fg px-3 py-1 text-raised"><span>{tmatch('step_kickoff')}</span> <b dir="ltr">{hm.format(new Date(e.starts_at))}</b></li>
          </ol>
        ) : null}
      </div>
    );
  };
  const Tasks = ({ e, anchor }: { e: Event; anchor?: boolean }) => {
    const list = tasksOf.get(e.id);
    if (!list?.length || CANCELLED.has(e.status)) return null;
    const canAct = e.starts_at > nowIso && !!me;
    const hidden = <><input type="hidden" name="back" value={`/me?m=${wanted}`} />{anchor ? <input type="hidden" name="anchor" value={`ev-${e.id}`} /> : null}</>;
    return (
      <div className="mt-1 grid gap-2" data-player-tasks>
        <p className="text-xs font-bold uppercase tracking-widest text-muted">{tt(e.event_type === 'practice' ? 'trainingTitle' : 'gameTitle')}</p>
        <ul className="grid gap-2 sm:grid-cols-2">
          {list.map((k) => {
            const type = taskType.get(k.task_type_id), mine = !!me && k.player_id === me.id;
            return (
              <li key={k.id} className={`flex items-center gap-3 rounded-card p-2.5 ${mine ? 'bg-gold text-ink-950' : k.player_id ? 'bg-surface' : 'border-2 border-dashed border-accent/60'}`} data-task={taskName(tt, type)} data-task-state={mine ? 'mine' : k.player_id ? 'taken' : 'open'}>
                <span className={`grid size-10 shrink-0 place-items-center rounded-full ${mine ? 'bg-ink-950 text-gold' : 'bg-accent text-on-accent'}`}><TaskIcon name={type?.icon ?? 'star'} className="size-[22px]" /></span>
                <span className="grid min-w-0 flex-1 leading-tight">
                  <span className="truncate text-sm font-bold">{taskName(tt, type)}</span>
                  <span className={`truncate text-xs ${mine ? 'font-semibold' : 'text-muted'}`}>{mine ? tt('you') : k.player_id ? <bdi>{doerName.get(k.player_id) ?? tt('teammate')}</bdi> : tt('openLabel')}</span>
                </span>
                {canAct && !hold && !k.player_id ? (
                  <form action={claimTask}>{hidden}<input type="hidden" name="task_id" value={k.id} />
                    <button className="min-h-9 whitespace-nowrap rounded-full bg-accent px-3 text-sm font-bold text-on-accent hover:brightness-110" data-claim>{tt('claim')}</button></form>
                ) : canAct && mine ? (
                  <form action={releaseTask}>{hidden}<input type="hidden" name="task_id" value={k.id} />
                    <button className="min-h-9 whitespace-nowrap rounded-full border-2 border-ink-950 px-3 text-sm font-bold" data-release>{tt('release')}</button></form>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
    );
  };
  const Item = ({ e, anchor }: { e: Event; anchor?: boolean }) => {
    const off = CANCELLED.has(e.status);
    const r = reply.get(e.id);
    return (
      <li id={anchor ? `ev-${e.id}` : undefined} data-event={e.event_type} data-status={e.status} data-event-id={e.id} className={`grid gap-1 rounded-card border border-line bg-raised p-4 ${off ? 'opacity-70' : ''}`}>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${TYPE_STYLE[e.event_type]}`}>{e.event_type === 'event' ? tev(`kind_${e.kind ?? 'other'}` as 'kind_other') : t(`ev_${e.event_type}`)}</span>
          <span className="font-semibold" dir="ltr">{hm.format(new Date(e.starts_at))}–{hm.format(new Date(e.ends_at))}</span>
          {off ? <span className="rounded-full bg-danger/10 px-2 py-0.5 text-xs font-bold text-danger">{t(`ev_${e.status}` as 'ev_cancelled')}</span> : null}
        </div>
        <p className={`font-display text-lg font-extrabold ${off ? 'line-through' : ''}`}><bdi>{title(e)}</bdi>{e.division ? <span className="ms-2 text-sm font-normal text-muted">{e.division}</span> : null}</p>
        <div className="text-sm text-muted"><Where e={e} />{manyTeams || !e.team_season_id ? <> · {e.team_season_id ? teamName.get(e.team_season_id) : tev('wholeClub')}</> : null}</div>
        {(e.event_type === 'practice' || e.event_type === 'event') && e.meet_at && !off ? (
          <p className="text-sm" data-meeting><span className="rounded-full bg-surface px-3 py-1"><span className="text-muted">{tev('meeting')}</span> <b dir="ltr">{hm.format(new Date(e.meet_at))}</b>{e.meeting_point ? <> · <bdi>{e.meeting_point}</bdi></> : null}</span></p>
        ) : null}
        {e.event_type === 'event' && e.description ? <p className="whitespace-pre-line text-sm text-muted">{e.description}</p> : null}
        {e.event_type === 'game' || e.event_type === 'friendly' ? <MatchDay e={e} open={!anchor} /> : null}
        <Tasks e={e} anchor={anchor} />
        {r ? <ReplyBox e={e} r={r} /> : null}
        {!off && e.starts_at > nowIso ? <Who e={e} /> : null}
      </li>
    );
  };

  // ===== Who's coming: the teammates who are in (avatars), then every name by answer; those still to reply as a number =====
  const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
  const Who = ({ e, dark = false }: { e: Event; dark?: boolean }) => {
    const mates = who.get(e.id);
    if (!mates?.length) return null;
    const by = (a: Mate['availability']) => mates.filter((m) => m.availability === a);
    const yes = by('yes'), maybe = by('maybe'), no = by('no'), waiting = by('pending').length;
    const name = (m: Mate) => (m.is_me ? t('whoYou') : m.display_name);
    const ring = dark ? 'ring-ink-950' : 'ring-raised';
    const group = (list: Mate[], label: string, tone: string) => list.length ? (
      <div>
        <p className={`text-xs font-black uppercase tracking-widest ${tone}`}>{label} · {list.length}</p>
        <ul className="mt-1 flex flex-wrap gap-1.5">{list.map((m) => (
          <li key={m.display_name} className={`rounded-full px-2.5 py-1 text-sm font-semibold ${m.is_me ? 'bg-gold text-ink-950' : dark ? 'bg-white/10' : 'bg-surface'}`}><bdi>{name(m)}</bdi></li>
        ))}</ul>
      </div>
    ) : null;
    return (
      <details className={`group mt-3 rounded-2xl ${dark ? 'bg-white/[.07]' : 'bg-surface/70'} p-3`} data-who={`${yes.length}/${no.length}/${maybe.length}/${waiting}`}>
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-2 [&::-webkit-details-marker]:hidden">
          <span className="flex shrink-0 -space-x-2 rtl:space-x-reverse" aria-hidden>
            {yes.slice(0, 5).map((m) => <span key={m.display_name} className={`grid size-8 place-items-center rounded-full text-[11px] font-black ring-2 ${ring} ${m.is_me ? 'bg-gold text-ink-950' : 'bg-accent text-on-accent'}`}>{initials(m.display_name)}</span>)}
            {yes.length > 5 ? <span dir="ltr" className={`grid size-8 place-items-center rounded-full text-[11px] font-black ring-2 ${ring} ${dark ? 'bg-white text-ink-950' : 'bg-fg text-raised'}`}>+{yes.length - 5}</span> : null}
            {yes.length === 0 ? <span className={`grid size-8 place-items-center rounded-full ring-2 ${ring} ${dark ? 'bg-white/15' : 'bg-line'}`}>?</span> : null}
          </span>
          <span className="grid min-w-[7.5rem] flex-1 leading-tight">
            <span className="text-sm font-extrabold">{t('whoTitle')}</span>
            <span className={`truncate text-xs ${dark ? 'text-white/70' : 'text-muted'}`}>{t('countIn', { count: yes.length })} · {t('countOut', { count: no.length })}{maybe.length ? <> · {t('countMaybe', { count: maybe.length })}</> : null} · {t('countWaiting', { count: waiting })}</span>
          </span>
          <span className={`ms-auto shrink-0 text-xs font-bold underline underline-offset-2 group-open:hidden ${dark ? 'text-accent' : 'text-pitch'}`}>{t('whoSee')}</span>
          <span className={`ms-auto hidden shrink-0 text-xs font-bold underline underline-offset-2 group-open:inline ${dark ? 'text-accent' : 'text-pitch'}`}>{t('whoHide')}</span>
        </summary>
        <div className="mt-3 grid gap-3">
          {group(yes, t('whoIn'), dark ? 'text-accent' : 'text-pitch')}
          {group(maybe, t('whoMaybe'), dark ? 'text-gold' : 'text-fg')}
          {group(no, t('whoOut'), dark ? 'text-white/70' : 'text-danger')}
          {waiting ? <p className={`text-sm ${dark ? 'text-white/70' : 'text-muted'}`} data-who-waiting>{t('whoWaiting', { count: waiting })}</p> : null}
        </div>
      </details>
    );
  };

  // ===== Alternative A: the next event as a black card, answered in one tap =====
  const daysTo = (iso: string) => Math.round((Date.parse(`${dayKey(iso)}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86400000);
  const NextUp = ({ e }: { e: Event }) => {
    const r = reply.get(e.id);
    const c = counts.get(e.id);
    const closesAt = e.reply_by && e.reply_by < e.starts_at ? e.reply_by : e.starts_at;
    const open = e.status === 'scheduled' && closesAt > nowIso;
    const d = daysTo(e.starts_at);
    const p = e.location_id ? place.get(e.location_id) : null;
    const link = p ? mapsLinkFor(p) : null;
    const kindLabel = e.event_type === 'event' ? tev(`kind_${e.kind ?? 'other'}` as 'kind_other') : t(`ev_${e.event_type}`);
    return (
      <section aria-labelledby="next-h" className="grid gap-3" data-next>
        <div className="relative overflow-hidden rounded-[26px] bg-ink-950 p-5 text-white shadow-lg" data-next-card>
          <div aria-hidden className="pointer-events-none absolute -end-10 -top-10 size-44 rounded-full bg-[radial-gradient(circle,rgba(61,175,44,.55),transparent_70%)]" />
          <div className="relative flex flex-wrap items-center justify-between gap-2">
            <h2 id="next-h" className="rounded-full bg-gold px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-ink-950">{kindLabel} · {d <= 0 ? t('today') : d === 1 ? t('tomorrow') : t('inDays', { count: d })}</h2>
            {e.reply_by && open ? <span className="text-xs text-white/70">{t('replyBy', { when: dayTime.format(new Date(e.reply_by)) })}</span> : null}
          </div>
          <p className="relative mt-3 font-display text-[26px] font-black leading-tight"><bdi>{title(e)}</bdi></p>
          <p className="relative mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-white/80">
            <span dir="ltr">{dayTime.format(new Date(e.starts_at))}</span>
            {p ? (link ? <a href={link} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2" data-maps-link><bdi>{p.name}</bdi></a> : <bdi>{p.name}</bdi>) : null}
          </p>
          {r ? (
            <div className="relative mt-4">
              {open ? <NextReply eventId={e.id} kind={e.event_type} availability={r.availability} hold={hold}
                labels={{ yes: t('imIn'), maybe: tav('maybe'), no: t('cantCome'), group: `${t('yourReply')}: ${title(e)}`, saved: t('replySaved'), error: t('r_error') }} />
                : <p className="text-sm font-semibold">{t('repliesClosed')}{r.availability !== 'pending' ? <> · {t('yourReply')}: {tav(r.availability)}</> : null}</p>}
            </div>
          ) : null}
          {who.get(e.id)?.length ? <div className="relative"><Who e={e} dark /></div> : c ? <p className="relative mt-3 text-sm" data-reply-counts><b>{t('countIn', { count: c.yes })}</b> · {t('countOut', { count: c.no })}{c.maybe ? <> · {t('countMaybe', { count: c.maybe })}</> : null} · {t('countWaiting', { count: c.pending })}</p> : null}
        </div>
        {/* the match-day details and tasks of the next event, as before */}
        {(e.event_type === 'game' || e.event_type === 'friendly') && info.get(e.id) || tasksOf.get(e.id)?.length ? (
          <div className="grid gap-2 rounded-card border border-line bg-raised p-4">
            {e.event_type === 'game' || e.event_type === 'friendly' ? <MatchDay e={e} open /> : null}
            <Tasks e={e} />
          </div>
        ) : null}
      </section>
    );
  };
  // this week: seven days from today, a dot under each day with a training (green), game (black) or event
  const WeekStrip = () => {
    const days = Array.from({ length: 7 }, (_, i) => new Date(Date.parse(`${today}T12:00:00Z`) + i * 86400000).toISOString().slice(0, 10));
    const wd = new Intl.DateTimeFormat(tag, { weekday: 'short', timeZone: 'UTC' }), dn = new Intl.DateTimeFormat(tag, { day: 'numeric', timeZone: 'UTC' });
    const on = (k: string) => [...events, ...upcoming].filter((e, i, a) => a.findIndex((x) => x.id === e.id) === i && dayKey(e.starts_at) === k && !CANCELLED.has(e.status));
    return (
      <ol className="grid grid-cols-7 gap-1" aria-label={t('thisWeek')} data-week-strip>
        {days.map((k) => {
          const list = on(k), isNext = next && dayKey(next.starts_at) === k;
          return (
            <li key={k} className={`grid justify-items-center gap-0.5 rounded-2xl py-2 ${isNext ? 'bg-ink-950 text-white' : ''}`}>
              <span className={`text-xs font-bold ${isNext ? '' : 'text-muted'}`}>{wd.format(new Date(`${k}T12:00:00Z`))}</span>
              <span className="font-display text-lg font-black leading-none">{dn.format(new Date(`${k}T12:00:00Z`))}</span>
              <span className="flex h-1.5 gap-0.5">{list.slice(0, 3).map((e) => <span key={e.id} className={`size-1.5 rounded-full ${e.event_type === 'practice' ? 'bg-accent' : isNext ? 'bg-white' : 'bg-ink-950'}`} />)}</span>
            </li>
          );
        })}
      </ol>
    );
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      {hold ? (
        <section aria-labelledby="hold-h" className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-gold p-4 text-black" data-fee-hold>
          <div className="min-w-0 flex-1 basis-64"><h2 id="hold-h" className="font-display text-lg font-extrabold">{t('holdTitle')}</h2><p className="text-sm">{t('holdText')}</p></div>
          <Link href="/me/membership" className="inline-flex min-h-11 items-center rounded-full bg-black px-5 font-display font-bold text-white hover:opacity-90">{t('holdPay')}</Link>
        </section>
      ) : null}
      <BirthdayCards />
      <EditWebsite />
      <div className="empty:hidden"><ResultBanner ns="tasks" result={sp.result} /></div>
      {next ? <NextUp e={next} /> : null}
      {monthQuiz && !monthQuiz.passed ? <MonthQuizCard quiz={monthQuiz} /> : null}
      {next ? <WeekStrip /> : null}
      {coming.length ? (
        <section aria-labelledby="coming-h" className="grid gap-2" data-coming>
          <h2 id="coming-h" className="font-display text-lg font-extrabold">{t('comingUp')}</h2>
          <ul className="grid gap-2">
            {coming.map((e) => {
              const r = reply.get(e.id);
              const kindIcon = e.event_type === 'practice' ? 'bg-accent/15 text-pitch' : e.event_type === 'event' ? 'bg-surface text-fg' : 'bg-ink-950 text-white';
              return (
                <li key={e.id}>
                  <a href={`/me?m=${dayKey(e.starts_at).slice(0, 7)}#ev-${e.id}`} className="flex items-center gap-3 rounded-card border border-line bg-raised p-3 hover:border-accent" data-coming-event={e.id}>
                    <span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${kindIcon}`} aria-hidden>
                      <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{e.event_type === 'practice' ? <><circle cx="9" cy="14" r="5" /><path d="M13 11h8v3h-5M9 14h.01" /></> : e.event_type === 'event' ? <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></> : <><circle cx="12" cy="12" r="9" /><path d="m12 7.5 3.6 2.6-1.4 4.2H9.8l-1.4-4.2z" /></>}</svg>
                    </span>
                    <span className="grid min-w-0 flex-1 leading-tight">
                      <span className="truncate font-bold"><bdi>{title(e)}</bdi></span>
                      <span className="truncate text-sm text-muted">{dayTime.format(new Date(e.starts_at))}</span>
                    </span>
                    {r && r.availability !== 'pending' ? <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${REPLY_STYLE[r.availability]}`}>{tav(r.availability)}</span>
                      : r ? <span className="shrink-0 rounded-full bg-gold px-2.5 py-1 text-xs font-bold text-ink-950" data-needs-reply>{t('replyNow')}</span> : null}
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {openEvents.length ? (
        <section aria-labelledby="signup-h" className="grid gap-3" data-open-signups>
          <h2 id="signup-h" className="font-display text-xl font-extrabold">{tev('signupForMembers')}</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {openEvents.map((e) => (
              <li key={e.id} className="grid gap-3 rounded-card border border-line bg-raised p-4" data-open-event={e.id}>
                <div className="min-w-0">
                  <span className="rounded-full bg-gold px-2.5 py-0.5 text-[11px] font-bold text-ink-950">{tev(`kind_${e.kind}` as 'kind_other')}</span>
                  <h3 className="mt-1.5 font-display text-lg font-extrabold leading-snug"><bdi>{e.title}</bdi></h3>
                  <p className="text-sm text-muted">{dayTime.format(new Date(e.starts_at))}{e.locations?.name ? <> · <bdi>{e.locations.name}</bdi></> : null}</p>
                  {e.signup_closes_at ? <p className="text-xs text-muted">{tev('signupCloses', { when: dayTime.format(new Date(e.signup_closes_at)) })}</p> : null}
                </div>
                <EventSignup event={e.id} initial={myAnswers.get(e.id) ?? null} hold={hold} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* a football quiz after signing in; brought forward when nothing is on today (migration 0049) */}
      <a href="/me/quiz" className={`group flex items-center gap-4 rounded-card border-2 p-4 transition hover:border-accent ${events.some((x) => dayKey(x.starts_at) === dayKey(nowIso) && !CANCELLED.has(x.status)) ? 'border-line bg-raised' : 'border-accent bg-accent/10'}`} data-quiz-card>
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-fg" aria-hidden="true"><svg viewBox="0 0 24 24" className="size-8" aria-hidden="true"><Ball x={12} y={12} r={11} /></svg></span>
        <span className="grid min-w-0 flex-1">
          <span className="font-display text-lg font-extrabold">{tq('cardTitle')}</span>
          <span className="text-sm text-muted">{tq('cardLead')}</span>
        </span>
        <span className="shrink-0 rounded-full bg-accent px-4 py-2 font-display text-sm font-bold text-on-accent group-hover:brightness-110">{tq('play')}</span>
      </a>

      <section aria-labelledby="month-h" className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="month-h" className="font-display text-xl font-extrabold capitalize">{monthLabel}</h2>
          <nav className="flex gap-2" aria-label={t('monthNav')}>
            <Link href={`/me?m=${prevMonth}`} className="inline-flex min-h-11 items-center rounded-full border border-line bg-raised px-4 font-semibold hover:border-accent" aria-label={t('prevMonth')}><span aria-hidden className="rtl-flip inline-block">←</span></Link>
            {wanted !== today.slice(0, 7) ? <Link href="/me" className="inline-flex min-h-11 items-center rounded-full border border-line bg-raised px-4 font-semibold hover:border-accent">{t('thisMonth')}</Link> : null}
            <Link href={`/me?m=${nextMonth}`} className="inline-flex min-h-11 items-center rounded-full border border-line bg-raised px-4 font-semibold hover:border-accent" aria-label={t('nextMonth')}><span aria-hidden className="rtl-flip inline-block">→</span></Link>
          </nav>
        </div>
        {events.length === 0 ? <p className="rounded-card border border-line bg-raised p-6 text-muted">{t('noEvents')}</p> : (
          <ol className="grid gap-4">
            {[...byDay.entries()].map(([key, list]) => (
              <li key={key} data-day={key}>
                <h3 className={`mb-2 text-sm font-bold ${key === today ? 'text-pitch' : 'text-muted'}`}>
                  {dayLabel.format(new Date(list[0]!.starts_at))}{key === today ? ` · ${t('today')}` : ''}
                </h3>
                <ul className="grid gap-2">{list.map((e) => <Item key={e.id} e={e} anchor />)}</ul>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
