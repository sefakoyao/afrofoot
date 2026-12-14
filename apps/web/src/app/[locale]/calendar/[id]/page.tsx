import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { LOCALE_LABELS, type Locale } from '@afrofoot/i18n';
import { EventSignupForm } from '@/components/forms/Forms';
import { ButtonLink, Card, Hero, Section } from '@/components/Page';
import { FORM_KEYS, pick } from '@/lib/labels';
import { openEvents } from '@/lib/openEvents';
import { pageMeta } from '@/lib/seo';

// sign-up opens, closes and fills up from the app: read fresh every time
export const dynamic = 'force-dynamic';

const intlOf = (locale: string) => LOCALE_LABELS[(locale in LOCALE_LABELS ? locale : 'en') as Locale].intl;

export async function generateMetadata({ params }: { params: Promise<{ locale: string; id: string }> }): Promise<Metadata> {
  const { locale, id } = await params;
  const [e] = /^[0-9a-f-]{36}$/i.test(id) ? await openEvents(intlOf(locale), 'other', id) : [];
  const t = await getTranslations({ locale, namespace: 'site' });
  return pageMeta({ locale, path: `/calendar/${id}`, title: e?.title ?? t('cal_h'), description: e ? `${e.when}${e.place ? ` · ${e.place}` : ''}` : t('seo_cal') });
}

/**
 * Calendar → a public club event open for sign-up (view public_open_events, migration 0099): when and where, places left,
 * and the sign-up form (public.sign_up_for_event). Tryout dates take applications on the Join page instead.
 */
export default async function EventSignupPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const t = await getTranslations('site');
  const [e] = await openEvents(intlOf(locale), 'other', id);
  if (!e) {
    return (
      <>
        <Hero title={t('es_gone_h')} lead={t('es_gone')} />
        <Section><ButtonLink href="/calendar">{t('es_back')}</ButtonLink></Section>
      </>
    );
  }
  return (
    <>
      <Hero title={e.title} lead={e.team ?? undefined} />
      <Section>
        <div className="grid gap-5 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:items-start">
          <Card className="grid gap-2" data-event-facts>
            <p className="font-bold">{e.when}</p>
            {e.place ? <p className="text-muted">{e.mapsUrl ? <a href={e.mapsUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-pitch underline">{e.place}</a> : e.place}</p> : null}
            {e.left !== null ? <p className="w-fit rounded-full bg-gold px-3 py-1 text-sm font-bold text-black" data-spots-left={e.left}>{t('es_left', { n: e.left })}</p> : null}
            {e.closes ? <p className="text-sm text-muted">{t('es_closes', { when: e.closes })}</p> : null}
            {e.description ? <p className="mt-2 whitespace-pre-line">{e.description}</p> : null}
          </Card>
          <Card>
            <h2 className="font-display text-2xl font-extrabold text-pitch">{t('es_h')}</h2>
            <div className="mt-4"><EventSignupForm labels={pick(t, FORM_KEYS)} locale={locale} event={e.id} /></div>
          </Card>
        </div>
      </Section>
    </>
  );
}
