import type { Metadata } from 'next';
import { unstable_cache } from 'next/cache';
import { getLocale, getTranslations } from 'next-intl/server';
import { LOCALE_LABELS, isLocale } from '@afrofoot/i18n';
import { addPitch, checkPitchesNow, savePitchTimes, saveRecipients, setPitch, setPitchWatch } from '@/app/actions/pitches';
import { requireArea } from '@/lib/auth';
import { dateFormats } from '@/lib/format';
import { fetchVenues, type Venue } from '@/lib/pitches/hel';
import { DAY_KEYS, MAX_WEEKS, calendarLink, scanRange, toNaive, type Period, type Windows } from '@/lib/pitches/logic';
import { MAX_PITCHES } from '@/lib/pitches/scan';
import { smsReady } from '@/lib/pitches/sms';
import { getSupabase } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> { return { title: (await getTranslations('pitch'))('title') }; }

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '');
const btn = 'inline-flex min-h-9 items-center rounded-full border-2 px-3 text-sm font-bold';
const card = 'rounded-card border border-line bg-raised p-5';
const OK = ['w_timesSaved', 'w_on', 'w_off', 'w_added', 'w_removed', 'w_paused', 'w_resumed', 'w_recipientsSaved', 'w_checked', 'w_checkedSome'] as const;
const ERR = ['w_error', 'w_notReady', 'w_duplicate', 'w_times', 'w_invalid', 'w_pick', 'w_tooMany', 'w_noService', 'w_checkFailed', 'w_dates', 'w_long', 'w_periodOver'] as const;
const venues = unstable_cache(fetchVenues, ['pitch-watch-venues'], { revalidate: 86_400 });
const missing = (e: { code?: string } | null) => !!e && ['42P01', '42703', 'PGRST204', 'PGRST205'].includes(e.code ?? '');

/** Why the automatic checks are not working (pitch_job_problem, migration 0114). */
const JOB = ['no_key', 'no_job', 'bad_key', 'not_ready', 'stale'] as const;

type Slot = { id: string; resource_id: number; kind: 'free' | 'later'; starts_at: string; ends_at: string; first_seen_at: string };
type Watch = { id: string; location_id: number; location_name: string | null; resource_id: number; name: string; active: boolean; last_scanned_at: string | null; last_error: string | null };

/** Admin → Pitch watch ("Kenttävahti", migration 0094): free times in the City of Helsinki football calendar. */
export default async function PitchWatchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireArea('admin');
  const [sp, t, fmt, rawLocale, supabase] = await Promise.all([searchParams, getTranslations('pitch'), dateFormats(), getLocale(), getSupabase()]);
  if (!supabase) return null;
  const tag = isLocale(rawLocale) ? LOCALE_LABELS[rawLocale].intl : 'en-GB';
  const dayFmt = new Intl.DateTimeFormat(tag, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Helsinki' });
  const hmFmt = new Intl.DateTimeFormat(tag, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Europe/Helsinki' });
  const wdFmt = new Intl.DateTimeFormat(tag, { weekday: 'long', timeZone: 'UTC' });

  const [st, ws, sl, ad, rc, job] = await Promise.all([
    supabase.from('pitch_watch_settings').select('enabled, weeks_ahead, search_from, search_to, min_minutes, windows, last_run_at, last_ok_at, last_error').maybeSingle(),
    supabase.from('pitch_watches').select('id, location_id, location_name, resource_id, name, active, last_scanned_at, last_error').order('name'),
    supabase.from('pitch_slots').select('id, resource_id, kind, starts_at, ends_at, first_seen_at').order('starts_at').limit(1000),
    supabase.from('profiles').select('id, first_name, last_name, email, phone').in('role', ['super_admin', 'club_admin']).eq('status', 'active').order('first_name'),
    supabase.from('pitch_alert_recipients').select('profile_id, by_email, by_sms'),
    supabase.rpc('pitch_job_problem'),
  ]);
  const result = one(sp.result);
  const banner = (OK as readonly string[]).includes(result)
    ? <p role="status" className="rounded-card bg-accent/15 p-3 font-semibold text-pitch" data-pw-result={result}>{t(result as 'w_on', { n: Number(one(sp.n)) || 0 })}</p>
    : (ERR as readonly string[]).includes(result)
      ? <p role="alert" className="rounded-card bg-danger/10 p-3 font-semibold text-danger" data-pw-result={result}>{t(result as 'w_on', { n: 0 })}</p>
      : null;
  if (missing(st.error) || missing(ws.error)) {
    return (
      <div className="grid gap-5">
        <h1 className="font-display text-2xl font-extrabold">{t('title')}</h1>
        <p role="alert" className="rounded-card bg-gold p-3 text-sm font-semibold text-ink-950" data-pw-not-ready>{t('w_notReady')}</p>
      </div>
    );
  }
  const settings = st.data;
  const watches = (ws.data ?? []) as Watch[];
  const byRes = new Map(watches.map((w) => [w.resource_id, w]));
  const slots = ((sl.data ?? []) as Slot[]).filter((s) => byRes.has(s.resource_id));
  const windows = (settings?.windows ?? {}) as Windows;
  const byDates = !!settings?.search_to;
  const range = settings ? scanRange(Date.now(), settings as Period) : null;
  const problem = (JOB as readonly unknown[]).includes(job.data) ? (job.data as (typeof JOB)[number]) : null;
  const over = !!range && range.end <= range.start;
  const dateFmt = new Intl.DateTimeFormat(tag, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const recipients = new Map((rc.data ?? []).map((r) => [r.profile_id as string, r as { by_email: boolean; by_sms: boolean }]));
  const sms = smsReady();
  let venueList: Venue[] = [];
  let venueError = false;
  try { venueList = await venues(); } catch (e) { venueError = true; console.error('[pitches] venues', e instanceof Error ? e.message : e); }
  const watched = new Set(watches.map((w) => w.resource_id));
  const active = watches.filter((w) => w.active).length;
  const dayGroups = new Map<string, Slot[]>();
  for (const s of slots) {
    const k = dayFmt.format(new Date(s.starts_at));
    dayGroups.set(k, [...(dayGroups.get(k) ?? []), s]);
  }
  const fresh = Date.now() - 24 * 3_600_000;
  const free = slots.filter((s) => s.kind === 'free').length;
  // a Monday (2024-01-01) onwards gives the weekday names in the page's language
  const dayName = (i: number) => wdFmt.format(new Date(Date.UTC(2024, 0, 1 + i)));

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <header>
        <h1 className="font-display text-2xl font-extrabold">{t('title')}</h1>
        <p className="mt-1 max-w-3xl text-muted">{t('lead')}</p>
      </header>
      {banner}

      <section className={`${card} grid gap-3`} data-pw-status={settings?.enabled ? 'on' : 'off'}>
        <div className="flex flex-wrap items-center gap-3">
          <span className={`inline-flex rounded-full px-3 py-1 text-sm font-bold ${settings?.enabled ? 'bg-accent text-on-accent' : 'bg-surface text-muted'}`}>{settings?.enabled ? t('on') : t('off')}</span>
          <span className="text-sm">{settings?.last_run_at ? t('lastCheck', { when: fmt.dateTime.format(new Date(settings.last_run_at)) }) : t('neverChecked')}</span>
          <div className="ms-auto flex flex-wrap gap-2">
            <form action={checkPitchesNow}><button className={`${btn} border-accent bg-accent text-on-accent`} data-pw-check>{t('checkNow')}</button></form>
            <form action={setPitchWatch}><input type="hidden" name="op" value={settings?.enabled ? 'off' : 'on'} />
              <button className={`${btn} border-line`} data-pw-toggle>{settings?.enabled ? t('turnOff') : t('turnOn')}</button></form>
          </div>
        </div>
        {over ? <p role="alert" className="rounded-card bg-gold p-3 text-sm font-semibold text-ink-950" data-pw-over>{t('w_periodOver')}</p>
          : range ? <p className="text-sm font-semibold" data-pw-range>{t('searching', { from: dateFmt.format(range.start), to: dateFmt.format(range.end - 86_400_000) })}</p> : null}
        <p className="text-sm text-muted">{t('schedule')}</p>
        {problem ? <div role="alert" className="grid gap-1 rounded-card bg-danger/10 p-3 text-sm" data-pw-job={problem}><b className="text-danger">{t('jobTitle')}</b><p>{t(`job_${problem}`)}</p></div> : null}
        {settings?.last_error ? <p role="alert" className="rounded-card bg-danger/10 p-3 text-sm" data-pw-error><span className="font-semibold text-danger">{t('lastError')}</span> <bdi dir="ltr">{settings.last_error}</bdi></p> : null}
      </section>

      <section className={card} data-pw-slots={slots.length}>
        <h2 className="font-display text-xl font-extrabold">{t('slotsTitle', { n: free })}</h2>
        <p className="mt-1 text-sm text-muted">{t('slotsLead')}</p>
        {slots.length === 0
          ? <p className="mt-3 text-muted" data-pw-empty>{settings?.last_run_at ? t('noSlots') : t('noSlotsYet')}</p>
          : (
            <div className="mt-3 grid gap-4">
              {[...dayGroups.entries()].map(([day, list]) => (
                <div key={day}>
                  <h3 className="font-display font-extrabold first-letter:uppercase">{day}</h3>
                  <ul className="mt-1 divide-y divide-line">
                    {list.map((s) => {
                      const w = byRes.get(s.resource_id)!;
                      return (
                        <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2" data-pw-slot={s.kind}>
                          <span className="shrink-0 font-bold tabular-nums" dir="ltr">{hmFmt.format(new Date(s.starts_at))}–{hmFmt.format(new Date(s.ends_at))}</span>
                          <bdi className="min-w-0 flex-1 basis-40">{w.name}</bdi>
                          {s.kind === 'later' ? <span className="rounded-full bg-gold px-2 py-0.5 text-xs font-bold text-ink-950" title={t('laterHint')}>{t('later')}</span> : null}
                          {new Date(s.first_seen_at).getTime() > fresh ? <span className="rounded-full bg-accent/20 px-2 py-0.5 text-xs font-bold text-pitch">{t('new')}</span> : null}
                          <a href={calendarLink(w.location_id, w.resource_id, toNaive(new Date(s.starts_at).getTime()))} target="_blank" rel="noopener" className="text-sm font-semibold text-pitch underline">{t('cityCalendar')} ↗</a>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}
        <p className="mt-4 text-xs text-muted">{t('bookHint')}</p>
      </section>

      <section className={card} data-pw-pitches={watches.length}>
        <h2 className="font-display text-xl font-extrabold">{t('pitchesTitle')}</h2>
        <p className="mt-1 text-sm text-muted">{t('pitchesLead', { max: MAX_PITCHES })}</p>
        <ul className="mt-3 grid gap-2">
          {watches.map((w) => (
            <li key={w.id} className={`flex flex-wrap items-center gap-3 rounded-card border border-line p-3 ${w.active ? '' : 'opacity-70'}`} data-pw-pitch={w.resource_id}>
              <div className="min-w-0 flex-1 basis-56">
                <p className="font-bold"><bdi>{w.name}</bdi></p>
                <p className="text-xs text-muted">{w.location_name ? <bdi>{w.location_name}</bdi> : null} · <span dir="ltr">#{w.resource_id}</span>
                  {w.last_error ? <span className="text-danger"> · {t('pitchFailed')}</span> : null}</p>
              </div>
              <a href={calendarLink(w.location_id, w.resource_id, toNaive(Date.now()))} target="_blank" rel="noopener" className="text-sm font-semibold text-pitch underline">{t('cityCalendar')} ↗</a>
              <form action={setPitch}><input type="hidden" name="id" value={w.id} /><input type="hidden" name="op" value={w.active ? 'pause' : 'resume'} />
                <button className={`${btn} ${w.active ? 'border-line' : 'border-accent bg-accent text-on-accent'}`}>{w.active ? t('pause') : t('resume')}</button></form>
              <details className="relative">
                <summary className={`${btn} cursor-pointer list-none border-line`}>{t('remove')}</summary>
                <form action={setPitch} className="absolute end-0 z-10 mt-1 grid w-56 gap-2 rounded-card border border-line bg-raised p-3 text-sm shadow">
                  <input type="hidden" name="id" value={w.id} /><input type="hidden" name="op" value="remove" />
                  <span>{t('removeConfirm')}</span>
                  <button className={`${btn} justify-self-start border-danger text-danger`} data-pw-remove>{t('removeYes')}</button></form>
              </details>
            </li>
          ))}
        </ul>
        <form action={addPitch} className="mt-4 flex flex-wrap items-end gap-2" data-pw-add>
          <label className="grid min-w-0 flex-1 gap-1 text-sm font-semibold">{t('addLabel')}
            <select name="pick" required className="min-h-11 w-full rounded-control border border-line bg-raised px-3 font-normal" disabled={venueError || active >= MAX_PITCHES}>
              <option value="">{t('addPick')}</option>
              {venueList.map((v) => (
                <optgroup key={v.locationId} label={v.region ? `${v.locationName} (${v.region})` : v.locationName}>
                  {v.resources.filter((r) => !watched.has(r.id)).map((r) => (
                    <option key={r.id} value={`${v.locationId}|${r.id}|${v.locationName}|${r.name}`}>{r.name}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <button className={`${btn} min-h-11 border-accent bg-accent text-on-accent`} disabled={venueError || active >= MAX_PITCHES}>{t('add')}</button>
        </form>
        {venueError ? <p className="mt-2 text-sm text-danger">{t('venuesFailed')}</p> : null}
        {active >= MAX_PITCHES ? <p className="mt-2 text-sm text-muted">{t('w_tooMany')}</p> : null}
      </section>

      <section className={card}>
        <h2 className="font-display text-xl font-extrabold">{t('timesTitle')}</h2>
        <p className="mt-1 text-sm text-muted">{t('timesLead')}</p>
        <form action={savePitchTimes} className="mt-3 grid gap-3" data-pw-times>
          <div className="grid gap-2">
            {DAY_KEYS.map((d, i) => {
              const w = windows[d]?.[0];
              return (
                <div key={d} className={`flex flex-wrap items-center gap-2 rounded-card p-1 ${one(sp.day) === d ? 'ring-2 ring-danger' : ''}`}>
                  <span className="w-full font-semibold first-letter:uppercase sm:w-28">{dayName(i)}</span>
                  <input type="time" name={`${d}_from`} defaultValue={w?.[0] ?? ''} step={900} aria-label={`${dayName(i)} ${t('from')}`} className="min-h-10 rounded-control border border-line bg-raised px-2" dir="ltr" />
                  <span aria-hidden>–</span>
                  <input type="time" name={`${d}_to`} defaultValue={w?.[1] === '24:00' ? '23:59' : w?.[1] ?? ''} step={900} aria-label={`${dayName(i)} ${t('to')}`} className="min-h-10 rounded-control border border-line bg-raised px-2" dir="ltr" />
                  {!w ? <span className="text-xs text-muted">{t('dayOff')}</span> : null}
                </div>
              );
            })}
          </div>
          <p className="text-xs text-muted">{t('dayOffHint')}</p>
          <div className="flex flex-wrap gap-4">
            <label className="grid gap-1 text-sm font-semibold">{t('minMinutes')}
              <select name="min_minutes" defaultValue={String(settings?.min_minutes ?? 60)} className="min-h-10 rounded-control border border-line bg-raised px-3 font-normal">
                {[30, 45, 60, 90, 120, 180].map((m) => <option key={m} value={m}>{t('minutes', { n: m })}</option>)}
              </select>
            </label>
          </div>
          <fieldset className="grid gap-3 rounded-card border border-line p-4" data-pw-period>
            <legend className="px-1 text-sm font-semibold">{t('periodTitle')}</legend>
            <label className="flex flex-wrap items-center gap-2 text-sm font-semibold"><input type="radio" name="mode" value="weeks" defaultChecked={!byDates} className="size-5 accent-accent" />{t('weeksAhead')}
              <select name="weeks_ahead" aria-label={t('weeksAhead')} defaultValue={String(settings?.weeks_ahead ?? 8)} className="min-h-10 rounded-control border border-line bg-raised px-3 font-normal [form:has(input[value=dates]:checked)_&]:hidden">
                {Array.from({ length: MAX_WEEKS }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{t('weeks', { n })}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm font-semibold"><input type="radio" name="mode" value="dates" defaultChecked={byDates} className="size-5 accent-accent" />{t('betweenDates')}</label>
            <div className="flex flex-wrap gap-4 [form:has(input[value=weeks]:checked)_&]:hidden" data-pw-dates>
              <label className="grid gap-1 text-sm font-semibold">{t('firstDay')}<input type="date" name="search_from" defaultValue={settings?.search_from ?? ''} className="min-h-10 rounded-control border border-line bg-raised px-3 font-normal" /></label>
              <label className="grid gap-1 text-sm font-semibold">{t('lastDay')}<input type="date" name="search_to" defaultValue={settings?.search_to ?? ''} className="min-h-10 rounded-control border border-line bg-raised px-3 font-normal" /></label>
              <p className="w-full text-xs text-muted">{t('datesHint', { n: MAX_WEEKS })}</p>
            </div>
            <p className="text-xs text-muted">{t('periodHint')}</p>
          </fieldset>
          <button className={`${btn} justify-self-start border-accent bg-accent text-on-accent`}>{t('save')}</button>
        </form>
      </section>

      <section className={card}>
        <h2 className="font-display text-xl font-extrabold">{t('whoTitle')}</h2>
        <p className="mt-1 text-sm text-muted">{t('whoLead')}</p>
        {!sms ? <p className="mt-2 rounded-card bg-surface p-3 text-sm" data-pw-sms-off>{t('smsOff')}</p> : null}
        <form action={saveRecipients} className="mt-3 grid gap-3" data-pw-who>
          <ul className="divide-y divide-line">
            {(ad.data ?? []).map((a) => {
              const r = recipients.get(a.id);
              return (
                <li key={a.id} className="flex flex-wrap items-center gap-x-5 gap-y-1 py-2" data-pw-admin={a.email}>
                  <input type="hidden" name="admin" value={a.id} />
                  {(!sms || !a.phone) && r?.by_sms ? <input type="hidden" name={`sms_${a.id}`} value="on" /> : null}
                  <span className="min-w-0 flex-1 basis-56"><bdi className="font-semibold">{`${a.first_name} ${a.last_name}`.trim() || a.email}</bdi>
                    <span className="block text-xs text-muted" dir="ltr">{a.email}{a.phone ? ` · ${a.phone}` : ''}</span></span>
                  <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" name={`email_${a.id}`} defaultChecked={r?.by_email ?? false} className="h-5 w-5 accent-[#3DAF2C]" />{t('byEmail')}</label>
                  <label className={`inline-flex items-center gap-2 text-sm ${sms && a.phone ? '' : 'text-muted'}`} title={!a.phone ? t('noPhone') : undefined}>
                    <input type="checkbox" name={`sms_${a.id}`} defaultChecked={r?.by_sms ?? false} disabled={!sms || !a.phone} className="h-5 w-5 accent-[#3DAF2C]" />{t('bySms')}</label>
                </li>
              );
            })}
          </ul>
          <button className={`${btn} justify-self-start border-accent bg-accent text-on-accent`}>{t('save')}</button>
        </form>
      </section>
    </div>
  );
}
