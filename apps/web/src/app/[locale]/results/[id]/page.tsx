import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { LOCALE_LABELS, type Locale } from '@afrofoot/i18n';
import { Crest } from '@/components/Crest';
import { Section } from '@/components/Page';
import { Link } from '@/i18n/routing';
import { pageMeta } from '@/lib/seo';
import { getPublicClient } from '@/lib/supabase';

// Rebuilt at most once a minute, like the home page, so a new update from Palloliitto shows without a deploy.
export const revalidate = 60;

type Game = {
  external_id: string; competition: string; category: string | null; kind: string | null; season: number | null; kickoff_at: string | null; home_name: string; away_name: string;
  home_goals: number | null; away_goals: number | null; venue: string | null; status: string; home_is_club: boolean; away_is_club: boolean;
  ht_home: number | null; ht_away: number | null; attendance: number | null; home_logo: string | null; away_logo: string | null; has_details: boolean;
};
type Ev = { seq: number; kind: 'goal' | 'yellow' | 'red'; minute: number | null; side: 'home' | 'away'; is_club: boolean; player_name: string | null; score_home: number | null; score_away: number | null };

const ID = /^\d{1,12}$/;

/** One game from the Palloliitto results service (views public_league_fixtures and public_league_match_events, migration 0047). */
async function getGame(id: string): Promise<{ game: Game; events: Ev[]; stream: string | null; channel: string | null; videos: string[]; taso: string | null } | null> {
  const db = getPublicClient();
  if (!db || !ID.test(id)) return null;
  const [{ data: g }, { data: ev }, { data: st }, { data: lv }, { data: rec }, { data: ts }] = await Promise.all([
    db.from('public_league_fixtures').select('external_id, competition, category, kind, season, kickoff_at, home_name, away_name, home_goals, away_goals, venue, status, home_is_club, away_is_club, ht_home, ht_away, attendance, home_logo, away_logo, has_details').eq('external_id', id).maybeSingle(),
    db.from('public_league_match_events').select('seq, kind, minute, side, is_club, player_name, score_home, score_away').eq('match_external_id', id).order('seq'),
    // the club's Veo stream of this game (migration 0104); none before that migration
    db.from('public_match_streams').select('url').eq('match_external_id', id).maybeSingle().then((r) => (r.error ? { data: null } : r)),
    // the club's YouTube channel, where Veo Live sends every stream (public site setting "live")
    db.from('site_settings').select('value').eq('key', 'live').maybeSingle(),
    // the recordings of this game on YouTube, in order (migration 0149); none before that migration
    db.from('public_match_recordings').select('youtube_id').eq('match_external_id', id).order('created_at').limit(6).then((r) => (r.error ? { data: null } : r)),
    // a stream link a team added in Palloliitto's Taso (migration 0150)
    db.from('public_match_taso_streams').select('url').eq('match_external_id', id).maybeSingle().then((r) => (r.error ? { data: null } : r)),
  ]);
  const ch = (lv?.value as { youtube_channel?: unknown } | null)?.youtube_channel;
  const channel = typeof ch === 'string' && /^UC[\w-]{22}$/.test(ch) ? ch : null;
  const stream = typeof st?.url === 'string' && /^https:\/\/([a-z0-9-]+\.)*veo\.co\//.test(st.url) ? st.url : null;
  // not when it is the club's own channel: the page plays that itself
  const label = String((lv?.value as { youtube_label?: unknown } | null)?.youtube_label ?? '').toLowerCase();
  const link = typeof ts?.url === 'string' && URL.canParse(ts.url) && ts.url.startsWith('https://') ? ts.url : null;
  const own = !!link && ((!!channel && link.includes(channel)) || (label.startsWith('@') && link.toLowerCase().includes(`/${label}`)));
  const taso = own ? null : link;
  const videos = ((rec ?? []) as { youtube_id: string }[]).map((r) => r.youtube_id).filter((v) => /^[\w-]{11}$/.test(v));
  return g ? { game: g as Game, events: (ev ?? []) as Ev[], stream, channel, videos, taso } : null;
}

const scoreOf = (g: Game) => (g.home_goals !== null && g.away_goals !== null ? `${g.home_goals} – ${g.away_goals}` : null);

export async function generateMetadata({ params }: { params: Promise<{ locale: string; id: string }> }): Promise<Metadata> {
  const { locale, id } = await params;
  const x = await getGame(id);
  if (!x) return {};
  const t = await getTranslations({ locale, namespace: 'site' });
  const title = `${x.game.home_name} ${scoreOf(x.game) ?? '–'} ${x.game.away_name}`;
  return pageMeta({ locale, path: `/results/${id}`, title, description: t('md_desc', { competition: x.game.category ?? x.game.competition, home: x.game.home_name, away: x.game.away_name }) });
}

/** Football, yellow card, red card: the timeline markers. */
function Mark({ kind, label }: { kind: Ev['kind']; label: string }) {
  if (kind === 'goal') return <span title={label} className="grid size-7 shrink-0 place-items-center text-xl leading-none" aria-hidden="false"><span aria-hidden="true">⚽</span><span className="sr-only">{label}</span></span>;
  return <span title={label} className={`inline-block h-6 w-[18px] shrink-0 rounded-[3px] ${kind === 'yellow' ? 'bg-gold' : 'bg-danger'} shadow-sm`}><span className="sr-only">{label}</span></span>;
}

export default async function GamePage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const x = await getGame(id);
  if (!x) notFound();
  const { game: g, events, channel } = x;
  // the stream: this game's own Veo link, or else the club's YouTube channel (Veo Live streams there) for a club game in
  // the week before it and two days after; LIVE from 30 minutes before kick-off until 2½ hours after, "from kick-off"
  // before that, the recording after it. Once a recording of the game is saved (0149) it stays, in place of the channel link
  const ko = g.kickoff_at ? Date.parse(g.kickoff_at) : NaN, now = Date.now();
  const club = g.home_is_club || g.away_is_club;
  const yt = !x.stream && channel && club && !Number.isNaN(ko) && now >= ko - 7 * 86400000 && now <= ko + 2 * 86400000 ? channel : null;
  // the link from Taso, mostly the opponent's stream: with no video of our own; at home our channel comes first
  const taso = x.taso && !x.stream && !x.videos.length && (!yt || !g.home_is_club) ? x.taso : null;
  const tasoPhase = !taso || Number.isNaN(ko) ? 'watch' : now < ko - 30 * 60000 ? 'soon' : now <= ko + (g.kind === 'cup' ? 190 : 150) * 60000 ? 'live' : 'watch';
  const stream = x.stream ?? (yt ? `https://www.youtube.com/channel/${yt}` : null);
  const phase = !stream ? null : Number.isNaN(ko) ? 'watch' : now < ko - 30 * 60000 ? 'soon' : now <= ko + (g.kind === 'cup' ? 190 : 150) * 60000 ? 'live' : 'watch';
  const live = phase === 'live' && !!stream;
  const videos = live || x.stream ? [] : x.videos;   // during the game the live player; a Veo link replaces both
  const embed = yt ? (phase === 'live' ? `https://www.youtube.com/embed/live_stream?channel=${yt}` : null)
    : stream && /^https:\/\/[^/]+\/embed\//.test(stream) ? stream : null;
  const outLink = yt ? (phase === 'watch' ? `https://www.youtube.com/channel/${yt}/streams` : `https://www.youtube.com/channel/${yt}`) : stream;
  const t = await getTranslations('site');
  const intl = LOCALE_LABELS[(locale in LOCALE_LABELS ? locale : 'en') as Locale].intl;
  const when = g.kickoff_at ? new Intl.DateTimeFormat(intl, { dateStyle: 'full', timeStyle: 'short', timeZone: 'Europe/Helsinki' }).format(new Date(g.kickoff_at)) : null;
  const score = scoreOf(g);
  const name = (e: Ev) => e.player_name ?? (e.is_club ? t('md_clubPlayer') : '–');
  const markLabel = (k: Ev['kind']) => t(k === 'goal' ? 'md_goal' : k === 'yellow' ? 'md_yellow' : 'md_red');
  const maps = g.venue ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(g.venue)}` : null;

  return (
    <>
      <Section>
        <Link href="/#standings" className="text-sm font-semibold text-pitch underline underline-offset-2">← {t('md_back')}</Link>

        {/* scoreboard: black, with the logo band; always home on the left, like the score */}
        <div className="relative mt-4 overflow-hidden rounded-card bg-fg text-white shadow-sm" data-game={g.external_id}>
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5 bg-logo-band rtl:-scale-x-100" />
          <div className="px-5 pb-6 pt-7 sm:px-8">
            <p className="text-center text-sm text-white/70">{[g.category ?? g.competition, g.season].filter(Boolean).join(' · ')}</p>
            {when ? <p className="mt-0.5 text-center text-sm font-semibold">{when}</p> : null}
            <div dir="ltr" className="mt-5 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 sm:gap-6">
              <div className="grid justify-items-center gap-2 text-center">
                <Crest src={g.home_logo} name={g.home_name} />
                <bdi className={`font-display text-base font-extrabold sm:text-xl ${g.home_is_club ? 'text-accent' : ''}`}>{g.home_name}</bdi>
              </div>
              <div className="text-center">
                <p className="font-display text-5xl font-black tabular-nums sm:text-6xl" data-game-score>{score ?? '–'}</p>
                {g.ht_home !== null && g.ht_away !== null ? <p className="mt-1 text-sm text-white/70" data-game-ht>{t.rich('md_ht', { score: `${g.ht_home}–${g.ht_away}`, s: (c) => <bdi dir="ltr">{c}</bdi> })}</p> : null}
              </div>
              <div className="grid justify-items-center gap-2 text-center">
                <Crest src={g.away_logo} name={g.away_name} />
                <bdi className={`font-display text-base font-extrabold sm:text-xl ${g.away_is_club ? 'text-accent' : ''}`}>{g.away_name}</bdi>
              </div>
            </div>
          </div>
        </div>

        {taso ? (
          <section className="mt-5 overflow-hidden rounded-card border border-line bg-raised" aria-labelledby="live-h" data-stream={tasoPhase} data-stream-source="taso">
            <div className="flex flex-wrap items-center gap-3 p-4 sm:px-5">
              {tasoPhase === 'live' ? <span className="inline-flex items-center gap-2 rounded-full bg-danger px-3 py-1 text-sm font-black tracking-wider text-white" data-live-badge><span aria-hidden className="size-2.5 animate-pulse rounded-full bg-white" />{t('md_live')}</span> : null}
              <h2 id="live-h" className="font-display text-xl font-extrabold">{tasoPhase === 'live' ? t('md_liveTitle') : tasoPhase === 'soon' ? t('md_liveSoon') : t('md_watchTitle')}</h2>
            </div>
            <div className="px-4 pb-5 sm:px-5">
              <a href={taso} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-accent px-6 font-display font-bold text-on-accent hover:brightness-110" data-stream-link>
                <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>{t('md_watchStream')}<span className="sr-only"> ({t('cal_newTab')})</span></a>
              <p className="mt-2 text-sm text-muted">{t.rich('md_tasoNote', { site: new URL(taso).hostname.replace(/^www\./, ''), s: (c) => <bdi dir="ltr" className="font-semibold">{c}</bdi> })}</p>
            </div>
          </section>
        ) : videos.length ? (
          <section className="mt-5 overflow-hidden rounded-card border border-line bg-raised" aria-labelledby="live-h" data-stream="watch" data-stream-source="recording">
            <div className="flex flex-wrap items-center gap-3 p-4 sm:px-5">
              <h2 id="live-h" className="font-display text-xl font-extrabold">{t('md_watchTitle')}</h2>
              <span className="text-sm text-muted">{t('md_onYoutube')}</span>
            </div>
            <div className={videos.length > 1 ? 'grid gap-4 px-4 pb-5 sm:grid-cols-2 sm:px-5' : ''}>
              {videos.map((v, i) => (
                <div key={v}>
                  {videos.length > 1 ? <p className="mb-1 font-semibold">{t('md_part', { n: i + 1 })}</p> : null}
                  <div className="relative aspect-video w-full overflow-hidden bg-fg">
                    <iframe src={`https://www.youtube.com/embed/${v}`} title={`${t('md_watchTitle')}: ${g.home_name} – ${g.away_name}${videos.length > 1 ? `, ${t('md_part', { n: i + 1 })}` : ''}`} className="absolute inset-0 size-full border-0"
                      allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" loading="lazy" data-recording={v} />
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : stream ? (
          <section className="mt-5 overflow-hidden rounded-card border border-line bg-raised" aria-labelledby="live-h" data-stream={phase} data-stream-source={yt ? 'youtube' : 'veo'}>
            <div className="flex flex-wrap items-center gap-3 p-4 sm:px-5">
              {phase === 'live' ? <span className="inline-flex items-center gap-2 rounded-full bg-danger px-3 py-1 text-sm font-black tracking-wider text-white" data-live-badge><span aria-hidden className="size-2.5 animate-pulse rounded-full bg-white" />{t('md_live')}</span> : null}
              <h2 id="live-h" className="font-display text-xl font-extrabold">{phase === 'live' ? t('md_liveTitle') : phase === 'soon' ? t('md_liveSoon') : t('md_watchTitle')}</h2>
              <span className="text-sm text-muted">{yt ? t('md_liveYoutube') : t('md_liveVeo')}</span>
            </div>
            {embed ? (
              <div className="relative aspect-video w-full bg-fg">
                <iframe src={embed} title={t('md_liveFrame', { home: g.home_name, away: g.away_name })} className="absolute inset-0 size-full border-0"
                  allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" loading="lazy" data-stream-player />
              </div>
            ) : (
              <div className="px-4 pb-5 sm:px-5">
                <a href={outLink ?? stream} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-accent px-6 font-display font-bold text-on-accent hover:brightness-110" data-stream-link>
                  <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>{yt ? (phase === 'watch' ? t('md_watchOnYoutube') : t('md_ytChannel')) : phase === 'watch' ? t('md_watchOnVeo') : t('md_liveOnVeo')}<span className="sr-only"> ({t('cal_newTab')})</span></a>
              </div>
            )}
          </section>
        ) : null}

        <div className="mt-5 grid gap-5 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <section className="rounded-card border border-line bg-raised p-5" aria-labelledby="tl-h" data-timeline>
            <h2 id="tl-h" className="font-display text-xl font-extrabold">{t('md_timeline')}</h2>
            {events.length ? (
              <ol dir="ltr" className="mt-3 grid gap-2">
                {events.map((e) => (
                  <li key={e.seq} data-event={e.kind} data-side={e.side}
                    className={`flex items-center gap-3 rounded-control px-3 py-2 ${e.is_club ? 'bg-accent/10' : 'bg-surface'} ${e.side === 'away' ? 'flex-row-reverse text-right' : ''}`}>
                    <span className="w-10 shrink-0 text-center font-display font-black tabular-nums text-muted">{e.minute !== null ? `${e.minute}'` : ''}</span>
                    <Mark kind={e.kind} label={markLabel(e.kind)} />
                    <bdi className="min-w-0 flex-1 truncate font-semibold">{name(e)}</bdi>
                    {e.kind === 'goal' && e.score_home !== null && e.score_away !== null
                      ? <span className="shrink-0 rounded-full bg-fg px-2.5 py-0.5 font-display text-sm font-black tabular-nums text-white">{e.score_home}–{e.score_away}</span> : null}
                  </li>
                ))}
              </ol>
            ) : <p className="mt-2 text-muted" data-no-details>{g.has_details ? t('md_noEvents') : t('md_noDetails')}</p>}
          </section>

          <section className="rounded-card border border-line bg-raised p-5" aria-labelledby="facts-h">
            <h2 id="facts-h" className="font-display text-xl font-extrabold">{t('md_facts')}</h2>
            <dl className="mt-3 grid gap-3">
              {when ? <div><dt className="text-sm text-muted">{t('md_kickoff')}</dt><dd className="font-semibold">{when}</dd></div> : null}
              {g.venue ? <div><dt className="text-sm text-muted">{t('md_venue')}</dt><dd className="font-semibold"><bdi>{g.venue}</bdi>
                {maps ? <> · <a href={maps} target="_blank" rel="noopener noreferrer" className="text-pitch underline underline-offset-2">{t('md_map')}</a></> : null}</dd></div> : null}
              {g.attendance ? <div><dt className="text-sm text-muted">{t('md_attendance')}</dt><dd className="font-semibold" data-game-attendance>{t('md_spectators', { n: g.attendance })}</dd></div> : null}
              <div><dt className="text-sm text-muted">{t('md_competition')}</dt><dd className="font-semibold">{g.competition}</dd></div>
            </dl>
            <p className="mt-4 text-xs text-muted">{t('md_source')}</p>
          </section>
        </div>
      </Section>
    </>
  );
}
