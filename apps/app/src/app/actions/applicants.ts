'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireArea } from '@/lib/auth';
import { TEMPLATES } from '@/lib/applicants';
import { getSupabase } from '@/lib/supabase/server';

/**
 * Admin → Requests → Tryouts (migration 0082): email an applicant, or keep a WhatsApp chat opened from the app in the
 * applicant's history. The database checks again that the caller is an admin and the texts' limits.
 */
const schema = z.object({
  id: z.string().uuid(),
  template: z.enum(TEMPLATES),
  subject: z.string().trim().max(200),
  body: z.string().trim().min(1, 'a_errBody').max(4000, 'a_errBody'),
  back: z.string().regex(/^\/admin\/requests(\?[\w=&%.-]*)?$/).catch('/admin/requests?kind=tryout'),
});

function go(back: string, id: string, result: string): never {
  const u = new URL(back, 'http://x');
  u.searchParams.set('open', id); u.searchParams.set('result', result);
  redirect(`${u.pathname}?${u.searchParams}#r-${id}`);
}

const read = (fd: FormData) => schema.safeParse(Object.fromEntries(['id', 'template', 'subject', 'body', 'back'].map((k) => [k, String(fd.get(k) ?? '')])));

export async function emailApplicant(fd: FormData): Promise<void> {
  await requireArea('admin');
  const p = read(fd);
  const id = String(fd.get('id') ?? ''), back = p.success ? p.data.back : '/admin/requests?kind=tryout';
  if (!p.success) go(back, id, p.error.issues[0]?.message === 'a_errBody' ? 'a_errBody' : 'r_invalid');
  if (!p.data.subject) go(back, id, 'a_errSubject');
  const supabase = await getSupabase();
  if (!supabase) go(back, id, 'r_error');
  const { error } = await supabase.rpc('email_applicant', { p_request: p.data.id, p_subject: p.data.subject, p_body: p.data.body, p_template: p.data.template });
  if (error) {
    console.error('[applicants] email refused', { code: error.code, message: error.message });
    go(back, id, error.code === 'PGRST202' || error.code === '42883' ? 'a_notReady' : error.code === '0A000' ? 'a_noEmail' : error.code === '42501' ? 'r_notAllowed' : 'r_error');
  }
  revalidatePath('/admin/requests');
  go(back, id, 'a_emailed');
}

/** The WhatsApp chat itself is opened by the browser (wa.me) with the same text; this keeps it in the history. */
export async function whatsappApplicant(fd: FormData): Promise<void> {
  await requireArea('admin');
  const p = read(fd);
  const id = String(fd.get('id') ?? ''), back = p.success ? p.data.back : '/admin/requests?kind=tryout';
  if (!p.success) go(back, id, p.error.issues[0]?.message === 'a_errBody' ? 'a_errBody' : 'r_invalid');
  const supabase = await getSupabase();
  if (!supabase) go(back, id, 'r_error');
  const { error } = await supabase.rpc('log_applicant_whatsapp', { p_request: p.data.id, p_body: p.data.body, p_template: p.data.template });
  if (error) {
    console.error('[applicants] whatsapp log refused', { code: error.code, message: error.message });
    go(back, id, error.code === 'PGRST202' || error.code === '42883' ? 'a_notReady' : 'r_error');
  }
  revalidatePath('/admin/requests');
  go(back, id, 'a_chatKept');
}
