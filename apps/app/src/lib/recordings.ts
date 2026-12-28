import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { channelLive } from '@/lib/youtube';

/**
 * While a club game is on, keeps the video that is live on the club's YouTube channel as the game's recording (migration
 * 0149), so the game's page on the website shows it for good. Part of the 10-minute job (app/api/social/publish), with the
 * service role. Returns the game a video was added to. Never throws: the social posts of the same run must still go out.
 */
export async function recordLiveMatch(db: SupabaseClient): Promise<string | null> {
  try {
    const { data: game, error } = await db.rpc('match_on_now');
    if (error || !game) { if (error && error.code !== 'PGRST202') console.error('[recordings] game', { code: error.code, message: error.message }); return null; }
    const { data: s } = await db.from('site_settings').select('value').eq('key', 'live').maybeSingle();
    const channel = (s?.value as { youtube_channel?: unknown } | null)?.youtube_channel;
    if (typeof channel !== 'string') return null;
    const now = await channelLive(channel);
    if (!now?.video) return null;
    const { data, error: e2 } = await db.rpc('record_match_video', { p_video: now.video });
    if (e2) { console.error('[recordings] not saved', { code: e2.code, message: e2.message }); return null; }
    return (data as string | null) ?? null;
  } catch (e) { console.error('[recordings]', e instanceof Error ? e.message : e); return null; }
}
