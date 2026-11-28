import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Admin → Contracts: can the player see their contract? A contract shows only on the account the player record belongs
 * to. When that account has never been signed in to (e.g. a player added by hand who later signed up with another email),
 * the player never sees it. `twin` is another account with the same name, to compare and merge (Admin → Merge accounts).
 */
export interface Reach { profile: string | null; never: boolean; twin: string | null }

export const personName = (first: string | null | undefined, last: string | null | undefined) =>
  `${first ?? ''} ${last ?? ''}`.trim().replace(/\s+/g, ' ').toLowerCase();

type P = { id: string; profile_id: string | null; first_name: string; last_name: string };

export async function contractReach(db: SupabaseClient, playerIds: string[]): Promise<Map<string, Reach>> {
  const out = new Map<string, Reach>();
  const ids = [...new Set(playerIds)];
  if (!ids.length) return out;
  const [{ data: mine }, { data: all }] = await Promise.all([
    db.from('players').select('id, profile_id, first_name, last_name').in('id', ids),
    db.from('players').select('id, profile_id, first_name, last_name').not('profile_id', 'is', null).limit(5000),
  ]);
  const others = (all ?? []) as P[];
  await Promise.all(((mine ?? []) as P[]).map(async (p) => {
    // signin_status (0044, admins only): has the account ever been signed in to; unknown (an error) → no warning
    const r = p.profile_id ? await db.rpc('signin_status', { p_profile: p.profile_id }) : null;
    const row = (r?.data as { has_account: boolean; last_sign_in_at: string | null }[] | null)?.[0];
    const never = !p.profile_id || (!!r && !r.error && (!row || !row.has_account || !row.last_sign_in_at));
    const name = personName(p.first_name, p.last_name);
    const twin = name ? others.find((o) => o.id !== p.id && o.profile_id !== p.profile_id && personName(o.first_name, o.last_name) === name)?.profile_id ?? null : null;
    out.set(p.id, { profile: p.profile_id, never, twin });
  }));
  return out;
}

/** The merge page comparing the two accounts. */
export const mergeHref = (a: string, b: string) => `/admin/members/merge?a=${a}&b=${b}#cmp-h`;
