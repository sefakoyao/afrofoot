'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireArea } from '@/lib/auth';
import { getSupabase } from '@/lib/supabase/server';

/**
 * Admin → People → Player records (migration 0084): archive or restore a player record, or delete one without an app
 * account and without history. The database checks again who may and what may be deleted.
 */
const uuid = z.string().uuid();
function go(back: string, result: string): never {
  const u = new URL(/^\/admin\/members\/players(\?[\w=&%.-]*)?$/.test(back) ? back : '/admin/members/players', 'http://x');
  u.searchParams.set('result', result);
  redirect(`${u.pathname}?${u.searchParams}`);
}

async function call(fd: FormData, fn: 'archive' | 'restore' | 'delete'): Promise<never> {
  await requireArea('admin');
  const id = uuid.safeParse(fd.get('id'));
  const back = String(fd.get('back') ?? '');
  if (!id.success) go(back, 'pr_invalid');
  if (fn === 'delete' && fd.get('confirm') !== 'on') go(back, 'pr_confirm');
  const supabase = await getSupabase();
  if (!supabase) go(back, 'pr_error');
  const { error } = fn === 'delete'
    ? await supabase.rpc('delete_player_record', { p_player: id.data })
    : await supabase.rpc('archive_player', { p_player: id.data, p_archive: fn === 'archive' });
  if (error) {
    console.error('[player-records] refused', { fn, code: error.code, message: error.message });
    go(back, error.code === 'PGRST202' || error.code === '42883' ? 'pr_notReady' : /history/.test(error.message ?? '') ? 'pr_hasHistory' : /account/.test(error.message ?? '') ? 'pr_hasAccount' : error.code === '42501' ? 'pr_notAllowed' : 'pr_error');
  }
  revalidatePath('/admin', 'layout');
  go(back, fn === 'delete' ? 'pr_deleted' : fn === 'archive' ? 'pr_archived' : 'pr_restored');
}

export async function archivePlayer(fd: FormData): Promise<void> { await call(fd, 'archive'); }
export async function restorePlayer(fd: FormData): Promise<void> { await call(fd, 'restore'); }
export async function deletePlayerRecord(fd: FormData): Promise<void> { await call(fd, 'delete'); }
