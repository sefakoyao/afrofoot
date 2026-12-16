import 'server-only';
import { SocialError, type Posted } from './errors';

/**
 * Facebook Page and Instagram publishing through Meta's Graph API (content assistant step 2, migration 0071).
 * Server settings (Vercel, app project; never in the code or the database):
 *   META_PAGE_ID             the club's Facebook Page id
 *   META_PAGE_ACCESS_TOKEN   a token that does not expire: a system user's (Meta Business settings) or the Page's (RUNNING §3ab)
 *   META_IG_USER_ID          optional: the Instagram professional account id (otherwise read from the Page)
 *   META_GRAPH_VERSION       optional, default v23.0
 * The token is sent in the Authorization header and never logged or shown; error messages are Meta's text only.
 */
const read = (name: string) => { const v = process.env[name]; return v && v.trim() ? v.trim() : undefined; };
export function metaConfig() {
  return { pageId: read('META_PAGE_ID'), token: read('META_PAGE_ACCESS_TOKEN'), igUserId: read('META_IG_USER_ID') };
}
const base = () => `${(read('META_GRAPH_URL') ?? 'https://graph.facebook.com').replace(/\/+$/, '')}/${read('META_GRAPH_VERSION') ?? 'v23.0'}`;


async function graph<T>(path: string, params: Record<string, string> = {}, method: 'GET' | 'POST' | 'DELETE' = 'GET', useToken?: string): Promise<T> {
  const token = useToken ?? metaConfig().token;
  if (!token) throw new SocialError('META_PAGE_ACCESS_TOKEN is not set');
  const qs = new URLSearchParams(params);
  const url = method === 'GET' ? `${base()}/${path}${qs.size ? `?${qs}` : ''}` : `${base()}/${path}`;
  let res: Response;
  try {
    res = await fetch(url, {
      method, headers: { Authorization: `Bearer ${token}`, ...(method === 'POST' ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) },
      body: method === 'POST' ? qs : undefined, cache: 'no-store', signal: AbortSignal.timeout(30_000),
    });
  } catch (e) {
    throw new SocialError(`Could not reach Meta (${e instanceof Error ? e.name : 'network'})`);
  }
  const json = (await res.json().catch(() => ({}))) as { error?: { message?: string; code?: number } } & T;
  if (!res.ok || json.error) throw new SocialError((json.error?.message ?? `HTTP ${res.status}`).slice(0, 400));
  return json;
}

type IgRef = { id: string; username?: string };
type PageInfo = { name?: string; link?: string; instagram_business_account?: IgRef; connected_instagram_account?: IgRef };
export type Connection = {
  facebook: { ok: boolean; name?: string; link?: string; error?: string };
  instagram: { ok: boolean; username?: string; error?: string };
};

/**
 * The club's Instagram professional account as Meta reports it for the Page: instagram_business_account (linked as the
 * Page's business account) or connected_instagram_account (linked in the Page's settings). Meta leaves both out when the
 * token lacks instagram_basic, so the Page's own token is tried too.
 */
const IG_FIELDS = 'instagram_business_account{id,username},connected_instagram_account{id,username}';
async function pageInstagram(pageId: string, info?: PageInfo): Promise<IgRef | undefined> {
  const found = (p?: PageInfo) => p?.instagram_business_account ?? p?.connected_instagram_account;
  if (found(info)) return found(info);
  const pt = await pageToken();
  if (!pt) return undefined;
  const p = await graph<PageInfo>(pageId, { fields: IG_FIELDS }, 'GET', pt).catch(() => undefined);
  return found(p);
}

/** For Admin → Website → Social media: which Page and Instagram account the key reaches, or why not. */
export async function checkConnection(): Promise<Connection> {
  const { pageId, token, igUserId } = metaConfig();
  if (!pageId || !token) {
    const missing = [!pageId && 'META_PAGE_ID', !token && 'META_PAGE_ACCESS_TOKEN'].filter(Boolean).join(', ');
    return { facebook: { ok: false, error: `missing:${missing}` }, instagram: { ok: false, error: `missing:${missing}` } };
  }
  let p: PageInfo;
  try {
    p = await graph<PageInfo>(pageId, { fields: `name,link,${IG_FIELDS}` });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'error';
    return { facebook: { ok: false, error: msg }, instagram: { ok: false, error: msg } };
  }
  const facebook = { ok: true, name: p.name, link: p.link };
  // META_IG_USER_ID set on Vercel: that account, checked directly (Meta's reason when it is not reachable)
  if (igUserId) {
    try {
      const ig = await graph<IgRef>(igUserId, { fields: 'id,username' });
      return { facebook, instagram: { ok: true, username: ig.username ?? ig.id } };
    } catch (e) {
      return { facebook, instagram: { ok: false, error: e instanceof Error ? e.message : 'error' } };
    }
  }
  const ig = await pageInstagram(pageId, p).catch(() => undefined);
  return { facebook, instagram: ig ? { ok: true, username: ig.username ?? ig.id } : { ok: false, error: 'noInstagram' } };
}

export type { Posted };

/**
 * The Page's own token. META_PAGE_ACCESS_TOKEN may be a Page token or the token of a system user who manages the Page
 * (Meta Business settings, never expires); for the latter, Meta hands out the Page token on request.
 */
async function pageToken(): Promise<string | undefined> {
  const { pageId } = metaConfig();
  if (!pageId) return undefined;
  const r = await graph<{ access_token?: string }>(pageId, { fields: 'access_token' }).catch(() => ({ access_token: undefined }));
  return r.access_token || undefined;
}

/**
 * Delete a post from the club's Page (Admin → Social media → Remove, migration 0102), with the Page's token
 * (pages_manage_posts). 'gone' when Meta no longer has it (someone deleted it on Facebook already).
 */
export async function removeFacebook(postId: string): Promise<'removed' | 'gone'> {
  if (!/^[0-9_]{3,80}$/.test(postId)) throw new SocialError('Not a Facebook post id');
  try {
    await graph<{ success?: boolean }>(postId, {}, 'DELETE', await pageToken());
    return 'removed';
  } catch (e) {
    if (e instanceof SocialError && /does not exist|cannot be loaded|Unsupported delete request|nonexisting field/i.test(e.message)) return 'gone';
    throw e;
  }
}

/** A photo post on the club's Page: the club's picture with the caption (links in it are clickable). */
export async function postFacebook(caption: string, imageUrl: string): Promise<Posted> {
  const { pageId } = metaConfig();
  if (!pageId) throw new SocialError('META_PAGE_ID is not set');
  const r = await graph<{ id: string; post_id?: string }>(`${pageId}/photos`, { url: imageUrl, message: caption }, 'POST', await pageToken());
  const id = r.post_id ?? r.id;
  return { id, url: `https://www.facebook.com/${id}` };
}

async function igUser(): Promise<string> {
  const { pageId, igUserId } = metaConfig();
  if (igUserId) return igUserId;
  if (!pageId) throw new SocialError('META_PAGE_ID is not set');
  const ig = await pageInstagram(pageId, await graph<PageInfo>(pageId, { fields: IG_FIELDS }));
  if (!ig?.id) throw new SocialError('No Instagram professional account is linked to the Facebook Page');
  return ig.id;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** An Instagram post: Meta fetches the picture (JPEG), then it is published; returns the post's address. */
export async function postInstagram(caption: string, imageUrl: string): Promise<Posted> {
  const ig = await igUser();
  const { id: container } = await graph<{ id: string }>(`${ig}/media`, { image_url: imageUrl, caption }, 'POST');
  for (let i = 0; i < 10; i++) {
    const s = await graph<{ status_code?: string; status?: string }>(container, { fields: 'status_code,status' });
    if (s.status_code === 'FINISHED') break;
    if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') throw new SocialError(`Instagram could not use the picture (${s.status ?? s.status_code})`);
    if (i === 9) throw new SocialError('Instagram took too long to read the picture');
    await wait(2000);
  }
  const { id } = await graph<{ id: string }>(`${ig}/media_publish`, { creation_id: container }, 'POST');
  const link = await graph<{ permalink?: string }>(id, { fields: 'permalink' }).catch(() => ({ permalink: undefined }));
  return { id, url: link.permalink ?? null };
}
