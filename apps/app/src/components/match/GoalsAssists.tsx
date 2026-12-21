import { getTranslations } from 'next-intl/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { saveMatchGoals } from '@/app/actions/match';

type Roster = { jersey_number: number | null; players: { id: string; first_name: string; last_name: string } };

/**
 * "Goals and assists" of a game, after kick-off (migration 0109): one row per player of the team's roster (the match
 * squad first) and anyone who already has numbers, with a goals and an assists field. On the coach's game page and on
 * Admin → Events → the game. The website's squad cards count the assists. Nothing before kick-off.
 */
export async function GoalsAssists({ supabase, matchId, teamSeasonId, kickoffAt, back }: { supabase: SupabaseClient; matchId: string; teamSeasonId: string; kickoffAt: string; back: string }) {
  if (Date.parse(kickoffAt) > Date.now()) return null;
  const [t, { data: rosterData }, { data: squad }, { data: stats }] = await Promise.all([
    getTranslations('match'),
    supabase.from('team_players').select('jersey_number, players!inner(id, first_name, last_name)').eq('team_season_id', teamSeasonId).is('left_on', null),
    supabase.from('match_squad').select('player_id, status').eq('match_id', matchId),
    supabase.from('match_player_stats').select('player_id, goals, assists, players(first_name, last_name)').eq('match_id', matchId),
  ]);
  const roster = (rosterData as unknown as Roster[] | null) ?? [];
  const inSquad = new Set(((squad ?? []) as { player_id: string; status: string }[]).filter((x) => x.status !== 'not_selected').map((x) => x.player_id));
  const statRows = (stats ?? []) as unknown as { player_id: string; goals: number; assists: number; players: { first_name: string; last_name: string } | null }[];
  const statBy = new Map(statRows.map((x) => [x.player_id, x]));
  const rows = [
    ...roster.map((r) => ({ id: r.players.id, name: `${r.players.first_name} ${r.players.last_name}`, number: r.jersey_number })),
    ...statRows.filter((x) => !roster.some((r) => r.players.id === x.player_id)).map((x) => ({ id: x.player_id, name: x.players ? `${x.players.first_name} ${x.players.last_name}` : '?', number: null })),
  ].map((r) => ({ ...r, inSquad: inSquad.has(r.id) }))
    .sort((a, b) => Number(b.inSquad) - Number(a.inSquad) || (a.number ?? 999) - (b.number ?? 999) || a.name.localeCompare(b.name));
  // "not in the squad" only when a squad was picked for the game
  const input = 'min-h-10 w-full rounded-control border border-line bg-raised px-2 text-center';
  return (
    <section id="goals" aria-labelledby="goals-h" className="scroll-mt-24 rounded-card border-2 border-accent bg-raised p-4 sm:p-6" data-goals-assists>
      <h2 id="goals-h" className="font-display text-xl font-extrabold">{t('gaTitle')}</h2>
      <p className="mt-1 text-sm text-muted">{t('gaLead')}</p>
      <form action={saveMatchGoals} className="mt-3 grid gap-3">
        <input type="hidden" name="match_id" value={matchId} /><input type="hidden" name="back" value={back} />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-line text-xs uppercase tracking-wide text-muted"><tr>
              <th scope="col" className="px-2 py-2 text-start">{t('player')}</th><th scope="col" className="w-24 px-2 py-2 text-center">{t('th_g')}</th><th scope="col" className="w-24 px-2 py-2 text-center">{t('th_a')}</th></tr></thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => {
                const st = statBy.get(r.id);
                return (
                  <tr key={r.id} data-ga-row={r.name}>
                    <td className="px-2 py-1.5"><input type="hidden" name="player" value={r.id} />{r.number != null ? <span className="me-2 text-muted tabular-nums" dir="ltr">#{r.number}</span> : null}<bdi className="font-semibold">{r.name}</bdi>{r.inSquad || !inSquad.size ? null : <span className="ms-2 text-xs text-muted">{t('gaNotInSquad')}</span>}</td>
                    <td className="px-2 py-1.5"><input type="number" name={`g_${r.id}`} min={0} max={20} defaultValue={st?.goals || ''} placeholder="0" aria-label={`${t('th_g')}: ${r.name}`} className={input} data-ga-goals /></td>
                    <td className="px-2 py-1.5"><input type="number" name={`a_${r.id}`} min={0} max={20} defaultValue={st?.assists || ''} placeholder="0" aria-label={`${t('th_a')}: ${r.name}`} className={input} data-ga-assists /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <button className="min-h-11 justify-self-start rounded-full bg-accent px-6 font-bold text-on-accent hover:brightness-110" data-ga-save>{t('gaSave')}</button>
      </form>
    </section>
  );
}
