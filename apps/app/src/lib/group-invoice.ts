import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Admin → Invoices → Invoice a group: one invoice (same text, amount and due date) for every player on a current team
 * list whose account is approved. Skipped, with the reason: players without an app account, accounts not approved,
 * players exempt from fees on the due date, and players who already have an invoice due in the same month.
 * The list is worked out again on the server when the invoices are created (never taken from the browser).
 */
export type SkipReason = 'noAccount' | 'notApproved' | 'exempt' | 'already';
export interface GroupPreview {
  included: { playerId: string; name: string; teams: string[] }[];
  skipped: { playerId: string; name: string; teams: string[]; reason: SkipReason; detail?: string }[];
  seasonId: string | null;
}

type TP = {
  players: { id: string; first_name: string; last_name: string; profile_id: string | null; fee_exempt_until: string | null; profiles: { status: string } | null } | null;
  team_seasons: { season_id: string; teams: { name: string } | null } | null;
};

const monthBounds = (iso: string) => {
  const [y, m] = iso.split('-').map(Number) as [number, number];
  const first = `${iso.slice(0, 7)}-01`;
  const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  return { first, last };
};

export async function groupPreview(db: SupabaseClient, due: string): Promise<GroupPreview> {
  const { data } = await db.from('team_players')
    .select('players!inner(id, first_name, last_name, profile_id, fee_exempt_until, profiles(status)), team_seasons!inner(season_id, teams(name), seasons!inner(is_current))')
    .is('left_on', null).eq('team_seasons.seasons.is_current', true).limit(2000);
  const byPlayer = new Map<string, { p: NonNullable<TP['players']>; teams: Set<string>; season: string }>();
  for (const r of (data ?? []) as unknown as TP[]) {
    if (!r.players) continue;
    const e = byPlayer.get(r.players.id) ?? { p: r.players, teams: new Set<string>(), season: r.team_seasons?.season_id ?? '' };
    if (r.team_seasons?.teams?.name) e.teams.add(r.team_seasons.teams.name);
    byPlayer.set(r.players.id, e);
  }
  const ids = [...byPlayer.keys()];
  const { first, last } = monthBounds(due);
  const { data: pays } = ids.length
    ? await db.from('payments').select('player_id, due_on, invoice_number').in('player_id', ids).gte('due_on', first).lte('due_on', last).in('status', ['pending', 'paid', 'failed'])
    : { data: [] };
  const already = new Map(((pays ?? []) as { player_id: string; due_on: string; invoice_number: string | null }[]).map((p) => [p.player_id, p]));
  const out: GroupPreview = { included: [], skipped: [], seasonId: null };
  const seasons = new Map<string, number>();
  for (const [id, { p, teams, season }] of byPlayer) {
    const row = { playerId: id, name: `${p.first_name} ${p.last_name}`.trim(), teams: [...teams].sort() };
    if (season) seasons.set(season, (seasons.get(season) ?? 0) + 1);
    if (!p.profile_id) out.skipped.push({ ...row, reason: 'noAccount' });
    else if (p.profiles?.status !== 'active') out.skipped.push({ ...row, reason: 'notApproved' });
    else if (p.fee_exempt_until && p.fee_exempt_until >= due) out.skipped.push({ ...row, reason: 'exempt', detail: p.fee_exempt_until });
    else if (already.has(id)) out.skipped.push({ ...row, reason: 'already', detail: already.get(id)!.invoice_number ?? already.get(id)!.due_on });
    else out.included.push(row);
  }
  const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
  out.included.sort(byName); out.skipped.sort((a, b) => a.reason.localeCompare(b.reason) || byName(a, b));
  out.seasonId = [...seasons.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return out;
}
