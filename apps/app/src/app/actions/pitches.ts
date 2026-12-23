'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireArea } from '@/lib/auth';
import { DAY_KEYS, MAX_WEEKS, type Windows } from '@/lib/pitches/logic';
import { MAX_PITCHES, runPitchScan } from '@/lib/pitches/scan';
import { getSupabase } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/supabase/service';
import { addDays, helsinkiToday } from '@/lib/time';

/**
 * Admin → Pitch watch (migration 0094). Checked here with the database's limits, then again by the database (RLS admins
 * only, checks). Results: ?result=<key under pitch.*>.
 */
const PAGE = '/admin/pitches';
function go(result: string, extra: Record<string, string> = {}): never {
  redirect(`${PAGE}?${new URLSearchParams({ result, ...extra })}`);
}
const fail = (error: { code?: string; message?: string }): never => {
  console.error('[pitches] refused', { code: error.code, message: error.message });
  if (['42P01', '42703', 'PGRST204', 'PGRST205', 'PGRST202'].includes(error.code ?? '')) go('w_notReady');
  if (error.code === '23505') go('w_duplicate');
  go('w_error');
};
async function db() {
  await requireArea('admin');
  const supabase = await getSupabase();
  if (!supabase) go('w_error');
  return supabase;
}
const done = (result: string, extra?: Record<string, string>): never => { revalidatePath(PAGE); go(result, extra); };

const time = z.string().trim().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$|^24:00$/);

/** The time windows per weekday (one per day here; empty = not watched), the shortest gap and how far: weeks ahead or two dates. */
export async function savePitchTimes(fd: FormData): Promise<void> {
  const supabase = await db();
  const windows: Windows = {};
  for (const d of DAY_KEYS) {
    const from = String(fd.get(`${d}_from`) ?? '').trim(), to = String(fd.get(`${d}_to`) ?? '').trim();
    if (!from && !to) continue;
    if (!time.safeParse(from).success || !time.safeParse(to).success || from === '24:00' || from >= to) go('w_times', { day: d });
    windows[d] = [[from, to]];
  }
  const min = z.coerce.number().int().min(30).max(240).safeParse(fd.get('min_minutes'));
  const weeks = z.coerce.number().int().min(1).max(MAX_WEEKS).safeParse(fd.get('weeks_ahead'));
  if (!min.success || !weeks.success) go('w_invalid');
  let search_from: string | null = null, search_to: string | null = null;
  if (fd.get('mode') === 'dates') {
    const date = z.string().date(), today = helsinkiToday();
    const from = date.safeParse(String(fd.get('search_from') || today)), to = date.safeParse(fd.get('search_to'));
    if (!from.success || !to.success || to.data < from.data || to.data < today || from.data > addDays(today, 366)) go('w_dates');
    if (to.data >= addDays(from.data, MAX_WEEKS * 7)) go('w_long');
    search_from = from.data; search_to = to.data;
  }
  const { error } = await supabase.from('pitch_watch_settings').update({ windows, min_minutes: min.data, weeks_ahead: weeks.data, search_from, search_to }).eq('singleton', true);
  if (error) fail(error);
  done('w_timesSaved');
}

/** Switches the whole watch on or off (the scheduled check does nothing while it is off). */
export async function setPitchWatch(fd: FormData): Promise<void> {
  const supabase = await db();
  const on = String(fd.get('op')) === 'on';
  const { error } = await supabase.from('pitch_watch_settings').update({ enabled: on }).eq('singleton', true);
  if (error) fail(error);
  done(on ? 'w_on' : 'w_off');
}

const pick = z.object({
  location_id: z.coerce.number().int().min(1).max(999999),
  resource_id: z.coerce.number().int().min(1).max(999999),
  location_name: z.string().trim().max(120),
  name: z.string().trim().min(1).max(120),
});

/** Adds a pitch chosen from the city's own list ("location|resource|venue name|pitch name"). */
export async function addPitch(fd: FormData): Promise<void> {
  const supabase = await db();
  const [location_id, resource_id, location_name, ...rest] = String(fd.get('pick') ?? '').split('|');
  const p = pick.safeParse({ location_id, resource_id, location_name: location_name ?? '', name: rest.join('|') });
  if (!p.success) go('w_pick');
  const { count } = await supabase.from('pitch_watches').select('id', { count: 'exact', head: true }).eq('active', true);
  if ((count ?? 0) >= MAX_PITCHES) go('w_tooMany');
  const { error } = await supabase.from('pitch_watches').insert({ ...p.data, location_name: p.data.location_name || null });
  if (error) fail(error);
  done('w_added');
}

const id = z.string().uuid();

/** Pauses, resumes or removes a watched pitch (removing also drops its stored times). */
export async function setPitch(fd: FormData): Promise<void> {
  const supabase = await db();
  const pid = id.safeParse(fd.get('id'));
  const op = String(fd.get('op'));
  if (!pid.success || !['pause', 'resume', 'remove'].includes(op)) go('w_invalid');
  if (op === 'resume') {
    const { count } = await supabase.from('pitch_watches').select('id', { count: 'exact', head: true }).eq('active', true);
    if ((count ?? 0) >= MAX_PITCHES) go('w_tooMany');
  }
  const { error } = op === 'remove'
    ? await supabase.from('pitch_watches').delete().eq('id', pid.data)
    : await supabase.from('pitch_watches').update({ active: op === 'resume' }).eq('id', pid.data);
  if (error) fail(error);
  done(op === 'remove' ? 'w_removed' : op === 'pause' ? 'w_paused' : 'w_resumed');
}

/** Who is told: one row per admin with email and SMS boxes (an admin with neither is not told). */
export async function saveRecipients(fd: FormData): Promise<void> {
  const supabase = await db();
  const ids = fd.getAll('admin').map(String).filter((x) => id.safeParse(x).success);
  if (ids.length > 50) go('w_invalid');
  const keep = ids
    .map((p) => ({ profile_id: p, by_email: fd.get(`email_${p}`) === 'on', by_sms: fd.get(`sms_${p}`) === 'on' }))
    .filter((r) => r.by_email || r.by_sms);
  const drop = ids.filter((p) => !keep.some((k) => k.profile_id === p));
  if (drop.length) {
    const { error } = await supabase.from('pitch_alert_recipients').delete().in('profile_id', drop);
    if (error) fail(error);
  }
  if (keep.length) {
    const { error } = await supabase.from('pitch_alert_recipients').upsert(keep, { onConflict: 'profile_id' });
    if (error) fail(error);
  }
  done('w_recipientsSaved');
}

/** Runs a check right away (also while the watch is off). New times are told as usual. */
export async function checkPitchesNow(): Promise<void> {
  await requireArea('admin');
  const service = serviceClient();
  if (!service) go('w_noService');
  const r = await runPitchScan(service, true);
  if (r.skipped === 'not_installed') go('w_notReady');
  if (r.skipped === 'period_over') go('w_periodOver');
  if (!r.ok && (r.failed === r.pitches || !r.failed)) go('w_checkFailed');
  done(r.failed ? 'w_checkedSome' : 'w_checked', { n: String(r.new) });
}
