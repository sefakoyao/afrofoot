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
  const u = new URL(/^\/admin\/members\/players(\/[0-9a-f-]{36})?(\?[\w=&%.-]*)?$/.test(back) ? back : '/admin/members/players', 'http://x');
  u.searchParams.set('result', result);
  redirect(`${u.pathname}?${u.searchParams}${u.pathname.endsWith('/players') && /^[0-9a-f-]{36}$/.test(String(u.searchParams.get('row'))) ? `#fa-${u.searchParams.get('row')}` : ''}`);
}

/**
 * The player's FA ID (migration 0101): the number in TASO, Palloliitto's registration system (Joukkue → Pelaajat),
 * typed in by an admin; empty clears it. Digits only, 5–10, one record per number (the table's checks).
 */
export async function setFaId(fd: FormData): Promise<void> {
  await requireArea('admin');
  const back = String(fd.get('back') ?? '');
  const p = z.object({ id: uuid, fa_id: z.string().transform((v) => v.replace(/\s+/g, '')).pipe(z.union([z.literal(''), z.string().regex(/^[0-9]{5,10}$/)])) })
    .safeParse({ id: fd.get('id'), fa_id: String(fd.get('fa_id') ?? '') });
  if (!p.success) go(back, 'pr_faFormat');
  const supabase = await getSupabase();
  if (!supabase) go(back, 'pr_error');
  const { data, error } = await supabase.from('players').update({ fa_id: p.data.fa_id || null }).eq('id', p.data.id).select('id');
  if (error || !data?.length) {
    console.error('[player-records] FA ID refused', { code: error?.code, message: error?.message });
    go(back, error?.code === '23505' ? 'pr_faTaken' : error?.code === '23514' ? 'pr_faFormat' : error?.code === '42703' ? 'pr_notReady' : 'pr_notAllowed');
  }
  revalidatePath('/admin/members/players', 'layout');
  revalidatePath('/me', 'layout');
  go(back, p.data.fa_id ? 'pr_faSaved' : 'pr_faCleared');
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
