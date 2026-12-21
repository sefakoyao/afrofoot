'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireArea } from '@/lib/auth';
import { JUNIOR_STATUSES } from '@/lib/juniors';
import { getSupabase } from '@/lib/supabase/server';

/**
 * Admin → People → Junior interest (migration 0107): an entry's status (contacted, registered, declined) and the admin's
 * note. The checks mirror the table; RLS decides that only admins may change it.
 */
const schema = z.object({
  id: z.string().uuid(), status: z.enum(JUNIOR_STATUSES),
  notes: z.string().trim().max(1000),
  back: z.string().regex(/^\/admin\/juniors(\?[\w=&%-]*)?$/).catch('/admin/juniors'),
});

export async function updateJuniorInterest(fd: FormData): Promise<void> {
  const member = await requireArea('admin');
  const p = schema.safeParse({ id: fd.get('id'), status: fd.get('status'), notes: String(fd.get('notes') ?? ''), back: fd.get('back') ?? undefined });
  const base = p.success ? p.data.back : '/admin/juniors';
  const go = (result: string, id?: string): never => redirect(`${base}${base.includes('?') ? '&' : '?'}result=${result}${id ? `#ji-${id}` : ''}`);
  if (!p.success) return go('ji_invalid');
  const supabase = await getSupabase();
  if (!supabase) return go('ji_error');
  const { data, error } = await supabase.from('junior_interest').update({ status: p.data.status, notes: p.data.notes || null, reviewed_by: member.id }).eq('id', p.data.id).select('id');
  if (error) { console.error('[juniors] update refused', { code: error.code, message: error.message }); return go(error.code === '42501' ? 'ji_notAllowed' : 'ji_error'); }
  if (!data?.length) return go('ji_invalid');
  revalidatePath('/admin', 'layout');
  go('ji_saved', p.data.id);
}
