import { NextResponse, type NextRequest } from 'next/server';
import { getPublicClient } from '@/lib/supabase';
import { pickLiveGame } from '@/lib/live-game';

/**
 * www.afrofoot.club/live (release 0.166.0): one address for the Instagram bio, posters and QR codes. Opens the page of
 * the game that is on; otherwise the game of the next hours, today's game, the next one or the latest with a recording.
 */
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: Promise<{ locale: string }> }): Promise<Response> {
  const { locale } = await params;
  const db = getPublicClient(), now = Date.now(), iso = (ms: number) => new Date(now + ms).toISOString();
  let id: string | null = null;
  if (db) {
    const games = () => db.from('public_league_fixtures').select('external_id, kickoff_at, kind').or('home_is_club.eq.true,away_is_club.eq.true').in('status', ['fixture', 'played']);
    const [past, next, rec] = await Promise.all([
      games().lte('kickoff_at', iso(0)).order('kickoff_at', { ascending: false }).limit(1),
      games().eq('status', 'fixture').gt('kickoff_at', iso(0)).order('kickoff_at').limit(1),
      db.from('public_match_recordings').select('match_external_id').order('created_at', { ascending: false }).limit(1),
    ]);
    id = pickLiveGame(now, past.data?.[0] ?? null, next.data?.[0] ?? null, (rec.data?.[0]?.match_external_id as string | undefined) ?? null);
  }
  const base = /^(fi|fr|ar)$/.test(locale) ? `/${locale}` : '';
  const to = new URL(id ? `${base}/results/${id}` : `${base || '/'}`, req.nextUrl.origin);
  req.nextUrl.searchParams.forEach((v, k) => { if (/^utm_[a-z]+$/.test(k)) to.searchParams.set(k, v); });
  if (!id) to.hash = 'standings';
  return new NextResponse(null, { status: 307, headers: { Location: `${to.pathname}${to.search}${to.hash}`, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
}
