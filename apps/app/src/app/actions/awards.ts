'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import sharp from 'sharp';
import { z } from 'zod';
import { requireArea } from '@/lib/auth';
import { getSupabase } from '@/lib/supabase/server';

/**
 * Admin → Website → Awards (migration 0088): the awards shown on the website's Team page. Checked here with the
 * database's limits, then again by the database (RLS admins only, checks).
 */
const PAGE = '/admin/content/awards';
const opt = (min: number, max: number, key: string) => z.string().trim().max(max, key).transform((v) => v || null).refine((v) => v === null || v.length >= min, key);
const fields = z.object({
  kind: z.enum(['club', 'player', 'team']),
  title: z.string().trim().min(2, 'a_title').max(120, 'a_title'),
  title_fi: z.string().trim().max(120, 'a_title'),
  awarded_by: opt(2, 120, 'a_by'), recipient: opt(2, 120, 'a_recipient'),
  description: opt(0, 600, 'a_description'), description_fi: z.string().trim().max(600, 'a_description'),
  year: z.coerce.number().int('a_year').min(1990, 'a_year').max(2100, 'a_year'),
  photo_credit: opt(2, 80, 'a_credit'),
  sort_order: z.coerce.number().int().min(0).max(999).catch(100),
});

function go(result: string, extra: Record<string, string> = {}): never {
  redirect(`${PAGE}?${new URLSearchParams({ result, ...extra })}`);
}
const fail = (error: { code?: string; message?: string }): never => {
  console.error('[awards] refused', { code: error.code, message: error.message });
  if (error.code === '42P01' || error.code === 'PGRST205') go('a_notReady');
  go('a_error');
};
async function db() {
  await requireArea('admin');
  const supabase = await getSupabase();
  if (!supabase) go('a_error');
  return supabase;
}

/** A browser-shrunk photo up to 3 MB, re-encoded here as a JPEG (longest side 1600 px) without metadata. */
async function storePhoto(supabase: Awaited<ReturnType<typeof db>>, id: string, f: FormDataEntryValue | null): Promise<string | null> {
  if (!(f instanceof File) || f.size === 0) return null;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) go('a_photoType');
  if (f.size > 3 * 1024 * 1024) go('a_photoSize');
  let jpeg: Buffer;
  try { jpeg = await sharp(Buffer.from(await f.arrayBuffer())).rotate().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 86, mozjpeg: true }).toBuffer(); }
  catch { go('a_photoType'); }
  const path = `awards/${id}/${randomUUID()}.jpg`;
  const { error } = await supabase.storage.from('public-media').upload(path, jpeg!, { contentType: 'image/jpeg', upsert: false });
  if (error) { console.error('[awards] photo refused', { message: error.message }); go('a_storage'); }
  return path;
}

export async function saveAward(fd: FormData): Promise<void> {
  const supabase = await db();
  const v = fields.safeParse(Object.fromEntries(['kind', 'title', 'title_fi', 'awarded_by', 'recipient', 'description', 'description_fi', 'year', 'photo_credit', 'sort_order'].map((k) => [k, String(fd.get(k) ?? '')])));
  const id0 = String(fd.get('id') ?? '');
  if (!v.success) go(v.error.issues[0]?.message.startsWith('a_') ? v.error.issues[0].message : 'a_invalid', id0 ? { edit: id0 } : {});
  const { title_fi, description_fi, ...cols } = v.data;
  type Prev = { photo_path: string | null; translations: Record<string, Record<string, string>> };
  let prev = null as Prev | null;
  if (id0) {
    if (!z.string().uuid().safeParse(id0).success) go('a_invalid');
    const { data, error } = await supabase.from('club_awards').select('photo_path, translations').eq('id', id0).maybeSingle();
    if (error) fail(error);
    if (!data) go('a_invalid');
    prev = data as Prev;
  }
  const tr = { ...(prev?.translations ?? {}) };
  const fi = Object.fromEntries(Object.entries({ title: title_fi, description: description_fi }).filter(([, x]) => x)) as Record<string, string>;
  if (Object.keys(fi).length) tr.fi = fi; else delete tr.fi;
  const row = { ...cols, translations: tr, featured: fd.get('featured') === 'on', is_public: fd.get('is_public') === 'on' };
  let id = id0;
  if (!prev) {
    const { data, error } = await supabase.from('club_awards').insert(row).select('id').single();
    if (error) fail(error);
    id = data!.id;
  } else {
    const { error } = await supabase.from('club_awards').update(row).eq('id', id);
    if (error) fail(error);
  }
  const photo = await storePhoto(supabase, id, fd.get('photo'));
  if (photo || fd.get('remove_photo') === 'on') {
    const { error } = await supabase.from('club_awards').update({ photo_path: photo }).eq('id', id);
    if (error) fail(error);
    if (prev?.photo_path) await supabase.storage.from('public-media').remove([prev.photo_path]);
  }
  revalidatePath(PAGE);
  go(prev ? 'a_saved' : 'a_added', { made: id });
}

/** Show or hide on the website, or delete (with its photo). */
export async function setAwardState(fd: FormData): Promise<void> {
  const supabase = await db();
  const id = z.string().uuid().safeParse(fd.get('id'));
  const op = z.enum(['show', 'hide', 'delete']).safeParse(fd.get('op'));
  if (!id.success || !op.success) go('a_invalid');
  if (op.data === 'delete') {
    const { data } = await supabase.from('club_awards').select('photo_path').eq('id', id.data).maybeSingle();
    const { error } = await supabase.from('club_awards').delete().eq('id', id.data);
    if (error) fail(error);
    if (data?.photo_path) await supabase.storage.from('public-media').remove([data.photo_path]);
  } else {
    const { error } = await supabase.from('club_awards').update({ is_public: op.data === 'show' }).eq('id', id.data);
    if (error) fail(error);
  }
  revalidatePath(PAGE);
  go(`a_${op.data}`);
}
