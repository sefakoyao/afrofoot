import { getTranslations } from 'next-intl/server';
import { LOCALE_LABELS, type Locale } from '@afrofoot/i18n';
import { Check, H2, Section, Tag } from '@/components/Page';
import { FORM_KEYS, JUNIOR_KEYS, pick } from '@/lib/labels';
import { JUNIOR_GROUPS, JUNIOR_YEARS } from '@/lib/schemas';
import { JuniorGlance } from './JuniorGlance';
import { JuniorInterestForm } from './JuniorInterestForm';
import { JuniorTabs, ParentsCard, PreviewBanner } from './JuniorPages';
import { JuniorSteps } from './JuniorSteps';
import { JuniorTogether, JuniorWhy } from './JuniorTogether';
import { LivelyPicture } from './LivelyPictures';
import { KidsPlaying, PitchBackdrop } from './JuniorsArt';

/**
 * Afro Foot Club Juniors (Myllypuro, girls and boys aged 6–9, from April 2027), from the club's project plan. Public since
 * release 0.119.0, with the "Register your interest" form (migration 0107); in preview mode (migration 0080) it carries
 * the preview banner. Since 0.145.0 what parents need to know (kit, phones, questions, get involved) is on its own page,
 * /juniors/parents (JuniorParents). The plan's internal parts (budget, paid roles, risks, targets) are not on the website.
 */
export async function JuniorsSection({ locale, preview = false }: { locale: string; preview?: boolean }) {
  const t = await getTranslations('site');
  const labels = pick(t as unknown as (k: string) => string, FORM_KEYS);
  const n = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => t(`${prefix}${i + 1}` as never));
  const intl = LOCALE_LABELS[locale as Locale]?.intl ?? 'en-GB';
  const lively = pick(t as unknown as (k: string) => string, JUNIOR_KEYS);
  // the age children turn in the first year with their age group, and Monday to Friday in the page's language (1 Jan 2024 was a Monday)
  const ages = Array.from({ length: JUNIOR_YEARS.last - JUNIOR_YEARS.first + 1 }, (_, i) => JUNIOR_YEARS.first + i).map((y) => {
    const groups = JUNIOR_GROUPS.filter((g) => y >= g.first && y <= g.last).map((g) => g.key);
    const age = String(2027 - y);
    return { year: String(y), groups, text: groups.length === 1 && groups[0] ? t('jr_gl_ok', { age, group: t(groups[0]) }) : t('jr_gl_ok2', { age }) };
  });
  const days = [1, 2, 3, 4, 5].map((d) => new Intl.DateTimeFormat(intl, { weekday: 'short', timeZone: 'UTC' }).format(Date.UTC(2024, 0, d)));
  return (
    <>
      {preview ? <PreviewBanner locale={locale} path="/juniors" /> : null}

      {/* "Sunny pitch" (release 0.121.1; yellow sky and green pitch like the posters since 0.132.0): a bright pitch with girls and boys playing, for children as much as parents */}
      <section className="relative isolate overflow-hidden bg-gold text-ink-950" data-juniors-hero>
        <PitchBackdrop />
        {/* phones: one column, the text before the buttons; from md the text is top right, on the yellow, above the children (0.145.2) */}
        <div className="relative mx-auto grid max-w-6xl gap-4 px-4 pt-12 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:gap-x-10 md:pt-10">
          <div className="contents md:grid md:content-start md:gap-4 md:pb-10">
            <div className="order-1 grid gap-4">
              <span className="w-fit rounded-full bg-accent px-3.5 py-1.5 text-sm font-black text-ink-950">{t('jr_tag')}</span>
              <h1 className="font-display text-5xl font-black leading-[1.02] tracking-tight lg:text-6xl">{t('jr_kidH')}</h1>
              <p className="font-display text-xl font-extrabold lg:text-2xl">{t('jr_h')}</p>
              <p className="w-fit rounded-full bg-white px-3.5 py-1 text-sm font-black text-pitch shadow-sm">{t('jr_start')}</p>
            </div>
            <div className="order-3 mt-1 flex flex-wrap gap-3">
              <a href="#register" className="inline-block rounded-full bg-ink-950 px-7 py-3.5 font-display text-lg font-black text-white hover:bg-pitch md:px-6 md:py-3 md:text-base" data-juniors-cta>{t('jr_cta1')} <span aria-hidden className="inline-block rtl:-scale-x-100">→</span></a>
              <a href="#trials" className="inline-block rounded-full border-[3px] border-ink-950 bg-white px-6 py-3 font-display text-lg font-extrabold hover:bg-[#e0f4db] md:px-5 md:py-2.5 md:text-base">{t('jr_cta2')}</a>
            </div>
          </div>
          <div className="contents md:flex md:flex-col md:justify-between md:gap-4">
            <p className="order-2 text-lg font-semibold md:max-w-md md:text-xl md:font-bold" data-juniors-lead>{t('jr_lead')}</p>
            <KidsPlaying className="order-4 mx-auto mt-2 block h-auto w-full max-w-[640px] md:mt-0 md:max-w-[560px]" />
          </div>
        </div>
      </section>

      <JuniorTabs at="juniors" />

      <Section id="facts">
        <div className="flex flex-wrap items-center justify-between gap-2"><H2>{t('jr_factsH')}</H2><Tag>{t('jr_plan')}</Tag></div>
        <p className="mt-2 text-muted">{t('jr_gl_tap')}</p>
        <JuniorGlance labels={lively} ages={ages} days={days} />
      </Section>

      <Section id="why">
        <H2>{t('jr_whyH')}</H2>
        <p className="mt-2 max-w-3xl text-muted">{t('jr_whyLead')}</p>
        <JuniorWhy cheer={t('jr_cheer')} facts={([['2020', 'cake'], ['100+', 'team'], ['40+', 'globe'], ['4', 'talk']] as const).map(([value, art], i) => ({ value, text: t(`jr_s${i + 1}` as never), icon: <LivelyPicture name={art} /> }))} />
      </Section>

      <Section id="girls-and-boys">
        <H2>{t('jr_gbH')}</H2>
        <p className="mt-2 max-w-3xl text-muted">{t('jr_gbLead')}</p>
        <JuniorTogether pass={t('jr_st_pass')} points={(['womancoach', 'friends', 'goal', 'girls'] as const).map((art, i) => ({ title: t(`jr_gb${i + 1}` as never), text: t(`jr_gb${i + 1}_v` as never), icon: <LivelyPicture name={art} /> }))} />
      </Section>

      <Section id="safety">
        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <H2>{t('jr_safeH')}</H2>
            <p className="mt-2 text-muted">{t('jr_safeLead')}</p>
            <Check items={n('jr_safe', 5)} />
            <p className="mt-4 text-sm"><a href="https://www.etoleyksin.fi" target="_blank" rel="noopener" className="font-semibold text-pitch underline underline-offset-2">{t('jr_safeLink')}</a></p>
          </div>
          <div id="trials" className="scroll-mt-28">
            <H2>{t('jr_stepsH')}</H2>
            <p className="mt-2 text-muted">{t('jr_st_lead')}</p>
            <JuniorSteps labels={lively} />
          </div>
        </div>
      </Section>

      <Section id="register">
        <div className="grid gap-6 rounded-card border-2 border-accent bg-raised p-5 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:p-8" data-juniors-register>
          <div className="grid content-start gap-3">
            <span className="w-fit rounded-full bg-gold px-3 py-1 text-xs font-bold text-black">{t('jr_regTag')}</span>
            <H2>{t('jr_regH')}</H2>
            <p className="text-muted">{t('jr_regLead')}</p>
            <Check items={[t('jr_reg1'), t('jr_reg2'), t('jr_reg3')]} />
          </div>
          <JuniorInterestForm labels={labels} locale={locale} privacyHref="/privacy" />
        </div>
      </Section>

      <ParentsCard />
    </>
  );
}
