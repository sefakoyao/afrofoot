/**
 * Pitch watch (Kenttävahti): finds free times in the City of Helsinki football calendar (liikuntakauppa.hel.fi).
 * Pure functions, no I/O. Times from the city are Helsinki wall-clock times ("2026-12-20 12:30:00"); here they are kept
 * as "naive" minutes (Date.UTC of the wall-clock time) and turned into real instants only at the end (toInstant).
 *
 * Differences from the original Python tool:
 *  - "Fake Event" entries (reservation_type_id 9999999) are always free time. The city fills the empty hours of its
 *    calendar with them (transparent, invisible on the public calendar), so counting them as busy hid every free time.
 */

export const FAKE_EVENT_TYPE = 9999999;
export const ALLOCATE_LATER = 'jaetaan myöhemmin';
export const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type DayKey = (typeof DAY_KEYS)[number];
export type Windows = Partial<Record<DayKey, [string, string][]>>;

export type CityEvent = {
  reservation_type_id?: number | string | null;
  resource_ids?: (number | string)[] | null;
  resource_ids_used?: number | string | null;
  showtitle?: string | null;
  title?: string | null;
  start: string;
  end: string;
  extra_events?: CityEvent[] | null;
};
export type OpeningDay = { date: string; open_ranges?: unknown[] | null };
/** [start, end) as naive wall-clock milliseconds. */
export type Span = [number, number];

const MIN = 60_000;
const DAY = 86_400_000;

/** "2026-12-20 12:30:00" → naive ms. */
export function parseTs(s: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(s);
  if (!m) throw new Error(`bad time ${s}`);
  return Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!, +m[5]!);
}
/** "17:30" → minutes after midnight ("24:00" = 1440). */
export function hm(s: string): number {
  const m = /^(\d{1,2}):(\d{2})/.exec(s.trim());
  if (!m) throw new Error(`bad time ${s}`);
  return +m[1]! * 60 + +m[2]!;
}
export const dayStart = (naive: number): number => Math.floor(naive / DAY) * DAY;
/** 0 = Monday … 6 = Sunday */
export const weekday = (naive: number): number => (new Date(naive).getUTCDay() + 6) % 7;
export const isoDate = (naive: number): string => new Date(naive).toISOString().slice(0, 10);

export function* flatten(events: CityEvent[]): Generator<CityEvent> {
  for (const e of events) {
    yield e;
    if (e.extra_events?.length) yield* flatten(e.extra_events);
  }
}

/**
 * Does this event make the resource unavailable? A booking on a whole pitch blocks its halves and a booking on a half
 * blocks the whole pitch (not the other half): the city lists every resource a booking conflicts with in resource_ids.
 */
export function blocks(e: CityEvent, resourceId: number): boolean {
  if (Number(e.reservation_type_id) === FAKE_EVENT_TYPE) return false;
  return (e.resource_ids ?? []).some((x) => String(x) === String(resourceId)) || String(e.resource_ids_used) === String(resourceId);
}

/** The parts of the window not covered by busy spans. */
export function subtract(win: Span, busy: Span[]): Span[] {
  const [a, b] = win;
  const free: Span[] = [];
  let cur = a;
  for (const [s, e] of [...busy].sort((x, y) => x[0] - y[0] || x[1] - y[1])) {
    if (e <= cur || s >= b) continue;
    if (s > cur) free.push([cur, Math.min(s, b)]);
    cur = Math.max(cur, e);
    if (cur >= b) break;
  }
  if (cur < b) free.push([cur, b]);
  return free;
}

function openRange(r: unknown): [number, number] | null {
  try {
    let a: unknown, b: unknown;
    if (Array.isArray(r)) [a, b] = r;
    else if (r && typeof r === 'object') {
      const o = r as Record<string, unknown>;
      a = o.start ?? o.from;
      b = o.end ?? o.to;
    } else [a, b] = String(r).split('-');
    const t = (v: unknown) => { const s = String(v).trim(); return hm(s.length > 5 ? s.slice(-8, -3) : s); };
    return [t(a), t(b)];
  } catch {
    return null;
  }
}

export type FindOptions = { windows: Windows; minMinutes: number; start: number; end: number; now: number };

/** Free times and "to be allocated later" quota times for one resource, between start and end (naive day starts). */
export function findFree(events: CityEvent[], resourceId: number, opening: OpeningDay[] | null, o: FindOptions): { free: Span[]; later: Span[] } {
  const flat = [...flatten(events)];
  const busyByDay = new Map<number, Span[]>();
  const later: Span[] = [];
  const daysWithData = new Set<number>();
  for (const e of flat) {
    let s: number, t: number;
    try { s = parseTs(e.start); t = parseTs(e.end); } catch { continue; }
    daysWithData.add(dayStart(s));
    if (!blocks(e, resourceId)) continue;
    if (t - dayStart(t) === (23 * 60 + 59) * MIN) t = dayStart(t) + DAY; // "23:59" means midnight
    const d = dayStart(s);
    busyByDay.set(d, [...(busyByDay.get(d) ?? []), [s, t]]);
    const label = `${e.showtitle ?? ''} ${e.title ?? ''}`.toLowerCase();
    if (label.includes(ALLOCATE_LATER) && String(e.resource_ids_used) === String(resourceId)) later.push([s, t]);
  }
  const openByDay = new Map<number, unknown[]>();
  for (const d of opening ?? []) {
    if (d.open_ranges?.length && /^\d{4}-\d{2}-\d{2}/.test(d.date)) openByDay.set(parseTs(`${d.date.slice(0, 10)} 00:00`), d.open_ranges);
  }
  const minLen = o.minMinutes * MIN;
  const out = new Map<string, Span>();
  for (let d = o.start; d < o.end; d += DAY) {
    if (!daysWithData.has(d)) continue; // nothing at all that day: usually not in season or not published yet
    for (const [ws, we] of o.windows[DAY_KEYS[weekday(d)]!] ?? []) {
      const win: Span = [d + hm(ws) * MIN, d + hm(we) * MIN];
      let pieces: Span[] = [win];
      const rngs = openByDay.get(d);
      if (rngs) {
        const p = rngs.map(openRange).filter((x): x is [number, number] => !!x)
          .map(([a, b]): Span => [Math.max(win[0], d + a * MIN), Math.min(win[1], d + b * MIN)]);
        if (p.length) pieces = p; // unknown format: don't guess, use the window
      }
      for (const p of pieces) {
        if (p[0] >= p[1]) continue;
        for (const f of subtract(p, busyByDay.get(d) ?? [])) {
          if (f[1] - f[0] >= minLen && f[1] > o.now) out.set(`${f[0]}|${f[1]}`, f);
        }
      }
    }
  }
  const uniq = (xs: Span[]) => [...new Map(xs.map((x) => [`${x[0]}|${x[1]}`, x])).values()].sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  return { free: uniq([...out.values()]), later: uniq(later.filter((x) => x[1] > o.now && x[0] < o.end && x[1] > o.start)) };
}

/** "2026-W51--2027-W02" for the weeks from the given Monday on. */
export function isoWeekRange(startNaive: number, weeks: number): string {
  const wk = (t: number) => {
    const d = new Date(t + (3 - weekday(t)) * DAY); // Thursday of that week decides the year
    const year = d.getUTCFullYear();
    const n = 1 + Math.floor((d.getTime() - Date.UTC(year, 0, 1)) / (7 * DAY));
    return `${year}-W${String(n).padStart(2, '0')}`;
  };
  return `${wk(startNaive)}--${wk(startNaive + (weeks - 1) * 7 * DAY)}`;
}

const TZ = 'Europe/Helsinki';
const parts = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
/** The Helsinki wall-clock time of a real instant, as naive ms. */
export function toNaive(instant: number): number {
  const p = Object.fromEntries(parts.formatToParts(new Date(instant)).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year!, +p.month! - 1, +p.day!, +p.hour!, +p.minute!);
}
/** The real instant of a Helsinki wall-clock time (naive ms). */
export function toInstant(naive: number): number {
  let t = naive - 2 * 3_600_000;
  for (let i = 0; i < 2; i++) t += naive - toNaive(t);
  return t;
}

/** The city's public calendar, on the week of that day. */
export function calendarLink(locationId: number, resourceId: number, naiveDay: number): string {
  const monday = dayStart(naiveDay) - weekday(naiveDay) * DAY;
  return `https://liikuntakauppa.hel.fi/ng/shop/public-calendar?service=92&location=${locationId}&resource=${resourceId}&date=${isoDate(monday)}&view=week`;
}

/** The longest search (weeks ahead, or between two dates) and the longest single question to the city, in weeks. */
export const MAX_WEEKS = 26;
const CHUNK_WEEKS = 12;
export type Period = { weeks_ahead: number; search_from?: string | null; search_to?: string | null };

/**
 * The days to check, as naive day starts [start, end): between the chosen dates (never before today), or from today
 * (Helsinki) to the end of the weeks ahead, counted from this week's Monday. Empty (end <= start) once the dates are over.
 */
export function scanRange(nowInstant: number, p: Period): { start: number; end: number; now: number } {
  const now = toNaive(nowInstant);
  const today = dayStart(now);
  if (p.search_from && p.search_to) {
    const day = (d: string) => parseTs(`${d} 00:00`);
    return { start: Math.max(today, day(p.search_from)), end: day(p.search_to) + DAY, now };
  }
  return { start: today, end: today - weekday(today) * DAY + p.weeks_ahead * 7 * DAY, now };
}

/** The range as questions to the city: ISO week ranges of at most 12 weeks each. */
export function weekChunks(start: number, end: number): string[] {
  const out: string[] = [];
  for (let m = start - weekday(start) * DAY; m < end; m += CHUNK_WEEKS * 7 * DAY) {
    out.push(isoWeekRange(m, Math.min(CHUNK_WEEKS, Math.ceil((end - m) / (7 * DAY)))));
  }
  return out;
}
