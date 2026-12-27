import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { removeSignup, setEventStatus, setSportStatus, updateEvent, updateSport } from '@/app/actions/events';
import { CancelConfirm } from '@/components/events/CancelConfirm';
import { MeetFields, PublicField } from '@/components/events/EventParts';
import { KindFields } from '@/components/events/KindFields';
import { LocationPicker } from '@/components/events/LocationPicker';
import { PlanPanel } from '@/components/training/PlanPanel';
import { ResultBanner } from '@/components/ResultBanner';
import { EVENT_KINDS } from '@/lib/events';
import { MyAnswer } from '@/components/staff/MyAnswer';
import { requireMember } from '@/lib/auth';
import { staffAnswers } from '@/lib/coachReplies';
import { inScope, type Scope } from '@/lib/staff';
import { loadOpponents } from '@/lib/opponents';
import { getSupabase } from '@/lib/supabase/server';
import { helsinkiParts } from '@/lib/time';

const input = 'min-h-11 w-full rounded-control border border-line bg-raised px-3';
type Signup = { id: string; source: 'member' | 'website'; answer: 'yes' | 'no'; first_name: string | null; last_name: string | null; email: string | null; phone: string | null; note: string | null; created_at: string };
type Applicant = { id: string; first_name: string; last_name: string; status: string; date_of_birth: string | null };

/**
 * Admin or Coach → Events → ⋯ → Edit (migration 0099): change a club event after it was added (what, when, where, for
 * whom, on the website or not) and open it for sign-up, with a closing time and a number of places. Below the form, who
 * signed up: members' answers, website sign-ups and, for a tryout date, its applications (accepted or declined in Requests).
 */
export async function EventEdit({ id, sp, scope }: { id: string; sp: Record<string, string | string[] | undefined>; scope: Scope }) {
  const type = typeof sp.type === 'string' ? sp.type : '';
  if (type === 'training' || type === 'game') return <SportEdit id={id} type={type} sp={sp} scope={scope} />;
  const coach = scope.area === 'coach';
  const [t, supabase] = await Promise.all([getTranslations('events'), getSupabase()]);
  if (!supabase || !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: e } = await supabase.from('club_events')
    .select('id, kind, title, description, starts_at, ends_at, meet_at, meeting_point, location_id, public, status, team_season_id, signup_open, signup_closes_at, signup_limit')
    .eq('id', id).maybeSingle();
  if (!e || (coach && e.team_season_id !== null && !inScope(scope, e.team_season_id))) notFound();
  const canEdit = !coach || inScope(scope, e.team_season_id);
  const [{ data: places }, { data: teamRows }, { data: signups }, { data: applicants }] = await Promise.all([
    supabase.from('locations').select('id, name, city').eq('active', true).order('name'),
    coach ? Promise.resolve({ data: [] }) : supabase.from('team_seasons').select('id, teams!inner(name), seasons!inner(is_current)').eq('seasons.is_current', true),
    supabase.from('event_signups').select('id, source, answer, first_name, last_name, email, phone, note, created_at').eq('event_id', id).order('created_at').then((r) => (r.error ? { data: [] } : r)),
    e.kind === 'tryout' ? supabase.from('tryout_requests').select('id, first_name, last_name, status, date_of_birth').eq('event_id', id).order('created_at').then((r) => (r.error ? { data: [] } : r)) : Promise.resolve({ data: [] }),
  ]);
  const teams = coach ? scope.teams.map((x) => ({ id: x.id, name: x.name })) : ((teamRows ?? []) as unknown as { id: string; teams: { name: string } }[]).map((x) => ({ id: x.id, name: x.teams.name }));
  const start = helsinkiParts(e.starts_at), end = helsinkiParts(e.ends_at);
  const closes = e.signup_closes_at ? helsinkiParts(e.signup_closes_at) : null;
  const rows = (signups ?? []) as Signup[], apps = (applicants ?? []) as Applicant[];
  const yes = rows.filter((r) => r.answer === 'yes').length + apps.filter((a) => a.status !== 'declined' && a.status !== 'archived').length;
  const back = `/${scope.area}/events/${id}`;
  const list = `/${scope.area}/events`;
  const off = e.status === 'cancelled';
  const canReply = !off && e.starts_at > new Date().toISOString() && (!coach || (e.team_season_id !== null && canEdit));
  const [me, staff] = await Promise.all([requireMember(), staffAnswers(supabase, [id])]);
  // a training has no sign-up settings: every player of the team replies
  const notTraining = '[form:has(select[name=kind]_option[value=training]:checked)_&]:hidden';

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 pb-20 md:pb-0" data-event-edit={e.id}>
      <header className="grid gap-1">
        <Link href={list} className="w-fit text-sm font-semibold text-pitch hover:underline">← {t('backToEvents')}</Link>
        <h1 className="font-display text-3xl font-extrabold"><bdi>{e.title}</bdi></h1>
        <p className="flex flex-wrap gap-1.5">
          <span className="rounded-full bg-fg/10 px-2.5 py-0.5 text-xs font-bold">{t(`kind_${e.kind}` as 'kind_other')}</span>
          {off ? <span className="rounded-full bg-danger/10 px-2.5 py-0.5 text-xs font-bold text-danger">{t('cancelled')}</span> : null}
          {e.signup_open ? <span className="rounded-full bg-gold px-2.5 py-0.5 text-xs font-bold text-ink-950" data-signup-chip>{t('signupOpenChip')}</span> : null}
        </p>
      </header>
      <ResultBanner ns="events" result={sp.result} />
      {canReply ? <div className="rounded-card border border-line bg-raised px-5 pb-4 pt-1"><MyAnswer kind="event" eventId={id} me={me.id} staff={staff.get(id) ?? []} /></div> : null}

      {canEdit ? (
        <form action={updateEvent} className="grid gap-3 rounded-card border border-line bg-raised p-5 sm:grid-cols-2 sm:p-6" data-event-edit-form>
          <h2 className="font-display text-xl font-extrabold sm:col-span-2">{t('editTitle')}</h2>
          <input type="hidden" name="back" value={back} /><input type="hidden" name="event_id" value={e.id} />
          <label className="grid gap-1 text-sm font-semibold sm:col-span-2">{t('forTeam')}
            <select name="team_season_id" defaultValue={e.team_season_id ?? ''} required={coach} className={input}>
              {!coach ? <option value="">{t('wholeClub')}</option> : null}
              {teams.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select></label>
          <KindFields kinds={EVENT_KINDS} sport={false} toTraining defaultKind={e.kind} defaultTitle={e.title} />
          <label className="grid gap-1 text-sm font-semibold">{t('date')}<input name="date" type="date" required defaultValue={start.date} className={input} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1 text-sm font-semibold">{t('start')}<input name="start" type="time" required defaultValue={start.time} className={input} /></label>
            <label className="grid gap-1 text-sm font-semibold">{t('end')}<input name="end" type="time" required defaultValue={end.time} className={input} /></label>
          </div>
          <label className="grid gap-1 text-sm font-semibold">{t('endDate')}<input name="end_date" type="date" defaultValue={end.date !== start.date ? end.date : ''} className={input} />
            <span className="text-xs font-normal text-muted">{t('endDateHint')}</span></label>
          <div className="hidden sm:block" />
          <MeetFields defaultTime={e.meet_at ? helsinkiParts(e.meet_at).time : ''} defaultPoint={e.meeting_point ?? ''} />
          <LocationPicker places={(places ?? []) as { id: string; name: string; city: string | null }[]} defaultValue={e.location_id ?? ''} className="sm:col-span-2" />
          <label className="grid gap-1 text-sm font-semibold sm:col-span-2">{t('description')}<textarea name="description" maxLength={2000} rows={4} defaultValue={e.description ?? ''} className="w-full rounded-control border border-line bg-raised p-3" /></label>
          <PublicField className="border border-line sm:col-span-2" defaultChecked={e.public} />

          <fieldset className={`grid gap-3 rounded-card border border-line p-4 sm:col-span-2 sm:grid-cols-3 ${notTraining}`} data-signup-settings>
            <legend className="px-1 font-display text-lg font-extrabold">{t('signupTitle')}</legend>
            <label className="flex items-start gap-3 text-sm sm:col-span-3">
              <input type="checkbox" name="signup_open" defaultChecked={e.signup_open} className="mt-0.5 size-5 accent-accent" />
              <span><span className="font-semibold">{t('signupOpen')}</span><span className="block text-xs text-muted">{e.kind === 'tryout' ? t('signupHintTryout') : t('signupHint')}</span></span>
            </label>
            <label className="grid gap-1 text-sm font-semibold">{t('signupClosesDate')}<input name="closes_date" type="date" defaultValue={closes?.date ?? ''} className={input} /></label>
            <label className="grid gap-1 text-sm font-semibold">{t('signupClosesTime')}<input name="closes_time" type="time" defaultValue={closes?.time ?? ''} className={input} /></label>
            <label className="grid gap-1 text-sm font-semibold">{t('signupLimit')}<input name="signup_limit" type="number" min={1} max={1000} inputMode="numeric" defaultValue={e.signup_limit ?? ''} placeholder={t('signupNoLimit')} className={input} /></label>
          </fieldset>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <button className="min-h-11 rounded-full bg-accent px-6 font-display font-bold text-on-accent hover:brightness-110" data-save-event>{t('saveChanges')}</button>
            <Link href={list} className="inline-flex min-h-11 items-center rounded-full border border-line px-5 font-bold hover:border-fg">{t('cancelEdit')}</Link>
          </div>
        </form>
      ) : null}

      <section className="grid gap-3 rounded-card border border-line bg-raised p-5 sm:p-6" aria-labelledby="su-h" data-signups={`${yes}`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="su-h" className="font-display text-xl font-extrabold">{t('signupsTitle')}</h2>
          <span className="text-sm font-bold">{e.signup_limit ? t('signupsCountLimit', { n: yes, limit: e.signup_limit }) : t('signupsCount', { n: yes })}</span>
        </div>
        {rows.length === 0 && apps.length === 0 ? <p className="text-muted">{e.signup_open ? t('signupsNone') : t('signupsClosedNone')}</p> : (
          <ul className="grid gap-2">
            {apps.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-line p-3" data-signup-row="tryout">
                <span><bdi className="font-semibold">{a.first_name} {a.last_name}</bdi> <span className="text-xs text-muted">· {t('signupApplicant')}</span></span>
                <span className="flex items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${a.status === 'accepted' ? 'bg-accent/20 text-pitch' : a.status === 'declined' ? 'bg-danger/15 text-danger' : 'bg-line'}`}>{t(`appStatus_${a.status}` as 'appStatus_new')}</span>
                  {!coach ? <Link href={`/admin/requests?kind=tryout&open=${a.id}#r-${a.id}`} className="text-sm font-bold text-pitch hover:underline">{t('openRequest')}</Link> : null}
                </span>
              </li>
            ))}
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-line p-3" data-signup-row={r.source}>
                <span className="min-w-0">
                  <bdi className="font-semibold">{r.first_name} {r.last_name}</bdi> <span className="text-xs text-muted">· {r.source === 'member' ? t('signupMember') : t('signupWebsite')}</span>
                  {r.email || r.phone ? <span className="block truncate text-xs text-muted" dir="ltr">{[r.email, r.phone].filter(Boolean).join(' · ')}</span> : null}
                  {r.note ? <span className="block text-xs text-muted">“{r.note}”</span> : null}
                </span>
                <span className="flex items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${r.answer === 'yes' ? 'bg-accent/20 text-pitch' : 'bg-danger/15 text-danger'}`}>{r.answer === 'yes' ? t('answerYes') : t('answerNo')}</span>
                  {!coach ? (
                    <form action={removeSignup}><input type="hidden" name="signup" value={r.id} /><input type="hidden" name="back" value={back} />
                      <button className="min-h-9 rounded-full border border-line px-3 text-sm font-bold text-danger hover:border-danger" data-remove-signup>{t('remove')}</button></form>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {canEdit ? (
        <form action={setEventStatus} className="justify-self-start">
          <input type="hidden" name="event_id" value={e.id} /><input type="hidden" name="back" value={back} /><input type="hidden" name="status" value={off ? 'scheduled' : 'cancelled'} />
          {off ? <button className="min-h-11 rounded-full border border-line px-5 font-bold hover:border-fg">{t('restore')}</button>
            : <CancelConfirm label={t('cancelEvent')} startsAt={e.starts_at} summaryClass="min-h-11 inline-flex items-center rounded-full border border-danger px-5 font-bold text-danger hover:bg-danger/10" />}
        </form>
      ) : null}
    </div>
  );
}

type Place = { name: string } | null;
/**
 * Admin or Coach → Events → ⋯ → Edit for a training or a game (training_sessions / matches): the same page as other
 * events, with the fields that belong to them. The team stays (its players' replies hang on it). The match page keeps
 * the line-up, the pre-game protocol and the result.
 */
async function SportEdit({ id, type, sp, scope }: { id: string; type: 'training' | 'game'; sp: Record<string, string | string[] | undefined>; scope: Scope }) {
  const coach = scope.area === 'coach';
  const [t, tm, supabase] = await Promise.all([getTranslations('events'), getTranslations('match'), getSupabase()]);
  if (!supabase || !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  type Row = { id: string; team_season_id: string; status: string; location_id: string | null; meet_at: string | null; meeting_point: string | null; team_seasons: { teams: { name: string } } | null };
  const q = type === 'training'
    ? supabase.from('training_sessions').select('id, team_season_id, status, location_id, meet_at, meeting_point, title, focus, starts_at, ends_at, public, team_seasons(teams(name))').eq('id', id).maybeSingle()
    : supabase.from('matches').select('id, team_season_id, status, location_id, meet_at, meeting_point, opponent, event_type, division, home_away, kickoff_at, team_seasons(teams(name))').eq('id', id).maybeSingle();
  const { data } = await q;
  const e = data as unknown as (Row & { title?: string; focus?: string | null; starts_at?: string; ends_at?: string; public?: boolean; opponent?: string; event_type?: string; division?: string | null; home_away?: string; kickoff_at?: string }) | null;
  if (!e || (coach && !inScope(scope, e.team_season_id))) notFound();
  const [{ data: places }, opponents] = await Promise.all([
    supabase.from('locations').select('id, name, city').eq('active', true).order('name'),
    type === 'game' ? loadOpponents(supabase) : Promise.resolve([] as string[]),
  ]);
  const startIso = (type === 'training' ? e.starts_at : e.kickoff_at)!;
  const start = helsinkiParts(startIso), end = e.ends_at ? helsinkiParts(e.ends_at) : null;
  const kind = type === 'training' ? 'training' : e.event_type === 'friendly' ? 'friendly' : 'game';
  const title = type === 'training' ? e.title! : e.opponent!;
  const done = e.status === 'completed' || e.status === 'played';
  const off = e.status === 'cancelled';
  const back = `/${scope.area}/events/${id}?type=${type}`;
  const list = `/${scope.area}/events`;
  const open = coach ? (type === 'training' ? `/coach/sessions/${id}` : `/coach/matches/${id}`) : `/admin/teams/${e.team_season_id}`;
  const hide = '[form:has(select[name=kind]_option[value=game]:checked)_&]:hidden [form:has(select[name=kind]_option[value=friendly]:checked)_&]:hidden';
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 pb-20 md:pb-0" data-sport-edit={type}>
      <header className="grid gap-1">
        <Link href={list} className="w-fit text-sm font-semibold text-pitch hover:underline">← {t('backToEvents')}</Link>
        <h1 className="font-display text-3xl font-extrabold"><bdi>{type === 'game' ? `${e.team_seasons?.teams.name ?? ''} – ${title}` : title}</bdi></h1>
        <p className="flex flex-wrap gap-1.5">
          <span className="rounded-full bg-fg/10 px-2.5 py-0.5 text-xs font-bold">{t(`kind_${kind}` as 'kind_other')}</span>
          <span className="rounded-full bg-line px-2.5 py-0.5 text-xs font-semibold"><bdi>{e.team_seasons?.teams.name}</bdi></span>
          {off ? <span className="rounded-full bg-danger/10 px-2.5 py-0.5 text-xs font-bold text-danger">{t('cancelled')}</span> : null}
          {e.status === 'postponed' ? <span className="rounded-full bg-gold px-2.5 py-0.5 text-xs font-bold text-ink-950">{t('postponed')}</span> : null}
        </p>
      </header>
      <ResultBanner ns="events" result={sp.result} />
      {done ? <p className="rounded-card border border-line bg-raised p-5 text-muted" data-sport-done>{t('sportDone')}</p> : (
        <form action={updateSport} className="grid gap-3 rounded-card border border-line bg-raised p-5 sm:grid-cols-2 sm:p-6" data-event-edit-form>
          <h2 className="font-display text-xl font-extrabold sm:col-span-2">{t('editTitle')}</h2>
          <input type="hidden" name="back" value={back} /><input type="hidden" name="event_id" value={id} /><input type="hidden" name="type" value={type} />
          <p className="text-sm text-muted sm:col-span-2">{t('sportTeamFixed', { team: e.team_seasons?.teams.name ?? '' })}</p>
          <KindFields kinds={type === 'training' ? ['training'] : ['game', 'friendly']} sport={false} defaultKind={kind} defaultTitle={title}
            defaultHomeAway={e.home_away ?? 'home'} defaultDivision={e.division ?? ''} opponents={opponents} />
          <label className="grid gap-1 text-sm font-semibold">{t('date')}<input name="date" type="date" required defaultValue={start.date} className={input} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1 text-sm font-semibold">{type === 'game' ? tm('kickoffTime') : t('start')}<input name="start" type="time" required defaultValue={start.time} className={input} /></label>
            {type === 'training' ? <label className="grid gap-1 text-sm font-semibold">{t('end')}<input name="end" type="time" required defaultValue={end?.time ?? ''} className={input} /></label> : <input type="hidden" name="end" value="" />}
          </div>
          <MeetFields defaultTime={e.meet_at ? helsinkiParts(e.meet_at).time : ''} defaultPoint={e.meeting_point ?? ''} match={type === 'game'} />
          <LocationPicker places={(places ?? []) as { id: string; name: string; city: string | null }[]} defaultValue={e.location_id ?? ''} className="sm:col-span-2" />
          {type === 'training' ? (
            <>
              <label className="grid gap-1 text-sm font-semibold sm:col-span-2">{t('focus')}<textarea name="description" maxLength={200} rows={2} defaultValue={e.focus ?? ''} className="w-full rounded-control border border-line bg-raised p-3" /></label>
              <PublicField className={`border border-line sm:col-span-2 ${hide}`} defaultChecked={e.public ?? true} />
            </>
          ) : <p className="text-xs text-muted sm:col-span-2">{t('sportProtocolHint')}</p>}
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <button className="min-h-11 rounded-full bg-accent px-6 font-display font-bold text-on-accent hover:brightness-110" data-save-event>{t('saveChanges')}</button>
            <Link href={open} className="inline-flex min-h-11 items-center rounded-full border border-line px-5 font-bold hover:border-fg">{type === 'training' ? t('openTraining') : t('openGame')}</Link>
          </div>
        </form>
      )}
      {type === 'training' && !coach ? <PlanPanel sessionId={id} name={[e.team_seasons?.teams.name, title].filter(Boolean).join(' · ')} startsAt={startIso} status={e.status} area="admin" result={sp.result} /> : null}
      {done ? null : (
        <form action={setSportStatus} className="justify-self-start">
          <input type="hidden" name="event_id" value={id} /><input type="hidden" name="type" value={type} /><input type="hidden" name="back" value={back} /><input type="hidden" name="status" value={off ? 'scheduled' : 'cancelled'} />
          {off ? <button className="min-h-11 rounded-full border border-line px-5 font-bold hover:border-fg" data-sport-status>{t('restore')}</button>
            : <CancelConfirm label={type === 'training' ? t('cancelTraining') : t('cancelGame')} startsAt={startIso} summaryClass="min-h-11 inline-flex items-center rounded-full border border-danger px-5 font-bold text-danger hover:bg-danger/10" />}
        </form>
      )}
    </div>
  );
}

