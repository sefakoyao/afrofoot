import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchEvents, fetchOpeningHours } from './hel';
import { findFree, scanRange, toInstant, weekChunks, type CityEvent, type OpeningDay, type Period, type Windows } from './logic';
import { sendSms } from './sms';

/** Pitches checked per run, so the job stays well inside the function's time limit. */
export const MAX_PITCHES = 8;
const PAUSE_MS = 3000; // be gentle with the city's server

export type ScanResult = { ok: boolean; skipped?: string; pitches: number; failed: number; new: number; emails: number; sms: number; error?: string };

const missing = (e: { code?: string } | null) => !!e && ['42P01', '42703', 'PGRST202', 'PGRST204', 'PGRST205'].includes(e.code ?? '');

/**
 * One check of the City of Helsinki calendar for the watched pitches (migration 0094). Uses the service-role client:
 * only the scheduled job and an admin's "Check now" call it. `force` runs it even when the watch is switched off.
 */
export async function runPitchScan(db: SupabaseClient, force = false): Promise<ScanResult> {
  const empty = { pitches: 0, failed: 0, new: 0, emails: 0, sms: 0 };
  const { data: settings, error: se } = await db.from('pitch_watch_settings').select('enabled, weeks_ahead, search_from, search_to, min_minutes, windows').maybeSingle();
  if (se || !settings) return { ok: false, skipped: missing(se) || !settings ? 'not_installed' : undefined, error: se?.message, ...empty };
  if (!settings.enabled && !force) return { ok: true, skipped: 'off', ...empty };
  const range = scanRange(Date.now(), settings as Period);
  if (range.end <= range.start) return { ok: true, skipped: 'period_over', ...empty };
  const { data: watches, error: we } = await db.from('pitch_watches').select('location_id, resource_id, name').eq('active', true).order('name').limit(MAX_PITCHES);
  if (we) return { ok: false, error: we.message, ...empty };

  const chunks = weekChunks(range.start, range.end);
  const pitches: Record<string, unknown>[] = [];
  let failed = 0;
  for (const [i, w] of (watches ?? []).entries()) {
    if (i) await new Promise((r) => setTimeout(r, PAUSE_MS));
    try {
      const events: CityEvent[] = [], opening: OpeningDay[] = [];
      for (const weeks of chunks) {
        const [ev, op] = await Promise.all([fetchEvents(w.location_id, w.resource_id, weeks), fetchOpeningHours(w.resource_id, weeks).catch(() => null)]);
        events.push(...(ev ?? [])); opening.push(...(op ?? []));
      }
      const { free, later } = findFree(events, w.resource_id, opening, {
        windows: (settings.windows ?? {}) as Windows, minMinutes: settings.min_minutes as number, start: range.start, end: range.end, now: range.now,
      });
      const slot = (kind: string) => ([a, b]: [number, number]) => ({ kind, starts_at: new Date(toInstant(a)).toISOString(), ends_at: new Date(toInstant(b)).toISOString() });
      pitches.push({ resource_id: w.resource_id, ok: true, slots: [...free.map(slot('free')), ...later.map(slot('later'))] });
    } catch (e) {
      failed++;
      pitches.push({ resource_id: w.resource_id, ok: false, error: String((e as Error).message ?? e).slice(0, 200) });
    }
  }
  if (watches?.length && failed === watches.length) {
    await db.rpc('record_pitch_scan_failure', { p_error: String(pitches[0]?.error ?? 'failed') });
    return { ok: false, ...empty, pitches: watches.length, failed, error: String(pitches[0]?.error ?? 'failed') };
  }
  const { data: rec, error: re } = await db.rpc('record_pitch_scan', { p_results: { pitches } });
  if (re) return { ok: false, ...empty, pitches: pitches.length, failed, error: re.message };
  const r = (rec ?? {}) as { new?: number; emails?: number; sms?: { phone: string; text: string }[] };
  let sms = 0;
  if (r.sms?.length) sms = (await sendSms(r.sms.map((x) => x.phone), r.sms[0]!.text)).sent;
  return { ok: failed === 0, pitches: pitches.length, failed, new: r.new ?? 0, emails: r.emails ?? 0, sms };
}
