import { cache } from 'react';
import type { Translations } from '@afrofoot/i18n';
import { plainPost } from './plain-post';
import { getPublicClient } from './supabase';

export interface Post { id: string; slug: string; title: string; excerpt: string | null; body_md?: string; cover_path: string | null; published_at: string; translations: Translations | null }

/** Club photos used until a post has its own cover picture. */
const FALLBACKS = ['/images/hero-squad-3.jpg', '/images/montel-deal.jpg'];

/**
 * Cover picture: a picture shipped with the site ("/news/…", e.g. the articles imported from the old website), the uploaded
 * file in the public-media bucket, else a club photo. `remote` tells the caller to use a plain <img>.
 */
export function cover(post: Pick<Post, 'cover_path'>, index: number): { src: string; remote: boolean; poster: boolean } {
  if (post.cover_path?.startsWith('/news/')) return { src: post.cover_path, remote: false, poster: false };
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  // a poster published from the app (migration 0074) is shown whole, never cropped
  if (post.cover_path && base) return { src: `${base}/storage/v1/object/public/public-media/${post.cover_path}`, remote: true, poster: post.cover_path.startsWith('posters/published/') };
  return { src: FALLBACKS[index % FALLBACKS.length]!, remote: false, poster: false };
}

/** The post as the website shows it: every text, in every language, without emojis (lib/plain-post.ts). */
function forWebsite(p: Post): Post {
  const tr = p.translations && Object.fromEntries(Object.entries(p.translations).map(([l, fields]) =>
    [l, fields && Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, typeof v === 'string' ? plainPost(v) : v]))])) as Translations;
  return {
    ...p, translations: tr,
    title: plainPost(p.title) || p.title,
    excerpt: p.excerpt && plainPost(p.excerpt),
    ...(p.body_md === undefined ? {} : { body_md: plainPost(p.body_md ?? '') }),
  };
}

export const POST_COLUMNS = 'id,slug,title,excerpt,cover_path,published_at,translations';

export async function getPosts(limit: number): Promise<Post[]> {
  const db = getPublicClient();
  if (!db) return [];
  // Row Level Security already limits this to published posts; the filter keeps the intent visible.
  const { data } = await db.from('news_posts').select(POST_COLUMNS).eq('status', 'published').order('published_at', { ascending: false }).limit(limit);
  return ((data ?? []) as Post[]).map(forWebsite);
}

/** Articles per page on the News page: rows of four posters, and on page 1 the newest story above them. */
const NEWS_PER_PAGE = 8;
/** How many articles stand before a page. */
export const newsBefore = (page: number) => (page <= 1 ? 0 : (page - 1) * NEWS_PER_PAGE + 1);

/** One page of the archive, newest first, and how many pages there are (page 1 = /news, page n = /news/page/n). */
export async function getPostsPage(page: number): Promise<{ posts: Post[]; total: number; pages: number }> {
  const db = getPublicClient();
  if (!db || !Number.isInteger(page) || page < 1) return { posts: [], total: 0, pages: 0 };
  const { data, count } = await db.from('news_posts').select(POST_COLUMNS, { count: 'exact' }).eq('status', 'published')
    .order('published_at', { ascending: false }).range(newsBefore(page), newsBefore(page + 1) - 1);
  const total = count ?? 0;
  return { posts: ((data ?? []) as Post[]).map(forWebsite), total, pages: Math.max(1, Math.ceil((total - 1) / NEWS_PER_PAGE)) };
}

/** One published post; cached per request, so the page and its metadata share one query. */
export const getPost = cache(async (slug: string): Promise<Post | null> => {
  const db = getPublicClient();
  if (!db) return null;
  const { data } = await db.from('news_posts').select(`${POST_COLUMNS},body_md`).eq('status', 'published').eq('slug', slug).maybeSingle();
  return data ? forWebsite(data as Post) : null;
});
