'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { LOCALES } from '@afrofoot/i18n';
import { requireArea } from '@/lib/auth';
import { inviteText, PURPOSES, signupLink } from '@/lib/invites';
import { getSupabase } from '@/lib/supabase/server';

/** Admin → People → Invitations (migration 0133). RLS (admin_all on signup_invites) decides again in the database. */
const PAGE = '/admin/members/invites';
function go(result: string, id?: string): never {
  revalidatePath(PAGE);
  redirect(`${PAGE}?result=${result}${id ? `&open=${id}#i-${id}` : ''}`);
}
const DAYS = 14;
const expiry = () => new Date(Date.now() + DAYS * 86_400_000).toISOString();

const schema = z.object({
  first_name: z.string().trim().min(1, 'i_name').max(80, 'i_name'), last_name: z.string().trim().max(80, 'i_name'),
  email: z.union([z.literal(''), z.string().trim().toLowerCase().email('i_email').max(200, 'i_email')]),
  purpose: z.enum(PURPOSES), locale: z.enum(LOCALES),
});

export async function createInvite(fd: FormData): Promise<void> {
  await requireArea('admin');
  const p = schema.safeParse(Object.fromEntries(['first_name', 'last_name', 'email', 'purpose', 'locale'].map((k) => [k, String(fd.get(k) ?? '')])));
  if (!p.success) go(p.error.issues.some((i) => i.path[0] === 'email') ? 'i_email' : p.error.issues[0]?.message === 'i_name' ? 'i_name' : 'i_error');
  const db = await getSupabase();
  if (!db) go('i_error');
  if (p.data.email) {
    const { data: has } = await db.from('profiles').select('id').eq('email', p.data.email).limit(1);
    if (has?.length) go('i_hasAccount');
  }
  const { data, error } = await db.from('signup_invites').insert({ ...p.data, email: p.data.email || null }).select('id').single();
  if (error || !data) { console.error('[invites] not created', { code: error?.code, message: error?.message }); go('i_error'); }
  go('i_created', data.id as string);
}

const uuid = z.string().uuid();

/** Send the link by email, in the person's language. */
export async function emailInvite(fd: FormData): Promise<void> {
  await requireArea('admin');
  const id = uuid.safeParse(fd.get('id'));
  const db = await getSupabase();
  if (!id.success || !db) go('i_error');
  const { data: i } = await db.from('signup_invites').select('id, token, first_name, locale, expires_at').eq('id', id.data).maybeSingle();
  if (!i) go('i_gone');
  const text = await inviteText(i.locale, i.first_name, i.token, i.expires_at);
  const { error } = await db.rpc('email_signup_invite', { p_invite: i.id, p_subject: text.subject, p_body: text.body });
  if (error) { console.error('[invites] email refused', { code: error.code, message: error.message }); go(error.code === 'P0002' ? 'i_gone' : error.code === '0A000' ? 'i_noEmail' : 'i_error', i.id); }
  go('i_emailed', i.id);
}

/** Another 14 days for a link nobody has used. */
export async function renewInvite(fd: FormData): Promise<void> {
  await requireArea('admin');
  const id = uuid.safeParse(fd.get('id'));
  const db = await getSupabase();
  if (!id.success || !db) go('i_error');
  const { data, error } = await db.from('signup_invites').update({ expires_at: expiry() }).eq('id', id.data).is('used_at', null).select('id');
  go(error ? 'i_error' : data?.length ? 'i_renewed' : 'i_gone', id.data);
}

/** Cancel a link nobody has used: it stops working at once and the name and email are deleted with it. */
export async function cancelInvite(fd: FormData): Promise<void> {
  await requireArea('admin');
  const id = uuid.safeParse(fd.get('id'));
  const db = await getSupabase();
  if (!id.success || !db) go('i_error');
  const { data, error } = await db.from('signup_invites').delete().eq('id', id.data).is('used_at', null).select('id');
  go(error ? 'i_error' : data?.length ? 'i_cancelled' : 'i_gone');
}

/** Admin → Requests → Tryouts, "Welcome": the applicant's personal link; an unused one is used again (another 14 days). */
export async function inviteApplicant(requestId: string): Promise<{ link: string } | { error: 'hasAccount' | 'failed' }> {
  await requireArea('admin');
  const id = uuid.safeParse(requestId);
  const db = await getSupabase();
  if (!id.success || !db) return { error: 'failed' };
  const [{ data: r }, { data: old }] = await Promise.all([
    db.from('tryout_requests').select('id, first_name, last_name, email, locale').eq('id', id.data).maybeSingle(),
    db.from('signup_invites').select('id, token, used_at, used_by').eq('request_id', id.data).order('created_at', { ascending: false }),
  ]);
  if (!r) return { error: 'failed' };
  if (old?.some((i) => i.used_by)) return { error: 'hasAccount' };
  const { data: has } = await db.from('profiles').select('id').eq('email', r.email).limit(1);
  if (has?.length) return { error: 'hasAccount' };
  const unused = old?.find((i) => !i.used_at);
  if (unused) {
    const { error } = await db.from('signup_invites').update({ expires_at: expiry() }).eq('id', unused.id);
    return error ? { error: 'failed' } : { link: signupLink(unused.token) };
  }
  const { data, error } = await db.from('signup_invites').insert({ first_name: r.first_name, last_name: r.last_name, email: r.email,
    locale: (LOCALES as readonly string[]).includes(r.locale) ? r.locale : 'en', purpose: 'player', request_id: r.id }).select('token').single();
  if (error || !data) { console.error('[invites] applicant link not created', { code: error?.code, message: error?.message }); return { error: 'failed' }; }
  revalidatePath(PAGE);
  return { link: signupLink(data.token) };
}
