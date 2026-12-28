import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { TorneopalClient, streamOf } from '@afrofoot/federation';

/**
 * Around kick-off (90 minutes before until 2½ hours after) asks the results service for the stream link of the club's
 * games, which a team may add shortly before the start (migration 0150). Part of the 10-minute job, with the service
 * role. Returns how many links changed. Never throws: the social posts of the same run must still go out.
 */
export async function checkTasoStreams(db: SupabaseClient): Promise<number> {
  const key = process.env.TORNEOPAL_API_KEY?.trim();
  if (!key) return 0;
  let n = 0;
  try {
    const { data, error } = await db.rpc('matches_near_kickoff');
    if (error) { if (error.code !== 'PGRST202') console.error('[taso] games', { code: error.code, message: error.message }); return 0; }
    const ids = (data ?? []) as string[];
    if (!ids.length) return 0;
    const { data: rows } = await db.from('federation_matches').select('external_id, stream_url').in('external_id', ids);
    const api = TorneopalClient.fromEnv({ ...process.env, TORNEOPAL_API_KEY: key });
    for (const row of (rows ?? []) as { external_id: string; stream_url: string | null }[]) {
      try {
        const m = ((await api.call('getMatch', { match_id: row.external_id })) as { match?: Record<string, unknown> } | null)?.match;
        if (String(m?.match_id ?? '') !== row.external_id || !m || !('stream' in m || 'stream_url' in m)) continue;   // an error answer, another game, or no such field
        const url = streamOf(m);
        if (url === row.stream_url) continue;
        const { error: e } = await db.from('federation_matches').update({ stream_url: url }).eq('external_id', row.external_id);
        if (e) console.error('[taso] link not saved', { code: e.code, message: e.message }); else n += 1;
      } catch (e) { console.error('[taso] game not read', e instanceof Error ? e.message : ''); }
    }
  } catch (e) { console.error('[taso]', e instanceof Error ? e.message : ''); }
  return n;
}
