import 'server-only';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getTranslations } from 'next-intl/server';
import sharp from 'sharp';
import { cardImage } from '@/lib/content/card';
import { posterSponsor } from '@/lib/poster-sponsor';
import { liveCard, type LiveGame } from '@/lib/social/live-card';

/**
 * The picture of a queued social post: the published poster when the post has one (migration 0074), otherwise (0071) the club's branded card (lib/content/card.tsx) as a square JPEG,
 * with the article's headline and, for a match report, the score. Only for a published article and a post that is not
 * cancelled; null otherwise. Served to Meta at /api/social/image/[id], uploaded directly to LinkedIn and X.
 */
type Row = { status: string; image_path?: string | null; federation_matches?: { external_id: string; home_name: string; away_name: string } | null; news_posts: { title: string; status: string } | null; article_suggestions: { kind: string; facts: Record<string, unknown> } | null };

export async function postImage(db: SupabaseClient, id: string, opts: { tall?: boolean } = {}): Promise<{ jpeg: Buffer; title: string } | null> {
  const first = await db.from('social_posts').select('status, image_path, news_posts(title, status), article_suggestions(kind, facts), federation_matches(external_id, home_name, away_name)').eq('id', id).maybeSingle();
  // before 0105 (no game) and before 0074 (no poster)
  const second = first.error ? await db.from('social_posts').select('status, image_path, news_posts(title, status), article_suggestions(kind, facts)').eq('id', id).maybeSingle() : first;
  const { data } = second.error?.code === '42703' ? await db.from('social_posts').select('status, news_posts(title, status), article_suggestions(kind, facts)').eq('id', id).maybeSingle() : second;
  const row = data as unknown as Row | null;
  // a "We're LIVE" post (migration 0105): the two teams face to face (lib/social/live-card.tsx)
  if (row?.federation_matches && row.status !== 'cancelled') {
    const m = row.federation_matches;
    const { data: f } = await db.from('public_league_fixtures').select('home_is_club, home_logo, away_logo, category, competition, kind, venue, kickoff_at').eq('external_id', m.external_id).maybeSingle();
    const x = f as (Omit<LiveGame, 'home_name' | 'away_name'> & { kickoff_at: string | null }) | null;
    const sponsor = await posterSponsor(db, null, new Date(x?.kickoff_at ?? Date.now()).getFullYear());
    const game: LiveGame = { home_name: m.home_name, away_name: m.away_name, home_is_club: x?.home_is_club ?? /afro foot/i.test(m.home_name), home_logo: x?.home_logo ?? null, away_logo: x?.away_logo ?? null, category: x?.category ?? null, competition: x?.competition ?? null, kind: x?.kind ?? null, venue: x?.venue ?? null };
    const png = Buffer.from(await (await liveCard(game, sponsor, opts.tall)).arrayBuffer());
    return { jpeg: await sharp(png).flatten({ background: '#0b0b0b' }).jpeg({ quality: 90, mozjpeg: true }).toBuffer(), title: `LIVE: ${m.home_name} – ${m.away_name}` };
  }
  if (!row || row.status === 'cancelled' || row.news_posts?.status !== 'published') return null;
  // a ready-made picture that is part of the app (migration 0118): public/posters/social/<name>.jpg; never another picture instead
  const ready = /^social\/([a-z0-9-]{3,80}\.jpg)$/.exec(row.image_path ?? '')?.[1];
  if (ready) {
    try { return { jpeg: await readFile(join(process.cwd(), 'public/posters/social', ready)), title: row.news_posts.title }; }
    catch { console.error('[social] ready-made picture missing', { file: ready }); return null; }
  }
  // a published poster (migration 0074): the poster itself is the picture
  if (row.image_path) {
    const { data: file } = await db.storage.from('public-media').download(row.image_path);
    if (file) return { jpeg: Buffer.from(await file.arrayBuffer()), title: row.news_posts.title };
  }
  const s = row.article_suggestions;
  const t = await getTranslations({ locale: 'en', namespace: 'content' });
  const kind = s ? t(`kind_${s.kind}` as 'kind_event') : '';
  const score = s?.kind === 'match_report' && s.facts.goals_for != null ? `${s.facts.goals_for}–${s.facts.goals_against}` : '';
  const png = Buffer.from(await cardImage({ title: row.news_posts.title, kind, score, tall: opts.tall }).arrayBuffer());
  const jpeg = await sharp(png).flatten({ background: '#0b0b0b' }).jpeg({ quality: 90, mozjpeg: true }).toBuffer();
  return { jpeg, title: row.news_posts.title };
}
