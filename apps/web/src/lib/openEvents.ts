import { getPublicClient } from './supabase';

/** A public club event open for sign-up (view public_open_events, migration 0099), ready to show. */
export interface OpenEvent {
  id: string; kind: string; title: string; description: string | null; startsAt: string; when: string; closes: string | null;
  place: string | null; mapsUrl: string | null; team: string | null; left: number | null;
}
type Row = { id: string; kind: string; title: string; description: string | null; starts_at: string; ends_at: string; signup_closes_at: string | null;
  spots_left: number | null; venue: string | null; venue_address: string | null; city: string | null; maps_url: string | null; team_name: string | null };

/**
 * Club events visitors can sign up for: tryout dates (the application form on Join) or other public events (their own
 * page). `only` keeps tryouts or everything else. Empty without a database or before migration 0099.
 */
export async function openEvents(intl: string, only?: 'tryout' | 'other', id?: string): Promise<OpenEvent[]> {
  const db = getPublicClient();
  if (!db) return [];
  let q = db.from('public_open_events').select('*').order('starts_at').limit(30);
  if (only === 'tryout') q = q.eq('kind', 'tryout');
  if (only === 'other') q = q.neq('kind', 'tryout');
  if (id) q = q.eq('id', id);
  const { data, error } = await q;
  if (error) return [];
  const tz = 'Europe/Helsinki';
  const day = new Intl.DateTimeFormat(intl, { weekday: 'long', day: 'numeric', month: 'long', timeZone: tz });
  const hm = new Intl.DateTimeFormat(intl, { hour: '2-digit', minute: '2-digit', timeZone: tz });
  const short = new Intl.DateTimeFormat(intl, { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: tz });
  return ((data ?? []) as Row[]).map((r) => {
    const place = r.venue ? [r.venue, r.venue_address, r.city].filter(Boolean).join(', ') : null;
    return {
      id: r.id, kind: r.kind, title: r.title, description: r.description, startsAt: r.starts_at,
      when: `${day.format(new Date(r.starts_at))} · ${hm.format(new Date(r.starts_at))}–${hm.format(new Date(r.ends_at))}`,
      closes: r.signup_closes_at ? short.format(new Date(r.signup_closes_at)) : null,
      place, mapsUrl: r.maps_url && /^https:\/\//.test(r.maps_url) ? r.maps_url : place ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}` : null,
      team: r.team_name, left: r.spots_left,
    };
  });
}
