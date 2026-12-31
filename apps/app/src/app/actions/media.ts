'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import sharp from 'sharp';
import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';
import { requireArea } from '@/lib/auth';
import { MEDIA_KINDS, MEDIA_LIMITS, type MediaKind } from '@/lib/media';
import { getSupabase } from '@/lib/supabase/server';

/**
 * Admin → Website → Media (table media_items, migration 0097): upload pictures, mark them for announcement kinds and a
 * player, remove them. Checked here with the database's limits, then again by the database (RLS admins only, checks).
 */
const PAGE = '/admin/content/media';
const fields = z.object({
  title: z.string().trim().max(MEDIA_LIMITS.title, 'm_title').transform((v) => v || null),
  kinds: z.array(z.enum(MEDIA_KINDS)).max(MEDIA_KINDS.length).transform((v) => [...new Set(v)]),
  player_id: z.string().trim().transform((v) => v || null).refine((v) => v === null || /^[0-9a-f-]{36}$/.test(v), 'm_invalid'),
});
const read = (fd: FormData) => fields.safeParse({ title: String(fd.get('title') ?? ''), kinds: fd.getAll('kinds').map(String), player_id: String(fd.get('player_id') ?? '') });

function go(result: string, fd?: FormData, extra: Record<string, string> = {}): never {
  const show = String(fd?.get('show') ?? '');
  redirect(`${PAGE}?${new URLSearchParams({ result, ...((MEDIA_KINDS as readonly string[]).includes(show) ? { show } : {}), ...extra })}`);
}
async function db() {
  await requireArea('admin');
  const supabase = await getSupabase();
  if (!supabase) go('m_error');
  return supabase;
}

/**
 * Stores pictures (shrunk in the browser, re-encoded here without metadata: JPEG, or PNG with transparency, longest side
 * ≤ 2000 px) and lists them in the library. Stops at the first one refused; `paths` holds those already added.
 */
async function store(supabase: SupabaseClient, files: File[], v: { title: string | null; kinds: MediaKind[]; player_id: string | null }): Promise<{ paths: string[]; error: string | null }> {
  const paths: string[] = [];
  for (const f of files) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) return { paths, error: 'm_type' };
    if (f.size > MEDIA_LIMITS.bytes) return { paths, error: 'm_size' };
    let out: Buffer, ext: 'jpg' | 'png';
    try {
      const img = sharp(Buffer.from(await f.arrayBuffer())).rotate().resize(2000, 2000, { fit: 'inside', withoutEnlargement: true });
      const alpha = (await sharp(Buffer.from(await f.arrayBuffer())).metadata()).hasAlpha;
      [out, ext] = alpha ? [await img.png({ compressionLevel: 9 }).toBuffer(), 'png'] : [await img.jpeg({ quality: 88, mozjpeg: true }).toBuffer(), 'jpg'];
    } catch { return { paths, error: 'm_type' }; }
    const path = `media/${randomUUID()}.${ext}`;
    const up = await supabase.storage.from('public-media').upload(path, out, { contentType: ext === 'png' ? 'image/png' : 'image/jpeg', upsert: false });
    if (up.error) { console.error('[media] upload refused', { message: up.error.message }); return { paths, error: 'm_storage' }; }
    const { error } = await supabase.from('media_items').insert({ path, ...v });
    if (error) {
      console.error('[media] save refused', { code: error.code, message: error.message });
      await supabase.storage.from('public-media').remove([path]);
      return { paths, error: error.code === '42P01' || error.code === 'PGRST205' ? 'm_notReady' : 'm_error' };
    }
    paths.push(path);
  }
  return { paths, error: null };
}
const filesOf = (fd: FormData) => fd.getAll('files').filter((f): f is File => f instanceof File && f.size > 0);

export async function uploadMedia(fd: FormData): Promise<void> {
  const supabase = await db();
  const v = read(fd);
  if (!v.success) go(v.error.issues[0]?.message.startsWith('m_') ? v.error.issues[0].message : 'm_invalid', fd);
  const files = filesOf(fd);
  if (!files.length) go('m_noFile', fd);
  if (files.length > MEDIA_LIMITS.files) go('m_tooMany', fd);
  const r = await store(supabase, files, v.data!);
  if (r.error) go(r.paths.length && r.error !== 'm_notReady' ? 'm_someAdded' : r.error, fd);
  revalidatePath(PAGE);
  go('m_added', fd, { n: String(r.paths.length) });
}

/** One picture uploaded on Player announcement itself: listed in the library for the poster's kinds and player, and its path returned so the page can choose it. */
export async function uploadAnnouncePicture(fd: FormData): Promise<{ path: string } | { error: string }> {
  const supabase = await db();
  const v = read(fd);
  if (!v.success || !v.data.kinds.length) return { error: 'm_invalid' };
  const files = filesOf(fd);
  if (files.length !== 1) return { error: 'm_noFile' };
  const r = await store(supabase, files, v.data);
  if (r.error || !r.paths[0]) return { error: r.error ?? 'm_error' };
  revalidatePath(PAGE);
  return { path: r.paths[0] };
}

export async function saveMedia(fd: FormData): Promise<void> {
  const supabase = await db();
  const id = String(fd.get('id') ?? '');
  if (!/^[0-9a-f-]{36}$/.test(id)) go('m_invalid', fd);
  const v = read(fd);
  if (!v.success) go(v.error.issues[0]?.message.startsWith('m_') ? v.error.issues[0].message : 'm_invalid', fd);
  const { error } = await supabase.from('media_items').update(v.data!).eq('id', id);
  if (error) { console.error('[media] update refused', { code: error.code, message: error.message }); go('m_error', fd); }
  revalidatePath(PAGE);
  go('m_saved', fd);
}

/** Removes the picture from the library and its file from storage (posters already published keep their own copy). */
export async function removeMedia(fd: FormData): Promise<void> {
  const supabase = await db();
  const id = String(fd.get('id') ?? '');
  if (!/^[0-9a-f-]{36}$/.test(id)) go('m_invalid', fd);
  const { data, error } = await supabase.from('media_items').delete().eq('id', id).select('path').maybeSingle();
  if (error || !data) { if (error) console.error('[media] delete refused', { code: error.code, message: error.message }); go('m_error', fd); }
  const rm = await supabase.storage.from('public-media').remove([data!.path as string]);
  if (rm.error) console.error('[media] file not removed', { message: rm.error.message });
  revalidatePath(PAGE);
  go('m_removed', fd);
}
