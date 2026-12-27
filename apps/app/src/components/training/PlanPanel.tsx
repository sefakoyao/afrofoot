import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { LOCALE_LABELS, TIME_ZONE, isLocale } from '@afrofoot/i18n';
import { deletePlan } from '@/app/actions/training-plan';
import { ResultBanner } from '@/components/ResultBanner';
import { readParts } from '@/lib/drills';
import { getSupabase } from '@/lib/supabase/server';
import { trainingTexts } from '@/lib/training-texts';
import { DownloadButton } from './Downloads';
import { PlanView } from './PlanView';

/** The saved plan (0137) on a training's own page: the coach's session page and the admin's page for a training. */
export async function PlanPanel({ sessionId, name, startsAt, status, area, result }: { sessionId: string; /** team and title, for a download */ name: string; startsAt: string; status: string; area: 'coach' | 'admin'; result: unknown }) {
  const [t, db, locale] = await Promise.all([getTranslations('train'), getSupabase(), getLocale()]);
  const when = new Intl.DateTimeFormat(isLocale(locale) ? LOCALE_LABELS[locale].intl : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: TIME_ZONE });
  const { data: plan } = db ? await db.from('training_plans').select('theme, players, parts').eq('session_id', sessionId).maybeSingle() : { data: null };
  const parts = readParts(plan?.parts), planned = status === 'scheduled';
  const shown = parts.length ? await trainingTexts([...new Set(parts.map((p) => p.id))]) : null;
  if (!shown && !planned) return <ResultBanner ns="train" result={result} />;
  return (
    <>
      <ResultBanner ns="train" result={result} />
      <section id="plan" className="grid scroll-mt-20 grid-cols-[minmax(0,1fr)] gap-4 rounded-card border border-line bg-raised p-4 sm:p-6" aria-labelledby="plan-h">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 id="plan-h" className="font-display text-lg font-extrabold">{t('planTitle')}{shown ? `: ${t(`th_${plan!.theme}` as 'th_press')}` : ''}</h2>
            <p className="text-sm text-muted">{shown ? t('coachesOnly') : t('noPlan')}</p></div>
          <div className="flex flex-wrap gap-2">
          {shown ? <DownloadButton item={{ key: sessionId, title: `${when.format(new Date(startsAt))} · ${name}`, players: plan!.players, parts }} ui={shown.ui} /> : null}
          {planned ? <Link href={`/${area}/training?session=${sessionId}`} data-plan-link className={`inline-flex min-h-11 items-center rounded-full px-5 font-bold ${shown ? 'border-2 border-fg hover:bg-fg hover:text-raised' : 'bg-accent text-on-accent hover:brightness-110'}`}>{t(shown ? 'changePlan' : 'makePlan')}</Link> : null}
          </div>
        </div>
        {shown ? <PlanView parts={parts} players={plan!.players} texts={shown.texts} ui={shown.ui} /> : null}
        {shown && planned ? <form action={deletePlan} className="justify-self-start"><input type="hidden" name="session_id" value={sessionId} /><button className="min-h-11 text-sm font-semibold text-danger underline underline-offset-2">{t('deletePlan')}</button></form> : null}
      </section>
    </>
  );
}
