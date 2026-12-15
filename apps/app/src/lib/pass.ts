import sharp from 'sharp';
import type { SupabaseClient } from '@supabase/supabase-js';

/** A player's pass (public.player_pass, migration 0100): what the card shows. */
export interface PlayerPass {
  playerId: string; firstName: string; lastName: string; position: string | null; photoPath: string | null; joinedOn: string | null;
  nationality: string[]; /** the FA ID: the player's number in TASO (players.fa_id, migration 0101) */ faId: string | null; team: string | null; number: number | null; season: string | null; hasAccount: boolean;
}

/**
 * The caller's own pass (no id), or any player's for an admin. Null when there is no player record, when the
 * caller may not see it, or before migration 0100.
 */
export async function loadPass(db: SupabaseClient, player?: string): Promise<PlayerPass | null> {
  const { data, error } = await db.rpc('player_pass', player ? { p_player: player } : {});
  if (error) { if (error.code !== '42501') console.error('[pass] not readable', { code: error.code, message: error.message }); return null; }
  const r = (data as Record<string, unknown>[] | null)?.[0];
  if (!r) return null;
  return {
    playerId: r.player_id as string, firstName: r.first_name as string, lastName: r.last_name as string, position: (r.position as string | null) ?? null,
    photoPath: (r.photo_path as string | null) ?? null, joinedOn: (r.joined_on as string | null) ?? null, nationality: (r.nationality as string[] | null) ?? [],
    faId: (r.fa_id as string | null) ?? null, team: (r.team_name as string | null) ?? null, number: (r.jersey_number as number | null) ?? null,
    season: (r.season_name as string | null) ?? null, hasAccount: !!r.has_account,
  };
}

/**
 * The player's photo for the card, cut to the card's photo frame (Satori draws images but does not crop them by focus),
 * as a data URL. Read with the caller's own rights (storage policy: own folder, admins). Null without a photo.
 */
export async function passPhoto(db: SupabaseClient, path: string | null, w: number, h: number): Promise<string | null> {
  if (!path) return null;
  const { data, error } = await db.storage.from('player-photos').download(path);
  if (error || !data) return null;
  try {
    const jpeg = await sharp(Buffer.from(await data.arrayBuffer())).rotate().resize(w, h, { fit: 'cover', position: 'attention' }).modulate({ saturation: 1.08 }).jpeg({ quality: 88 }).toBuffer();
    return `data:image/jpeg;base64,${jpeg.toString('base64')}`;
  } catch { return null; }
}
