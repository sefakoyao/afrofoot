'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { TorneopalClient, syncFromSettings } from '@afrofoot/federation';
import { isAdminRole } from '@afrofoot/db';
import { requireArea, requireMember } from '@/lib/auth';
import { veoAddress } from '@/lib/veo';
import { channelIdOf, isChannelId, parseChannel, videoIdOf } from '@/lib/youtube';
import { getSupabase } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/supabase/service';
import { queueLive } from '@/lib/social/publish';

/** The "We're LIVE" posts follow the streams at once (migration 0105), not only at the next 10-minute run. */
async function requeue(): Promise<void> {
  const db = serviceClient();
  if (db) await queueLive(db);
}

/**
 * Admin → "Update the league table now": the Palloliitto sync (migration 0040) run as the signed-in admin, whose rights
 * (RLS admin_all) already allow writing league data. Needs only TORNEOPAL_API_KEY in this app's environment: no service
 * key and no cron secret. The website shows the new table within a minute. Results: ?result=<key under fed.*>#league.
 */
export async function syncLeagueNow(): Promise<void> {
  await requireArea('admin');
  const back = (r: string): never => redirect(`/admin?result=${r}#league`);
  const key = process.env.TORNEOPAL_API_KEY?.trim();
  if (!key) return back('r_noKey');
  const supabase = await getSupabase();
  if (!supabase) return back('r_error');
  const out = await syncFromSettings(supabase, TorneopalClient.fromEnv({ ...process.env, TORNEOPAL_API_KEY: key }), key);
  if (!out.ok) {
    console.error('[federation] admin sync failed:', out.reason, out.error);
    back(out.reason === 'failed' && /refused/.test(out.error) ? 'r_refused' : out.reason === 'failed' ? 'r_failed' : 'r_settings');
  }
  revalidatePath('/admin');
  back('skipped' in out ? 'r_disabled' : 'r_synced');
}

/**
 * Link a Palloliitto player to the club's player in the app, or remove the link (player_id ''). Admins only (RLS
 * admin_all on federation_players); one Palloliitto player per app player (unique index, migration 0041).
 */
export async function linkFederationPlayer(fd: FormData): Promise<void> {
  await requireArea('admin');
  const back = (r: string, id?: string): never => redirect(`/admin/palloliitto?result=${r}${id ? `&player=${encodeURIComponent(id)}` : ''}`);
  const external = String(fd.get('external_id') ?? '');
  const playerId = String(fd.get('player_id') ?? '');
  if (!/^\d{1,12}$/.test(external) || (playerId && !/^[0-9a-f-]{36}$/.test(playerId))) return back('r_invalid');
  const supabase = await getSupabase();
  if (!supabase) return back('r_error');
  const { data, error } = await supabase.from('federation_players').update({ player_id: playerId || null }).eq('external_id', external).select('external_id');
  if (error?.code === '23505') return back('r_taken', external);
  if (error || !data?.length) { if (error) console.error('[federation] link refused', { code: error.code, message: error.message }); return back('r_invalid', external); }
  revalidatePath('/admin/palloliitto');
  back('r_linked', external);
}

/** Hide a Palloliitto player from the website's squad, or show them again (admins; e.g. when a player asks by email). */
export async function setFederationPlayerHidden(fd: FormData): Promise<void> {
  await requireArea('admin');
  const external = String(fd.get('external_id') ?? '');
  const hidden = fd.get('hidden') === 'true';
  const back = (r: string): never => redirect(`/admin/palloliitto?result=${r}&player=${encodeURIComponent(external)}`);
  if (!/^\d{1,12}$/.test(external)) return back('r_invalid');
  const supabase = await getSupabase();
  if (!supabase) return back('r_error');
  const { data, error } = await supabase.from('federation_players').update({ hidden }).eq('external_id', external).select('external_id');
  if (error || !data?.length) { if (error) console.error('[federation] hide refused', { code: error.code, message: error.message }); return back('r_invalid'); }
  revalidatePath('/admin/palloliitto');
  back(hidden ? 'r_hidden' : 'r_shown');
}

/**
 * A linked player's market value, whether it is shown on the website, and "Open to offers" (migration 0109). Admins only
 * (the database refuses anyone else). The value in whole euros; empty removes it (and so hides it).
 */
export async function setPlayerMarket(fd: FormData): Promise<void> {
  await requireArea('admin');
  const external = String(fd.get('external_id') ?? '');
  const back = (r: string): never => redirect(`/admin/palloliitto?result=${r}&player=${encodeURIComponent(external)}#fp-${encodeURIComponent(external)}`);
  const player = String(fd.get('player_id') ?? '');
  if (!/^\d{1,12}$/.test(external) || !/^[0-9a-f-]{36}$/.test(player)) return back('r_invalid');
  const raw = String(fd.get('value') ?? '').replace(/[\s€.,]/g, '').replace(/k$/i, '000');
  if (raw && !/^\d{1,9}$/.test(raw)) return back('r_valueBad');
  const value = raw ? Number(raw) : null;
  if (value !== null && value > 100_000_000) return back('r_valueBad');
  const supabase = await getSupabase();
  if (!supabase) return back('r_error');
  const { data, error } = await supabase.from('players').update({ market_value_eur: value, market_value_public: value !== null && fd.get('public') === 'on', open_to_offers: fd.get('open') === 'on' }).eq('id', player).select('id');
  if (error || !data?.length) { if (error) console.error('[federation] market value refused', { code: error.code, message: error.message }); return back(error?.code === '42703' ? 'r_streamNotReady' : 'r_invalid'); }
  revalidatePath('/admin/palloliitto');
  back('r_valueSaved');
}

/**
 * The Veo stream of a club game (migration 0104), shown on the game's page on the website. Veo's share link or its whole
 * embed code (lib/veo); empty removes it. Admins and coaches (RLS admin_all / coach_all on match_streams).
 */
export async function setMatchStream(fd: FormData): Promise<void> {
  const member = await requireMember();
  const area = isAdminRole(member.role) ? 'admin' : 'coach';
  const back = (r: string): never => redirect(`/${area}/palloliitto?result=${r}#live`);
  const game = String(fd.get('game') ?? '');
  if (!/^[\w:./-]{1,80}$/.test(game)) back('r_invalid');
  const raw = String(fd.get('url') ?? '').slice(0, 4000);
  // a YouTube link is a recording of the game (0149), next to a Veo link or the club's channel
  const video = videoIdOf(raw);
  if (video) {
    const db = await getSupabase();
    if (!db) return back('r_error');
    const { error } = await db.from('match_recordings').upsert({ youtube_id: video, match_external_id: game, hidden: false }, { onConflict: 'youtube_id' });
    if (error) { console.error('[federation] recording refused', { code: error.code, message: error.message }); back(error.code === '42501' ? 'r_notAllowed' : 'r_error'); }
    revalidatePath(`/${area}/palloliitto`);
    back('r_recordingSaved');
  }
  const url = raw.trim() ? veoAddress(raw) : null;
  if (raw.trim() && !url) back('r_streamLink');
  const supabase = await getSupabase();
  if (!supabase) return back('r_error');
  const { error } = url
    ? await supabase.from('match_streams').upsert({ match_external_id: game, url }, { onConflict: 'match_external_id' })
    : await supabase.from('match_streams').delete().eq('match_external_id', game);
  if (error) { console.error('[federation] stream refused', { code: error.code, message: error.message }); back(error.code === '42501' ? 'r_notAllowed' : error.code === '42P01' ? 'r_streamNotReady' : 'r_error'); }
  await requeue();
  revalidatePath(`/${area}/palloliitto`);
  back(url ? 'r_streamSaved' : 'r_streamRemoved');
}

/** Takes the stream link from Taso off the game's page, or shows it again (0150). Admins and coaches (checked in the database). */
export async function hideTasoStream(fd: FormData): Promise<void> {
  const member = await requireMember();
  const area = isAdminRole(member.role) ? 'admin' : 'coach';
  const back = (r: string): never => redirect(`/${area}/palloliitto?result=${r}#live`);
  const game = String(fd.get('game') ?? ''), hidden = fd.get('hidden') === '1';
  if (!/^\d{1,12}$/.test(game)) back('r_invalid');
  const supabase = await getSupabase();
  if (!supabase) return back('r_error');
  const { error } = await supabase.rpc('hide_taso_stream', { p_match: game, p_hidden: hidden });
  if (error) { console.error('[federation] taso stream refused', { code: error.code, message: error.message }); back(error.code === '42501' ? 'r_notAllowed' : 'r_error'); }
  revalidatePath(`/${area}/palloliitto`);
  back(hidden ? 'r_tasoHidden' : 'r_tasoShown');
}

/** Takes a recording off the website, or shows it again (0149). Admins and coaches (RLS). */
export async function hideRecording(fd: FormData): Promise<void> {
  const member = await requireMember();
  const area = isAdminRole(member.role) ? 'admin' : 'coach';
  const back = (r: string): never => redirect(`/${area}/palloliitto?result=${r}#recordings`);
  const video = String(fd.get('video') ?? ''), hidden = fd.get('hidden') === '1';
  if (!/^[\w-]{11}$/.test(video)) back('r_invalid');
  const supabase = await getSupabase();
  if (!supabase) return back('r_error');
  const { data, error } = await supabase.from('match_recordings').update({ hidden }).eq('youtube_id', video).select('youtube_id');
  if (error || !data?.length) { if (error) console.error('[federation] recording refused', { code: error.code, message: error.message }); back(error ? 'r_error' : 'r_notAllowed'); }
  revalidatePath(`/${area}/palloliitto`);
  back(hidden ? 'r_recordingHidden' : 'r_recordingShown');
}

/**
 * The club's YouTube channel for live games (site setting "live", public: the website reads it). Admins only. The
 * channel id, the channel's address or its @handle; empty removes it. Results: ?result=<key under fed.*>#live.
 */
export async function saveLiveChannel(fd: FormData): Promise<void> {
  await requireArea('admin');
  const back = (r: string): never => redirect(`/admin/palloliitto?result=${r}#live`);
  const raw = String(fd.get('channel') ?? '').slice(0, 300).trim();
  const supabase = await getSupabase();
  if (!supabase) return back('r_error');
  if (!raw) {
    const { error } = await supabase.from('site_settings').upsert({ key: 'live', value: {}, is_public: true });
    if (error) return back('r_error');
    await requeue();
    revalidatePath('/admin/palloliitto');
    return back('r_channelRemoved');
  }
  const p = parseChannel(raw);
  if (!p) return back('r_channelBad');
  const id = 'id' in p ? p.id : await channelIdOf(p.handle);
  if (!id || !isChannelId(id)) return back('r_channelNotFound');
  const { error } = await supabase.from('site_settings').upsert({ key: 'live', value: { youtube_channel: id, youtube_label: 'handle' in p ? `@${p.handle}` : null }, is_public: true });
  if (error) { console.error('[federation] live channel refused', { code: error.code, message: error.message }); return back(error.code === '42501' ? 'r_notAllowed' : 'r_error'); }
  await requeue();
  revalidatePath('/admin/palloliitto');
  back('r_channelSaved');
}

/**
 * "We're LIVE" posts at kick-off on or off (site setting "live_posts", not public; migration 0105). Admins only.
 * Switching off cancels the LIVE posts that are still waiting.
 */
export async function saveLivePosts(fd: FormData): Promise<void> {
  await requireArea('admin');
  const back = (r: string): never => redirect(`/admin/palloliitto?result=${r}#live`);
  const on = fd.get('on') === 'on';
  const supabase = await getSupabase();
  if (!supabase) return back('r_error');
  const { error } = await supabase.from('site_settings').upsert({ key: 'live_posts', value: { on }, is_public: false });
  if (error) { console.error('[federation] live posts switch refused', { code: error.code, message: error.message }); return back(error.code === '42501' ? 'r_notAllowed' : 'r_error'); }
  await requeue();
  revalidatePath('/admin/palloliitto');
  back(on ? 'r_livePostsOn' : 'r_livePostsOff');
}
