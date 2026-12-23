import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { webUrl } from '@/lib/env';

/**
 * Asks the website to rebuild its Staff pages now (its /api/refresh), as the signed-in person. Never stops a save: when the
 * website does not answer in time, the page still updates by itself within about a minute.
 */
export async function refreshWebsiteStaff(supabase: SupabaseClient): Promise<void> {
  try {
    const token = (await supabase.auth.getSession()).data.session?.access_token;
    if (!token) return;
    const r = await fetch(`${webUrl()}/api/refresh`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(4000) });
    if (!r.ok) console.error('[staff] website not refreshed', { status: r.status });
  } catch (e) {
    console.error('[staff] website not refreshed', { message: e instanceof Error ? e.message : 'unknown' });
  }
}
