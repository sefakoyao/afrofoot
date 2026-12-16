import sharp from 'sharp';
import { cover, offset } from '@/lib/photo-frame';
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

/** How the photo sits on the pass (migration 0103): null fields use the defaults. */
export interface PassFrame { zoom: number | null; x: number | null; y: number | null; opacity: number | null; vivid: number | null; tone: 'natural' | 'green' | 'mono' | null }
export const PASS_TONES = ['natural', 'green', 'mono'] as const;
const clamp = (v: unknown, lo: number, hi: number) => { const n = Number(v); return v === null || v === undefined || v === '' || !Number.isFinite(n) ? null : Math.max(lo, Math.min(hi, Math.round(n))); };
/** The saved framing (players.photo_*), or the values being tried in the editor (a preview, not saved). */
export function passFrame(src: { get(k: string): unknown } | null): PassFrame {
  const g = (k: string) => (src ? src.get(k) : null);
  const tone = String(g('tone') ?? '');
  return { zoom: clamp(g('zoom'), 100, 200), x: clamp(g('x'), 0, 100), y: clamp(g('y'), 0, 100), opacity: clamp(g('opacity'), 30, 100), vivid: clamp(g('vivid'), 0, 100),
    tone: (PASS_TONES as readonly string[]).includes(tone) ? (tone as PassFrame['tone']) : null };
}

/**
 * The player's photo for the card, cut to the card's photo frame (Satori draws images but does not crop them by focus),
 * as a data URL. Read with the caller's own rights (storage policy: own folder, admins). Null without a photo.
 * With a saved position or zoom (0103) the crop follows it exactly (lib/photo-frame, the posters' maths); otherwise the
 * face is found automatically. Colour boost and tone (black and white, or club green) are applied here; the opacity on the card.
 */
export async function passPhoto(db: SupabaseClient, path: string | null, w: number, h: number, frame?: PassFrame): Promise<string | null> {
  if (!path) return null;
  const { data, error } = await db.storage.from('player-photos').download(path);
  if (error || !data) return null;
  try {
    const f = frame ?? passFrame(null);
    const rotated = await sharp(Buffer.from(await data.arrayBuffer())).rotate().toBuffer({ resolveWithObject: true });
    let img: ReturnType<typeof sharp>;
    if (f.x !== null || f.y !== null || f.zoom !== null) {
      const c = cover({ w: rotated.info.width, h: rotated.info.height }, { w, h }, (f.zoom ?? 100) / 100);
      const o = offset(c, f.x ?? 50, f.y ?? 0);
      img = sharp(await sharp(rotated.data).resize(c.w, c.h, { fit: 'fill' }).toBuffer()).extract({ left: o.x, top: o.y, width: w, height: h });
    } else img = sharp(rotated.data).resize(w, h, { fit: 'cover', position: 'attention' });
    if (f.vivid === null) img = img.modulate({ saturation: 1.08 });
    else if (f.vivid > 0) { const k = f.vivid / 100, a = 1 + 0.35 * k; img = img.modulate({ saturation: 1 + 0.9 * k, brightness: 1 + 0.05 * k }).linear(a, -(128 * a - 128)); }
    if (f.tone === 'mono') img = img.grayscale().linear(1.12, -15);
    if (f.tone === 'green') img = sharp(await img.grayscale().toBuffer()).tint({ r: 61, g: 175, b: 44 });
    const jpeg = await img.jpeg({ quality: 88 }).toBuffer();
    return `data:image/jpeg;base64,${jpeg.toString('base64')}`;
  } catch { return null; }
}
