/**
 * A Veo address for a club game's stream (migration 0104): Veo's share link, or the address inside Veo's embed code
 * (the whole <iframe …> may be pasted). Only https addresses on veo.co; null otherwise. The website shows the Veo
 * player for an embed address (…/embed/…) and a "Watch live on Veo" button for any other Veo page.
 */
export function veoAddress(raw: string): string | null {
  let s = raw.trim();
  const src = /<iframe[^>]*\ssrc=["']([^"']+)["']/i.exec(s);
  if (src) s = src[1]!;
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:' || !(u.hostname === 'veo.co' || u.hostname.endsWith('.veo.co'))) return null;
    const out = `https://${u.hostname}${u.pathname}${u.search}`;
    return out.length <= 500 && !/["'<>\s]/.test(out) ? out : null;
  } catch { return null; }
}
