'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { isCoachRole } from '@afrofoot/db';
import { requireArea, requireMember, isVerifiedAdmin } from '@/lib/auth';
import { coachesTeam } from '@/lib/coach';
import { EVENT_KINDS, SPORT_KINDS } from '@/lib/events';
import { PROTOCOL_DEFAULTS } from '@/lib/match';
import { meetingTime, resolveLocation } from '@/lib/locations';
import { getSupabase } from '@/lib/supabase/server';
import { addDays, helsinkiParts, helsinkiToIso, helsinkiToday } from '@/lib/time';

/**
 * Other events (migration 0034: club_events): team meetings, social events, tournaments, camps…
 * Coaches add events for the teams they coach; admins also for the whole club. RLS (club_events_admin / club_events_coach)
 * enforces the same; the checks here give a clear message first. zod rules mirror the table's checks.
 * Results: ?result=<key under events.*>.
 */
const uuid = z.string().uuid();
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'e_time');
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'e_date');

function back(fd: FormData, result: string): never {
  const raw = String(fd.get('back') ?? '');
  const url = new URL(raw.startsWith('/coach') || raw.startsWith('/admin') ? raw : '/', 'http://x');
  url.searchParams.set('result', result);
  redirect(url.pathname + url.search + '#events');
}
const refresh = () => { revalidatePath('/coach', 'layout'); revalidatePath('/admin', 'layout'); revalidatePath('/me', 'layout'); };

async function writer(fd: FormData, team: string | null) {
  const member = await requireMember();
  const supabase = await getSupabase();
  if (!supabase) back(fd, 'e_error');
  const admin = isVerifiedAdmin(member);
  if (!admin && (!isCoachRole(member.role) || !team || !(await coachesTeam(supabase, member.id, team)))) back(fd, 'e_notYours');
  return { member, supabase };
}

const createSchema = z.object({
  team_season_id: z.union([z.literal(''), uuid]).transform((v) => v || null),
  kind: z.enum([...EVENT_KINDS, ...SPORT_KINDS], { message: 'e_invalid' }),
  title: z.string().trim().min(2, 'e_title').max(120, 'e_title'),
  date: day, start: hhmm, end: hhmm,
  end_date: z.union([z.literal(''), day]),
  meet: z.union([z.literal(''), hhmm]),
  meeting_point: z.string().trim().max(120, 'e_invalid').transform((v) => v || null),
  description: z.string().trim().max(2000, 'e_invalid').transform((v) => v || null),
  // games added by an admin (matches table: division required for a league game, max 60 like the coaches' form)
  home_away: z.union([z.literal(''), z.enum(['home', 'away'])]).transform((v) => v || 'home'),
  division: z.string().trim().max(60, 'e_invalid').transform((v) => v || null),
});
const minus = (iso: string, min: number) => new Date(Date.parse(iso) - min * 60000).toISOString();

export async function createEvent(fd: FormData): Promise<void> {
  const p = createSchema.safeParse(Object.fromEntries(['team_season_id', 'kind', 'title', 'date', 'start', 'end', 'end_date', 'meet', 'meeting_point', 'description', 'home_away', 'division'].map((k) => [k, fd.get(k) ?? ''])));
  if (!p.success) back(fd, p.error.issues[0]?.message?.startsWith('e_') ? p.error.issues[0].message : 'e_invalid');
  const v = p.data;
  if (v.date < helsinkiToday()) back(fd, 'e_date');
  if ((SPORT_KINDS as readonly string[]).includes(v.kind)) return createSport(fd, v);
  const endDay = v.end_date || v.date;
  if (endDay < v.date || (endDay === v.date && v.end <= v.start)) back(fd, 'e_end');
  if (endDay > addDays(v.date, 14)) back(fd, 'e_long');
  if (meetingTime(v.meet, v.start) === 'bad') back(fd, 'e_meet');
  const { member, supabase } = await writer(fd, v.team_season_id);
  const place = await resolveLocation(supabase, fd, member.id);
  if ('error' in place) back(fd, place.error);
  const { error } = await supabase.from('club_events').insert({
    team_season_id: v.team_season_id, kind: v.kind, title: v.title, description: v.description,
    starts_at: helsinkiToIso(v.date, v.start), ends_at: helsinkiToIso(endDay, v.end),
    meet_at: v.meet ? helsinkiToIso(v.date, v.meet) : null, meeting_point: v.meeting_point,
    location_id: place.id, public: fd.get('public') === 'on', created_by: member.id,
  });
  if (error) { console.error('[events] create refused', { code: error.code, message: error.message }); back(fd, error.code === '42501' ? 'e_notYours' : error.code === '23514' ? 'e_invalid' : 'e_error'); }
  refresh();
  back(fd, 'e_created');
}

/**
 * Teams & events → Events: a training or game for one team, saved like the team page's own (training_sessions / matches), so
 * it shows in the team's calendar, the coach's team page and, for public teams, on the website. Admins for any team, a
 * coach for a team they coach (RLS: admin_all / the coaches' policies). A game gets the standard pre-game protocol.
 */
async function createSport(fd: FormData, v: z.infer<typeof createSchema>): Promise<never> {
  if (!v.team_season_id) back(fd, 'e_team');
  if (v.end_date && v.end_date !== v.date) back(fd, 'e_sameDay');
  if (v.kind === 'game' && !v.division) back(fd, 'e_division');
  if (v.kind === 'training' && v.end <= v.start) back(fd, 'e_end');
  if (v.kind === 'training' && v.description && v.description.length > 200) back(fd, 'e_focusLong'); // saved as the session's focus
  if (meetingTime(v.meet, v.start) === 'bad') back(fd, 'e_meet');
  const { member, supabase } = await writer(fd, v.team_season_id);
  const place = await resolveLocation(supabase, fd, member.id);
  if ('error' in place) back(fd, place.error);
  const start = helsinkiToIso(v.date, v.start);
  if (v.kind === 'training') {
    const { error } = await supabase.from('training_sessions').insert({
      team_season_id: v.team_season_id, title: v.title, focus: v.description, location_id: place.id, status: 'scheduled', created_by: member.id,
      starts_at: start, ends_at: helsinkiToIso(v.date, v.end), meet_at: v.meet ? helsinkiToIso(v.date, v.meet) : null,
      meeting_point: v.meeting_point, public: fd.get('public') === 'on',
    });
    if (error) { console.error('[events] training refused', { code: error.code, message: error.message }); back(fd, error.code === '42501' ? 'e_notYours' : error.code === '23514' ? 'e_invalid' : 'e_error'); }
    refresh();
    back(fd, 'e_trainingCreated');
  }
  const meet = v.meet ? helsinkiToIso(v.date, v.meet) : minus(start, PROTOCOL_DEFAULTS.meet);
  const after = (iso: string) => (iso >= meet ? iso : null);
  const { error } = await supabase.from('matches').insert({
    team_season_id: v.team_season_id, event_type: v.kind, opponent: v.title, division: v.division,
    kickoff_at: start, home_away: v.home_away, location_id: place.id, created_by: member.id, meeting_point: v.meeting_point,
    meet_at: meet, warmup_at: after(minus(start, PROTOCOL_DEFAULTS.warmup)), briefing_at: after(minus(start, PROTOCOL_DEFAULTS.briefing)),
  });
  if (error) { console.error('[events] game refused', { code: error.code, message: error.message }); back(fd, error.code === '42501' ? 'e_notYours' : error.code === '23514' ? 'e_invalid' : 'e_error'); }
  refresh();
  back(fd, 'e_matchCreated');
}

// ---------- edit a club event, sign-ups (migration 0099) ----------
const editSchema = z.object({
  event_id: uuid,
  team_season_id: z.union([z.literal(''), uuid]).transform((v) => v || null),
  kind: z.enum([...EVENT_KINDS, 'training'], { message: 'e_invalid' }),
  title: z.string().trim().min(2, 'e_title').max(120, 'e_title'),
  date: day, start: hhmm, end: hhmm,
  end_date: z.union([z.literal(''), day]),
  meet: z.union([z.literal(''), hhmm]),
  meeting_point: z.string().trim().max(120, 'e_invalid').transform((v) => v || null),
  description: z.string().trim().max(2000, 'e_invalid').transform((v) => v || null),
  // sign-up: closes (optional, at the latest when the event ends), places (1–1000, optional) — the table's checks
  closes_date: z.union([z.literal(''), day]),
  closes_time: z.union([z.literal(''), hhmm]),
  signup_limit: z.union([z.literal(''), z.coerce.number().int().min(1, 'e_limit').max(1000, 'e_limit')]).transform((v) => (v === '' ? null : v)),
});
const EDIT_FIELDS = ['event_id', 'team_season_id', 'kind', 'title', 'date', 'start', 'end', 'end_date', 'meet', 'meeting_point', 'description', 'closes_date', 'closes_time', 'signup_limit'];

/**
 * Edit a club event after it was added: what, when, where, who it is for, website and sign-up settings (Admin or Coach →
 * Events → ⋯ → Edit). The same rules as adding one; a date already in the past may stay as it is. RLS decides whose event
 * it is (club_events_admin / club_events_coach) and the table's checks mirror the ones here.
 * Type "Training" moves it to the team's trainings (event_to_training, migration 0111), with the answers given so far.
 */
export async function updateEvent(fd: FormData): Promise<void> {
  const p = editSchema.safeParse(Object.fromEntries(EDIT_FIELDS.map((k) => [k, String(fd.get(k) ?? '')])));
  if (!p.success) back(fd, p.error.issues[0]?.message?.startsWith('e_') ? p.error.issues[0].message : 'e_invalid');
  const v = p.data;
  const { member, supabase } = await writer(fd, v.team_season_id);
  const { data: old } = await supabase.from('club_events').select('id, starts_at, ends_at').eq('id', v.event_id).maybeSingle();
  if (!old) back(fd, 'e_notYours');
  const oldStart = helsinkiParts(old.starts_at).date, oldEnd = helsinkiParts(old.ends_at).date;
  if (v.date < helsinkiToday() && v.date !== oldStart) back(fd, 'e_date');
  // a new date with the end date left as it was: the end moves with the start (an evening that runs past midnight, a camp)
  const span = Math.round((Date.parse(`${oldEnd}T12:00:00Z`) - Date.parse(`${oldStart}T12:00:00Z`)) / 86400000);
  // (an overnight end with an end time now after the start time means the same day)
  const moved = v.end_date && v.end_date === oldEnd && v.date !== oldStart;
  const endDay = moved ? (span === 1 && v.end > v.start ? v.date : addDays(v.date, span)) : v.end_date || v.date;
  if (endDay < v.date || (endDay === v.date && v.end <= v.start)) back(fd, 'e_end');
  if (endDay > addDays(v.date, 14)) back(fd, 'e_long');
  if (meetingTime(v.meet, v.start) === 'bad') back(fd, 'e_meet');
  if (v.kind === 'training') {
    if (!v.team_season_id) back(fd, 'e_team');
    if (endDay !== v.date) back(fd, 'e_sameDay');
    if (v.description && v.description.length > 200) back(fd, 'e_focusLong');
  }
  const ends = helsinkiToIso(endDay, v.end);
  const closes = v.closes_date ? helsinkiToIso(v.closes_date, v.closes_time || '23:59') : null;
  if (v.kind !== 'training' && closes && closes > ends) back(fd, 'e_closes');
  const place = await resolveLocation(supabase, fd, member.id);
  if ('error' in place) back(fd, place.error);
  if (v.kind === 'training') {
    const { error } = await supabase.rpc('event_to_training', {
      p_event: v.event_id, p_team: v.team_season_id, p_title: v.title, p_focus: v.description,
      p_starts: helsinkiToIso(v.date, v.start), p_ends: ends, p_meet: v.meet ? helsinkiToIso(v.date, v.meet) : null,
      p_meeting_point: v.meeting_point, p_location: place.id, p_public: fd.get('public') === 'on',
    });
    if (error) { console.error('[events] to training refused', { code: error.code, message: error.message }); back(fd, error.code === '42501' ? 'e_notYours' : error.code === '55000' ? 'e_hasSignups' : error.code === '23514' ? 'e_invalid' : 'e_error'); }
    refresh();
    revalidatePath('/', 'layout');
    // the event's own page is gone: on to the training's (same id)
    redirect(`/${String(fd.get('back') ?? '').startsWith('/coach') ? 'coach' : 'admin'}/events/${v.event_id}?type=training&result=e_madeTraining`);
  }
  const { data, error } = await supabase.from('club_events').update({
    team_season_id: v.team_season_id, kind: v.kind, title: v.title, description: v.description,
    starts_at: helsinkiToIso(v.date, v.start), ends_at: ends, meet_at: v.meet ? helsinkiToIso(v.date, v.meet) : null,
    meeting_point: v.meeting_point, location_id: place.id, public: fd.get('public') === 'on',
    signup_open: fd.get('signup_open') === 'on', signup_closes_at: closes, signup_limit: v.signup_limit,
  }).eq('id', v.event_id).select('id');
  if (error || !data?.length) { console.error('[events] update refused', { code: error?.code, message: error?.message }); back(fd, !error || error.code === '42501' ? 'e_notYours' : error.code === '23514' ? 'e_invalid' : 'e_error'); }
  refresh();
  revalidatePath('/', 'layout');
  back(fd, 'e_updated');
}

// ---------- edit a training or a game from Events (training_sessions / matches) ----------
const sportEdit = z.object({
  event_id: uuid,
  type: z.enum(['training', 'game']),
  kind: z.enum(['training', 'game', 'friendly'], { message: 'e_invalid' }),
  title: z.string().trim().min(2, 'e_title').max(120, 'e_title'),
  date: day, start: hhmm,
  end: z.union([z.literal(''), hhmm]),
  meet: z.union([z.literal(''), hhmm]),
  meeting_point: z.string().trim().max(120, 'e_invalid').transform((v) => v || null),
  description: z.string().trim().max(200, 'e_invalid').transform((v) => v || null),
  home_away: z.union([z.literal(''), z.enum(['home', 'away'])]).transform((v) => v || 'home'),
  division: z.string().trim().max(60, 'e_invalid').transform((v) => v || null),
});
const minutesBetween = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 60000;

/**
 * Edit a training or a game from Admin or Coach → Events → ⋯ → Edit: title (opponent), date and times, meeting time and
 * point, place; a training's focus and website setting; a game's type (league or friendly), home / away and division.
 * The team stays (its players' replies hang on it). A completed training or a played game is not changed. A game's
 * warm-up and briefing move with the kick-off; a postponed game with a new date is scheduled again. RLS: admins
 * (admin_all), the team's coaches (sessions_write / matches_write); the tables' checks mirror the ones here.
 */
export async function updateSport(fd: FormData): Promise<void> {
  const p = sportEdit.safeParse(Object.fromEntries(['event_id', 'type', 'kind', 'title', 'date', 'start', 'end', 'meet', 'meeting_point', 'description', 'home_away', 'division'].map((k) => [k, String(fd.get(k) ?? '')])));
  if (!p.success) back(fd, p.error.issues[0]?.message?.startsWith('e_') ? p.error.issues[0].message : 'e_invalid');
  const v = p.data;
  if ((v.type === 'training') !== (v.kind === 'training')) back(fd, 'e_invalid');
  if (meetingTime(v.meet, v.start) === 'bad') back(fd, 'e_meet');
  const member = await requireMember();
  const supabase = await getSupabase();
  if (!supabase) back(fd, 'e_error');
  const start = helsinkiToIso(v.date, v.start);
  // a meeting time left as it was moves with a new start, keeping its distance (a changed one is taken as typed)
  const keptMeet = (oldMeet: string | null, oldStart: string, newStart: string) =>
    oldMeet && v.meet === helsinkiParts(oldMeet).time && oldStart !== newStart ? new Date(Date.parse(oldMeet) + minutesBetween(oldStart, newStart) * 60000).toISOString() : null;
  const fail = (error: { code?: string; message?: string } | null) => {
    console.error('[events] sport update refused', { code: error?.code, message: error?.message });
    back(fd, !error || error.code === '42501' ? 'e_notYours' : error.code === '23514' ? 'e_invalid' : 'e_error');
  };

  if (v.type === 'training') {
    const { data: old } = await supabase.from('training_sessions').select('id, starts_at, status, meet_at').eq('id', v.event_id).maybeSingle();
    if (!old) back(fd, 'e_notYours');
    if (old.status === 'completed') back(fd, 'e_done');
    if (v.date < helsinkiToday() && v.date !== helsinkiParts(old.starts_at).date) back(fd, 'e_date');
    if (!v.end || v.end <= v.start) back(fd, 'e_end');
    const place = await resolveLocation(supabase, fd, member.id);
    if ('error' in place) back(fd, place.error);
    const { data, error } = await supabase.from('training_sessions').update({
      title: v.title, focus: v.description, starts_at: start, ends_at: helsinkiToIso(v.date, v.end),
      meet_at: keptMeet(old.meet_at, old.starts_at, start) ?? (v.meet ? helsinkiToIso(v.date, v.meet) : null), meeting_point: v.meeting_point, location_id: place.id, public: fd.get('public') === 'on',
    }).eq('id', v.event_id).select('id');
    if (error || !data?.length) fail(error);
    refresh(); revalidatePath('/', 'layout');
    back(fd, 'e_updated');
  }

  const { data: old } = await supabase.from('matches').select('id, kickoff_at, status, meet_at, warmup_at, briefing_at').eq('id', v.event_id).maybeSingle();
  if (!old) back(fd, 'e_notYours');
  if (old.status === 'played') back(fd, 'e_done');
  if (v.date < helsinkiToday() && v.date !== helsinkiParts(old.kickoff_at).date) back(fd, 'e_date');
  if (v.kind === 'game' && !v.division) back(fd, 'e_division');
  const place = await resolveLocation(supabase, fd, member.id);
  if ('error' in place) back(fd, place.error);
  // warm-up and briefing keep their distance to the kick-off; the meeting time is the one on the form (or the standard)
  const shift = minutesBetween(old.kickoff_at, start);
  const moved = (iso: string | null) => (iso ? new Date(Date.parse(iso) + shift * 60000).toISOString() : null);
  const meet = keptMeet(old.meet_at, old.kickoff_at, start) ?? (v.meet ? helsinkiToIso(v.date, v.meet) : minus(start, PROTOCOL_DEFAULTS.meet));
  const step = (iso: string | null) => (iso && iso >= meet && iso <= start ? iso : null);
  const dateChanged = helsinkiParts(old.kickoff_at).date !== v.date || helsinkiParts(old.kickoff_at).time !== v.start;
  const { data, error } = await supabase.from('matches').update({
    event_type: v.kind, opponent: v.title, division: v.division, home_away: v.home_away, kickoff_at: start,
    meet_at: meet, warmup_at: step(moved(old.warmup_at)), briefing_at: step(moved(old.briefing_at)),
    meeting_point: v.meeting_point, location_id: place.id,
    ...(old.status === 'postponed' && dateChanged ? { status: 'scheduled' } : {}),
  }).eq('id', v.event_id).select('id');
  if (error || !data?.length) fail(error);
  refresh(); revalidatePath(`/coach/matches/${v.event_id}`); revalidatePath('/', 'layout');
  back(fd, 'e_updated');
}

/** Cancel or restore a training or a game (a completed training or a played game stays as it is). */
export async function setSportStatus(fd: FormData): Promise<void> {
  const p = z.object({ event_id: uuid, type: z.enum(['training', 'game']), status: z.enum(['scheduled', 'cancelled']) })
    .safeParse({ event_id: fd.get('event_id'), type: fd.get('type'), status: fd.get('status') });
  if (!p.success) back(fd, 'e_invalid');
  await requireMember();
  const supabase = await getSupabase();
  if (!supabase) back(fd, 'e_error');
  const { data, error } = p.data.type === 'training'
    ? await supabase.from('training_sessions').update({ status: p.data.status }).eq('id', p.data.event_id).neq('status', 'completed').select('id')
    : await supabase.from('matches').update({ status: p.data.status }).eq('id', p.data.event_id).neq('status', 'played').select('id');
  if (error || !data?.length) back(fd, 'e_notYours');
  refresh(); revalidatePath('/', 'layout');
  back(fd, p.data.status === 'cancelled' ? 'e_cancelled' : 'e_restored');
}

/** An admin takes a sign-up off an event (a member's answer or a website sign-up; RLS: admin_all). */
export async function removeSignup(fd: FormData): Promise<void> {
  await requireMember();
  const id = uuid.safeParse(fd.get('signup'));
  if (!id.success) back(fd, 'e_invalid');
  const supabase = await getSupabase();
  if (!supabase) back(fd, 'e_error');
  const { data, error } = await supabase.from('event_signups').delete().eq('id', id.data).select('id');
  if (error || !data?.length) back(fd, 'e_notYours');
  refresh();
  back(fd, 'e_signupRemoved');
}

/**
 * A member answers "I'm in" / "Can't make it" to a club event that is open for sign-up, in place (no reload). The
 * database checks the rest (guard_event_signup, 0099): the event is open, not full, not a tryout, and the member active.
 */
export async function answerEvent(input: { event: string; answer: string }): Promise<{ ok: boolean; code?: 'full' | 'closed' | 'hold' | 'error' }> {
  const member = await requireMember();
  const p = z.object({ event: uuid, answer: z.enum(['yes', 'no']) }).safeParse(input);
  if (!p.success) return { ok: false, code: 'error' };
  const supabase = await getSupabase();
  if (!supabase) return { ok: false, code: 'error' };
  const { data: mine } = await supabase.from('event_signups').select('id').eq('event_id', p.data.event).eq('profile_id', member.id).maybeSingle();
  const { error } = mine
    ? await supabase.from('event_signups').update({ answer: p.data.answer }).eq('id', mine.id)
    : await supabase.from('event_signups').insert({ event_id: p.data.event, source: 'member', profile_id: member.id, answer: p.data.answer });
  if (error) {
    console.error('[events] sign-up refused', { code: error.code, message: error.message });
    return { ok: false, code: /fees overdue/.test(error.message) ? 'hold' : /full/i.test(error.message) ? 'full' : error.code === '42501' || /closed|open/i.test(error.message) ? 'closed' : 'error' };
  }
  refresh();
  return { ok: true };
}

/** Cancel or restore an event (players and the website then show it as cancelled). */
export async function setEventStatus(fd: FormData): Promise<void> {
  const id = uuid.safeParse(fd.get('event_id'));
  const status = z.enum(['scheduled', 'cancelled']).safeParse(fd.get('status'));
  if (!id.success || !status.success) back(fd, 'e_invalid');
  const supabase = await getSupabase();
  await requireMember();
  if (!supabase) back(fd, 'e_error');
  const { data, error } = await supabase.from('club_events').update({ status: status.data }).eq('id', id.data).select('id');
  if (error || !data?.length) back(fd, 'e_notYours'); // RLS: not an event this member may change
  refresh();
  back(fd, status.data === 'cancelled' ? 'e_cancelled' : 'e_restored');
}

// ---------- attendees: answer for a player, add attendees by hand (migration 0077) ----------
const sport = z.object({ kind: z.enum(['training', 'game']), event: uuid });
const tableFor = (kind: 'training' | 'game') => (kind === 'training' ? { table: 'session_attendance', col: 'session_id', guest: 'session_id' } as const : { table: 'match_availability', col: 'match_id', guest: 'match_id' } as const);

/**
 * An admin or the team's coach signs a player in or out for them (a player who cannot use the app), also after the
 * start. A player who was not invited gets a reply row. RLS decides who may (admin_all, the team's coaches); the database
 * keeps the answer time (guard_event_reply, 0029).
 */
export async function answerFor(fd: FormData): Promise<void> {
  await requireMember();
  const p = sport.extend({ player: uuid, availability: z.enum(['yes', 'no', 'pending']) }).safeParse(Object.fromEntries(['kind', 'event', 'player', 'availability'].map((k) => [k, fd.get(k)])));
  if (!p.success) back(fd, 'e_invalid');
  const supabase = await getSupabase();
  if (!supabase) back(fd, 'e_error');
  const { table, col } = tableFor(p.data.kind);
  const { data, error } = await supabase.from(table).upsert({ [col]: p.data.event, player_id: p.data.player, availability: p.data.availability }, { onConflict: `${col},player_id` }).select('player_id');
  if (error || !data?.length) { console.error('[events] answer refused', { code: error?.code, message: error?.message }); back(fd, 'e_notYours'); }
  refresh();
  back(fd, p.data.availability === 'yes' ? 'e_signedIn' : p.data.availability === 'no' ? 'e_signedOut' : 'e_replyCleared');
}

/**
 * Add an attendee by hand: a club player who was not invited (an ordinary reply, signed in), a try-out or join applicant,
 * or a walk-in by name (a guest of this event, migration 0077).
 */
export async function addAttendee(fd: FormData): Promise<void> {
  await requireMember();
  const p = sport.extend({ who: z.string().max(60), name: z.string().trim().max(120) }).safeParse(Object.fromEntries(['kind', 'event', 'who', 'name'].map((k) => [k, String(fd.get(k) ?? '')])));
  if (!p.success) back(fd, 'e_invalid');
  const supabase = await getSupabase();
  if (!supabase) back(fd, 'e_error');
  const { table, col, guest } = tableFor(p.data.kind);
  const [kind, id] = p.data.who.split(':') as [string, string | undefined];
  let error: { code?: string; message?: string } | null = null;
  if (kind === 'p' && id && uuid.safeParse(id).success) {
    ({ error } = await supabase.from(table).upsert({ [col]: p.data.event, player_id: id, availability: 'yes' }, { onConflict: `${col},player_id` }));
  } else if ((kind === 'tryout' || kind === 'enrolment') && id && uuid.safeParse(id).success) {
    // the applicant's name from the requests the staff may read (no contact details are copied)
    const { data: reqs } = await supabase.rpc('coach_requests', { p_all: true });
    const r = ((reqs ?? []) as { kind: string; id: string; first_name: string; last_name: string }[]).find((x) => x.kind === kind && x.id === id);
    if (!r) back(fd, 'e_invalid');
    ({ error } = await supabase.from('event_guests').insert({ [guest]: p.data.event, [kind === 'tryout' ? 'tryout_id' : 'enrolment_id']: id, name: `${r!.first_name} ${r!.last_name}`.trim() }));
  } else if (kind === 's' && id && uuid.safeParse(id).success) {
    // a coach or admin: their own kind of answer (coach_replies, 0072), not a guest. RLS: admins for anyone, a coach only themselves
    ({ error } = await supabase.from('coach_replies').upsert({ event_kind: p.data.kind === 'game' ? 'match' : 'practice', event_id: p.data.event, profile_id: id, availability: 'yes' }, { onConflict: 'event_kind,event_id,profile_id' }));
  } else if (kind === 'name' && p.data.name.length >= 2) {
    ({ error } = await supabase.from('event_guests').insert({ [guest]: p.data.event, name: p.data.name }));
  } else back(fd, 'e_attendeeMissing');
  if (error) { console.error('[events] attendee refused', { code: error.code, message: error.message }); back(fd, error.code === '23505' ? 'e_attendeeTwice' : error.code === '42P01' ? 'e_notInstalled' : 'e_notYours'); }
  refresh();
  back(fd, 'e_attendeeAdded');
}

/** An admin takes a coach's or staff member's answer off a training or game. */
export async function removeStaffAnswer(fd: FormData): Promise<void> {
  await requireArea('admin');
  const p = z.object({ event: uuid, profile: uuid }).safeParse({ event: fd.get('event'), profile: fd.get('profile') });
  if (!p.success) back(fd, 'e_invalid');
  const supabase = await getSupabase();
  if (!supabase) back(fd, 'e_error');
  const { data, error } = await supabase.from('coach_replies').delete().eq('event_id', p.data.event).eq('profile_id', p.data.profile).select('id');
  if (error || !data?.length) back(fd, 'e_notYours');
  refresh();
  back(fd, 'e_replyCleared');
}

/** Take a guest off a training or game. */
export async function removeGuest(fd: FormData): Promise<void> {
  await requireMember();
  const id = uuid.safeParse(fd.get('guest'));
  if (!id.success) back(fd, 'e_invalid');
  const supabase = await getSupabase();
  if (!supabase) back(fd, 'e_error');
  const { data, error } = await supabase.from('event_guests').delete().eq('id', id.data).select('id');
  if (error || !data?.length) back(fd, 'e_notYours');
  refresh();
  back(fd, 'e_guestRemoved');
}

/**
 * Sign a player in or out (or clear the answer) from the replies sheet, in place: no page reload, so the coach can go
 * down the list. The same rules as answerFor (RLS: admins and the team's coaches).
 */
export async function answerInline(input: { kind: string; event: string; player: string; availability: string }): Promise<{ ok: boolean }> {
  await requireMember();
  const p = sport.extend({ player: uuid, availability: z.enum(['yes', 'no', 'pending']) }).safeParse(input);
  if (!p.success) return { ok: false };
  const supabase = await getSupabase();
  if (!supabase) return { ok: false };
  const { table, col } = tableFor(p.data.kind);
  const { data, error } = await supabase.from(table).upsert({ [col]: p.data.event, player_id: p.data.player, availability: p.data.availability }, { onConflict: `${col},player_id` }).select('player_id');
  if (error || !data?.length) { console.error('[events] inline answer refused', { code: error?.code, message: error?.message }); return { ok: false }; }
  refresh();
  return { ok: true };
}

/**
 * "Remind": email the roster players who have not replied (migration 0091). Each player gets it at most once per event,
 * so pressing it again sends nothing new. Returns how many emails were queued, or why nothing could be sent.
 */
export async function remindNow(input: { kind: string; event: string }): Promise<{ ok: boolean; sent: number; code?: 'notInstalled' | 'notYours' | 'invalid' | 'error' }> {
  await requireMember();
  const p = sport.safeParse(input);
  if (!p.success) return { ok: false, sent: 0, code: 'invalid' };
  const supabase = await getSupabase();
  if (!supabase) return { ok: false, sent: 0, code: 'error' };
  const { data, error } = await supabase.rpc('remind_no_replies', { p_kind: p.data.kind, p_event: p.data.event });
  if (error) {
    console.error('[events] remind refused', { code: error.code, message: error.message });
    return { ok: false, sent: 0, code: error.code === 'PGRST202' || error.code === '42883' ? 'notInstalled' : error.code === '42501' ? 'notYours' : 'error' };
  }
  return { ok: true, sent: Number(data ?? 0) };
}
