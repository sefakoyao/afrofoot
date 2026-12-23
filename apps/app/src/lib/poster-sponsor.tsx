import 'server-only';
import sharp from 'sharp';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SPONSOR_AUTO, SPONSOR_LOGO, SPONSOR_NONE, announceSponsors, pickSponsor } from '@/lib/announce';

/**
 * "BACKED BY" and a sponsor's logo, the same on every poster (release 0.134.0): Starting XI, new signing, contract
 * extension, farewell and open tryouts. By default the main sponsor of the poster's year (Admin → Website → Sponsors).
 */
export const BACKED_BY = 'BACKED BY';
export type PosterSponsor = { logo: string; ratio: number };

/** A logo trimmed of empty margins, as a data URL with its width/height ratio; null if it cannot be read. */
async function readLogo(url: string): Promise<PosterSponsor | null> {
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    const { data, info } = await sharp(Buffer.from(await r.arrayBuffer())).trim().resize({ width: 800, height: 240, fit: 'inside', withoutEnlargement: true }).png().toBuffer({ resolveWithObject: true });
    return { logo: `data:image/png;base64,${data.toString('base64')}`, ratio: info.width / info.height };
  } catch { return null; }
}

/** The sponsor for a poster: "" the main sponsor of that year, "none", a sponsor's id, or (Starting XI) an uploaded logo's address. */
export async function posterSponsor(db: SupabaseClient | null, choice: string | null, year: number, uploadUrl: string | null = null): Promise<PosterSponsor | null> {
  if (uploadUrl) return readLogo(uploadUrl);
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, '');
  if (!db || !base || choice === SPONSOR_NONE) return null;
  const row = pickSponsor(await announceSponsors(db), choice ?? SPONSOR_AUTO, year);
  return row && SPONSOR_LOGO.test(row.logo_path) ? readLogo(`${base}/storage/v1/object/public/public-media/${row.logo_path}`) : null;
}

/** The label over a white card with the logo, which keeps its own shape inside w × h. */
export function SponsorCard({ sponsor, w, h, color = 'rgba(255,255,255,.85)', align = 'center' }: { sponsor: PosterSponsor; w: number; h: number; color?: string; align?: 'center' | 'flex-start' }) {
  const lw = Math.round(Math.min(w - 32, (h - 24) * sponsor.ratio)), lh = Math.round(lw / sponsor.ratio);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: align, flexShrink: 0, width: w }}>
      <span style={{ display: 'flex', fontSize: 17, fontWeight: 900, lineHeight: 1.1, letterSpacing: 3, color }}>{BACKED_BY}</span>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: w, height: h, marginTop: 8, background: '#fff', borderRadius: 14 }}>
        <img src={sponsor.logo} alt="" width={lw} height={lh} style={{ width: lw, height: lh }} />
      </div>
    </div>
  );
}
