'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import sharp from 'sharp';
import { requireArea } from '@/lib/auth';
import { getSupabase } from '@/lib/supabase/server';

export type WebsitePhotoState = { status: 'idle' | 'ok' | 'removed' } | { status: 'error'; error: 'agree' | 'e_failed' | 'e_photoMissing' | 'e_photoType' | 'e_photoSize' };

/**
 * The picture on the website's player card (migration 0110, federation_players.website_photo): public, in
 * public-media/squad/<player>/. Admins only (RLS and the storage policy check again), and only with the player's
 * agreement ticked, stored with its time. Re-encoded here as a 4:5 JPEG without metadata.
 */
export async function saveWebsitePhoto(_: WebsitePhotoState, fd: FormData): Promise<WebsitePhotoState> {
  await requireArea('admin');
  const fail = (error: Extract<WebsitePhotoState, { status: 'error' }>['error']): WebsitePhotoState => ({ status: 'error', error });
  const player = String(fd.get('external_id') ?? '');
  if (!/^\d{1,12}$/.test(player)) return fail('e_failed');
  const supabase = await getSupabase();
  if (!supabase) return fail('e_failed');
  const { data: row, error: readError } = await supabase.from('federation_players').select('website_photo').eq('external_id', player).maybeSingle();
  if (readError || !row) return fail('e_failed');
  const old = row.website_photo as string | null, bucket = supabase.storage.from('public-media');

  if (fd.get('op') === 'remove') {
    const { data, error } = await supabase.from('federation_players').update({ website_photo: null, website_photo_agreed_at: null }).eq('external_id', player).select('external_id');
    if (error || !data?.length) return fail('e_failed');
    if (old) {
      const { error: left } = await bucket.remove([old]);
      if (left) { console.error('[website-photo] file not removed', { message: left.message }); return fail('e_failed'); }
    }
    revalidatePath('/admin/palloliitto');
    return { status: 'removed' };
  }

  if (fd.get('agreed') !== 'on') return fail('agree');
  const file = fd.get('photo');
  if (!(file instanceof File) || file.size === 0) return fail('e_photoMissing');
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return fail('e_photoType');
  if (file.size > 3 * 1024 * 1024) return fail('e_photoSize');
  let jpeg: Buffer;
  try { jpeg = await sharp(Buffer.from(await file.arrayBuffer())).rotate().resize(960, 1200, { fit: 'cover', position: 'top' }).jpeg({ quality: 84, mozjpeg: true }).toBuffer(); }
  catch { return fail('e_photoType'); }
  const path = `squad/${player}/${randomUUID()}.jpg`;
  const up = await bucket.upload(path, jpeg, { contentType: 'image/jpeg', upsert: false });
  if (up.error) { console.error('[website-photo] upload refused', { message: up.error.message }); return fail('e_failed'); }
  const { data, error } = await supabase.from('federation_players').update({ website_photo: path, website_photo_agreed_at: new Date().toISOString() }).eq('external_id', player).select('external_id');
  if (error || !data?.length) { await bucket.remove([path]); console.error('[website-photo] save refused', { code: error?.code }); return fail('e_failed'); }
  if (old) await bucket.remove([old]);
  revalidatePath('/admin/palloliitto');
  return { status: 'ok' };
}
