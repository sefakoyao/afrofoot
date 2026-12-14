import type { Metadata } from 'next';
import { staticPageMeta } from '@/lib/seo';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { LOCALE_LABELS, type Locale } from '@afrofoot/i18n';
import { Faq } from '@/components/Faq';
import { EnrolmentForm, TryoutForm } from '@/components/forms/Forms';
import { OpenOnHash } from '@/components/OpenOnHash';
import { ButtonLink, Card, H2, Hero, Section } from '@/components/Page';
import { countryOptions } from '@/lib/countries';
import { FORM_KEYS, pick } from '@/lib/labels';
import { getPlans } from '@/lib/plans';
import { openEvents } from '@/lib/openEvents';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return staticPageMeta((await params).locale, '/join', 'join', 'seo_join');
}

const STEPS = [['jn1_t', 'jn1_p'], ['jn2_t', 'jn2_p'], ['jn3_t', 'jn3_p']] as const;

/** Each form sits in a collapsible card, closed until the visitor opens it or follows a #tryout / #enrolment link. */
function Accordion({ id, title, lead, open, close, children }: { id: string; title: string; lead: string; open: string; close: string; children: React.ReactNode }) {
  return (
    <Section id={id}>
      <details className="group rounded-card border border-line bg-raised p-5">
        <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
          <span><h2 className="font-display text-3xl font-extrabold text-pitch">{title}</h2><p className="mt-1 text-muted">{lead}</p></span>
          <span className="rounded-full border-2 border-fg px-4 py-1.5 text-sm font-bold">
            <span className="group-open:hidden">{open}</span><span className="hidden group-open:inline">{close}</span>
          </span>
        </summary>
        <div className="mt-5">{children}</div>
      </details>
    </Section>
  );
}

export default async function JoinPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ locale }, sp] = await Promise.all([params, searchParams]);
  setRequestLocale(locale);
  const t = await getTranslations('site');
  const intl = LOCALE_LABELS[locale as Locale]?.intl ?? 'en-GB';
  const [plansRaw, tryouts] = await Promise.all([getPlans(), openEvents(intl, 'tryout')]);
  const plans = plansRaw.map(({ code, amountEur }) => ({ code, amountEur }));
  // ?tryout=<id>: from a tryout poster's QR code or the calendar; that date is chosen and the form opens
  const chosen = typeof sp.tryout === 'string' ? sp.tryout : '';
  const picked = tryouts.find((d) => d.id === chosen);
  // tr_date_left has a {n} placeholder: passed raw, filled in by the form
  const labels = { ...pick(t, FORM_KEYS), tr_date_left: t.raw('tr_date_left') as string };
  return (
    <>
      <OpenOnHash ids={['tryout', 'enrolment']} />
      <Hero title={t('join')} lead={t('jn_lead')} />
      <Section>
        <div className="grid gap-4 md:grid-cols-3">
          {STEPS.map(([title, text], i) => (
            <Card key={title}>
              <span className="grid size-9 place-items-center rounded-full bg-accent font-black text-on-accent">{i + 1}</span>
              <p className="mt-2 text-xs text-muted">{t('jn_step')} {i + 1}</p>
              <h3 className="font-display text-lg font-extrabold">{t(title)}</h3><p className="text-muted">{t(text)}</p>
              <div className="mt-4">
                {i === 0 ? <ButtonLink href="/join#tryout" ghost>{t('btn_tr')}</ButtonLink> : null}
                {i === 1 ? <ButtonLink href="/join#enrolment">{t('n_enrol')} →</ButtonLink> : null}
                {i === 2 ? <ButtonLink href="/membership" ghost>{t('jn_see')}</ButtonLink> : null}
              </div>
            </Card>
          ))}
        </div>
      </Section>
      <Accordion id="tryout" title={t('tr_h')} lead={t('tr_lead')} open={t('acc_open')} close={t('acc_close')}>
        {tryouts.length ? (
          <div className="mb-5 grid gap-2" data-tryout-dates>
            <h3 className="font-display text-lg font-extrabold">{t('tr_dates_h')}</h3>
            <ul className="grid gap-2 sm:grid-cols-2">
              {tryouts.map((d) => (
                <li key={d.id} className={`rounded-card border-2 p-3 ${d.id === picked?.id ? 'border-accent bg-accent/10' : 'border-line'}`} data-tryout-date={d.id}>
                  <p className="font-bold">{d.when}</p>
                  {d.place ? <p className="text-sm text-muted">{d.mapsUrl ? <a href={d.mapsUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-pitch underline">{d.place}</a> : d.place}</p> : null}
                  {d.left !== null ? <p className="mt-1 text-xs font-bold">{t('tr_date_left', { n: d.left })}</p> : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <TryoutForm labels={labels} locale={locale} intl={intl} dates={tryouts.map((d) => ({ id: d.id, label: d.when, left: d.left }))} chosen={picked?.id ?? ''} />
      </Accordion>
      <Accordion id="enrolment" title={t('en_h')} lead={t('en_lead')} open={t('acc_open')} close={t('acc_close')}>
        <EnrolmentForm labels={labels} locale={locale} intl={intl} plans={plans} countries={countryOptions(intl)} />
      </Accordion>
      <Section>
        <H2>{t('faq_h')}</H2>
        <div className="mt-4"><Faq items={[1, 2, 3].map((n) => ({ q: t(`faq${n}q`), a: t(`faq${n}a`) }))} /></div>
      </Section>
    </>
  );
}
