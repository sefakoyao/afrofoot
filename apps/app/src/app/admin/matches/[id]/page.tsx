import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { LOCALE_LABELS, TIME_ZONE, isLocale } from '@afrofoot/i18n';
import { GoalsAssists } from '@/components/match/GoalsAssists';
import { ResultBanner } from '@/components/ResultBanner';
import { requireArea } from '@/lib/auth';
import { getSupabase } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> { return { title: (await getTranslations('match'))('gaTitle') }; }

/**
 * Admin → Events → a game: its goals and assists after kick-off (migration 0109), for admins (the coach's game page has the
 * same table). The website's squad cards count the assists.
 */
export default async function AdminMatchPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireArea('admin');
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [t, tc, rawLocale, supabase] = await Promise.all([getTranslations('match'), getTranslations('coach'), getLocale(), getSupabase()]);
  if (!supabase) notFound();
  const { data: m } = await supabase.from('matches').select('id, opponent, kickoff_at, team_season_id, goals_for, goals_against, team_seasons(teams(name))').eq('id', id).maybeSingle();
  if (!m) notFound();
  const tag = isLocale(rawLocale) ? LOCALE_LABELS[rawLocale].intl : 'en-GB';
  const when = new Intl.DateTimeFormat(tag, { dateStyle: 'full', timeStyle: 'short', timeZone: TIME_ZONE }).format(new Date(m.kickoff_at));
  const team = (m.team_seasons as unknown as { teams: { name: string } } | null)?.teams.name ?? '';
  const back = `/admin/matches/${id}`;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5" data-admin-match>
      <header>
        <a href="/admin/events" className="text-sm font-semibold text-pitch underline">← {t('gaBack')}</a>
        <h1 className="mt-2 font-display text-2xl font-extrabold"><bdi>{team}</bdi> · {tc('vsOpponent', { opponent: m.opponent })}</h1>
        <p className="mt-1 text-muted">{when}{m.goals_for != null && m.goals_against != null ? ` · ${m.goals_for}–${m.goals_against}` : ''}</p>
        <a href={`/admin/teams/${m.team_season_id}`} className="mt-1 inline-block text-sm font-semibold text-pitch underline">{t('gaTeam')}</a>
      </header>
      <ResultBanner ns="match" result={sp.result} />
      {Date.parse(m.kickoff_at) > Date.now() ? <p className="rounded-card border border-dashed border-line p-5 text-muted">{t('r_goalsEarly')}</p> : null}
      <GoalsAssists supabase={supabase} matchId={id} teamSeasonId={m.team_season_id} kickoffAt={m.kickoff_at} back={back} />
    </div>
  );
}
