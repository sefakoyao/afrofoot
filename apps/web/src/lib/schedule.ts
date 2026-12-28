/** One row of the website's calendar (view public_schedule, migrations 0034 and 0154). venue_kind and venue_photo are missing before 0154. */
export type ScheduleRow = { id: string; event_type: 'game' | 'friendly' | 'practice' | 'event'; kind: string | null; team_name: string | null; title: string; home_away: string | null; division: string | null;
  starts_at: string; ends_at: string; status: string; goals_for: number | null; goals_against: number | null; venue: string | null; venue_address: string | null; city: string | null; maps_url: string | null; description: string | null;
  venue_kind?: string | null; venue_photo?: string | null };

export const isGame = (r: ScheduleRow) => r.event_type === 'game' || r.event_type === 'friendly';
/** "Afro Foot – Opponent", home team first; other events by their own title. */
export const titleOf = (r: ScheduleRow) => (!isGame(r) ? r.title : r.home_away === 'away' ? `${r.title} – ${r.team_name}` : `${r.team_name} – ${r.title}`);
export const placeOf = (r: ScheduleRow) => (r.venue ? [r.venue, r.venue_address, r.city].filter(Boolean).join(', ') : null);

const SEARCH = 'https://www.google.com/maps/search/';
/** Directions to the place: the share link a coach pasted, else Google Maps directions to its name and address. */
export const directionsTo = (r: ScheduleRow) => (r.maps_url && /^https:\/\//.test(r.maps_url) && !r.maps_url.startsWith(SEARCH) ? r.maps_url
  : r.venue ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(placeOf(r)!)}` : null);
/** The map shown on the page after the visitor asks for it. */
export const mapEmbed = (r: ScheduleRow, lang: string) => (r.venue ? `https://www.google.com/maps?q=${encodeURIComponent(placeOf(r)!)}&z=14&hl=${lang}&output=embed` : null);

/** The place's photo in the public-media bucket (locations.photo_path). */
export function venuePhoto(path: string | null | undefined): string | null {
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').replace(/\/+$/, '');
  return base && path && /^places\/[\w-]+\/[\w-]+\.jpg$/.test(path) ? `${base}/storage/v1/object/public/public-media/${path}` : null;
}

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
const utc = (iso: string) => new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, '');
/** Lines of an .ics file are at most 75 bytes; the rest continues on a line that starts with a space. */
function fold(line: string): string {
  const out: string[] = []; let cur = '', bytes = 0;
  for (const ch of line) { const n = Buffer.byteLength(ch); if (bytes + n > 73) { out.push(cur); cur = ''; bytes = 0; } cur += ch; bytes += n; }
  return [...out, cur].join('\r\n ');
}
/** The event as a calendar file for phones and computers. */
export function icsOf(r: ScheduleRow, url: string, now = new Date()): string {
  const place = placeOf(r);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Afro Foot Club//Calendar//EN', 'METHOD:PUBLISH', 'BEGIN:VEVENT', `UID:${r.id}@afrofoot.club`, `DTSTAMP:${utc(now.toISOString())}`,
    `DTSTART:${utc(r.starts_at)}`, `DTEND:${utc(r.ends_at)}`, `SUMMARY:${esc(isGame(r) ? titleOf(r) : `Afro Foot Club: ${r.title}`)}`,
    ...(place ? [`LOCATION:${esc(place)}`] : []), `URL:${url}`, ...(r.status === 'cancelled' ? ['STATUS:CANCELLED'] : []), 'END:VEVENT', 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}
