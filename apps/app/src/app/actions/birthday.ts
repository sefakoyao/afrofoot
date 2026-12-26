'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getMember, requireArea } from '@/lib/auth';
import { getSupabase } from '@/lib/supabase/server';

/** Birthdays (migration 0134). The database decides who sees a card, who may write and on which day. */
const uuid = z.string().uuid();
const refresh = () => { for (const p of ['/me', '/coach', '/admin']) revalidatePath(p); };
export type GreetState = { status: 'idle' | 'ok' | 'error'; error?: 'empty' | 'long' | 'closed' | 'failed' };

export async function greetBirthday(_: GreetState, fd: FormData): Promise<GreetState> {
  const member = await getMember();
  const id = uuid.safeParse(fd.get('player'));
  const text = String(fd.get('text') ?? '').replace(/\s+/g, ' ').trim();
  if (!text) return { status: 'error', error: 'empty' };
  if (text.length > 280) return { status: 'error', error: 'long' };
  const db = await getSupabase();
  if (!db || !id.success || member?.status !== 'active') return { status: 'error', error: 'failed' };
  const { error } = await db.rpc('greet_birthday', { p_player: id.data, p_body: text });
  if (error) { console.error('[birthday] greeting refused', { code: error.code }); return { status: 'error', error: error.code === '42501' ? 'closed' : 'failed' }; }
  refresh();
  return { status: 'ok' };
}

export async function deleteGreeting(fd: FormData): Promise<void> {
  const id = uuid.safeParse(fd.get('id'));
  const db = await getSupabase();
  if (db && id.success) { const { error } = await db.rpc('delete_birthday_greeting', { p_id: id.data }); if (error) console.error('[birthday] greeting not deleted', { code: error.code }); }
  refresh();
}

/** My profile: show my birthday to the team, or not. */
export async function setMyBirthdayCard(fd: FormData): Promise<void> {
  const db = await getSupabase();
  if (db) { const { error } = await db.rpc('set_my_birthday_card', { p_on: fd.get('on') === 'on' }); if (error) console.error('[birthday] card switch refused', { code: error.code }); }
  revalidatePath('/me/profile'); revalidatePath('/account'); refresh();
}

function go(result: string, id?: string): never {
  revalidatePath('/admin/birthdays');
  redirect(`/admin/birthdays?result=${result}${id ? `#b-${id}` : ''}`);
}

/** Admin: a parent or guardian of an under-18 agreed to the card (or no longer does). */
export async function setBirthdayGuardian(fd: FormData): Promise<void> {
  await requireArea('admin');
  const id = uuid.safeParse(fd.get('player'));
  const db = await getSupabase();
  if (!db || !id.success) go('b_error');
  const { error } = await db.rpc('set_birthday_guardian', { p_player: id.data, p_agreed: fd.get('agreed') === 'on' });
  go(error ? 'b_error' : 'b_guardian', id.data);
}

/** Admin: the club's own message to the player by email, once per birthday. */
export async function sendBirthdayWish(fd: FormData): Promise<void> {
  await requireArea('admin');
  const id = uuid.safeParse(fd.get('player'));
  const subject = String(fd.get('subject') ?? '').trim(), body = String(fd.get('body') ?? '').trim();
  const db = await getSupabase();
  if (!db || !id.success) go('b_error');
  if (!subject || subject.length > 200 || !body || body.length > 2000) go('b_text', id.data);
  const { error } = await db.rpc('send_birthday_wish', { p_player: id.data, p_subject: subject, p_body: body });
  if (error) console.error('[birthday] message refused', { code: error.code, message: error.message });
  go(!error ? 'b_sent' : error.code === '23505' ? 'b_already' : error.code === '0A000' ? 'b_noEmail' : 'b_error', id.data);
}
