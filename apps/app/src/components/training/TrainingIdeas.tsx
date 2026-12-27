import type { SupabaseClient } from '@supabase/supabase-js';
import { getLocale, getTranslations } from 'next-intl/server';
import { LOCALE_LABELS, TIME_ZONE, isLocale } from '@afrofoot/i18n';
import { ResultBanner } from '@/components/ResultBanner';
import { DownloadsLink } from './Downloads';
import { Planner, type PlanSession } from './Planner';
import { requireArea, type Member } from '@/lib/auth';
import { myTeams } from '@/lib/coach';
import { THEMES, readParts, type Theme } from '@/lib/drills';
import { getSupabase } from '@/lib/supabase/server';
import { trainingTexts } from '@/lib/training-texts';

type Row = { id: string; title: string; starts_at: string; ends_at: string; team_season_id: string; session_attendance: { availability: string }[] };

/** The teams to plan for: a coach's own teams this season, every team for admins. */
async function planTeams(db: SupabaseClient, member: Member, area: 'coach' | 'admin'): Promise<{ id: string; name: string }[]> {
  if (area === 'coach') return myTeams(db, member.id);
  const { data } = await db.from('team_seasons').select('id, teams!inner(name), seasons!inner(is_current)').eq('seasons.is_current', true);
  return ((data as unknown as { id: string; teams: { name: string } }[] | null) ?? []).map((x) => ({ id: x.id, name: x.teams.name }));
}

/** Teams & events → Training ideas (migration 0137), for coaches (/coach/training) and admins (/admin/training): exercises by theme, put together as a training and saved to an upcoming session. */
export async function TrainingIdeas({ sp, area }: { sp: Record<string, string | string[] | undefined>; area: 'coach' | 'admin' }) {
  const member = await requireArea(area);
  const [t, rawLocale, supabase, { ui, texts }] = await Promise.all([getTranslations('train'), getLocale(), getSupabase(), trainingTexts()]);
  const tag = isLocale(rawLocale) ? LOCALE_LABELS[rawLocale].intl : 'en-GB';
  const when = new Intl.DateTimeFormat(tag, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: TIME_ZONE });
  const teams = supabase ? await planTeams(supabase, member, area) : [];
  const ids = teams.map((x) => x.id), nameOf = new Map(teams.map((x) => [x.id, x.name]));
  const [{ data: rows }, { data: roster }] = supabase && ids.length ? await Promise.all([
    supabase.from('training_sessions').select('id, title, starts_at, ends_at, team_season_id, session_attendance(availability)').in('team_season_id', ids).eq('status', 'scheduled').gte('ends_at', new Date().toISOString()).order('starts_at').limit(30),
    supabase.from('team_players').select('team_season_id').in('team_season_id', ids).is('left_on', null),
  ]) : [{ data: [] }, { data: [] }];
  const list = (rows as unknown as Row[] | null) ?? [];
  const { data: plans } = supabase && list.length ? await supabase.from('training_plans').select('session_id, theme, players, parts').in('session_id', list.map((s) => s.id)) : { data: [] };
  const sessions: PlanSession[] = list.map((s) => {
    const p = (plans ?? []).find((x) => x.session_id === s.id), parts = readParts(p?.parts);
    return {
      id: s.id, label: `${when.format(new Date(s.starts_at))} · ${nameOf.get(s.team_season_id)} · ${s.title}`,
      minutes: Math.max(45, Math.min(180, Math.round((Date.parse(s.ends_at) - Date.parse(s.starts_at)) / 300000) * 5)),
      yes: (s.session_attendance ?? []).filter((a) => a.availability === 'yes').length, roster: (roster ?? []).filter((r) => r.team_season_id === s.team_season_id).length,
      plan: p && parts.length && (THEMES as readonly string[]).includes(p.theme) ? { theme: p.theme as Theme, players: p.players, parts } : null,
    };
  });
  const first = sessions.find((s) => s.id === sp.session)?.id ?? sessions[0]?.id ?? null;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <header>
        <h1 className="font-display text-2xl font-extrabold">{t('title')}</h1>
        <p className="mt-1 text-muted">{t('lead')}</p>
      </header>
      <ResultBanner ns="train" result={sp.result} />
      <DownloadsLink ui={ui} />
      <Planner key={first ?? 'none'} sessions={sessions} first={first} texts={texts} ui={ui} />
      <footer className="grid gap-1 text-sm text-muted">
        <p>{t('adults')} {t('coachesOnly')}</p>
        <p>{t('sources')} <a href="https://www.fifatrainingcentre.com/en/" target="_blank" rel="noopener noreferrer" className="font-semibold text-pitch underline underline-offset-2">{t('fifa')}</a></p>
      </footer>
    </div>
  );
}
