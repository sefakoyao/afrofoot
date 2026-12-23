'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import sharp from 'sharp';
import { z } from 'zod';
import { getMember, isVerifiedAdmin, requireArea } from '@/lib/auth';
import { refreshWebsiteStaff } from '@/lib/refresh-website';
import { getSupabase } from '@/lib/supabase/server';

/**
 * The website's Staff page (migration 0087). Admins add and edit everyone (Admin → Website → Staff); a staff member with an
 * account edits their own title, description, photo and public contact details (Coach → My staff profile).
 * Checked here with the database's limits, then again by the database (RLS, checks, guard_staff_self).
 */
const ADMIN = '/admin/content/staff', SELF = '/coach/profile';
const TYPES = ['head_coach', 'assistant_coach', 'goalkeeper_coach', 'manager', 'physio', 'analyst', 'board', 'other'] as const;
const opt = (max: number) => z.string().trim().max(max).transform((v) => v || null);
const texts = z.object({
  title: opt(80).refine((v) => v === null || v.length >= 2, 's_title'),
  title_fi: opt(80), bio: opt(1500), bio_fi: opt(1500),
  public_email: opt(200).refine((v) => v === null || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), 's_email'),
  public_phone: opt(24).refine((v) => v === null || /^\+[0-9][0-9 ()-]{5,19}$/.test(v), 's_phone'),
});
const adminFields = z.object({
  first_name: z.string().trim().min(1, 's_name').max(80, 's_name'), last_name: z.string().trim().min(1, 's_name').max(80, 's_name'),
  type: z.enum(TYPES), sort_order: z.coerce.number().int().min(0).max(999).catch(100),
  profile_id: z.union([z.string().uuid(), z.literal('')]).transform((v) => v || null),
});

function go(base: string, result: string, extra: Record<string, string> = {}): never {
  redirect(`${base}?${new URLSearchParams({ result, ...extra })}`);
}
const fail = (base: string, error: { code?: string; message?: string }): never => {
  console.error('[staff] refused', { code: error.code, message: error.message });
  if (error.code === '23505') go(base, 's_linked');
  if (error.code === '42703' || error.code === 'PGRST204') go(base, 's_notReady');
  go(base, 's_error');
};
const field = (fd: FormData, k: string) => String(fd.get(k) ?? '');

/** English title/bio in the columns, Finnish in translations.fi (other languages kept as they are). */
function withTranslations(prev: unknown, fi: { title: string | null; bio: string | null }) {
  const tr = { ...((prev && typeof prev === 'object' ? prev : {}) as Record<string, Record<string, string>>) };
  const own = Object.fromEntries(Object.entries({ title: fi.title, bio: fi.bio }).filter(([, v]) => v)) as Record<string, string>;
  if (Object.keys(own).length) tr.fi = own; else delete tr.fi;
  return tr;
}

/** A browser-shrunk JPEG/PNG/WebP up to 2 MB, re-encoded here as an 800 px square JPEG without metadata. */
async function storePhoto(supabase: NonNullable<Awaited<ReturnType<typeof getSupabase>>>, staffId: string, f: FormDataEntryValue | null, base: string): Promise<string | null> {
  if (!(f instanceof File) || f.size === 0) return null;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) go(base, 's_photoType');
  if (f.size > 2 * 1024 * 1024) go(base, 's_photoSize');
  let jpeg: Buffer;
  try { jpeg = await sharp(Buffer.from(await f.arrayBuffer())).rotate().resize(800, 800, { fit: 'cover' }).jpeg({ quality: 86, mozjpeg: true }).toBuffer(); }
  catch { go(base, 's_photoType'); }
  const path = `staff/${staffId}/${randomUUID()}.jpg`;
  const { error } = await supabase.storage.from('public-media').upload(path, jpeg!, { contentType: 'image/jpeg', upsert: false });
  if (error) { console.error('[staff] photo refused', { message: error.message }); go(base, 's_storage'); }
  return path;
}

async function save(fd: FormData, mode: 'admin' | 'self'): Promise<never> {
  const base = mode === 'admin' ? ADMIN : SELF;
  const member = mode === 'admin' ? await requireArea('admin') : await getMember();
  if (!member) redirect('/login');
  const supabase = await getSupabase();
  if (!supabase) go(base, 's_error');
  const tx = texts.safeParse(Object.fromEntries(['title', 'title_fi', 'bio', 'bio_fi', 'public_email', 'public_phone'].map((k) => [k, field(fd, k)])));
  if (!tx.success) go(base, tx.error.issues[0]?.message.startsWith('s_') ? tx.error.issues[0].message : 's_invalid');
  let id = field(fd, 'id');
  let prev: { id: string; translations: unknown; photo_path: string | null } | null = null;
  if (mode === 'self') {
    const { data } = await supabase.from('staff_members').select('id, translations, photo_path').eq('profile_id', member.id).maybeSingle();
    if (!data) go(base, 's_noStaff');
    prev = data; id = data.id;
  } else if (id) {
    if (!z.string().uuid().safeParse(id).success) go(base, 's_invalid');
    const { data } = await supabase.from('staff_members').select('id, translations, photo_path').eq('id', id).maybeSingle();
    if (!data) go(base, 's_invalid');
    prev = data;
  }
  const row: Record<string, unknown> = {
    title: tx.data.title, bio: tx.data.bio, public_email: tx.data.public_email, public_phone: tx.data.public_phone,
    translations: withTranslations(prev?.translations, { title: tx.data.title_fi, bio: tx.data.bio_fi }),
  };
  if (mode === 'admin') {
    const af = adminFields.safeParse({ first_name: field(fd, 'first_name'), last_name: field(fd, 'last_name'), type: field(fd, 'type'), sort_order: field(fd, 'sort_order'), profile_id: field(fd, 'profile_id') });
    if (!af.success) go(base, af.error.issues[0]?.message.startsWith('s_') ? af.error.issues[0].message : 's_invalid', id ? { edit: id } : {});
    Object.assign(row, af.data, { is_public: fd.get('is_public') === 'on' });
  }
  if (!prev) {
    const { data, error } = await supabase.from('staff_members').insert(row).select('id').single();
    if (error) fail(base, error);
    id = data!.id;
  } else {
    const { error } = await supabase.from('staff_members').update(row).eq('id', id);
    if (error) fail(base, error);
  }
  const photo = await storePhoto(supabase, id, fd.get('photo'), base);
  const removing = fd.get('remove_photo') === 'on';
  if (photo || removing) {
    const { error } = await supabase.from('staff_members').update({ photo_path: photo }).eq('id', id);
    if (error) fail(base, error);
    if (prev?.photo_path?.startsWith('staff/')) await supabase.storage.from('public-media').remove([prev.photo_path]);
  }
  await refreshWebsiteStaff(supabase);
  revalidatePath(base);
  go(base, prev ? 's_saved' : 's_added', mode === 'admin' ? { made: id } : {});
}

export async function saveStaff(fd: FormData): Promise<void> { await save(fd, 'admin'); }
export async function saveOwnStaffProfile(fd: FormData): Promise<void> {
  const m = await getMember();
  if (!m || m.status !== 'active') redirect('/login');
  await save(fd, 'self');
}

/** Show or hide on the website, or remove from the staff list (kept for history: active = false). */
export async function setStaffState(fd: FormData): Promise<void> {
  const m = await requireArea('admin');
  if (!isVerifiedAdmin(m)) go(ADMIN, 's_error');
  const id = z.string().uuid().safeParse(fd.get('id'));
  const op = z.enum(['show', 'hide', 'archive', 'restore']).safeParse(fd.get('op'));
  if (!id.success || !op.success) go(ADMIN, 's_invalid');
  const supabase = await getSupabase();
  if (!supabase) go(ADMIN, 's_error');
  const patch = op.data === 'show' ? { is_public: true } : op.data === 'hide' ? { is_public: false } : { active: op.data === 'restore' };
  const { error } = await supabase.from('staff_members').update(patch).eq('id', id.data);
  if (error) fail(ADMIN, error);
  await refreshWebsiteStaff(supabase);
  revalidatePath(ADMIN);
  go(ADMIN, `s_${op.data}`);
}
