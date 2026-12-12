'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireArea } from '@/lib/auth';
import { getSupabase } from '@/lib/supabase/server';

/**
 * Admin → People → Merge accounts (migration 0065): merges the "remove" account into the "keep" account with
 * public.merge_accounts, which checks again that the caller may do it, that the two accounts share an email or phone,
 * moves everything and deletes the removed login. Results: ?result=<key under merge.*>.
 */
const schema = z.object({ a: z.string().uuid(), b: z.string().uuid(), keep: z.string().uuid() })
  .refine((v) => v.a !== v.b && (v.keep === v.a || v.keep === v.b), { message: 'm_invalid' })
  .transform((v) => ({ keep: v.keep, remove: v.keep === v.a ? v.b : v.a }));

const PATH = '/admin/members/merge';
function go(result: string, extra: Record<string, string> = {}): never {
  redirect(`${PATH}?${new URLSearchParams({ result, ...extra })}`);
}

export async function mergeAccounts(fd: FormData): Promise<void> {
  await requireArea('admin');
  const raw = { a: fd.get('a') ?? '', b: fd.get('b') ?? '', keep: fd.get('keep') ?? '', confirm: fd.get('confirm') ?? '' };
  const pair = { a: String(raw.a), b: String(raw.b) };
  const pairOk = z.string().uuid().safeParse(pair.a).success && z.string().uuid().safeParse(pair.b).success;
  const p = schema.safeParse(raw);
  if (!p.success) go('m_invalid', pairOk ? pair : {});
  if (raw.confirm !== 'on') go('m_confirm', pair);
  const supabase = await getSupabase();
  if (!supabase) go('m_error');
  // 0078/0095: two accounts sharing no email or phone (same name or not), once the admin confirmed it is the same person
  const sameName = fd.get('same_name') === '1';
  const { data, error } = await supabase.rpc('merge_accounts', sameName ? { p_keep: p.data.keep, p_remove: p.data.remove, p_same_name: true } : { p_keep: p.data.keep, p_remove: p.data.remove });
  if (error) {
    console.error('[merge] refused', { code: error.code, message: error.message });
    const m = error.message ?? '';
    // PGRST202: no merge_accounts(…, p_same_name) at all (0078 not run); 42883/42P01 inside: an earlier part (0065/0067) is missing
    go(sameName && error.code === 'PGRST202' ? 'm_notReady' : error.code === '42883' || error.code === '42P01' ? 'm_setup' : /sent contract|already has a contract/i.test(m) ? 'm_contracts' : /share no email/.test(m) ? 'm_notShared' : /super administrator/.test(m) ? 'm_adminOnlySuper' : /own account/.test(m) ? 'm_self'
      : error.code === 'P0002' ? 'm_gone' : error.code === '42501' ? 'm_notAllowed' : 'm_error', pair);
  }
  revalidatePath('/admin', 'layout');
  // 0095: which ways to sign in moved to the kept login, and which could not (it already had another email or phone)
  const logins = ((data ?? {}) as { logins?: Record<string, unknown> }).logins ?? {};
  const added = ['email', 'phone', 'password', 'providers'].filter((k) => k in logins).join(',');
  const lost = ['email', 'phone'].filter((k) => `lost_${k}` in logins).join(',');
  // 0096: duplicate live contracts for the same dates that the merge closed
  const closed = Number(((data ?? {}) as { contracts_closed?: unknown }).contracts_closed) || 0;
  go('m_merged', { kept: p.data.keep, ...(added ? { added } : {}), ...(lost ? { lost } : {}), ...(closed ? { closed: String(closed) } : {}) });
}

/** 0067: deletes an account that has no history (a second account made by mistake); one with history must be merged. */
export async function deleteAccount(fd: FormData): Promise<void> {
  await requireArea('admin');
  const raw = { id: String(fd.get('id') ?? ''), a: String(fd.get('a') ?? ''), b: String(fd.get('b') ?? ''), confirm: fd.get('confirm') ?? '' };
  const uuid = z.string().uuid();
  const pair: Record<string, string> = uuid.safeParse(raw.a).success && uuid.safeParse(raw.b).success ? { a: raw.a, b: raw.b } : {};
  if (!uuid.safeParse(raw.id).success) go('m_invalid', pair);
  if (raw.confirm !== 'on') go('m_confirmDelete', pair);
  const supabase = await getSupabase();
  if (!supabase) go('m_error', pair);
  const { error } = await supabase.rpc('delete_account', { p_profile: raw.id });
  if (error) {
    console.error('[merge] delete refused', { code: error.code, message: error.message });
    const m = error.message ?? '';
    go(/history/.test(m) ? 'm_hasHistory' : /super administrator/.test(m) ? 'm_adminOnlySuper' : /own account/.test(m) ? 'm_selfDelete'
      : error.code === 'P0002' ? 'm_gone' : error.code === '42501' ? 'm_notAllowed' : 'm_error', pair);
  }
  revalidatePath('/admin', 'layout');
  go('m_deleted');
}
