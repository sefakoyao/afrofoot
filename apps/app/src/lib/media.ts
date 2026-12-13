import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * The media library (Admin → Website → Media, migration 0097): the club's pictures for announcements in public-media,
 * each marked for the announcement kinds it can be chosen for and optionally linked to a player.
 */
export const MEDIA_KINDS = ['welcome', 'extension', 'farewell', 'tryout'] as const;
export type MediaKind = (typeof MEDIA_KINDS)[number];
/** The player announcement kinds (the tryout poster uses its pictures as the background). */
export const PLAYER_MEDIA_KINDS: readonly MediaKind[] = ['welcome', 'extension', 'farewell'];
/** A library file: uploaded on the Media page (media/<uuid>) or an earlier matchday poster upload (the database's check). */
export const MEDIA_PATH = /^(media\/[0-9a-f-]{36}|posters\/(player|bg)\/[\w-]{1,80})\.(jpg|jpeg|png)$/;
export const MEDIA_LIMITS = { title: 80, files: 8, bytes: 3 * 1024 * 1024 } as const;
export type MediaItem = { id: string; path: string; title: string | null; kinds: MediaKind[]; player_id: string | null; created_at: string };

/** The library, newest first; empty before migration 0097. */
export async function mediaItems(db: SupabaseClient): Promise<{ items: MediaItem[]; ready: boolean }> {
  const { data, error } = await db.from('media_items').select('id, path, title, kinds, player_id, created_at').order('created_at', { ascending: false }).limit(300);
  if (error) {
    if (error.code !== '42P01' && error.code !== 'PGRST205') console.error('[media] list refused', { code: error.code, message: error.message });
    return { items: [], ready: false };
  }
  return { items: (data ?? []) as MediaItem[], ready: true };
}

export function mediaUrl(path: string): string {
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').replace(/\/+$/, '');
  return base ? `${base}/storage/v1/object/public/public-media/${path}` : '';
}
