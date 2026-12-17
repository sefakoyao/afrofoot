'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { canEnter } from '@afrofoot/db';
import { z } from 'zod';
import { getMember } from '@/lib/auth';
import { AUTO_PLATFORMS, REMOVABLE_BY_APP, publishOne } from '@/lib/social/publish';
import { getSupabase } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/supabase/service';
import { removeFacebook } from '@/lib/social/meta';
import { removeX } from '@/lib/social/x';
import { removeLinkedIn } from '@/lib/social/linkedin';

/**
 * Admin → Website → Social media (migration 0071): switch automatic posting on or off per platform, and per post:
 * Post now, Retry (a failed post waits again), Cancel. The database decides who may (admins; RLS and app.guard_social_post).
 */
const PAGE = '/admin/content/social';
const uuid = z.string().uuid();
function go(result: string): never { redirect(`${PAGE}?result=${result}`); }

async function admin() {
  const member = await getMember();
  const supabase = await getSupabase();
  if (!member || member.status !== 'active' || !supabase || !canEnter(member.role, 'admin')) go('s_notAllowed');
  return supabase!;
}
function done(result: string): never { revalidatePath('/admin', 'layout'); go(result); }

export async function saveSocialSettings(fd: FormData): Promise<void> {
  const supabase = await admin();
  const value = Object.fromEntries(AUTO_PLATFORMS.map((p) => [p, fd.get(p) === 'on']));
  const { error } = await supabase.from('site_settings').upsert({ key: 'social_posting', value, is_public: false });
  if (error) { console.error('[social] settings refused', { code: error.code, message: error.message }); go('s_error'); }
  done('s_settingsSaved');
}

export async function postNow(fd: FormData): Promise<void> {
  const id = uuid.safeParse(fd.get('id'));
  if (!id.success) go('s_invalid');
  const supabase = await admin();
  // the person must see the post (RLS) and it must be a Facebook or Instagram post that is not sent yet
  const { data } = await supabase.from('social_posts').select('platform, status').eq('id', id.data!).maybeSingle();
  if (!data || !(AUTO_PLATFORMS as readonly string[]).includes(data.platform) || !['waiting', 'scheduled', 'failed'].includes(data.status)) go('s_invalid');
  const db = serviceClient();
  if (!db) go('s_noService');
  const r = await publishOne(db!, id.data!);
  done(r === 'posted' ? 's_posted' : r === 'failed' ? 's_failed' : r === 'waiting' ? 's_liveWaiting' : 's_busy');
}

export async function retryPost(fd: FormData): Promise<void> {
  const id = uuid.safeParse(fd.get('id'));
  if (!id.success) go('s_invalid');
  const supabase = await admin();
  const { data, error } = await supabase.from('social_posts').update({ status: 'waiting', post_at: new Date().toISOString() }).eq('id', id.data!).eq('status', 'failed').select('id');
  if (error || !data?.length) go('s_invalid');
  done('s_retrying');
}

export async function cancelPost(fd: FormData): Promise<void> {
  const id = uuid.safeParse(fd.get('id'));
  if (!id.success) go('s_invalid');
  const supabase = await admin();
  const { data, error } = await supabase.from('social_posts').update({ status: 'cancelled' }).eq('id', id.data!).in('status', ['waiting', 'scheduled', 'failed']).select('id');
  if (error || !data?.length) go('s_invalid');
  done('s_cancelled');
}

/** 0081: a post made by hand (TikTok, until it is connected) is marked as posted, with the link to it if given. */
export async function markPosted(fd: FormData): Promise<void> {
  const id = uuid.safeParse(fd.get('id'));
  const url = z.union([z.literal(''), z.string().trim().url().max(500).refine((u) => u.startsWith('https://'))]).safeParse(String(fd.get('url') ?? '').trim());
  if (!id.success) go('s_invalid');
  if (!url.success) go('s_link');
  const supabase = await admin();
  const { error } = await supabase.rpc('mark_social_posted', { p_id: id.data!, p_url: url.data || null });
  if (error) {
    console.error('[social] mark posted refused', { code: error.code, message: error.message });
    go(error.code === 'PGRST202' || error.code === '42883' ? 's_manualNotReady' : error.code === '22023' ? 's_link' : 's_invalid');
  }
  done('s_marked');
}

/**
 * Remove a post that went out with wrong information (migration 0102). Facebook, X, LinkedIn: deleted on the platform
 * with the club's connection, then marked removed. Instagram, TikTok (or when the admin deleted it by hand): the admin
 * confirms it is gone, then it is marked removed. With "unpublish", the news article goes back to draft as well.
 * Only admins with the two-step sign-in (public.mark_social_removed checks again).
 */
export async function removePost(fd: FormData): Promise<void> {
  const id = uuid.safeParse(fd.get('id'));
  if (!id.success) go('s_invalid');
  const supabase = await admin();
  const { data: post } = await supabase.from('social_posts').select('platform, status, external_id').eq('id', id.data!).maybeSingle();
  if (!post || post.status !== 'posted') go('s_invalid');
  const byHand = fd.get('by_hand') === 'on';
  const viaApp = (REMOVABLE_BY_APP as readonly string[]).includes(post!.platform) && !!post!.external_id && !byHand;
  if (!viaApp && !byHand) go('s_removeConfirm'); // Instagram, TikTok: "I have deleted it in the app" must be ticked
  if (viaApp) {
    try {
      const ext = String(post!.external_id);
      if (post!.platform === 'facebook') await removeFacebook(ext);
      else if (post!.platform === 'x') await removeX(ext);
      else await removeLinkedIn(ext);
    } catch (e) {
      console.error('[social] remove refused', { platform: post!.platform, message: e instanceof Error ? e.message : String(e) });
      go('s_removeFailed');
    }
  }
  const { error } = await supabase.rpc('mark_social_removed', { p_id: id.data!, p_how: viaApp ? 'platform' : 'by_hand', p_unpublish: fd.get('unpublish') === 'on' });
  if (error) {
    console.error('[social] mark removed refused', { code: error.code, message: error.message });
    go(error.code === 'PGRST202' || error.code === '42883' ? 's_manualNotReady' : error.code === '42501' ? 's_notAllowed' : 's_invalid');
  }
  revalidatePath('/', 'layout');
  done(fd.get('unpublish') === 'on' ? 's_removedUnpublished' : 's_removed');
}
