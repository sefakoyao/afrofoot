/**
 * The club's YouTube channel for live games (site setting "live", release 0.117.2). Veo Live sends each stream to the
 * club's YouTube channel (connected in the Veo web app); the website's game pages then play whatever is live on that
 * channel (YouTube's live_stream embed), so nobody pastes a link per game. YouTube needs the channel id (UC…): an admin
 * may paste it, the channel's address, or its @handle, which is looked up on YouTube once when saving.
 */
const ID = /^UC[\w-]{22}$/;
export const isChannelId = (v: string) => ID.test(v);

/** The channel id or @handle from what was pasted; null when it is neither. */
export function parseChannel(raw: string): { id: string } | { handle: string } | null {
  const s = raw.trim();
  if (ID.test(s)) return { id: s };
  const h = /^@([\w.-]{3,30})$/.exec(s);
  if (h) return { handle: h[1]! };
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    if (!/(^|\.)youtube\.com$/.test(u.hostname)) return null;
    const c = /^\/channel\/(UC[\w-]{22})/.exec(u.pathname);
    if (c) return { id: c[1]! };
    const at = /^\/@([\w.-]{3,30})/.exec(u.pathname);
    if (at) return { handle: at[1]! };
  } catch { /* not an address */ }
  return null;
}

/** Looks up the channel id of an @handle on YouTube's own channel page (its canonical address); null when not found. */
export async function channelIdOf(handle: string): Promise<string | null> {
  try {
    const r = await fetch(`https://www.youtube.com/@${encodeURIComponent(handle)}`, { headers: { 'Accept-Language': 'en' }, cache: 'no-store', signal: AbortSignal.timeout(10_000) });
    if (!r.ok) return null;
    const html = await r.text();
    const m = /<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/.exec(html) ?? /"(?:channelId|externalId)":"(UC[\w-]{22})"/.exec(html);
    return m ? m[1]! : null;
  } catch { return null; }
}

/**
 * Whether the channel is live right now (release 0.118.0, the "We're LIVE" post): YouTube's /live address of a channel
 * shows the current live video ("isLive":true) and otherwise falls back to the channel page. null when YouTube did not
 * answer, so the caller waits and asks again.
 */
export async function channelIsLive(id: string): Promise<boolean | null> {
  if (!ID.test(id)) return false;
  try {
    const base = (process.env.YOUTUBE_URL?.trim() || 'https://www.youtube.com').replace(/\/+$/, '');   // a local stand-in in tests
    const r = await fetch(`${base}/channel/${id}/live`, { headers: { 'Accept-Language': 'en' }, cache: 'no-store', signal: AbortSignal.timeout(10_000) });
    if (!r.ok) return null;
    return /"isLive(?:Now)?":true/.test(await r.text());
  } catch { return null; }
}
