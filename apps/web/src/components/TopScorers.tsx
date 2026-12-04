import type { getTranslations } from 'next-intl/server';
import { getPublicClient } from '@/lib/supabase';
import { IconBall, IconTrophy } from '@/components/Icons';

/** A row of the website's all-time top scorers (view public_top_scorers, migration 0043). */
export type Scorer = { rank: number; display_name: string; goals: number; appearances: number; current_player: boolean; first_season: number | null; last_season: number | null; since_season: number | null };

/** Top three of all league and cup goals with the club, former players included (players hidden from the website never). */
export async function getTopScorers(): Promise<Scorer[]> {
  const db = getPublicClient();
  if (!db) return [];
  const { data } = await db.from('public_top_scorers').select('rank,display_name,goals,appearances,current_player,first_season,last_season,since_season').order('rank');
  return (data ?? []) as Scorer[];
}

/** A row of the season's top scorers (view public_season_top_scorers, migration 0090); level players share the rank. */
export type SeasonRow = { rank: number; season: number; display_name: string; goals: number; appearances: number; current_player: boolean };

/** The season's top scorer(s): players level on goals share the first place. */
export type SeasonScorer = { season: number; names: string[]; goals: number };

/**
 * The club's top three of the current season, or of the last one between seasons (view public_season_top_scorers,
 * migration 0090). Before that migration: the squad's league goals of its latest season (public_squad, current players).
 */
export async function getSeasonTopScorers(): Promise<SeasonRow[]> {
  const db = getPublicClient();
  if (!db) return [];
  const { data, error } = await db.from('public_season_top_scorers').select('rank,season,display_name,goals,appearances,current_player').order('rank');
  if (!error) return (data ?? []) as SeasonRow[];
  const sq = await db.from('public_squad').select('display_name,goals,appearances,stats_season');
  const rows = ((sq.data ?? []) as { display_name: string; goals: number | null; appearances: number | null; stats_season: number | null }[])
    .filter((r) => (r.goals ?? 0) > 0 && r.stats_season);
  const season = Math.max(...rows.map((r) => r.stats_season!));
  const inSeason = rows.filter((r) => r.stats_season === season)
    .sort((x, y) => y.goals! - x.goals! || (x.appearances ?? 0) - (y.appearances ?? 0) || x.display_name.localeCompare(y.display_name));
  return inSeason.slice(0, 3).map((r) => ({
    rank: 1 + inSeason.filter((o) => o.goals! > r.goals!).length, season, display_name: r.display_name, goals: r.goals!, appearances: r.appearances ?? 0, current_player: true,
  }));
}

/** The season's top scorer for the key numbers: everyone level on the most goals. */
export function seasonLeader(rows: SeasonRow[]): SeasonScorer | null {
  const first = rows.filter((r) => r.rank === 1);
  return first.length ? { season: first[0]!.season, goals: first[0]!.goals, names: first.map((r) => r.display_name) } : null;
}

/** The club's three all-time top scorers (white card with the logo band; medals gold, light grey, black), above the latest results. */
export function TopScorers({ scorers, t, season }: {
  scorers: (Scorer | SeasonRow)[]; t: Awaited<ReturnType<typeof getTranslations<'site'>>>; season?: number;
}) {
  const since = season ? null : (scorers[0] as Scorer | undefined)?.since_season;
  const id = season ? 'tss-h' : 'ts-h';
  const medal = ['bg-gold text-ink-950', 'bg-line text-fg', 'bg-fg text-raised'];
  return (
    <aside className="relative overflow-hidden rounded-card border border-line bg-raised shadow-sm" aria-labelledby={id} data-top-scorers={season ? 'season' : 'all-time'}>
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5 bg-logo-band rtl:-scale-x-100" />
      <div className="flex items-center gap-3 px-5 pb-2 pt-6">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-accent/15 text-pitch" data-card-icon>{season ? <IconBall /> : <IconTrophy />}</span>
        <div className="min-w-0">
        <h3 id={id} className="font-display text-xl font-extrabold leading-tight text-pitch">{season ? t('ts_season_h', { season }) : t('ts_h')}</h3>
        {season ? <p className="mt-0.5 text-sm text-muted">{t('ts_season_sub')}</p> : since ? <p className="mt-0.5 text-sm text-muted">{t('ts_sub', { year: since })}</p> : null}
        </div>
      </div>
      <ol className="px-3 pb-4">
        {scorers.map((s) => (
          <li key={s.display_name} className="flex items-center gap-3 rounded-2xl px-2 py-2.5" data-scorer={s.rank}>
            <span className={`grid size-10 shrink-0 place-items-center rounded-full font-display text-lg font-black ${medal[s.rank - 1] ?? medal[2]}`}>{s.rank}</span>
            <span className="grid min-w-0 flex-1">
              <span className="truncate font-display font-extrabold">{s.display_name}</span>
              <span className="text-xs text-muted">
                {t('ts_games', { n: s.appearances })}
                {'first_season' in s && s.first_season && s.last_season ? ` · ${s.first_season === s.last_season ? s.first_season : t('ts_years', { from: s.first_season, to: s.last_season })}` : ''}
                {s.current_player ? '' : ` · ${t('ts_former')}`}
              </span>
            </span>
            <span className="shrink-0 text-end">
              <span className="block font-display text-2xl font-black leading-none tabular-nums">{s.goals}</span>
              <span className="block text-[11px] text-muted">{t('ts_goals', { n: s.goals })}</span>
            </span>
          </li>
        ))}
      </ol>
    </aside>
  );
}

