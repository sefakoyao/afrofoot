import { getLocale, getTranslations } from 'next-intl/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { LOCALE_LABELS, TIME_ZONE, isLocale } from '@afrofoot/i18n';
import { CoachReply } from '@/components/CoachReply';
import type { CoachTeam } from '@/lib/coach';
import { coachEvents } from '@/lib/coachReplies';

/**
 * "Will you be there?": the next events of the teams someone is on the staff of, with I'm in / Maybe / Can't (migration
 * 0072). On the Coach home, and on the Admin home: whole-club events for every admin, and the events of
 * the teams they are on the staff of. Nothing without events.
 */
export async function StaffReplies({ db, profileId, teams, clubWide = false }: { db: SupabaseClient; profileId: string; teams: CoachTeam[]; clubWide?: boolean }) {
  const mine = await coachEvents(db, profileId, teams.map((x) => x.id), clubWide);
  if (!mine.events.length) return null;
  const [t, tr, te, rawLocale] = await Promise.all([getTranslations('coach'), getTranslations('coachReply'), getTranslations('events'), getLocale()]);
  const when = new Intl.DateTimeFormat(isLocale(rawLocale) ? LOCALE_LABELS[rawLocale].intl : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: TIME_ZONE });
  const name = new Map(teams.map((x) => [x.id, x.name]));
  const kindLabel = { practice: tr('k_practice'), match: tr('k_match'), event: tr('k_event') } as const;
  const labels = { yes: tr('yes'), maybe: tr('maybe'), no: tr('no'), group: tr('group'), saved: tr('saved'), closed: tr('closed'), error: tr('error'), notInstalled: tr('notInstalled') };
  return (
    <section aria-labelledby="cr-h" className="rounded-card border-2 border-accent bg-raised p-5" data-coach-replies>
      <h2 id="cr-h" className="font-display text-xl font-extrabold">{tr('title')}</h2>
      <p className="mt-1 text-sm text-muted">{tr('lead')}</p>
      {mine.installed ? null : <p role="alert" className="mt-2 rounded-card bg-gold p-2 text-sm font-semibold text-ink-950">{tr('notInstalled')}</p>}
      <ul className="mt-3 grid gap-2">
        {mine.events.map((e) => (
          <li key={`${e.kind}-${e.id}`} className="grid gap-2 rounded-card border border-line bg-surface p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center" data-coach-event={`${e.kind}:${e.id}`}>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wide text-pitch">{e.teamSeasonId ? `${kindLabel[e.kind]} · ${name.get(e.teamSeasonId) ?? ''}` : te('wholeClub')}</p>
              <p className="font-semibold"><span>{when.format(new Date(e.at))}</span> · <bdi>{e.kind === 'match' ? t('vsOpponent', { opponent: e.title }) : e.title}</bdi></p>
              <p className="text-xs text-muted" data-coaches-in={e.coachesIn}>{tr('coachesIn', { count: e.coachesIn })}</p>
            </div>
            {mine.installed ? <CoachReply kind={e.kind} eventId={e.id} mine={e.mine} labels={labels} /> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
