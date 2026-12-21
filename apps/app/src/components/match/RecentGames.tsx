import { getLocale, getTranslations } from 'next-intl/server';
import { LOCALE_LABELS, TIME_ZONE, isLocale } from '@afrofoot/i18n';
import { getSupabase } from '@/lib/supabase/server';

/**
 * Admin → Events: the games of the last six weeks, each linking to its page with "Goals and assists" (migration 0109),
 * and how many players already have numbers there. Nothing when there are none.
 */
export async function RecentGames() {
  const [t, tc, rawLocale, supabase] = await Promise.all([getTranslations('match'), getTranslations('coach'), getLocale(), getSupabase()]);
  if (!supabase) return null;
  const since = new Date(Date.now() - 42 * 86400000).toISOString(), now = new Date().toISOString();
  const { data } = await supabase.from('matches').select('id, opponent, kickoff_at, status, goals_for, goals_against, team_seasons(teams(name)), match_player_stats(goals, assists)')
    .gte('kickoff_at', since).lte('kickoff_at', now).neq('status', 'cancelled').order('kickoff_at', { ascending: false }).limit(12);
  const games = (data ?? []) as unknown as { id: string; opponent: string; kickoff_at: string; goals_for: number | null; goals_against: number | null; team_seasons: { teams: { name: string } } | null; match_player_stats: { goals: number; assists: number }[] }[];
  if (!games.length) return null;
  const tag = isLocale(rawLocale) ? LOCALE_LABELS[rawLocale].intl : 'en-GB';
  const day = new Intl.DateTimeFormat(tag, { weekday: 'short', day: 'numeric', month: 'short', timeZone: TIME_ZONE });
  return (
    <section aria-labelledby="recent-h" className="rounded-card border border-line bg-raised p-4 sm:p-5" data-recent-games>
      <h2 id="recent-h" className="font-display text-lg font-extrabold">{t('gaRecent')}</h2>
      <p className="mt-1 text-sm text-muted">{t('gaRecentLead')}</p>
      <ul className="mt-3 divide-y divide-line">
        {games.map((g) => {
          const filled = g.match_player_stats.filter((s) => s.goals > 0 || s.assists > 0).length;
          return (
            <li key={g.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
              <span className="text-sm text-muted">{day.format(new Date(g.kickoff_at))}</span>
              <b><bdi>{g.team_seasons?.teams.name ?? ''}</bdi> · {tc('vsOpponent', { opponent: g.opponent })}{g.goals_for != null && g.goals_against != null ? ` ${g.goals_for}–${g.goals_against}` : ''}</b>
              <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${filled ? 'bg-accent/15 text-pitch' : 'bg-gold text-ink-950'}`}>{filled ? t('gaFilled', { count: filled }) : t('gaEmpty')}</span>
              <a href={`/admin/matches/${g.id}`} className="ms-auto text-sm font-semibold text-pitch underline" data-recent-game={g.id}>{t('gaTitle')} →</a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
