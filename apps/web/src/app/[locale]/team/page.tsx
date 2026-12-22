import type { Metadata } from 'next';
import { staticPageMeta } from '@/lib/seo';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { LOCALE_LABELS, type Locale } from '@afrofoot/i18n';
import { Awards } from '@/components/Awards';
import { Section } from '@/components/Page';
import { Link } from '@/i18n/routing';
import { IconBall, IconForm, IconStandings, IconTeamJuniors, IconTeamMen, IconTeamWomen, IconTrophy, StatIcon } from '@/components/Icons';
import { Squad, type SquadPlayer } from '@/components/Squad';
import { OutcomeBadge, ResultsCard, TableCard } from '@/components/Standings';
import { TopScorers, getSeasonTopScorers, getTopScorers, seasonLeader } from '@/components/TopScorers';
import { getAwards } from '@/lib/awards';
import { deriveLeague, getLeagueData } from '@/lib/league';
import { pick } from '@/lib/labels';
import { staffPhoto as publicMedia } from '@/lib/staff';
import { getPublicClient } from '@/lib/supabase';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return staticPageMeta((await params).locale, '/team', 'n_team', 'seo_team');
}

// Rebuilt at most once a minute, so a player's choice to appear (or not), new results and Palloliitto statistics show without a deploy.
export const revalidate = 60;

type SquadRow = { id: string; display_name: string; position: string | null; shirt_number: number | null; goals: number | null; appearances: number | null; stats_season: number | null;
  /** migration 0109: assists from the club's game records, the public market value, open to offers */ assists?: number | null; market_value?: number | null; open_to_offers?: boolean;
  /** migration 0110: the website picture, all-time league and cup numbers, minutes and clean sheets when every game is recorded */
  photo?: string | null; all_games?: number | null; all_goals?: number | null; minutes?: number | null; clean_sheets?: number | null };
/** Yellow and red cards are never shown with the squad: opponents could use them against the team. */
const SQUAD_COLS = 'id,display_name,position,shirt_number,goals,appearances,stats_season', COLS_0109 = `${SQUAD_COLS},assists,market_value,open_to_offers`;

async function getTeamData(): Promise<{ squad: SquadRow[]; scorers: Awaited<ReturnType<typeof getTopScorers>> }> {
  const db = getPublicClient();
  if (!db) return { squad: [], scorers: [] };
  // The club's current Palloliitto roster minus anyone who opted out or was hidden (view public_squad, migration 0042);
  // before migration 0110 (and 0109) without the columns they add.
  const read = (cols: string) => db.from('public_squad').select(cols).order('shirt_number', { ascending: true, nullsFirst: false });
  const [sq, scorers] = await Promise.all([
    read(`${COLS_0109},photo,all_games,all_goals,minutes,clean_sheets`).then((r) => (r.error ? read(COLS_0109) : r)).then((r) => (r.error ? read(SQUAD_COLS) : r)),
    getTopScorers(),
  ]);
  return { squad: (sq.data ?? []) as unknown as SquadRow[], scorers };
}

export default async function TeamPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('site');
  const [{ squad: rows, scorers }, leagueData, awards, seasonRows] = await Promise.all([getTeamData(), getLeagueData(), getAwards(), getSeasonTopScorers()]);
  const seasonTop = seasonLeader(seasonRows);
  const league = deriveLeague(leagueData);
  const intl = LOCALE_LABELS[(locale in LOCALE_LABELS ? locale : 'en') as Locale].intl;
  const day = new Intl.DateTimeFormat(intl, { dateStyle: 'long', timeZone: 'Europe/Helsinki' });
  const short = new Intl.DateTimeFormat(intl, { day: '2-digit', month: '2-digit', timeZone: 'Europe/Helsinki' });
  const money = new Intl.NumberFormat(intl, { style: 'currency', currency: 'EUR', notation: 'compact', minimumFractionDigits: 0, maximumFractionDigits: 1 });
  const num = new Intl.NumberFormat(intl), perGame = new Intl.NumberFormat(intl, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const squad: SquadPlayer[] = rows.map((p) => ({
    id: p.id, display_name: p.display_name, position: p.position, photo: publicMedia(p.photo ?? null),
    jersey_number: p.shirt_number || null,   // Palloliitto sends 0 for a player without a number
    games: p.appearances, goals: p.goals, assists: p.assists ?? null,
    season: p.stats_season ? t('sq_season', { season: p.stats_season }) : null,
    value: p.market_value != null && p.market_value > 0 ? t('sq_value', { value: money.format(p.market_value) }) : null,
    open: p.open_to_offers === true,
    moreLabel: t('sq_more', { name: p.display_name }),
    more: ([
      ['minutes', t('sq_minutes'), p.minutes == null ? null : num.format(p.minutes)],
      ['clean', t('sq_clean'), p.clean_sheets == null ? null : num.format(p.clean_sheets)],
      ['perGame', t('sq_gpg'), p.appearances && p.goals != null && p.position !== 'goalkeeper' ? perGame.format(p.goals / p.appearances) : null],
      ['allGames', t('sq_allGames'), p.all_games == null ? null : num.format(p.all_games)],
      ['allGoals', t('sq_allGoals'), p.all_goals == null ? null : num.format(p.all_goals)],
    ] as const).filter((r): r is typeof r & { 2: string } => r[2] !== null).map(([key, label, value]) => ({ key, label, value })),
  })).sort((a, b) => (a.jersey_number ?? 1000) - (b.jersey_number ?? 1000));
  const { table, tableInfo, clubRow, results, syncedAt } = league;
  const comp = tableInfo ? `${tableInfo.category ?? tableInfo.competition}${tableInfo.group_name ? ` · ${t('st_group', { group: tableInfo.group_name })}` : ''}` : null;
  const form = results.map((r) => r.outcome).filter((o): o is NonNullable<typeof o> => !!o).slice(0, 5);
  const since = awards.length ? Math.min(...awards.map((a) => a.year)) : null;
  const statCls = 'rounded-card border border-line bg-raised p-5 shadow-sm';
  const kicker = 'text-xs font-extrabold uppercase tracking-wider text-pitch';
  const big = 'mt-1 font-display text-4xl font-black leading-none tabular-nums md:text-5xl';
  const stats = [
    clubRow ? (
      <div key="pos" className={statCls} data-stat="position"><div className="flex items-start justify-between gap-2"><p className={kicker}>{t('tb_pos')}</p><StatIcon tone="light"><IconStandings /></StatIcon></div>
        <p className={big}>{clubRow.position}<span className="text-xl font-extrabold text-muted">/{table.length}</span></p>
        <p className="mt-2 text-sm text-muted">{t('tb_points', { n: clubRow.points })}</p></div>
    ) : null,
    form.length ? (
      <div key="form" className={statCls} data-stat="form"><div className="flex items-start justify-between gap-2"><p className={kicker}>{t('tb_form')}</p><StatIcon tone="light"><IconForm /></StatIcon></div>
        <p className="mt-3 flex flex-wrap gap-1.5">{form.map((o, i) => <OutcomeBadge key={i} o={o} t={t} small />)}</p>
        <p className="mt-3 text-sm text-muted">{t('tb_last', { n: form.length })}</p></div>
    ) : null,
    seasonTop ? (
      <div key="top" className={statCls} data-stat="scorer"><div className="flex items-start justify-between gap-2"><p className={kicker}>{t('tb_top')}</p><StatIcon tone="light"><IconBall /></StatIcon></div>
        <p className={big}>{seasonTop.goals}</p>
        <p className="mt-2 text-sm text-muted">{t('tb_topSeason', { name: seasonTop.names.join(' & '), season: seasonTop.season })}</p></div>
    ) : null,
    since ? (
      <a key="hon" href="#awards" className="rounded-card bg-gold p-5 text-ink-950 shadow-sm hover:brightness-95" data-stat="honours"><div className="flex items-start justify-between gap-2"><p className="text-xs font-extrabold uppercase tracking-wider">{t('tb_hon')}</p><StatIcon tone="fill"><IconTrophy /></StatIcon></div>
        <p className={big}>{awards.length}</p>
        <p className="mt-2 text-sm font-semibold">{t('tb_awards', { n: awards.length, year: since })}</p></a>
    ) : null,
  ].filter(Boolean);
  const pill = 'inline-flex items-center gap-2.5 rounded-full py-1 pe-4 ps-1 text-sm font-bold';
  const chip = 'grid size-8 place-items-center rounded-full';
  return (
    <>
      {/* Header: the teams (men now, women and juniors to come), the men's league and season */}
      <section className="bg-ink-950 text-white">
        <div className={`mx-auto max-w-6xl px-4 pt-10 md:pt-14 ${stats.length ? 'pb-20' : 'pb-12'}`}>
          <nav className="flex flex-wrap gap-2" aria-label={t('n_team')}>
            <a href="#squad" aria-current="page" className={`${pill} bg-white text-ink-950`} data-team-pill="men"><span className={`${chip} bg-accent text-on-accent`}><IconTeamMen /></span>{t('tb_men')}</a>
            <Link href="/women" className={`${pill} border border-white/40 hover:bg-white/10`} data-team-pill="women"><span className={`${chip} bg-white/10 text-accent`}><IconTeamWomen /></span>{t('tb_women')} · {t('tb_soon')}</Link>
            <Link href="/juniors" className={`${pill} border border-white/40 hover:bg-white/10`} data-team-pill="juniors"><span className={`${chip} bg-white/10 text-accent`}><IconTeamJuniors /></span>{t('tb_juniors')} · {t('tb_soon')}</Link>
          </nav>
          <h1 className="mt-5 font-display text-4xl font-black md:text-6xl">{t('tm_men')}{tableInfo?.season ? <span className="text-accent"> · {tableInfo.season}</span> : null}</h1>
          <p className="mt-2 text-white/75">{comp ? `${comp} · Palloliitto` : t('tm_lead')}</p>
        </div>
      </section>
      {stats.length ? (
        <div className="mx-auto -mt-14 max-w-6xl px-4">
          <div className={`grid grid-cols-2 gap-3 md:gap-4 ${stats.length >= 4 ? 'lg:grid-cols-4' : stats.length === 3 ? 'lg:grid-cols-3' : ''}`} data-team-stats>{stats}</div>
        </div>
      ) : null}
      {/* Standings (Palloliitto) beside the latest results, the season's and the all-time top scorers */}
      {table.length || league.records.length || results.length || scorers.length || seasonRows.length ? (
        <Section id="standings">
          <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <TableCard league={league} t={t} light source={table.length ? (syncedAt ? t('sync_fed', { date: day.format(new Date(syncedAt)) }) : t('sync_fed_plain')) : undefined} />
            <div className="grid gap-5">
              {results.length ? <ResultsCard results={results} t={t} short={short} light /> : null}
              {seasonRows.length ? <TopScorers scorers={seasonRows} t={t} season={seasonRows[0]!.season} /> : null}
              {scorers.length ? <TopScorers scorers={scorers} t={t} /> : null}
            </div>
          </div>
        </Section>
      ) : null}
      <Section id="squad">
        <h2 className="font-display text-3xl font-extrabold">{t('sq_h')}</h2>
        {/* The club's players as registered with Palloliitto (public register), minus anyone who opted out (migration 0042). */}
        {squad.length ? (
          <Squad players={squad} labels={pick(t, ['sq_all', 'sq_filter', 'position_gk', 'position_df', 'position_mf', 'position_fw', 'sq_games', 'sq_goals', 'sq_assists', 'sq_open', 'sq_contact', 'sq_hint'])} />
        ) : <p className="mt-3 rounded-card border border-line bg-raised p-5 text-muted" data-squad-empty>{t('sq_empty')}</p>}
        <p className="mt-3 text-xs text-muted" data-squad-source>{t('sq_source')}</p>
      </Section>
      {/* Trophies and season awards (migration 0088, Admin → Website → Awards); hidden when there are none */}
      <Awards awards={awards} t={t as never} locale={locale} />
    </>
  );
}
