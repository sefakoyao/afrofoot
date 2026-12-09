import 'server-only';
import type { CityEvent, OpeningDay } from './logic';

/**
 * The City of Helsinki sports booking service (liikuntakauppa.hel.fi), football (service 92). Public calendar data
 * only, no key. PITCH_WATCH_CITY_URL overrides the address for tests.
 */
const SERVICE = '92';
const base = () => (process.env.PITCH_WATCH_CITY_URL?.trim() || 'https://liikuntakauppa.hel.fi').replace(/\/$/, '');

async function call<T>(endpoint: string, content: Record<string, unknown>, retries = 1): Promise<T> {
  const body = new URLSearchParams({ input_format: 'json', output_format: 'json', content: JSON.stringify([content]), _normalize: 'true' });
  for (let attempt = 0; ; attempt++) {
    try {
      const r = await fetch(`${base()}/helsinginkaupunki/call/${endpoint}`, {
        method: 'POST', body, cache: 'no-store', signal: AbortSignal.timeout(20_000),
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json', 'User-Agent': 'AfroFootClub-PitchWatch/1.0' },
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const data = (await r.json()) as { result?: T; errors?: unknown };
      if (data.errors && (!Array.isArray(data.errors) || data.errors.length)) throw new Error(`city error ${JSON.stringify(data.errors).slice(0, 120)}`);
      return (data.result ?? ([] as unknown)) as T;
    } catch (e) {
      if (attempt >= retries) throw e;
      await new Promise((res) => setTimeout(res, 2000));
    }
  }
}

export const fetchEvents = (locationId: number, resourceId: number, weeks: string) =>
  call<CityEvent[]>('asiointi/getreservationevents', { service_id: SERVICE, location_id: String(locationId), resource_id: String(resourceId), date: weeks, skip_related_events: false });

export const fetchOpeningHours = (resourceId: number, weeks: string) =>
  call<OpeningDay[]>('reservation/getresourceopeninghours', { service_id: SERVICE, resource_id: String(resourceId), date: weeks });

export type Venue = { locationId: number; locationName: string; region: string; resources: { id: number; name: string }[] };

/** Every football venue and its pitches (and pitch parts), for the admin's picker. */
export async function fetchVenues(): Promise<Venue[]> {
  type Item = { id?: number | string; itemName?: string; location_id?: number | string; region_name?: string };
  const r = await call<{ locations?: Item[]; resources?: Item[] }>('asiointi/getcalendarregionlocationresourcebyservice', { service_id: SERVICE });
  const byLoc = new Map<number, Venue>();
  for (const l of r?.locations ?? []) {
    const id = Number(l.id);
    if (id > 0) byLoc.set(id, { locationId: id, locationName: String(l.itemName ?? '').trim(), region: String(l.region_name ?? '').trim(), resources: [] });
  }
  for (const x of r?.resources ?? []) {
    const v = byLoc.get(Number(x.location_id));
    const name = String(x.itemName ?? '').trim();
    if (v && Number(x.id) > 0 && name) v.resources.push({ id: Number(x.id), name });
  }
  return [...byLoc.values()].filter((v) => v.resources.length).sort((a, b) => a.locationName.localeCompare(b.locationName, 'fi'));
}
