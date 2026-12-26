import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getLocale } from 'next-intl/server';
import { isLocale, LOCALE_LABELS } from '@afrofoot/i18n';

export interface Birthday { player_id: string; first_name: string; name: string; on_date: string; minor: boolean; card: 'on' | 'off' | 'guardian'; email: string | null; phone: string | null; locale: string; wished_at: string | null; greetings: number }

/** Birthdays from three days ago to `days` ahead (admins only, 0134); null when they cannot be read. */
export async function loadBirthdays(db: SupabaseClient, days: number): Promise<Birthday[] | null> {
  const { data, error } = await db.rpc('birthdays_admin', { p_days: days });
  if (error) { console.error('[birthday] list not read', { code: error.code }); return null; }
  return (data ?? []) as Birthday[];
}

/** "Sun 27 Dec" in the reader's language: the day only, never the year. */
export async function birthdayDay(): Promise<(date: string) => string> {
  const l = await getLocale();
  const f = new Intl.DateTimeFormat(isLocale(l) ? LOCALE_LABELS[l].intl : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  return (d) => f.format(new Date(`${d}T12:00:00Z`));
}
