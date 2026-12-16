import { ImageResponse } from 'next/og';
import type { NextRequest } from 'next/server';
import { getMember } from '@/lib/auth';
import { FONT_BLACK_WOFF, FONT_BOLD } from '@/lib/invoice/assets';
import { loadPass, passFrame, passPhoto } from '@/lib/pass';
import { qrDataUrl } from '@/lib/qr';
import { comingSeason } from '@/lib/announce';
import { getSupabase } from '@/lib/supabase/server';
import { PASS_H, PASS_W, PHOTO_H, PHOTO_W, passCard } from './card';

/**
 * The player pass as a PNG (migration 0100): the signed-in player's own (no query), or any player's for an admin
 * (?player=<id>). download=1 saves it as a file. The database decides who may see which pass (public.player_pass);
 * the photo is read with the caller's own storage rights.
 */
export const dynamic = 'force-dynamic';

const FONTS = [
  { name: 'Figtree', weight: 700 as const, style: 'normal' as const, data: Buffer.from(FONT_BOLD, 'base64') },
  { name: 'Figtree', weight: 900 as const, style: 'normal' as const, data: Buffer.from(FONT_BLACK_WOFF, 'base64') },
];

async function dataUrl(url: string): Promise<string> {
  try { const r = await fetch(url); if (r.ok) return `data:${r.headers.get('content-type') ?? 'image/png'};base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}`; } catch { /* the plain address below */ }
  return url;
}

export async function GET(req: NextRequest) {
  const member = await getMember();
  const supabase = await getSupabase();
  if (!member || member.status !== 'active' || !supabase) return new Response('Sign in to see your pass', { status: 401 });
  const q = req.nextUrl.searchParams;
  const asked = q.get('player');
  if (asked && !/^[0-9a-f-]{36}$/i.test(asked)) return new Response('Not found', { status: 404 });
  const pass = await loadPass(supabase, asked ?? undefined);
  if (!pass) return new Response('Not found', { status: 404 });
  // the record's status (players_self_read / admin_all) and how the photo sits (0103; before it, the defaults)
  const { data: rec } = await supabase.from('players').select('status, photo_zoom, photo_x, photo_y, photo_opacity, photo_vivid, photo_tone').eq('id', pass.playerId).maybeSingle()
    .then((r) => (r.error ? supabase.from('players').select('status').eq('id', pass.playerId).maybeSingle() : r));
  const row = (rec ?? {}) as Record<string, unknown>;
  // preview=1: the values being tried in the photo editor (nothing is saved); otherwise the saved ones
  const frame = q.get('preview') === '1' ? passFrame(q) : passFrame({ get: (k) => row[`photo_${k}`] });
  const [photo, crest, fa, { data: contact }] = await Promise.all([
    passPhoto(supabase, pass.photoPath, PHOTO_W, PHOTO_H, frame), dataUrl(`${req.nextUrl.origin}/afc-logo.png`), dataUrl(`${req.nextUrl.origin}/images/palloliitto.png`),
    supabase.from('site_settings').select('value').eq('key', 'contact').maybeSingle(),   // the club's phone number (public site setting)
  ]);
  const phone = typeof (contact?.value as { phone?: unknown } | null)?.phone === 'string' ? ((contact!.value as { phone: string }).phone).slice(0, 30) : null;
  const card = passCard({
    first: pass.firstName, last: pass.lastName, number: pass.number, position: pass.position, team: pass.team,
    // the season the pass is for: the coming one from October on, like the posters (lib/announce comingSeason)
    season: String(comingSeason()), active: row.status === 'active', phone, photoOpacity: frame.opacity ?? 100,
    nationality: pass.nationality, since: pass.joinedOn?.slice(0, 4) ?? null, faId: pass.faId, photo, crest,
    qr: pass.faId ? qrDataUrl(pass.faId) : null, sample: false, fa,
  });
  const name = `afrofoot-pass-${`${pass.firstName}-${pass.lastName}`.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.png`;
  return new ImageResponse(card, { width: PASS_W, height: PASS_H, fonts: FONTS, headers: q.get('download') === '1'
    ? { 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'private, no-store' }
    : { 'Cache-Control': 'private, no-store' } });   // never an old copy: the number on the card must be the current one
}
