import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { LOCALE_LABELS, TIME_ZONE, isLocale } from '@afrofoot/i18n';
import { setEventStatus } from '@/app/actions/events';
import { CancelConfirm } from '@/components/events/CancelConfirm';
import { EventForm } from '@/components/events/EventParts';
import { PinIcon } from '@/components/events/LocationPicker';
import type { ReplyRow } from '@/components/events/Replies';
import { ResultBanner } from '@/components/ResultBanner';
import { RemindButton, RepliesSheet, ReplyBar } from '@/components/staff/RepliesSheet';
import { MyAnswer } from '@/components/staff/MyAnswer';
import { requireMember } from '@/lib/auth';
import { staffAnswers, type StaffAnswer } from '@/lib/coachReplies';
import { inScope, type Scope } from '@/lib/staff';
import { mapsLinkFor } from '@/lib/locations';
import { loadOpponents } from '@/lib/opponents';
import { getSupabase } from '@/lib/supabase/server';

type Place = { name: string; address: string | null; city: string | null; maps_url: string | null };
type Group = 'training' | 'game' | 'event';
const FILTERS = ['week', 'training', 'game', 'event', 'cancelled'] as const;
type Filter = (typeof FILTERS)[number];
/** One line of the upcoming list: a training, a game (league or friendly) or another club / team event. */
interface Row {
  id: string; kind: string; group: Group; title: string; at: string; status: string; team: string | null; place: Place | null;
  extra: string | null; public: boolean | null; meetAt: string | null; meetingPoint: string | null; description: string | null;
  href: string | null; canChange: boolean; replies: ReplyRow[] | null;
  /** trainings and games: may this person answer for players and add attendees (admins; the team's coaches) */
  canAnswer: boolean; guests: Guest[];
  /** club events open for sign-up (0099): places taken and the limit */
  signup?: { taken: number; limit: number | null } | null; editHref?: string | null;
}
type Guest = { id: string; name: string; tryout: string | null; enrolment: string | null };
type Candidate = { key: string; name: string; group: 'player' | 'applicant' | 'staff' };
const KIND_CHIP: Record<string, string> = { training: 'bg-accent/15 text-pitch', game: 'bg-gold text-ink-950', friendly: 'border border-fg/25' };
const STRIPE: Record<Group, string> = { training: 'bg-accent', game: 'bg-gold', event: 'bg-ink-950/70' };
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

/**
 * Teams & events → Events (migration 0034), for admins (/admin/events) and coaches (/coach/events), in the Members page's
 * layout: tiles and filters on top, then every upcoming training, game and event in one list by date (today, tomorrow,
 * the next 7 days, later) with the players' replies and a ⋯ menu, then "Add an event" and the saved places.
 * Admins see every team and the whole club; a coach the whole club and the teams they coach.
 */
export async function EventsView({ sp, scope }: { sp: Record<string, string | string[] | undefined>; scope: Scope }) {
  const coach = scope.area === 'coach';
  const me = await requireMember();
  const [t, tm, tc, rawLocale, supabase] = await Promise.all([getTranslations('events'), getTranslations('match'), getTranslations('coach'), getLocale(), getSupabase()]);
  const tag = isLocale(rawLocale) ? LOCALE_LABELS[rawLocale].intl : 'en-GB';
  const hm = new Intl.DateTimeFormat(tag, { hour: '2-digit', minute: '2-digit', timeZone: TIME_ZONE });
  const wd = new Intl.DateTimeFormat(tag, { weekday: 'short', timeZone: TIME_ZONE });
  const dd = new Intl.DateTimeFormat(tag, { day: 'numeric', timeZone: TIME_ZONE });
  const mon = new Intl.DateTimeFormat(tag, { month: 'short', timeZone: TIME_ZONE });
  const dayKey = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: TIME_ZONE });
  const nowIso = new Date().toISOString();
  const places = 'locations(name, address, city, maps_url)';
  const [{ data: events }, { data: teamRows }, { data: saved }, { data: sessions }, { data: games }] = supabase ? await Promise.all([
    supabase.from('club_events').select(`id, kind, title, starts_at, ends_at, meet_at, meeting_point, status, public, team_season_id, description, signup_open, signup_limit, ${places}`)
      .gte('ends_at', new Date(Date.now() - 86400000).toISOString()).order('starts_at').limit(60),
    supabase.from('team_seasons').select('id, teams!inner(name), seasons!inner(is_current)').eq('seasons.is_current', true),
    supabase.from('locations').select('id, name, address, city, maps_url').eq('active', true).order('name'),
    supabase.from('training_sessions').select(`id, title, starts_at, status, team_season_id, ${places}`).gte('starts_at', nowIso).order('starts_at').limit(40),
    supabase.from('matches').select(`id, opponent, event_type, division, home_away, kickoff_at, status, team_season_id, ${places}`).gte('kickoff_at', nowIso).order('kickoff_at').limit(40),
  ]) : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }, { data: [] }];
  // a coach: whole-club events and the teams they coach (RLS gives the same; this keeps other teams' rows out)
  const mine = <T extends { team_season_id: string | null }>(rows: unknown) => ((rows ?? []) as T[]).filter((r) => !coach || r.team_season_id === null || inScope(scope, r.team_season_id));
  const teamHref = (id: string | null) => (id && !coach ? `/admin/teams/${id}` : null);
  type Sport = { id: string; status: string; team_season_id: string; locations: Place | null };
  const base = { public: null, meetAt: null, meetingPoint: null, description: null, canChange: false, replies: [] as ReplyRow[], guests: [] as Guest[] };
  const all: Row[] = [
    ...mine<Sport & { title: string; starts_at: string }>(sessions).map((x): Row => ({ ...base, id: x.id, kind: 'training', group: 'training', title: x.title, at: x.starts_at,
      status: x.status, team: x.team_season_id, place: x.locations, extra: null, href: coach ? `/coach/sessions/${x.id}` : teamHref(x.team_season_id), canAnswer: !coach || inScope(scope, x.team_season_id),
      editHref: !coach || inScope(scope, x.team_season_id) ? `/${scope.area}/events/${x.id}?type=training` : null })),
    ...mine<Sport & { opponent: string; event_type: 'game' | 'friendly'; division: string | null; home_away: string; kickoff_at: string }>(games).map((x): Row => ({ ...base, id: x.id,
      kind: x.event_type, group: 'game', title: tc('vsOpponent', { opponent: x.opponent }), at: x.kickoff_at, status: x.status, team: x.team_season_id, place: x.locations,
      extra: [x.division, tm(x.home_away === 'away' ? 'away' : 'home')].filter(Boolean).join(' · '), href: coach ? `/coach/matches/${x.id}` : teamHref(x.team_season_id), canAnswer: !coach || inScope(scope, x.team_season_id),
      editHref: !coach || inScope(scope, x.team_season_id) ? `/${scope.area}/events/${x.id}?type=game` : null })),
    ...mine<{ id: string; kind: string; title: string; starts_at: string; meet_at: string | null; meeting_point: string | null; status: string; public: boolean; team_season_id: string | null; description: string | null; signup_open?: boolean; signup_limit?: number | null; locations: Place | null }>(events)
      .map((e): Row => ({ signup: e.signup_open ? { taken: 0, limit: e.signup_limit ?? null } : null, editHref: !coach || inScope(scope, e.team_season_id) ? `/${scope.area}/events/${e.id}` : null, id: e.id, kind: e.kind, group: 'event', title: e.title, at: e.starts_at, status: e.status, team: e.team_season_id, place: e.locations, extra: null,
        public: e.public, meetAt: e.meet_at, meetingPoint: e.meeting_point, description: e.description, href: teamHref(e.team_season_id),
        canChange: !coach || inScope(scope, e.team_season_id), replies: null, canAnswer: false, guests: [] })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  // the players' replies to the listed trainings and games, with names (admin_all on both tables and on players)
  const trainingIds = all.filter((x) => x.group === 'training').map((x) => x.id), gameIds = all.filter((x) => x.group === 'game').map((x) => x.id);
  type Reply = { player_id: string; availability: string; note: string | null; session_id?: string; match_id?: string; players: { first_name: string; last_name: string } | null };
  const [{ data: sessionReplies }, { data: gameReplies }] = supabase ? await Promise.all([
    trainingIds.length ? supabase.from('session_attendance').select('session_id, player_id, availability, note, players(first_name, last_name)').in('session_id', trainingIds) : Promise.resolve({ data: [] }),
    gameIds.length ? supabase.from('match_availability').select('match_id, player_id, availability, note, players(first_name, last_name)').in('match_id', gameIds) : Promise.resolve({ data: [] }),
  ]) : [{ data: [] }, { data: [] }];
  const replyMap = new Map<string, ReplyRow[]>();
  for (const r of [...((sessionReplies ?? []) as unknown as Reply[]), ...((gameReplies ?? []) as unknown as Reply[])]) {
    const key = r.session_id ?? r.match_id ?? '';
    replyMap.set(key, [...(replyMap.get(key) ?? []), { player_id: r.player_id, name: r.players ? `${r.players.first_name} ${r.players.last_name}` : '–', availability: r.availability, note: r.note }]);
  }
  for (const x of all) if (x.group !== 'event') x.replies = replyMap.get(x.id) ?? [];
  // places taken on events open for sign-up: answers "I'm in" and tryout applications not declined (RLS: admins, the team's coaches)
  const openIds = all.filter((x) => x.signup).map((x) => x.id);
  if (supabase && openIds.length) {
    const [{ data: su }, { data: ap }] = await Promise.all([
      supabase.from('event_signups').select('event_id').eq('answer', 'yes').in('event_id', openIds).then((r) => (r.error ? { data: [] } : r)),
      supabase.from('tryout_requests').select('event_id').in('event_id', openIds).not('status', 'in', '(declined,archived)').then((r) => (r.error ? { data: [] } : r)),
    ]);
    for (const row of [...((su ?? []) as { event_id: string }[]), ...((ap ?? []) as { event_id: string }[])]) { const ev = all.find((x) => x.id === row.event_id); if (ev?.signup) ev.signup.taken++; }
  }
  // guests (migration 0077) and who can be added by hand (club players, try-out and join applicants), for staff who may
  const answerable = all.some((x) => x.canAnswer && x.group !== 'event');
  const [{ data: guestRows }, { data: playerRows }, { data: applicantRows }] = supabase && answerable ? await Promise.all([
    supabase.from('event_guests').select('id, session_id, match_id, name, tryout_id, enrolment_id').or(`session_id.in.(${trainingIds.join(',') || '00000000-0000-0000-0000-000000000000'}),match_id.in.(${gameIds.join(',') || '00000000-0000-0000-0000-000000000000'})`).then((r) => (r.error ? { data: [] } : r)),
    supabase.from('players').select('id, first_name, last_name').order('last_name').limit(500),
    supabase.rpc('coach_requests', { p_all: false }).then((r) => (r.error ? { data: [] } : r)),
  ]) : [{ data: [] }, { data: [] }, { data: [] }];
  for (const gr of (guestRows ?? []) as { id: string; session_id: string | null; match_id: string | null; name: string; tryout_id: string | null; enrolment_id: string | null }[]) {
    const ev = all.find((x) => x.id === (gr.session_id ?? gr.match_id));
    if (ev) ev.guests.push({ id: gr.id, name: gr.name, tryout: gr.tryout_id, enrolment: gr.enrolment_id });
  }
  // coaches' and staff's own answers (0072), and for admins who of them can be added (player-coaches are among the players)
  const [staff, { data: staffRows }] = supabase ? await Promise.all([
    staffAnswers(supabase, all.map((x) => x.id)),
    coach ? Promise.resolve({ data: [] }) : supabase.from('profiles').select('id, first_name, last_name').in('role', ['coach', 'club_admin', 'super_admin']).eq('status', 'active').order('last_name'),
  ]) : [new Map<string, StaffAnswer[]>(), { data: [] }];
  const candidates: Candidate[] = [
    ...((staffRows ?? []) as { id: string; first_name: string | null; last_name: string | null }[]).map((p) => ({ key: `s:${p.id}`, name: `${p.first_name ?? ''} ${p.last_name ?? ''}`.trim(), group: 'staff' as const })).filter((c) => c.name),
    ...((playerRows ?? []) as { id: string; first_name: string; last_name: string }[]).map((p) => ({ key: `p:${p.id}`, name: `${p.first_name} ${p.last_name}`.trim(), group: 'player' as const })),
    ...((applicantRows ?? []) as { kind: string; id: string; first_name: string; last_name: string }[]).filter((r) => r.kind === 'tryout' || r.kind === 'enrolment')
      .map((r) => ({ key: `${r.kind}:${r.id}`, name: `${r.first_name} ${r.last_name}`.trim(), group: 'applicant' as const })),
  ];

  const teams = coach ? scope.teams.map((x) => ({ id: x.id, name: x.name })) : ((teamRows ?? []) as unknown as { id: string; teams: { name: string } }[]).map((x) => ({ id: x.id, name: x.teams.name }));
  const teamName = new Map(teams.map((x) => [x.id, x.name]));
  const back = `/${scope.area}/events`;

  // filters (?f=, ?team=) and the tiles' numbers (cancelled ones are not counted)
  const f = (FILTERS as readonly string[]).includes(one(sp.f)) ? (one(sp.f) as Filter) : '';
  const team = one(sp.team) === 'club' || teamName.has(one(sp.team)) ? one(sp.team) : '';
  const weekEnd = new Date(Date.now() + 7 * 86400000).toISOString();
  const byTeam = all.filter((x) => !team || (team === 'club' ? x.team === null : x.team === team));
  const live = byTeam.filter((x) => x.status !== 'cancelled');
  const count = (k: Filter) => k === 'cancelled' ? byTeam.length - live.length : k === 'week' ? live.filter((x) => x.at < weekEnd).length : live.filter((x) => x.group === k).length;
  const rows = byTeam.filter((x) => !f ? true : f === 'cancelled' ? x.status === 'cancelled' : x.status !== 'cancelled' && (f === 'week' ? x.at < weekEnd : x.group === f));
  const params = (p: { f?: string; team?: string }) => {
    const q = new URLSearchParams();
    const nf = 'f' in p ? p.f : f, nt = 'team' in p ? p.team : team;
    if (nf) q.set('f', nf); if (nt) q.set('team', nt);
    const s = q.toString(); return s ? `${back}?${s}` : back;
  };

  // groups by Helsinki day: today, tomorrow, the next 7 days, later
  const today = dayKey.format(new Date()), tomorrow = dayKey.format(new Date(Date.now() + 86400000));
  const bucket = (x: Row) => { const d = dayKey.format(new Date(x.at)); return d <= today ? 'today' : d === tomorrow ? 'tomorrow' : x.at < weekEnd ? 'week' : 'later'; };
  const groups = (['today', 'tomorrow', 'week', 'later'] as const).map((g) => ({ g, list: rows.filter((x) => bucket(x) === g) })).filter((x) => x.list.length);
  const addOpen = one(sp.add) === '1' || all.length === 0;

  const pill = (key: Filter | '', label: string) => (
    <Link href={params({ f: key })} aria-current={f === key ? 'true' : undefined} data-filter={key || 'all'}
      className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-bold ${f === key ? 'border-fg bg-fg text-white' : 'border-line bg-raised hover:border-accent'}`}>
      {label}<span className={f === key ? 'text-white/70' : 'text-muted'}>{key ? count(key) : byTeam.length}</span>
    </Link>
  );
  const tile = (key: Filter, label: string, gold = false) => (
    <Link href={params({ f: f === key ? '' : key })} data-tile={key}
      className={`grid content-start rounded-card border p-2.5 transition sm:p-4 hover:border-accent ${gold ? 'border-gold bg-gold text-ink-950' : 'border-line bg-raised'} ${f === key ? 'ring-2 ring-accent' : ''}`}>
      <span className="font-display text-2xl font-black leading-none sm:text-3xl">{count(key)}</span>
      <span className={`mt-1 text-[11px] font-semibold leading-tight sm:text-sm ${gold ? '' : 'text-muted'}`}>{label}</span>
    </Link>
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 pb-20 md:pb-0">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-extrabold">{t('adminTitle')}</h1>
          <p className="mt-1 max-w-3xl text-muted">{coach ? t('coachLead') : t('adminLead')}</p>
        </div>
        {coach && teams.length === 0 ? null : (
          <Link href={`${params({})}${params({}).includes('?') ? '&' : '?'}add=1#add`} data-add-event
            className="hidden min-h-11 items-center gap-2 rounded-full bg-accent px-5 font-bold text-on-accent hover:brightness-110 md:inline-flex"><span aria-hidden className="text-xl leading-none">+</span>{t('addEvent')}</Link>
        )}
        {coach && teams.length === 0 ? null : (
          <Link href={`${params({})}${params({}).includes('?') ? '&' : '?'}add=1#add`} data-add-event-fab
            className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] end-4 z-40 inline-flex min-h-14 items-center gap-2 rounded-full bg-accent px-5 font-display text-base font-extrabold text-on-accent shadow-[0_10px_30px_-8px_rgba(0,0,0,.45)] md:hidden"><span aria-hidden className="text-2xl leading-none">+</span>{t('addEvent')}</Link>
        )}
      </header>
      <ResultBanner ns="events" result={sp.result} />

      <div className="grid grid-cols-4 gap-2 sm:gap-3" data-event-tiles>
        {tile('week', t('tileWeek'), true)}
        {tile('training', t('tileTrainings'))}
        {tile('game', t('tileGames'))}
        {tile('event', t('tileEvents'))}
      </div>

      <section id="events" aria-labelledby="ev-h" className="grid gap-3">
        <h2 id="ev-h" className="sr-only">{t('upcoming')}</h2>
        <div className="flex flex-wrap items-center gap-2 rounded-card border border-line bg-raised p-2.5">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('filterBy')}>
            {pill('', t('fAll'))}{pill('training', t('fTrainings'))}{pill('game', t('fGames'))}{pill('event', t('fEvents'))}{pill('cancelled', t('cancelled'))}
          </div>
          {teams.length > 1 || !coach ? (
            <form className="ms-auto flex items-center gap-2" data-team-filter>
              {f ? <input type="hidden" name="f" value={f} /> : null}
              <label className="sr-only" htmlFor="ev-team">{t('team')}</label>
              <select id="ev-team" name="team" defaultValue={team} className="min-h-9 rounded-full border border-line bg-raised px-3 text-sm font-semibold">
                <option value="">{t('allTeams')}</option>
                <option value="club">{t('wholeClub')}</option>
                {teams.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
              <button className="min-h-9 rounded-full border border-fg px-3 text-sm font-bold hover:bg-fg hover:text-raised">{t('show')}</button>
            </form>
          ) : null}
        </div>

        {rows.length === 0 ? <p className="rounded-card border border-line bg-raised p-6 text-center text-muted" data-no-events>{all.length ? t('noMatch') : t('noEvents')}</p> : (
          <div className="grid gap-5" data-event-list>
            {groups.map(({ g, list }) => (
              <section key={g} className="grid gap-2.5" data-day-group={g} aria-labelledby={`grp-${g}`}>
                <h3 id={`grp-${g}`} className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-muted">
                  <span className={g === 'today' ? 'text-pitch' : ''}>{t(`grp_${g}`)}</span><span className="font-semibold">· {list.length}</span><span aria-hidden className="h-px flex-1 bg-line" />
                </h3>
                <div className="grid gap-2.5 xl:grid-cols-2">
                  {list.map((x) => <AgendaCard key={x.id} x={x} t={t} fmt={{ hm, wd, dd, mon }} isToday={dayKey.format(new Date(x.at)) <= today} team={x.team ? teamName.get(x.team) ?? '' : t('wholeClub')} back={params({})} candidates={candidates} me={me.id} staff={staff.get(x.id) ?? []} admin={!coach} />)}
                </div>
              </section>
            ))}
          </div>
        )}
      </section>

      {coach && teams.length === 0 ? null : (
        <details id="add" className="rounded-card border border-line bg-raised p-5 open:p-6" open={addOpen} data-add-form>
          <summary className="flex cursor-pointer list-none items-center gap-2 font-display text-xl font-extrabold [&::-webkit-details-marker]:hidden">
            <span aria-hidden className="grid size-8 place-items-center rounded-full bg-accent text-lg text-on-accent">+</span>{t('addEvent')}</summary>
          <EventForm back={back} places={(saved ?? []).map((p) => ({ id: p.id, name: p.name, city: p.city }))} teams={teams} clubWide={!coach} sport opponents={supabase ? await loadOpponents(supabase) : []} />
        </details>
      )}

      <section className="rounded-card border border-line bg-raised p-6" aria-labelledby="pl-h">
        <h2 id="pl-h" className="font-display text-xl font-extrabold">{t('placesTitle')}</h2>
        <p className="mt-1 text-sm text-muted">{t('placesLead')}</p>
        {(saved ?? []).length === 0 ? <p className="mt-2 text-muted">{t('noPlaces')}</p> : (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3" data-places>
            {(saved ?? []).map((p) => { const link = mapsLinkFor(p); return (
              <li key={p.id} className="flex items-start justify-between gap-2 rounded-control border border-line p-3">
                <span className="min-w-0"><bdi className="block font-semibold">{p.name}</bdi>{p.address || p.city ? <span className="block truncate text-xs text-muted">{[p.address, p.city].filter(Boolean).join(', ')}</span> : null}</span>
                {link ? <a href={link} target="_blank" rel="noopener noreferrer" aria-label={`${t('openMaps')}: ${p.name}`} className="grid size-9 shrink-0 place-items-center rounded-full border border-line text-pitch hover:border-accent"><PinIcon /></a> : null}
              </li>); })}
          </ul>
        )}
      </section>
    </div>
  );
}

type T = Awaited<ReturnType<typeof getTranslations<'events'>>>;

/**
 * One upcoming item as an agenda card: a coloured stripe (training green, game yellow, other events black), the time in
 * large type, what and where, then for trainings and games the replies bar and the buttons Replies (the sheet), Open and
 * Remind; the ⋯ menu keeps the rest (open on the map, cancel or restore).
 */
function AgendaCard({ x, t, fmt, isToday, team, back, candidates, me, staff, admin }: { x: Row; t: T; fmt: Record<'hm' | 'wd' | 'dd' | 'mon', Intl.DateTimeFormat>; isToday: boolean; team: string; back: string; candidates: Candidate[]; me: string; staff: StaffAnswer[]; admin: boolean }) {
  const d = new Date(x.at), off = x.status === 'cancelled', link = x.place ? mapsLinkFor(x.place) : null;
  const chip = KIND_CHIP[x.kind] ?? 'bg-fg/10';
  const sport = x.group !== 'event' && x.replies;
  const r = x.replies ?? [];
  const yes = r.filter((v) => v.availability === 'yes').length + x.guests.length, no = r.filter((v) => v.availability === 'no').length, none = r.length - r.filter((v) => v.availability === 'yes' || v.availability === 'no').length;
  const kind = x.group === 'game' ? 'game' : 'training';
  // admins may answer for any event; a coach for the teams they coach (coach_replies, RLS)
  const canReply = !off && x.at > new Date().toISOString() && (admin || (x.group === 'event' ? x.canChange && !!x.team : x.canAnswer));
  const openLabel = x.group === 'event' || !back.startsWith('/coach') ? t('openTeam') : x.group === 'training' ? t('openTraining') : t('openGame');
  return (
    <article data-event-row={x.group} data-sport-item={x.group === 'event' ? undefined : x.kind} data-club-event={x.group === 'event' ? x.title : undefined} data-status={x.status}
      className={`relative grid gap-3 overflow-hidden has-[[data-row-menu][open]]:z-20 has-[[data-row-menu][open]]:overflow-visible rounded-card border border-line bg-raised p-3.5 ps-5 shadow-sm sm:p-4 sm:ps-6 ${off ? 'opacity-60' : ''}`}>
      <span aria-hidden className={`absolute inset-y-0 start-0 w-1.5 ${off ? 'bg-line' : STRIPE[x.group]}`} />
      <div className="flex items-start gap-3 sm:gap-4">
        <div className="grid w-[4.25rem] shrink-0 content-start leading-none">
          <span className="sr-only">{fmt.wd.format(d)} {fmt.dd.format(d)} {fmt.mon.format(d)} </span>
          <b className="font-display text-[1.6rem] font-black tabular-nums tracking-tight" dir="ltr">{fmt.hm.format(d)}</b>
          <span aria-hidden className={`mt-1.5 text-[11px] font-bold uppercase ${isToday ? 'text-pitch' : 'text-muted'}`}>{fmt.wd.format(d)} {fmt.dd.format(d)} {fmt.mon.format(d)}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-1.5">
            <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold ${chip}`}>{t(`kind_${x.kind}` as 'kind_other')}</span>
            {off ? <span className="rounded-full bg-danger/10 px-2 py-0.5 text-[11px] font-bold text-danger">{t('cancelled')}</span> : null}
            {x.public !== null ? <span className="rounded-full bg-line px-2 py-0.5 text-[11px] font-semibold">{x.public ? t('onWebsite') : t('membersOnly')}</span> : null}
            {x.signup && !off ? <span className="rounded-full bg-gold px-2 py-0.5 text-[11px] font-bold text-ink-950" data-signup-count={x.signup.taken}>{x.signup.limit ? t('signedUpLimit', { n: x.signup.taken, limit: x.signup.limit }) : t('signedUp', { n: x.signup.taken })}</span> : null}
          </p>
          <h4 className={`mt-1 font-display text-lg font-extrabold leading-snug ${off ? 'line-through' : ''}`}>
            {(x.group === 'event' ? x.editHref ?? x.href : x.href ?? x.editHref) ? <Link href={(x.group === 'event' ? x.editHref ?? x.href : x.href ?? x.editHref)!} className="hover:underline"><bdi>{x.title}</bdi></Link> : <bdi>{x.title}</bdi>}
          </h4>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-muted">
            {x.place ? (link ? <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 font-semibold text-pitch hover:underline"><PinIcon /><bdi>{x.place.name}</bdi></a> : <span className="inline-flex items-center gap-0.5"><PinIcon /><bdi>{x.place.name}</bdi></span>) : null}
            <bdi className="font-semibold text-fg">{team}</bdi>
            {x.extra ? <span>{x.extra}</span> : null}
            {x.meetAt ? <span>{t('meeting')} <b dir="ltr">{fmt.hm.format(new Date(x.meetAt))}</b>{x.meetingPoint ? <> <bdi>{x.meetingPoint}</bdi></> : null}</span> : null}
          </p>
          {x.description ? <p className="mt-1 line-clamp-2 whitespace-pre-line text-xs text-muted">{x.description}</p> : null}
        </div>
        {x.href || x.canChange || x.editHref || link ? (
          <details className="relative shrink-0" data-row-menu>
            <summary aria-label={t('moreActions', { title: x.title })}
              className="grid size-10 cursor-pointer list-none place-items-center rounded-full border border-line bg-raised text-lg font-black hover:border-accent [&::-webkit-details-marker]:hidden">⋯</summary>
            <div className="absolute end-0 top-full z-20 mt-2 grid w-56 gap-1 rounded-card border border-line bg-raised p-2 text-start shadow-xl">
              {x.editHref ? <Link href={x.editHref} className="rounded-control px-3 py-2 font-semibold hover:bg-accent/10" data-edit-event>{t('edit')}</Link> : null}
              {x.href ? <Link href={x.href} className="rounded-control px-3 py-2 font-semibold hover:bg-accent/10">{openLabel}</Link> : null}
              {link ? <a href={link} target="_blank" rel="noopener noreferrer" className="rounded-control px-3 py-2 font-semibold hover:bg-accent/10">{t('openMaps')}</a> : null}
              {x.canChange ? (
                <form action={setEventStatus}>
                  <input type="hidden" name="event_id" value={x.id} /><input type="hidden" name="back" value={back} /><input type="hidden" name="status" value={off ? 'scheduled' : 'cancelled'} />
                  {off ? <button className="w-full rounded-control px-3 py-2 text-start font-semibold hover:bg-accent/10" data-event-status>{t('restore')}</button>
                    : <CancelConfirm label={t('cancel')} startsAt={x.at} summaryClass="block rounded-control px-3 py-2 font-semibold text-danger hover:bg-danger/10" />}
                </form>
              ) : null}
            </div>
          </details>
        ) : null}
      </div>
      {sport && !off ? (
        <div className="grid gap-2.5" data-replies={`${yes - x.guests.length}/${no}/${none}/${r.length}`}>
          <ReplyBar yes={yes} no={no} none={none} />
          <div className="flex flex-wrap items-center gap-2">
            <RepliesSheet kind={kind} event={x.id} title={x.title} when={`${fmt.wd.format(d)} ${fmt.dd.format(d)} ${fmt.mon.format(d)} · ${fmt.hm.format(d)} · ${team}`}
              rows={r.map((v) => ({ player_id: v.player_id, name: v.name, availability: v.availability, note: v.note ?? null }))}
              guests={x.guests.map((g) => ({ id: g.id, name: g.name, applicant: !!(g.tryout || g.enrolment) }))}
              staff={staff.filter((v) => v.name).map((v) => ({ id: v.profileId, name: v.name, answer: v.answer }))} canRemoveStaff={admin}
              canEdit={x.canAnswer} candidates={x.canAnswer ? candidates.filter((c) => c.group === 'staff' ? !staff.some((v) => v.answer === 'yes' && c.key === `s:${v.profileId}`) : c.group === 'player' || !x.guests.some((g) => c.key === `tryout:${g.tryout}` || c.key === `enrolment:${g.enrolment}`)) : []}
              back={back} cancelled={off} />
            {x.href ? <Link href={x.href} className="inline-flex min-h-10 items-center rounded-full border border-line px-4 text-sm font-bold hover:border-fg">{t('open')}</Link> : null}
            {x.canAnswer && x.at > new Date().toISOString() ? <RemindButton kind={kind} event={x.id} pending={none} compact /> : null}
          </div>
        </div>
      ) : null}
      {canReply ? <MyAnswer kind={x.group === 'event' ? 'event' : x.group === 'game' ? 'match' : 'practice'} eventId={x.id} me={me} staff={staff} /> : null}
    </article>
  );
}
