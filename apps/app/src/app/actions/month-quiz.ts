'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireArea } from '@/lib/auth';
import { getSupabase } from '@/lib/supabase/server';

/**
 * The quiz of the month (migration 0155). The database draws the questions, marks the answers and decides who may do what;
 * these actions check the form and show a clear message. Results: ?result=<key under mquiz.*>.
 */
const PAGE = '/me/quiz/month';

export async function startMonthQuiz(): Promise<void> {
  await requireArea('me');
  const db = await getSupabase();
  if (!db) redirect('/me/quiz?result=m_error');
  const { error } = await db.rpc('start_month_quiz');
  // already passed (23505): the page shows the result
  if (error && error.code !== '23505') { console.error('[month quiz] start refused', { code: error.code, message: error.message }); redirect(`/me/quiz?result=${error.code === '42501' ? 'm_none' : 'm_error'}`); }
  revalidatePath('/me', 'layout');
  redirect(PAGE);
}

export async function submitMonthQuiz(fd: FormData): Promise<void> {
  await requireArea('me');
  const p = z.object({ id: z.string().uuid(), n: z.coerce.number().int().min(1).max(20) }).safeParse({ id: fd.get('id'), n: fd.get('n') });
  if (!p.success) redirect(`${PAGE}?result=m_error`);
  const picks = z.array(z.string().regex(/^[0-5]$/).transform(Number)).safeParse(Array.from({ length: p.data.n }, (_, i) => fd.get(`p${i}`)));
  if (!picks.success) redirect(`${PAGE}?result=m_answerAll`);
  const db = await getSupabase();
  if (!db) redirect(`${PAGE}?result=m_error`);
  const { error } = await db.rpc('submit_month_quiz', { p_attempt: p.data.id, p_picks: picks.data });
  if (error) {
    console.error('[month quiz] refused', { code: error.code, message: error.message });
    // P0002: sent twice (the page shows the result) or the month has ended
    redirect(error.code === 'P0002' ? PAGE : `${PAGE}?result=${error.code === '22023' ? 'm_answerAll' : 'm_error'}`);
  }
  revalidatePath('/me', 'layout');
  redirect(PAGE);
}

/** A reminder email to one player, or to everybody in view who has not passed (admins; coaches: their own players). */
export async function remindMonthQuiz(fd: FormData): Promise<void> {
  const area = fd.get('area') === 'admin' ? 'admin' : 'coach';
  await requireArea(area);
  const page = area === 'admin' ? '/admin/quiz/results' : '/coach/quiz';
  const raw = String(fd.get('player') ?? '');
  if (raw && !z.string().uuid().safeParse(raw).success) redirect(`${page}?sent=error`);
  const db = await getSupabase();
  const { data, error } = db ? await db.rpc('remind_month_quiz', { p_player: raw || null }) : { data: null, error: { code: '', message: 'no database' } };
  if (error) { console.error('[month quiz] reminder refused', { code: error.code, message: error.message }); redirect(`${page}?sent=error`); }
  revalidatePath(page);
  redirect(`${page}?sent=${Number(data) || 0}`);
}
