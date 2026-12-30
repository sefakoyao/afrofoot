import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { LOCALE_LABELS, type Locale } from '@afrofoot/i18n';
import { BallIcon, MatchBanner, type Scorer } from '@/components/MatchBanner';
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
type SquadPlayer = { player_name: string | null; started: boolean; shirt_number: number | null; goalkeeper: boolean; goals: number; yellow: number; red: number };

const ID = /^\d{1,12}$/;

/** One game from the Palloliitto results service (views public_league_fixtures and public_league_match_events, migration 0047). */
async function getGame(id: string): Promise<{ game: Game; events: Ev[]; stream: string | null; channel: string | null; videos: string[]; taso: string | null; squad: SquadPlayer[] } | null> {
  const db = getPublicClient();
  if (!db || !ID.test(id)) return null;
  const [{ data: g }, { data: ev }, { data: st }, { data: lv }, { data: rec }, { data: ts }, { data: lu }] = await Promise.all([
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
    // the club's squad in this game, starters and substitutes; no name or number of hidden players (migration 0171)
    db.from('public_match_squad').select('player_name, started, shirt_number, goalkeeper, goals, yellow, red').eq('match_external_id', id).then((r) => (r.error ? { data: null } : r)),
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
  const squad = ((lu ?? []) as SquadPlayer[]).sort((a, b) => Number(!a.player_name) - Number(!b.player_name) || Number(b.goalkeeper) - Number(a.goalkeeper) || (a.shirt_number ?? 999) - (b.shirt_number ?? 999) || (a.player_name ?? '').localeCompare(b.player_name ?? ''));
  return g ? { game: g as Game, events: (ev ?? []) as Ev[], stream, channel, videos, taso, squad } : null;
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

/** Football, yellow card, red card: the markers of the match events and the line-up. */
function Mark({ kind, label }: { kind: Ev['kind']; label: string }) {
  if (kind === 'goal') return <span title={label} className="inline-flex shrink-0"><BallIcon className="size-6" /><span className="sr-only">{label}</span></span>;
  return <span title={label} className={`inline-block h-[21px] w-[15px] shrink-0 rounded-[3px] ring-1 ring-black/15 ${kind === 'yellow' ? 'bg-gold' : 'bg-danger'}`}><span className="sr-only">{label}</span></span>;
}

/** The scorers of one team for the banner: last name and all their minutes on one row. */
function scorersOf(events: Ev[], side: Ev['side'], hidden: string): Scorer[] {
  const out = new Map<string, Scorer>();
  for (const e of events.filter((x) => x.kind === 'goal' && x.side === side)) {
    const key = e.player_name ?? '';
    const row = out.get(key) ?? { name: e.player_name ? e.player_name.trim().split(/\s+/).at(-1)! : e.is_club ? hidden : '–', minutes: [] };
    row.minutes.push(e.minute);
    out.set(key, row);
  }
  return [...out.values()];
}

const HalfTime = ({ children }: { children: ReactNode }) => <p className="my-1.5 text-center"><span className="inline-block rounded-full bg-fg px-4 py-1 font-display text-sm font-bold text-white">{children}</span></p>;

/** A small club shirt with the number worn in the game: yellow, white for the goalkeeper. */
function NumberShirt({ number, keeper }: { number: number | null; keeper: boolean }) {
  return (
    <svg aria-hidden={number === null ? true : undefined} role={number === null ? undefined : 'img'} aria-label={number === null ? undefined : String(number)} viewBox="0 0 52 48" className="h-11 w-12 shrink-0">
      <path d="M17 3 4 10l5 12 5-2v25h24V20l5 2 5-12L35 3c-4 6-14 6-18 0Z" fill={number === null || keeper ? '#fff' : '#EDF70F'} stroke="#0b0b0b" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M17 3c4 6 14 6 18 0" fill="none" stroke="#3DAF2C" strokeWidth="3.5" strokeLinecap="round" />
      {number === null ? null : <text x="26" y="34" textAnchor="middle" className="font-display" fontSize={number > 99 ? 12 : 17} fontWeight="900" fill="#0b0b0b">{number}</text>}
    </svg>
  );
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
  const over = score !== null && ['played', 'forfeited'].includes(g.status);
  const oneClub = g.home_is_club !== g.away_is_club;
  const diff = ((g.home_goals ?? 0) - (g.away_goals ?? 0)) * (g.home_is_club ? 1 : -1);
  const result = over && oneClub ? (diff > 0 ? 'win' : diff < 0 ? 'loss' : 'draw') : null;
  const onNow = !over && (phase === 'live' || tasoPhase === 'live') && now >= ko;
  const fmt = (o: Intl.DateTimeFormatOptions) => (g.kickoff_at ? new Intl.DateTimeFormat(intl, { ...o, timeZone: 'Europe/Helsinki' }).format(new Date(g.kickoff_at)) : null);
  const time = fmt({ hour: '2-digit', minute: '2-digit' });
  const day = fmt({ weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric' });
  const ht = g.ht_home !== null && g.ht_away !== null ? <span dir="auto" data-game-ht>{t.rich('md_ht', { score: `${g.ht_home}–${g.ht_away}`, s: (c) => <bdi dir="ltr">{c}</bdi> })}</span> : null;
  const team = (k: 'home' | 'away') => ({ name: g[`${k}_name`], logo: g[`${k}_logo`], club: oneClub && g[`${k}_is_club`], scorers: scorersOf(events, k, t('md_clubPlayer')) });
  // half-time stands before the first event of the second half
  const second = events.findIndex((e) => e.minute === null || e.minute > 45);
  const htAt = !ht || !events.length ? -1 : second < 0 ? events.length : second;
  // a squad with less than a team is not shown
  const squad = x.squad.length >= 7 ? x.squad : [];
  const maps = g.venue ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(g.venue)}` : null;

  return (
    <>
      <Section>
        <Link href="/#standings" className="text-sm font-semibold text-pitch underline underline-offset-2">← {t('md_back')}</Link>

        <MatchBanner id={g.external_id} league={[g.category ?? g.competition, g.season].filter(Boolean).join(' · ')} when={over ? [day, time].filter(Boolean).join(' ') || null : day}
          home={team('home')} away={team('away')} middle={score?.replaceAll(' ', '') ?? time ?? '–'} isScore={score !== null} below={ht ?? (score === null && time ? t('md_kickoff') : null)} goalLabel={t('md_goal')}
          chip={result ? <span className="inline-block rounded-full bg-gold px-4 py-1 font-display text-sm font-black uppercase tracking-wide text-fg" data-game-result={result}>{t(`res_${result}`)}</span>
            : onNow ? <span className="inline-flex items-center gap-2 rounded-full bg-danger px-4 py-1 font-display text-sm font-black tracking-wider text-white" data-game-live><span aria-hidden className="size-2.5 animate-pulse rounded-full bg-white motion-reduce:animate-none" />{t('md_live')}</span> : null} />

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

        <nav aria-label={t('md_details')} className="mt-5 flex flex-wrap gap-2" data-game-nav>
          {([['tl', 'md_timeline'], ...(squad.length ? [['lu', 'md_squad']] : []), ['facts', 'md_facts']] as [string, 'md_timeline' | 'md_squad' | 'md_facts'][]).map(([id_, k]) => (
            <a key={id_} href={`#${id_}`} className="inline-flex min-h-11 items-center rounded-full border border-line bg-raised px-4 font-display text-sm font-bold hover:border-accent sm:px-5 sm:text-base">{t(k)}</a>
          ))}
        </nav>

        <div className="mt-4 grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_330px]">
          <div className="grid min-w-0 gap-5">
          <section id="tl" className="scroll-mt-28 rounded-card border border-line bg-raised p-4 sm:p-6" aria-labelledby="tl-h" data-timeline>
            <h2 id="tl-h" className="font-display text-xl font-extrabold">{t('md_timeline')}</h2>
            {events.length ? (
              // home on the left, away on the right, the minutes down the middle
              <ol dir="ltr" className="mt-3 grid gap-1">
                {events.map((e, i) => {
                  const pill = e.kind === 'goal' && e.score_home !== null && e.score_away !== null
                    ? <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 font-display text-sm font-black tabular-nums ${e.is_club ? 'bg-accent text-on-accent' : 'bg-line text-fg'}`}>{e.score_home}–{e.score_away}</span> : null;
                  return (
                    <li key={e.seq} data-event={e.kind} data-side={e.side}>
                      {i === htAt ? <HalfTime>{ht}</HalfTime> : null}
                      <div className="grid min-h-12 grid-cols-[minmax(0,1fr)_3.25rem_minmax(0,1fr)] items-center">
                        <span className="col-start-2 row-start-1 text-center font-display font-black tabular-nums text-muted">{e.minute !== null ? `${e.minute}'` : ''}{pill ? <span className="block sm:hidden">{pill}</span> : null}</span>
                        <span className={`row-start-1 flex min-w-0 items-center gap-2 sm:gap-3 ${e.side === 'home' ? 'col-start-1 flex-row-reverse text-right' : 'col-start-3'}`}>
                          <Mark kind={e.kind} label={markLabel(e.kind)} />
                          <bdi className={`min-w-0 break-words text-sm sm:text-base ${e.kind === 'goal' ? 'font-extrabold' : ''}`}>{name(e)}</bdi>
                          {pill ? <span className="hidden sm:block">{pill}</span> : null}
                        </span>
                      </div>
                    </li>
                  );
                })}
                {htAt === events.length ? <li><HalfTime>{ht}</HalfTime></li> : null}
              </ol>
            ) : <p className="mt-2 text-muted" data-no-details>{g.has_details ? t('md_noEvents') : t('md_noDetails')}</p>}
          </section>

          {squad.length ? (
            <section id="lu" className="scroll-mt-28 rounded-card border border-line bg-raised p-4 sm:p-6" aria-labelledby="lu-h" data-squad={squad.length}>
              <h2 id="lu-h" className="font-display text-xl font-extrabold">{t('md_squad')}</h2>
              {([true, false] as const).map((first) => {
                const group = squad.filter((p) => p.started === first);
                return group.length ? (
                  <div key={String(first)} data-squad-group={first ? 'start' : 'subs'}>
                    {first ? null : <h3 className="mt-7 font-display text-base font-extrabold">{t('md_subs')}</h3>}
                    <ul className="mt-2 gap-x-8 sm:columns-2">
                      {group.map((p, i) => (
                        <li key={i} className="flex min-h-[60px] break-inside-avoid items-center gap-3 border-b border-line py-1.5" data-squad-player>
                          <NumberShirt number={p.shirt_number} keeper={p.goalkeeper} />
                          <span className={`min-w-0 flex-1 break-words leading-tight ${p.player_name ? 'font-bold' : 'text-muted'}`}><bdi>{p.player_name ?? t('md_clubPlayer')}</bdi>{p.goalkeeper ? <span className="block text-sm font-normal text-muted">{t('position_gk')}</span> : null}</span>
                          {(['goal', 'yellow', 'red'] as const).flatMap((k) => Array.from({ length: Math.min(k === 'goal' ? p.goals : p[k], 9) }, (_, n) => <Mark key={k + n} kind={k} label={markLabel(k)} />))}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null;
              })}
            </section>
          ) : null}
          </div>

          <section id="facts" className="scroll-mt-28 rounded-card border border-line bg-raised p-4 sm:p-6" aria-labelledby="facts-h">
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
