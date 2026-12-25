import { getTranslations } from 'next-intl/server';
import { CLUB_EMAIL, encodeEmail } from '@afrofoot/ui/email';
import { ProtectedEmail } from '@afrofoot/ui/protected-email';
import { Faq } from '@/components/Faq';
import { ButtonLink, H2, Section, Tag } from '@/components/Page';
import { JUNIOR_KEYS, pick } from '@/lib/labels';
import { JuniorHelp } from './JuniorHelp';
import { JuniorKit } from './JuniorKit';
import { JuniorKitViewer } from './JuniorKitViewer';
import { JuniorTabs, PARENT_PARTS, PreviewBanner } from './JuniorPages';
import { JuniorScreenFree } from './JuniorScreenFree';
import { SourceLink } from './SourceLink';

/** The Olympic Committee's digital recommendations for children's sport (April 2026), in Finnish and in English. */
const SCREEN_FREE_SOURCE = {
  fi: 'https://www.olympiakomitea.fi/ajankohtaista/uutiset/digisuositukset-lasten-urheilu-ja-liikuntaharrastuksiin-harrastukset-ovat-ruudutonta-aikaa/',
  en: 'https://www.olympiakomitea.fi/en/current/news/digital-recommendations-for-childrens-sports-and-physical-activity-leisure-time-should-be-screen-free/',
};

/**
 * /juniors/parents, "Info for parents" (release 0.145.0): the second half of the juniors page on its own page, because one
 * page was about 13 phone screens. What the child needs, phones, questions from parents and how to help.
 */
export async function JuniorParents({ locale, preview = false }: { locale: string; preview?: boolean }) {
  const t = await getTranslations('site');
  const lively = pick(t as unknown as (k: string) => string, JUNIOR_KEYS);
  return (
    <>
      {preview ? <PreviewBanner locale={locale} path="/juniors/parents" /> : null}

      <section className="bg-gold text-ink-950" data-parents-hero>
        <div className="mx-auto grid max-w-6xl gap-4 px-4 pb-10 pt-12 md:pt-16">
          <span className="w-fit rounded-full bg-accent px-3.5 py-1.5 text-sm font-black text-ink-950">{t('jr_tag')}</span>
          <h1 className="font-display text-4xl font-black leading-[1.05] tracking-tight md:text-6xl">{t('jr_pi_h')}</h1>
          <p className="max-w-2xl text-lg font-semibold">{t('jr_pi_lead')}</p>
          <ul className="mt-1 flex flex-wrap gap-2.5" data-parents-jump>
            {PARENT_PARTS.map(([id, key]) => (
              <li key={id}><a href={`#${id}`} className="inline-flex min-h-12 items-center rounded-full border-[3px] border-ink-950 bg-white px-4 font-display font-extrabold leading-tight hover:bg-[#e0f4db]">{t(key)}</a></li>
            ))}
          </ul>
        </div>
        <div aria-hidden className="h-4 bg-accent" />
      </section>

      <JuniorTabs at="parents" />

      <Section id="kit">
        <div className="flex flex-wrap items-center justify-between gap-2"><H2>{t('jr_kitH')}</H2><Tag>{t('jr_plan')}</Tag></div>
        <p className="mt-2 max-w-3xl text-muted">{t('jr_kitLead')}</p>
        <p className="mt-3 w-fit rounded-2xl bg-gold px-4 py-2 font-display text-lg font-extrabold leading-tight text-ink-950" data-kit-fee>{t('jr_kitFee')}</p>
        <JuniorKit labels={lively} />
      </Section>

      <Section id="team-kit">
        <H2>{t('jr_tk_h')}</H2>
        <p className="mt-2 max-w-3xl text-muted">{t('jr_tk_lead')}</p>
        <JuniorKitViewer labels={lively} />
      </Section>

      <Section id="screen-free">
        <H2>{t('jr_sfH')}</H2>
        <p className="mt-2 max-w-3xl text-muted">{t('jr_sfLead')}</p>
        <JuniorScreenFree labels={lively} />
        <p className="mt-4 text-sm"><a href={locale === 'fi' ? SCREEN_FREE_SOURCE.fi : SCREEN_FREE_SOURCE.en} target="_blank" rel="noopener" className="font-semibold text-pitch underline underline-offset-2" data-screen-free-source>{t('jr_sfLink')} ↗</a></p>
      </Section>

      <Section id="faq">
        <H2>{t('jr_faqH')}</H2>
        <div className="mt-4"><Faq items={[1, 2, 3, 4, 5, 6, 7, 8].map((i) => ({ q: t(`jr_q${i}` as never), a: t(`jr_a${i}` as never) }))} /></div>
      </Section>

      <Section id="help">
        <H2>{t('jr_helpH')}</H2>
        <p className="mt-2 max-w-3xl text-muted">{t('jr_helpLead')}</p>
        <JuniorHelp labels={lively} />
        <p className="mt-4 text-sm text-muted">{t('jr_contact')} <ProtectedEmail code={encodeEmail(CLUB_EMAIL)} fallback={t('mail_js')} className="font-semibold text-pitch underline underline-offset-2" /></p>
      </Section>

      <Section id="join">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[36px] bg-[#e0f4db] p-5 text-ink-950 sm:p-8" data-parents-next>
          <div><H2>{t('jr_regH')}</H2><p className="mt-2 max-w-2xl">{t('jr_regLead')}</p></div>
          <div className="flex flex-wrap gap-3">
            <SourceLink href="/juniors#register" className="inline-block rounded-full bg-accent px-6 py-2.5 font-display font-bold text-on-accent hover:brightness-110">{t('jr_cta1')} <span aria-hidden className="inline-block rtl:-scale-x-100">→</span></SourceLink>
            <ButtonLink href="/contact" ghost>{t('jr_ask')}</ButtonLink>
          </div>
        </div>
      </Section>
    </>
  );
}
