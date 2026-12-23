import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Player announcement posters (Admin → Website → Player announcement): a new signing, a contract extension (a player
 * staying for another season) or a farewell, for one player.
 * The website's rule decides who can be chosen: every player except those who removed themselves from the club website
 * (players.website_hidden, opt-out since migration 0042). A database without 0042 falls back to the older consent
 * (players.show_publicly).
 * Farewell numbers come from Palloliitto when the player is linked to their Palloliitto entry (federation_players.player_id,
 * set on Admin → Palloliitto players): the official league and cup games and goals the nightly sync stored, and the
 * first and last season. Otherwise from the app's own records. Former players who never had an app account can be
 * chosen from the Palloliitto data ("fed:<id>"); players hidden by the club (federation_players.hidden) never. The details
 * come from the club's data: shirt number (latest team), position, nationality, and for a farewell the seasons, games
 * (match squads of played games) and goals (not voided). The message, previous club and contract end are typed by the admin.
 */
export const ANNOUNCE_KINDS = ['welcome', 'extension', 'farewell', 'tryout'] as const;
/** The kinds about one player (the tryout poster is about an event: date, time and place typed by the admin). */
export const PLAYER_KINDS = ['welcome', 'extension', 'farewell'] as const;
/** "{name}" in a message is replaced by the player's first name. */
export const fillName = (message: string, firstName: string) => message.replace(/\{name\}/gi, firstName);
export type AnnounceKind = (typeof ANNOUNCE_KINDS)[number];
export const SAMPLE_PLAYER = 'sample';
/** A player known only from Palloliitto's data: "fed:" and the service's player id. */
export const FED_PREFIX = 'fed:';
export const FED_ID = /^fed:[\w-]{1,60}$/;
export type StatsSource = 'palloliitto' | 'app';
export const ANNOUNCE_LIMITS = { message: 160, from: 40, until: 20, place: 60, address: 80, who: 60, bring: 60, signup: 50 } as const;
/** The line used when the admin leaves the message empty. */
export const DEFAULT_MESSAGE: Record<AnnounceKind, string> = {
  welcome: 'Welcome to the club! We can’t wait to see you on the pitch.',
  extension: '{name} is an Afro Foot player for the next season!',
  farewell: 'Thank you for the shared memories.',
  tryout: 'All levels welcome. Come and show us what you’ve got!',
};
/** The tryout poster's lines when the admin leaves them empty. */
export const TRYOUT_DEFAULTS = { who: 'Men · Women · 16+', bring: 'Boots · Shin pads · Water', signup: 'Sign up: afrofoot.club/tryout' } as const;

export type AnnouncePlayer = {
  firstName: string; lastName: string; shirt: number | null; position: string | null; nationality: string | null;
  seasons: { from: number; to: number } | null; games: number; goals: number;
  /** where seasons, games and goals come from (null: the sample) */
  source: StatsSource | null;
};

export function samplePlayer(kind: AnnounceKind): AnnouncePlayer {
  if (kind === 'extension') return { firstName: 'Kwame', lastName: 'Virtanen', shirt: 17, position: 'midfielder', nationality: 'GH', seasons: { from: 2024, to: 2026 }, games: 41, goals: 7, source: null };
  return kind === 'welcome'
    ? { firstName: 'Kwame', lastName: 'Virtanen', shirt: 17, position: 'midfielder', nationality: 'GH', seasons: null, games: 0, goals: 0, source: null }
    : { firstName: 'Yusuf', lastName: 'Ahmed', shirt: 9, position: 'forward', nationality: 'FI', seasons: { from: 2021, to: 2026 }, games: 84, goals: 23, source: null };
}

/** The players who can be announced (not hidden from the website), by surname; former players too, for a farewell. */
export async function announceablePlayers(db: SupabaseClient) {
  const list = (col: 'website_hidden' | 'show_publicly') =>
    db.from('players').select('id, first_name, last_name').eq(col, col === 'show_publicly').order('last_name').order('first_name').limit(1000);
  let { data, error } = await list('website_hidden');
  if (error?.code === '42703') ({ data, error } = await list('show_publicly'));   // before migration 0042
  if (error) console.error('[announce] players refused', { code: error.code, message: error.message });
  return (data ?? []) as { id: string; first_name: string; last_name: string }[];
}

/**
 * Former and current players known only from Palloliitto (not linked to an app player, not hidden by the club, with
 * official games for the club), for a farewell. Empty when the Palloliitto sync is not installed.
 */
export async function palloliittoOnlyPlayers(db: SupabaseClient) {
  const clubTeams = await clubTeamIds(db);
  if (!clubTeams.length) return [];
  const { data, error } = await db.from('federation_players').select('external_id, display_name')
    .is('player_id', null).eq('hidden', false).in('team_external_id', clubTeams).order('display_name').limit(1000);
  if (error || !data?.length) return [];
  // only those with official games for the club
  const { data: stats } = await db.from('federation_player_stats').select('player_external_id').in('player_external_id', data.map((x) => x.external_id)).gt('appearances', 0);
  const played = new Set(((stats ?? []) as { player_external_id: string }[]).map((x) => x.player_external_id));
  return (data as { external_id: string; display_name: string }[]).filter((x) => played.has(x.external_id)).map((x) => ({ id: `${FED_PREFIX}${x.external_id}`, name: x.display_name }));
}

// The Palloliitto tables are filled by the sync and have no foreign keys between them: each step is its own query.
async function clubTeamIds(db: SupabaseClient): Promise<string[]> {
  const { data, error } = await db.from('federation_teams').select('external_id').eq('is_club', true);
  return error ? [] : ((data ?? []) as { external_id: string }[]).map((x) => x.external_id);
}

type FedTotals = { seasons: { from: number; to: number } | null; games: number; goals: number; shirt: number | null; name: string; position: string | null };
/** Official league and cup totals of one Palloliitto player of the club (null without games, hidden, or no sync). */
async function palloliittoTotals(db: SupabaseClient, by: { player: string } | { external: string }): Promise<FedTotals | null> {
  const clubTeams = await clubTeamIds(db);
  if (!clubTeams.length) return null;
  let q = db.from('federation_players').select('external_id, display_name, shirt_number, position, hidden').in('team_external_id', clubTeams);
  q = 'player' in by ? q.eq('player_id', by.player) : q.eq('external_id', by.external);
  const { data, error } = await q.limit(1).maybeSingle();
  if (error || !data) return null;
  const fp = data as { external_id: string; display_name: string; shirt_number: number | null; position: string | null; hidden: boolean };
  if (fp.hidden) return null;
  const { data: st } = await db.from('federation_player_stats').select('competition_external_id, appearances, goals').eq('player_external_id', fp.external_id);
  const stats = (st ?? []) as { competition_external_id: string; appearances: number; goals: number }[];
  if (!stats.length) return null;
  const { data: comps } = await db.from('federation_competitions').select('external_id, season, kind').in('external_id', stats.map((x) => x.competition_external_id));
  const comp = new Map(((comps ?? []) as { external_id: string; season: number | null; kind: string }[]).map((c) => [c.external_id, c]));
  const rows = stats.filter((x) => ['league', 'cup'].includes(comp.get(x.competition_external_id)?.kind ?? ''));
  const games = rows.reduce((a, x) => a + (x.appearances ?? 0), 0);
  if (!games) return null;
  const years = rows.filter((x) => x.appearances > 0).map((x) => comp.get(x.competition_external_id)?.season).filter((y): y is number => !!y);
  return {
    seasons: years.length ? { from: Math.min(...years), to: Math.max(...years) } : null, games, goals: rows.reduce((a, x) => a + (x.goals ?? 0), 0),
    shirt: fp.shirt_number, name: fp.display_name, position: fp.position,
  };
}

/** A player known only from Palloliitto (farewell): name, shirt, position and totals; the surname is the last word. */
export async function loadPalloliittoPlayer(db: SupabaseClient, id: string): Promise<AnnouncePlayer | null> {
  if (!FED_ID.test(id)) return null;
  const t = await palloliittoTotals(db, { external: id.slice(FED_PREFIX.length) });
  if (!t) return null;
  const parts = t.name.trim().split(/\s+/);
  return { firstName: parts.length > 1 ? parts.slice(0, -1).join(' ') : '', lastName: parts.at(-1) ?? t.name, shirt: t.shirt, position: t.position, nationality: null,
    seasons: t.seasons, games: t.games, goals: t.goals, source: 'palloliitto' };
}

export async function loadAnnouncePlayer(db: SupabaseClient, id: string): Promise<AnnouncePlayer | null> {
  const cols = 'first_name, last_name, position, nationality';
  let r = await db.from('players').select(`${cols}, website_hidden`).eq('id', id).maybeSingle();
  let allowed = (x: Record<string, unknown>) => x.website_hidden !== true;
  if (r.error?.code === '42703') { r = await db.from('players').select(`${cols}, show_publicly`).eq('id', id).maybeSingle(); allowed = (x) => x.show_publicly === true; }
  const p = r.data as { first_name: string; last_name: string; position: string | null; nationality: string[] | null } | null;
  if (!p || !allowed(p as unknown as Record<string, unknown>)) return null;
  const [{ data: teams }, { data: squads }, { count: goals }] = await Promise.all([
    db.from('team_players').select('jersey_number, team_seasons!inner(seasons!inner(starts_on, ends_on))').eq('player_id', id),
    db.from('match_squad').select('match_id, matches!inner(status)').eq('player_id', id).in('status', ['starter', 'substitute']).eq('matches.status', 'played'),
    db.from('match_events').select('id', { count: 'exact', head: true }).eq('player_id', id).eq('side', 'us').eq('voided', false).in('type', ['goal', 'penalty_scored']),
  ]);
  const rows = ((teams ?? []) as unknown as { jersey_number: number | null; team_seasons: { seasons: { starts_on: string; ends_on: string } } }[])
    .sort((a, b) => b.team_seasons.seasons.starts_on.localeCompare(a.team_seasons.seasons.starts_on));
  const years = rows.flatMap((r) => [Number(r.team_seasons.seasons.starts_on.slice(0, 4)), Number(r.team_seasons.seasons.ends_on.slice(0, 4))]);
  const shirt = rows.find((r) => r.jersey_number != null)?.jersey_number ?? null;
  const base = { firstName: p.first_name, lastName: p.last_name, position: p.position, nationality: (p.nationality as string[] | null)?.[0] ?? null };
  // linked to Palloliitto: the official league and cup totals
  const fed = await palloliittoTotals(db, { player: id });
  if (fed) return { ...base, shirt: shirt ?? fed.shirt, seasons: fed.seasons, games: fed.games, goals: fed.goals, source: 'palloliitto' };
  return {
    ...base, shirt, seasons: years.length ? { from: Math.min(...years), to: Math.max(...years) } : null,
    games: new Set(((squads ?? []) as { match_id: string }[]).map((s) => s.match_id)).size, goals: goals ?? 0, source: 'app',
  };
}

/**
 * Sponsors for the contract extension poster (Admin → Website → Sponsors, migration 0089): active ones with a logo.
 * The poster shows the main sponsor of the contract's year by default ("auto"), or the one the admin picks, or none.
 */
export type AnnounceSponsor = { id: string; name: string; tier: string; main_year: number | null; logo_path: string };
export async function announceSponsors(db: SupabaseClient): Promise<AnnounceSponsor[]> {
  const run = (cols: string) => db.from('sponsors').select(cols).eq('active', true).not('logo_path', 'is', null).order('sort_order').order('name');
  let res = await run('id, name, tier, main_year, logo_path');
  if (res.error) res = await run('id, name, tier, logo_path');   // before 0089 there is no main_year
  if (res.error) return [];
  return ((res.data ?? []) as unknown as AnnounceSponsor[]).map((s) => ({ ...s, main_year: s.main_year ?? null }));
}
/** The season a contract extension is for when no contract end is typed: this year, or next year from October on (Helsinki). */
export function comingSeason(now = new Date()): number {
  const [y = now.getUTCFullYear(), m = 1] = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', timeZone: 'Europe/Helsinki' }).format(now).split('-').map(Number);
  return m >= 10 ? y + 1 : y;
}
export const SPONSOR_AUTO = '', SPONSOR_NONE = 'none';
/** A sponsor logo's storage path (the sponsors_logo_path check of migration 0089). */
export const SPONSOR_LOGO = /^sponsors\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.png$/;
/** The sponsor on the poster and its label ("MAIN PARTNER <contract year>" for a main sponsor): the chosen one, none, or automatic. */
export function pickSponsor(list: AnnounceSponsor[], choice: string, year: number): (AnnounceSponsor & { label: string }) | null {
  if (choice === SPONSOR_NONE) return null;
  // automatic: that year's main sponsor, else one without a year, else the latest earlier one (a sponsor stays until replaced)
  const main = list.filter((x) => x.tier === 'main');
  const s = choice ? list.find((x) => x.id === choice)
    : main.find((x) => x.main_year === year) ?? main.find((x) => x.main_year === null)
      ?? main.filter((x) => (x.main_year ?? 0) < year).sort((a, b) => (b.main_year ?? 0) - (a.main_year ?? 0))[0];
  if (!s) return null;
  const label = s.tier === 'main' ? `MAIN PARTNER ${year}` : s.tier === 'official' ? 'OFFICIAL PARTNER' : 'PARTNER';
  return { ...s, label };
}

/**
 * Who a new signing or a contract extension is about: a player, a goalkeeper (a player shown as GOALKEEPER whatever
 * position is on record) or a staff member (Admin → Website → Staff page, active ones; their title is shown).
 */
export const ANNOUNCE_ROLES = ['player', 'keeper', 'staff'] as const;
export type AnnounceRole = (typeof ANNOUNCE_ROLES)[number];
export const ROLE_KINDS: readonly AnnounceKind[] = ['welcome', 'extension'];
export const SAMPLE_STAFF = 'sample';
/** The default lines for a staff member (a player's are in DEFAULT_MESSAGE). */
export const STAFF_MESSAGE: Record<'welcome' | 'extension', string> = {
  welcome: 'Welcome to the club, {name}! Great to have you with us.',
  extension: '{name} stays with Afro Foot for the next season!',
};
const STAFF_TYPE: Record<string, string> = { head_coach: 'Head coach', assistant_coach: 'Assistant coach', goalkeeper_coach: 'Goalkeeper coach', manager: 'Team manager', physio: 'Physiotherapist', analyst: 'Analyst', board: 'Board member', other: 'Staff' };

export async function announceableStaff(db: SupabaseClient) {
  const { data, error } = await db.from('staff_members').select('id, first_name, last_name').eq('active', true).order('last_name').order('first_name').limit(300);
  if (error) console.error('[announce] staff refused', { code: error.code, message: error.message });
  return (data ?? []) as { id: string; first_name: string; last_name: string }[];
}
/** A staff member as an announcement "player": the title (or the kind of role) where a player's position goes. */
export async function loadAnnounceStaff(db: SupabaseClient, id: string): Promise<AnnouncePlayer | null> {
  const { data } = await db.from('staff_members').select('first_name, last_name, type, title').eq('id', id).eq('active', true).maybeSingle();
  if (!data) return null;
  const s = data as { first_name: string; last_name: string; type: string; title: string | null };
  return { firstName: s.first_name, lastName: s.last_name, shirt: null, position: (s.title || STAFF_TYPE[s.type] || 'Staff').toUpperCase(), nationality: null, seasons: null, games: 0, goals: 0, source: null };
}
export const sampleStaff = (): AnnouncePlayer => ({ firstName: 'Samuel', lastName: 'Okafor', shirt: null, position: 'HEAD COACH', nationality: null, seasons: null, games: 0, goals: 0, source: null });

/** Which figures the contract extension poster shows: the last season played, the whole time at the club, or none. */
export const STAT_SCOPES = ['season', 'career', 'none'] as const;
export type StatScope = (typeof STAT_SCOPES)[number];
export type PosterStats = { caption: string; items: { value: number; label: string }[] };

const statLabel = (n: number, one: string, many: string) => (n === 1 ? one : many);
type Tally = { years: number[]; games: number; goals: number; assists: number; cleanSheets: number | null };

function posterStats(t: Tally, keeper: boolean, scope: 'season' | 'career'): PosterStats | null {
  if (!t.games) return null;
  const from = Math.min(...t.years), to = Math.max(...t.years);
  const caption = scope === 'season' ? `${to} SEASON` : t.years.length ? (from === to ? `AT AFRO FOOT · ${from}` : `AT AFRO FOOT · ${from}–${to}`) : 'AT AFRO FOOT';
  const items = [{ value: t.games, label: statLabel(t.games, 'GAME', 'GAMES') }];
  if (keeper) {
    if (t.cleanSheets != null) items.push({ value: t.cleanSheets, label: statLabel(t.cleanSheets, 'CLEAN SHEET', 'CLEAN SHEETS') });
    const seasons = new Set(t.years).size;
    if (scope === 'career' && seasons) items.push({ value: seasons, label: statLabel(seasons, 'SEASON', 'SEASONS') });
  } else {
    items.push({ value: t.goals, label: statLabel(t.goals, 'GOAL', 'GOALS') }, { value: t.assists, label: statLabel(t.assists, 'ASSIST', 'ASSISTS') });
  }
  return { caption, items };
}

/** Palloliitto figures (league and cup) of one club player; clean sheets from the club's line-ups (migration 0098). */
async function palloliittoTally(db: SupabaseClient, id: string, keeper: boolean, scope: 'season' | 'career'): Promise<Tally | null> {
  const clubTeams = await clubTeamIds(db);
  if (!clubTeams.length) return null;
  let q = db.from('federation_players').select('external_id, hidden').in('team_external_id', clubTeams);
  q = FED_ID.test(id) ? q.eq('external_id', id.slice(FED_PREFIX.length)) : q.eq('player_id', id);
  const { data: fp } = await q.limit(1).maybeSingle();
  if (!fp || (fp as { hidden: boolean }).hidden) return null;
  const ext = (fp as { external_id: string }).external_id;
  const { data: st } = await db.from('federation_player_stats').select('competition_external_id, appearances, goals, assists').eq('player_external_id', ext);
  const stats = (st ?? []) as { competition_external_id: string; appearances: number; goals: number; assists: number }[];
  if (!stats.length) return null;
  const { data: comps } = await db.from('federation_competitions').select('external_id, season, kind').in('external_id', stats.map((x) => x.competition_external_id));
  const comp = new Map(((comps ?? []) as { external_id: string; season: number | null; kind: string }[]).filter((c) => ['league', 'cup'].includes(c.kind)).map((c) => [c.external_id, c]));
  let rows = stats.filter((x) => comp.has(x.competition_external_id) && x.appearances > 0);
  if (!rows.length) return null;
  const yearOf = (c: string) => comp.get(c)?.season ?? null;
  const last = Math.max(...rows.map((x) => yearOf(x.competition_external_id) ?? 0));
  if (scope === 'season') rows = rows.filter((x) => (yearOf(x.competition_external_id) ?? 0) === last);
  const tally: Tally = {
    years: rows.map((x) => yearOf(x.competition_external_id)).filter((y): y is number => !!y),
    games: rows.reduce((a, x) => a + x.appearances, 0), goals: rows.reduce((a, x) => a + (x.goals ?? 0), 0), assists: rows.reduce((a, x) => a + (x.assists ?? 0), 0),
    cleanSheets: null,
  };
  if (keeper) {
    const { data: ln, error } = await db.from('federation_match_lineups').select('match_external_id, started, goalkeeper').eq('player_external_id', ext);
    const lineups = (ln ?? []) as { match_external_id: string; started: boolean; goalkeeper: boolean }[];
    if (!error && lineups.length) {
      // the service marks the goalkeeper in its line-ups; if it marks no one at all, a keeper's started games count
      const { count } = await db.from('federation_match_lineups').select('match_external_id', { count: 'exact', head: true }).eq('goalkeeper', true);
      const inGoal = lineups.filter((l) => l.goalkeeper || (!count && l.started)).map((l) => l.match_external_id);
      const { data: ms } = inGoal.length ? await db.from('federation_matches').select('competition_external_id, home_external_id, home_goals, away_goals, status').in('external_id', inGoal) : { data: [] };
      const seasons = new Set(rows.map((x) => x.competition_external_id).map(yearOf));
      tally.cleanSheets = ((ms ?? []) as { competition_external_id: string; home_external_id: string | null; home_goals: number | null; away_goals: number | null; status: string }[])
        .filter((m) => comp.has(m.competition_external_id) && (scope === 'career' || seasons.has(yearOf(m.competition_external_id))) && ['played', 'forfeited'].includes(m.status))
        .filter((m) => (clubTeams.includes(m.home_external_id ?? '') ? m.away_goals : m.home_goals) === 0).length;
    }
  }
  return tally;
}

/** The club's own match records (players not linked to Palloliitto): squads of played games, goals, assists, clean sheets. */
async function appTally(db: SupabaseClient, id: string, keeper: boolean, scope: 'season' | 'career'): Promise<Tally | null> {
  if (FED_ID.test(id)) return null;
  const { data: sq } = await db.from('match_squad').select('match_id, status, position, matches!inner(status, kickoff_at, goals_against)').eq('player_id', id).in('status', ['starter', 'substitute']).eq('matches.status', 'played');
  let games = ((sq ?? []) as unknown as { match_id: string; status: string; position: string | null; matches: { kickoff_at: string; goals_against: number | null } }[])
    .map((s) => ({ ...s, year: Number(s.matches.kickoff_at.slice(0, 4)) }));
  if (!games.length) return null;
  const last = Math.max(...games.map((g) => g.year));
  if (scope === 'season') games = games.filter((g) => g.year === last);
  const ids = [...new Set(games.map((g) => g.match_id))];
  const [{ count: goals }, { count: assists }] = await Promise.all([
    db.from('match_events').select('id', { count: 'exact', head: true }).in('match_id', ids).eq('player_id', id).eq('side', 'us').eq('voided', false).in('type', ['goal', 'penalty_scored']),
    db.from('match_events').select('id', { count: 'exact', head: true }).in('match_id', ids).eq('assist_player_id', id).eq('side', 'us').eq('voided', false),
  ]);
  return {
    years: games.map((g) => g.year), games: ids.length, goals: goals ?? 0, assists: assists ?? 0,
    cleanSheets: keeper ? games.filter((g) => g.status === 'starter' && g.position === 'goalkeeper' && g.matches.goals_against === 0).length : null,
  };
}

/**
 * The figures for the contract extension poster: a player's games, goals and assists, or a goalkeeper's games and clean
 * sheets (and seasons over a career), from Palloliitto when the player is linked to it, else from the club's own records.
 * Null when there is nothing to show (no games, hidden player, or the scope is "none").
 */
export async function loadPosterStats(db: SupabaseClient, id: string, keeper: boolean, scope: StatScope): Promise<PosterStats | null> {
  if (scope === 'none') return null;
  if (id === SAMPLE_PLAYER) return samplePosterStats(keeper, scope);
  const t = (await palloliittoTally(db, id, keeper, scope)) ?? (await appTally(db, id, keeper, scope));
  return t ? posterStats(t, keeper, scope) : null;
}
export const samplePosterStats = (keeper: boolean, scope: 'season' | 'career'): PosterStats | null => posterStats(
  scope === 'season'
    ? { years: [2026], games: 18, goals: 7, assists: 4, cleanSheets: 6 }
    : { years: [2024, 2025, 2026], games: 41, goals: 12, assists: 9, cleanSheets: 13 },
  keeper, scope);
