/**
 * Maps answers of the Torneopal "taso" REST API (Palloliitto results service) to the federation_* tables
 * (migrations 0011, 0040). Pure functions, no I/O: tested against trimmed real answers in ../fixtures (map.test.ts).
 * Field names verified against real getTeam / getGroup / getMatches answers for Afro Foot Club (team 35118195), 2026.
 */

type Json = Record<string, unknown>;
const str = (v: unknown): string => (v === null || v === undefined ? '' : String(v)).trim();
const int = (v: unknown): number => { const n = Number.parseInt(str(v), 10); return Number.isFinite(n) ? n : 0; };
const intOrNull = (v: unknown): number | null => { const s = str(v); if (!/^\d+$/.test(s)) return null; return Number.parseInt(s, 10); };
const https = (v: unknown): string | null => (/^https:\/\/\S+$/.test(str(v)) ? str(v) : null);

/**
 * The stream link a team added to a game in Taso ("Streamin linkki"): the address in `stream`, else the one inside the
 * HTML of `stream_url`. Always https, no quotes, spaces or sign-in details; null when there is none or it is not a web address.
 */
export function streamOf(m: Json): string | null {
  let s = str(m.stream) || (/href=["']([^"']+)["']/i.exec(str(m.stream_url))?.[1] ?? str(m.stream_url));
  s = s.replace(/&amp;/g, '&').trim();
  if (!s || /[\s"'<>]/.test(s)) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = `https://${s.replace(/^\/+/, '')}`;
  try {
    const u = new URL(s);
    if ((u.protocol !== 'https:' && u.protocol !== 'http:') || u.username || u.password || !/\.[a-z]{2,}$/i.test(u.hostname)) return null;
    u.protocol = 'https:';
    return u.href.length <= 500 && !/["'<>\s]/.test(u.href) ? u.href : null;
  } catch { return null; }
}

export type CompetitionKind = 'league' | 'cup' | 'friendly';

/** One group of one category of one competition, e.g. "etejp26/M4/4" (Etelä 2026, Miesten Nelonen, group 4). */
export const groupKey = (competitionId: unknown, categoryId: unknown, groupId: unknown): string => `${str(competitionId)}/${str(categoryId)}/${str(groupId)}`;

/** Season year: the competition's own field, else the 4-digit year in its name ("Etelä Jalkapallo 2026"). */
export function seasonOf(o: Json): number | null {
  const s = str(o.competition_season);
  if (/^\d{4}$/.test(s)) return Number(s);
  const m = str(o.competition_name).match(/(19|20)\d{2}/);
  return m ? Number(m[0]) : null;
}

/** League (official group stage), cup (knockout) or friendly (practice games). */
export function kindOf(o: Json): CompetitionKind {
  if (str(o.competition_officiality) === 'practice' || /harjoitus/i.test(str(o.category_name))) return 'friendly';
  if (/knockout|cup/i.test(str(o.group_type)) || /\bcup\b/i.test(`${str(o.category_name)} ${str(o.competition_name)}`)) return 'cup';
  return 'league';
}

export interface CompetitionRow {
  external_id: string; name: string; category: string; season_label: string; season: number | null; kind: CompetitionKind; group_name: string;
}
/** A competition row from a group of getTeam, or from a game of getMatches (both carry the same fields). */
export function competitionFrom(o: Json): CompetitionRow {
  const season = seasonOf(o);
  return {
    external_id: groupKey(o.competition_id, o.category_id, o.group_id),
    name: str(o.competition_name), category: str(o.category_name), group_name: str(o.group_name),
    season, season_label: season ? String(season) : '', kind: kindOf(o),
  };
}

/** Groups of the team worth syncing: the latest two seasons (so last season's final table stays while the new one starts). */
export function groupsToSync(teamAnswer: Json, seasonsBack = 1): CompetitionRow[] {
  const groups = ((teamAnswer.team as Json | undefined)?.groups ?? []) as Json[];
  const rows = groups.map(competitionFrom).filter((r) => r.season !== null);
  const latest = Math.max(...rows.map((r) => r.season as number));
  const seen = new Set<string>();
  return rows.filter((r) => (r.season as number) >= latest - seasonsBack && !seen.has(r.external_id) && seen.add(r.external_id));
}

export interface StandingRow {
  competition_external_id: string; team_external_id: string; team_name: string; position: number;
  played: number; won: number; drawn: number; lost: number; goals_for: number; goals_against: number; points: number;
}
export interface TeamRow { external_id: string; name: string; club_name: string; logo_url: string | null }

/** League table of a getGroup answer. Position = the service's current standing (table order when missing). */
export function mapGroup(groupAnswer: Json): { key: string; standings: StandingRow[]; teams: TeamRow[] } {
  const g = (groupAnswer.group ?? {}) as Json;
  const key = groupKey(g.competition_id, g.category_id, g.group_id);
  const rows = ((g.teams ?? []) as Json[]).filter((t) => str(t.team_id) && str(t.team_name));
  const standings = rows.map((t, i) => ({
    competition_external_id: key, team_external_id: str(t.team_id), team_name: str(t.team_name), position: int(t.current_standing) || i + 1,
    played: int(t.matches_played), won: int(t.matches_won), drawn: int(t.matches_tied), lost: int(t.matches_lost),
    goals_for: int(t.goals_for), goals_against: int(t.goals_against), points: int(t.points),
  })).sort((a, b) => a.position - b.position);
  const teams = rows.map((t) => ({ external_id: str(t.team_id), name: str(t.team_name), club_name: str(t.club_name), logo_url: https(t.crest) }));
  return { key, standings, teams };
}

export interface MatchRow {
  external_id: string; competition_external_id: string; home_external_id: string; away_external_id: string; home_name: string; away_name: string;
  kickoff_at: string | null; venue: string | null; status: string; home_goals: number | null; away_goals: number | null;
  /** Left out when the answer has no stream fields, so a link found earlier stays. */
  stream_url?: string | null;
}

/**
 * Kick-off as an ISO timestamp from the local date, time and UTC offset ("2026-10-01", "18:00:00", "+0300").
 * getMatches writes the offset as "+0300", getMatch as "+03:00": both are accepted.
 */
export function kickoffOf(m: Json): string | null {
  const d = str(m.date), t = str(m.time) || '00:00:00';
  const raw = str(m.time_zone_offset) || '+02:00';
  const off = /^[+-]\d{4}$/.test(raw) ? `${raw.slice(0, 3)}:${raw.slice(3)}` : raw;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !/^\d{2}:\d{2}(:\d{2})?$/.test(t) || !/^[+-]\d{2}:\d{2}$/.test(off)) return null;
  const iso = new Date(`${d}T${t.length === 5 ? `${t}:00` : t}${off}`);
  return Number.isNaN(iso.getTime()) ? null : iso.toISOString();
}

/** Status in our words: played, fixture (to be played), cancelled or forfeited. Scores only for games that have one. */
export function statusOf(m: Json): string {
  const s = str(m.status).toLowerCase();
  if (s === 'played') return 'played';
  if (s === 'forfeited' || s === 'walkover') return 'forfeited';
  if (s === 'cancelled' || s === 'canceled' || s === 'postponed') return 'cancelled';
  return 'fixture';
}

export function mapMatches(matchesAnswer: Json, onlyKeys?: Set<string>): { matches: MatchRow[]; competitions: CompetitionRow[] } {
  const all = (matchesAnswer.matches ?? []) as Json[];
  const competitions = new Map<string, CompetitionRow>();
  const matches: MatchRow[] = [];
  for (const m of all) {
    const comp = competitionFrom(m);
    if (onlyKeys && !onlyKeys.has(comp.external_id)) continue;
    if (!str(m.match_id) || !str(m.team_A_name) || !str(m.team_B_name)) continue;
    competitions.set(comp.external_id, comp);
    const status = statusOf(m);
    const scored = status === 'played' || status === 'forfeited';
    matches.push({
      external_id: str(m.match_id), competition_external_id: comp.external_id,
      home_external_id: str(m.team_A_id), away_external_id: str(m.team_B_id), home_name: str(m.team_A_name), away_name: str(m.team_B_name),
      kickoff_at: kickoffOf(m), venue: str(m.venue_name) || null, status,
      home_goals: scored ? intOrNull(m.fs_A) : null, away_goals: scored ? intOrNull(m.fs_B) : null,
      ...('stream' in m || 'stream_url' in m ? { stream_url: streamOf(m) } : {}),
    });
  }
  return { matches, competitions: [...competitions.values()] };
}

/** Teams that appear in games (opponents too), so names and crests are known even outside league tables. */
export function teamsFromMatches(matchesAnswer: Json): TeamRow[] {
  const out = new Map<string, TeamRow>();
  for (const m of (matchesAnswer.matches ?? []) as Json[]) {
    for (const side of ['A', 'B'] as const) {
      const id = str(m[`team_${side}_id`]); const name = str(m[`team_${side}_name`]);
      if (id && name && !out.has(id)) out.set(id, { external_id: id, name, club_name: '', logo_url: https(m[`club_${side}_crest`]) });
    }
  }
  return [...out.values()];
}

export type Position = 'goalkeeper' | 'defender' | 'midfielder' | 'forward';
export interface PlayerRow {
  external_id: string; team_external_id: string; display_name: string; shirt_number: number | null; position: Position | null; on_roster: boolean;
}
export interface PlayerStatRow {
  player_external_id: string; competition_external_id: string; appearances: number; goals: number; assists: number; yellow_cards: number; red_cards: number;
}

/** The service writes positions in English ("midfield") or Finnish ("keskikentta", "mv"): map them to the club's four. */
export function positionOf(p: Json): Position | null {
  const v = `${str(p.position_en)} ${str(p.position)} ${str(p.position_fi)}`.toLowerCase();
  if (/goal|maalivahti|\bmv\b/.test(v)) return 'goalkeeper';
  if (/defen|puolustaja/.test(v)) return 'defender';
  if (/midfield|keskikent/.test(v)) return 'midfielder';
  if (/forward|attack|striker|hy[oö]kk/.test(v)) return 'forward';
  return null;
}

/** A player is off the roster once removed (a removal date instead of "0000-00-00 …") or marked inactive. */
const onRoster = (p: Json) => { const removed = str(p.removed); return (!removed || removed.startsWith('0000') || removed === '0') && str(p.inactive) !== '1'; };

/**
 * The team's players (getTeam → team.players): id, name, shirt number, position and whether they are on the current
 * roster. Nothing else is kept (no birth year, nationality, licence or physical data).
 */
export function mapTeamPlayers(teamAnswer: Json): PlayerRow[] {
  const team = (teamAnswer.team ?? {}) as Json;
  const teamId = str(team.team_id);
  return ((team.players ?? []) as Json[])
    .filter((p) => str(p.player_id) && (str(p.first_name) || str(p.last_name)))
    .map((p) => ({
      external_id: str(p.player_id), team_external_id: teamId,
      display_name: [str(p.first_name), str(p.last_name)].filter(Boolean).join(' '),
      shirt_number: intOrNull(p.shirt_number), position: positionOf(p), on_roster: onRoster(p),
    }));
}

const clubStats = (groupAnswer: Json, teamIds: Set<string>): Json[] =>
  (((groupAnswer.group ?? {}) as Json).player_statistics as Json[] | undefined ?? []).filter((s) => teamIds.has(str(s.team_id)) && str(s.player_id));

/**
 * Per-player statistics of one group (getGroup → player_statistics), only for the given (club) teams.
 * Games played are in "matches": the real answer leaves "matches_played" empty.
 */
export function mapGroupPlayerStats(groupAnswer: Json, teamIds: Set<string>): PlayerStatRow[] {
  const g = (groupAnswer.group ?? {}) as Json;
  const key = groupKey(g.competition_id, g.category_id, g.group_id);
  return clubStats(groupAnswer, teamIds).map((s) => ({
    player_external_id: str(s.player_id), competition_external_id: key,
    appearances: int(s.matches) || int(s.matches_played), goals: int(s.goals), assists: int(s.assists),
    yellow_cards: int(s.warnings), red_cards: int(s.suspensions),
  }));
}

/**
 * Players named in a group's statistics (e.g. an earlier season), as off-roster rows: so former players' goals keep a
 * name for the all-time scorers. Only id and name; the sync adds them without touching players it already has.
 */
export function playersFromStats(groupAnswer: Json, teamIds: Set<string>): PlayerRow[] {
  return clubStats(groupAnswer, teamIds).map((s) => ({
    external_id: str(s.player_id), team_external_id: str(s.team_id),
    display_name: [str(s.first_name), str(s.last_name)].filter(Boolean).join(' ') || str(s.player_name),
    shirt_number: null, position: null, on_roster: false,
  })).filter((p) => p.display_name);
}

export type MatchEventKind = 'goal' | 'yellow' | 'red';
export interface MatchEventRow {
  match_external_id: string; seq: number; kind: MatchEventKind; minute: number | null; team_external_id: string;
  player_external_id: string | null; player_name: string | null; score_home: number | null; score_away: number | null;
}
/** One player of one team in one game: whether they started, whether they played in goal, and their number in that game. */
export interface LineupRow { match_external_id: string; player_external_id: string; team_external_id: string; started: boolean; goalkeeper: boolean; shirt_number: number | null }
export interface MatchDetails { external_id: string; ht_home: number | null; ht_away: number | null; attendance: number | null; events: MatchEventRow[]; lineups: LineupRow[]; /** the names (never the values) of the line-up's fields, for a note when no number is found */ lineupFields?: string[] }

const yes = (v: unknown): boolean => /^(1|true|yes|y|k|kyll[aä])$/i.test(str(v));
/**
 * The number worn in the game: 1 to 999, else null (the service writes 0 for "no number"). The usual name first, then
 * any other field that names a shirt, jersey or number.
 */
const SHIRT = ['shirt_number', 'shirtnumber', 'shirt_no', 'shirt', 'jersey_number', 'jersey', 'player_number', 'number', 'nro'];
const shirtOf = (l: Json): number | null => {
  const keys = [...SHIRT, ...Object.keys(l).filter((k) => !SHIRT.includes(k) && /shirt|jersey|pelinumero/i.test(k))];
  for (const k of keys) { const n = intOrNull(l[k]); if (n !== null && n > 0 && n <= 999) return n; }
  return null;
};
/**
 * A game's line-ups (getMatch → lineups): one row per player with an id, all teams (the sync keeps the club's only).
 * Started: the service's start flag ("start", or "starting"/"in_start" in other answers). In goal: a goalkeeper position
 * ("MV", "maalivahti", "goalkeeper") or a goalkeeper flag. Names and birth years are not kept.
 */
export function mapLineups(matchId: string, list: unknown): LineupRow[] {
  const rows = ((Array.isArray(list) ? list : []) as Json[])
    .filter((l) => /^\d{1,20}$/.test(str(l.player_id)) && /^\d{1,20}$/.test(str(l.team_id)))
    .map((l) => ({
      match_external_id: matchId, player_external_id: str(l.player_id), team_external_id: str(l.team_id),
      started: yes(l.start) || yes(l.starting) || yes(l.in_start) || yes(l.starter),
      goalkeeper: positionOf(l) === 'goalkeeper' || yes(l.goalkeeper) || yes(l.gk),
      shirt_number: shirtOf(l),
    }));
  return [...new Map(rows.map((r) => [r.player_external_id, r])).values()];
}

/** Card codes of the service (Finnish): "varoitus" is a caution (yellow), "ulosajo" a sending-off (red). */
const CARD: Record<string, MatchEventKind> = { varoitus: 'yellow', ulosajo: 'red' };

/**
 * One game in detail (getMatch): half-time score, attendance, and its goals and cards in time order with the minute,
 * the player's id and name and (for goals) the running score, and the line-ups (mapLineups). Referees, officials, names in
 * line-ups, birth years and the raw answer are not kept.
 */
export function mapMatchDetails(matchAnswer: Json): MatchDetails | null {
  const m = (matchAnswer.match ?? {}) as Json;
  const id = str(m.match_id);
  if (!id) return null;
  const name = (e: Json) => [str(e.first_name), str(e.last_name)].filter(Boolean).join(' ') || str(e.player_name) || null;
  const raw: Omit<MatchEventRow, 'seq'>[] = [
    ...((m.goals ?? []) as Json[]).map((g) => ({
      match_external_id: id, kind: 'goal' as const, minute: intOrNull(g.time_min), team_external_id: str(g.team_id),
      player_external_id: str(g.player_id) || null, player_name: name(g), score_home: intOrNull(g.score_A), score_away: intOrNull(g.score_B),
    })),
    ...((m.bookings ?? []) as Json[]).filter((b) => CARD[str(b.code)]).map((b) => ({
      match_external_id: id, kind: CARD[str(b.code)]!, minute: intOrNull(b.time_min), team_external_id: str(b.team_id),
      player_external_id: str(b.player_id) || null, player_name: name(b), score_home: null, score_away: null,
    })),
  ].filter((e) => e.team_external_id);
  // time order; at the same minute a goal before a card
  raw.sort((a, b) => (a.minute ?? 999) - (b.minute ?? 999) || (a.kind === 'goal' ? -1 : 1) - (b.kind === 'goal' ? -1 : 1));
  const attendance = intOrNull(m.attendance);
  return {
    external_id: id, ht_home: intOrNull(m.hts_A), ht_away: intOrNull(m.hts_B), attendance: attendance && attendance > 0 ? attendance : null,
    events: raw.map((e, i) => ({ ...e, seq: i + 1 })),
    lineups: mapLineups(id, m.lineups),
    lineupFields: Object.keys(((Array.isArray(m.lineups) ? m.lineups : []) as Json[]).find((l) => str(l.player_id)) ?? {}).filter((k) => /^\w{1,40}$/.test(k) && !/birth|name/i.test(k)).slice(0, 60),
  };
}
