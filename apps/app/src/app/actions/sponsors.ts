'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import sharp from 'sharp';
import { z } from 'zod';
import { requireArea } from '@/lib/auth';
import { getSupabase } from '@/lib/supabase/server';

/**
 * Admin → Website → Sponsors (table sponsors, migrations 0006/0010/0089): the website's Sponsors page and the home
 * page's main sponsor. Checked here with the database's limits, then again by the database (RLS admins only, checks).
 */
const PAGE = '/admin/content/sponsors';
const opt = (min: number, max: number, key: string) => z.string().trim().max(max, key).transform((v) => v || null).refine((v) => v === null || v.length >= min, key);
const fields = z.object({
  name: z.string().trim().min(2, 'p_name').max(120, 'p_name'),
  tier: z.enum(['main', 'official', 'partner']),
  main_year: z.string().trim().transform((v) => (v ? Number(v) : null)).refine((v) => v === null || (Number.isInteger(v) && v >= 2000 && v <= 2100), 'p_year'),
  website_url: z.string().trim().max(300, 'p_url').transform((v) => v || null).refine((v) => v === null || /^https:\/\/[^\s/]+\.[^\s]+$/.test(v), 'p_url'),
  description: opt(0, 600, 'p_description'), description_fi: z.string().trim().max(600, 'p_description'),
  sort_order: z.coerce.number().int().min(0).max(999).catch(100),
});

function go(result: string, extra: Record<string, string> = {}): never {
  redirect(`${PAGE}?${new URLSearchParams({ result, ...extra })}`);
}
const fail = (error: { code?: string; message?: string }): never => {
  console.error('[sponsors] refused', { code: error.code, message: error.message });
  if (error.code === '23505') go('p_mainTaken');
  if (error.code === '42703' || error.code === 'PGRST204') go('p_notReady');
  go('p_error');
};
async function db() {
  await requireArea('admin');
  const supabase = await getSupabase();
  if (!supabase) go('p_error');
  return supabase;
}

/** A browser-shrunk logo up to 3 MB, re-encoded here as a PNG (transparency kept, at most 800 × 400 px) without metadata. */
async function storeLogo(supabase: Awaited<ReturnType<typeof db>>, id: string, f: FormDataEntryValue | null): Promise<string | null> {
  if (!(f instanceof File) || f.size === 0) return null;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) go('p_logoType');
  if (f.size > 3 * 1024 * 1024) go('p_logoSize');
  let png: Buffer;
  try { png = await sharp(Buffer.from(await f.arrayBuffer())).rotate().trim().resize(800, 400, { fit: 'inside', withoutEnlargement: true }).png({ compressionLevel: 9 }).toBuffer(); }
  catch { go('p_logoType'); }
  const path = `sponsors/${id}/${randomUUID()}.png`;
  const { error } = await supabase.storage.from('public-media').upload(path, png!, { contentType: 'image/png', upsert: false });
  if (error) { console.error('[sponsors] logo refused', { message: error.message }); go('p_storage'); }
  return path;
}

export async function saveSponsor(fd: FormData): Promise<void> {
  const supabase = await db();
  const v = fields.safeParse(Object.fromEntries(['name', 'tier', 'main_year', 'website_url', 'description', 'description_fi', 'sort_order'].map((k) => [k, String(fd.get(k) ?? '')])));
  const id0 = String(fd.get('id') ?? '');
  if (!v.success) go(v.error.issues[0]?.message.startsWith('p_') ? v.error.issues[0].message : 'p_invalid', id0 ? { edit: id0 } : {});
  const { description_fi, ...cols } = v.data;
  if (cols.tier !== 'main') cols.main_year = null;
  type Prev = { logo_path: string | null; translations: Record<string, Record<string, string>> };
  let prev = null as Prev | null;
  if (id0) {
    if (!z.string().uuid().safeParse(id0).success) go('p_invalid');
    const { data, error } = await supabase.from('sponsors').select('logo_path, translations').eq('id', id0).maybeSingle();
    if (error) fail(error);
    if (!data) go('p_invalid');
    prev = data as Prev;
  }
  const tr = { ...(prev?.translations ?? {}) };
  if (description_fi) tr.fi = { ...(tr.fi ?? {}), description: description_fi }; else if (tr.fi) { delete tr.fi.description; if (!Object.keys(tr.fi).length) delete tr.fi; }
  const row = { ...cols, translations: tr, active: fd.get('active') === 'on' };
  let id = id0;
  if (!prev) {
    const { data, error } = await supabase.from('sponsors').insert(row).select('id').single();
    if (error) fail(error);
    id = data!.id;
  } else {
    const { error } = await supabase.from('sponsors').update(row).eq('id', id);
    if (error) fail(error);
  }
  const logo = await storeLogo(supabase, id, fd.get('photo'));
  if (logo || fd.get('remove_photo') === 'on') {
    const { error } = await supabase.from('sponsors').update({ logo_path: logo }).eq('id', id);
    if (error) fail(error);
    if (prev?.logo_path?.startsWith('sponsors/')) await supabase.storage.from('public-media').remove([prev.logo_path]);
  }
  revalidatePath(PAGE);
  go(prev ? 'p_saved' : 'p_added', { made: id });
}

/** Show or hide on the website, or delete (with its logo). */
export async function setSponsorState(fd: FormData): Promise<void> {
  const supabase = await db();
  const id = z.string().uuid().safeParse(fd.get('id'));
  const op = z.enum(['show', 'hide', 'delete']).safeParse(fd.get('op'));
  if (!id.success || !op.success) go('p_invalid');
  if (op.data === 'delete') {
    const { data } = await supabase.from('sponsors').select('logo_path').eq('id', id.data).maybeSingle();
    const { error } = await supabase.from('sponsors').delete().eq('id', id.data);
    if (error) fail(error);
    if (data?.logo_path?.startsWith('sponsors/')) await supabase.storage.from('public-media').remove([data.logo_path]);
  } else {
    const { error } = await supabase.from('sponsors').update({ active: op.data === 'show' }).eq('id', id.data);
    if (error) fail(error);
  }
  revalidatePath(PAGE);
  go(`p_${op.data}`);
}
