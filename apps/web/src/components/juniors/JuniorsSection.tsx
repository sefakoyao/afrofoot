import { getTranslations } from 'next-intl/server';
import { CLUB_EMAIL, encodeEmail } from '@afrofoot/ui/email';
import { ProtectedEmail } from '@afrofoot/ui/protected-email';
import { Faq } from '@/components/Faq';
import { ButtonLink, Card, Check, H2, Section, Tag } from '@/components/Page';
import { JuniorInterestForm } from '@/components/forms/Forms';
import { FORM_KEYS, pick } from '@/lib/labels';
import { KidsPlaying, PitchBackdrop } from './JuniorsArt';

/**
 * Afro Foot Club Juniors (Myllypuro, girls and boys aged 6–9, from April 2027), from the club's project plan. Public since
 * release 0.119.0, with the "Register your interest" form (migration 0107); in preview mode (migration 0080) it carries
 * the preview banner. The plan's internal parts (budget, paid roles, risks, targets) are not on the website.
 */
export async function JuniorsSection({ locale, preview = false }: { locale: string; preview?: boolean }) {
  const t = await getTranslations('site');
  const labels = pick(t as unknown as (k: string) => string, FORM_KEYS);
  const n = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => t(`${prefix}${i + 1}` as never));
  // the facts as bright cards: yellow, green, pale green, black, white (club colours; yellow only with black text)
  const facts = [['age', 'bg-gold text-ink-950'], ['where', 'bg-accent text-ink-950'], ['when', 'bg-[#e9f7e6] text-ink-950'], ['fee', 'bg-ink-950 text-white'], ['lang', 'border-[3px] border-ink-950 bg-white text-ink-950']] as const;
  const steps = [1, 2, 3, 4];
  const partners = [['coach', '€4,200'], ['kit', '€600–1,000'], ['equip', '€800–1,200']] as const;
  const exitTo = locale === 'en' ? '/juniors' : `/${locale}/juniors`;
  return (
    <>
      {preview ? <div className="sticky top-0 z-50 bg-gold text-black" role="note" data-preview-banner>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm font-semibold">
          <span>{t('jr_pv')}</span>
          <a href={`/api/preview/exit?to=${encodeURIComponent(exitTo)}`} className="rounded-full border-2 border-black px-3 py-0.5 font-bold hover:bg-black/10" data-preview-exit>{t('jr_pvExit')}</a>
        </div>
      </div> : null}

      {/* "Sunny pitch" (release 0.121.1): a bright pitch with girls and boys playing, for children as much as parents */}
      <section className="relative isolate overflow-hidden bg-[#e9f7e6] text-ink-950" data-juniors-hero>
        <PitchBackdrop />
        <div className="relative mx-auto grid max-w-6xl gap-6 px-4 pb-0 pt-12 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] md:items-end md:pt-16">
          <div className="grid content-start gap-4 pb-6 md:pb-24">
            <span className="w-fit rounded-full bg-gold px-3.5 py-1.5 text-sm font-black text-ink-950">{t('jr_tag')}</span>
            <h1 className="font-display text-5xl font-black leading-[1.02] tracking-tight md:text-7xl">{t('jr_kidH')}</h1>
            <p className="font-display text-xl font-extrabold md:text-2xl">{t('jr_h')}</p>
            <p className="w-fit rounded-full bg-white px-3.5 py-1 text-sm font-black text-pitch shadow-sm">{t('jr_start')}</p>
            <p className="max-w-xl text-lg font-semibold">{t('jr_lead')}</p>
            <div className="mt-1 flex flex-wrap gap-3">
              <a href="#register" className="inline-block rounded-full bg-ink-950 px-7 py-3.5 font-display text-lg font-black text-white hover:bg-pitch" data-juniors-cta>{t('jr_cta1')} <span aria-hidden className="inline-block rtl:-scale-x-100">→</span></a>
              <a href="#trials" className="inline-block rounded-full border-[3px] border-ink-950 bg-white px-6 py-3 font-display text-lg font-extrabold hover:bg-gold">{t('jr_cta2')}</a>
            </div>
          </div>
          <KidsPlaying className="mx-auto block h-auto w-full max-w-[640px] self-end" />
        </div>
      </section>

      <Section id="facts">
        <div className="flex flex-wrap items-center justify-between gap-2"><H2>{t('jr_factsH')}</H2><Tag>{t('jr_plan')}</Tag></div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-5" data-juniors-facts>
          {facts.map(([k, cls], i) => (
            <div key={k} className={`grid content-start gap-2 rounded-[28px] p-6 ${cls}`} data-fact={k}>
              {i === 0 ? <span className="font-display text-5xl font-black leading-none">6–9</span> : null}
              <b className="font-display text-xl font-black leading-tight">{t(`jr_f_${k}` as never)}</b>
              <span className="text-[15px] leading-relaxed opacity-90">{t(`jr_f_${k}_v` as never)}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section id="why">
        <div className="grid gap-6 rounded-card bg-ink-950 p-6 text-white md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] md:p-8">
          <div>
            <h2 className="font-display text-3xl font-extrabold text-accent">{t('jr_whyH')}</h2>
            <p className="mt-3 text-white/80">{t('jr_whyLead')}</p>
          </div>
          <dl className="grid grid-cols-2 gap-4">
            {[['2020', 'jr_s1'], ['100+', 'jr_s2'], ['40+', 'jr_s3'], ['4', 'jr_s4']].map(([v, k]) => (
              <div key={k} className="rounded-card bg-white/5 p-4"><dt className="sr-only">{t(k as never)}</dt><dd><span className="block font-display text-4xl font-black text-gold">{v}</span><span className="text-sm text-white/80">{t(k as never)}</span></dd></div>
            ))}
          </dl>
        </div>
      </Section>

      <Section id="girls-and-boys">
        <H2>{t('jr_gbH')}</H2>
        <p className="mt-2 max-w-3xl text-muted">{t('jr_gbLead')}</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => <Card key={i}><b className="font-display">{t(`jr_gb${i}` as never)}</b><p className="mt-1 text-sm text-muted">{t(`jr_gb${i}_v` as never)}</p></Card>)}
        </div>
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
            <ol className="mt-4 grid gap-3 rounded-[32px] bg-[#e9f7e6] p-4 sm:p-5" data-juniors-steps>
              {steps.map((i) => (
                <li key={i} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 rounded-[24px] bg-white p-4 text-ink-950 shadow-sm">
                  <span className={`grid size-12 place-items-center rounded-full font-display text-xl font-black text-ink-950 ${i < 3 ? 'bg-gold' : 'bg-accent'}`}>{i}</span>
                  <span><b className="block">{t(`jr_step${i}` as never)}</b><span className="text-sm text-muted">{t(`jr_step${i}_v` as never)}</span></span>
                </li>
              ))}
            </ol>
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

      <Section id="help">
        <H2>{t('jr_helpH')}</H2>
        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <Card className="grid content-start gap-2 bg-accent/10">
            <b className="font-display text-lg">{t('jr_vol')}</b>
            <p className="text-sm text-muted">{t('jr_vol_v')}</p>
          </Card>
          <div className="grid gap-4 sm:grid-cols-3" data-juniors-partners>
            {partners.map(([k, price]) => (
              <Card key={k} className="grid content-start gap-1">
                <span className="font-display text-2xl font-black text-pitch">{price}</span>
                <b className="font-display">{t(`jr_p_${k}` as never)}</b>
                <span className="text-sm text-muted">{t(`jr_p_${k}_v` as never)}</span>
              </Card>
            ))}
          </div>
        </div>
        <p className="mt-4 rounded-card bg-surface p-4 text-sm"><b>{t('jr_pGetH')}</b> {t('jr_pGet')}</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <ButtonLink href="/sponsors">{t('jr_pCta')}</ButtonLink>
          <span className="text-sm text-muted">{t('jr_contact')} <ProtectedEmail code={encodeEmail(CLUB_EMAIL)} fallback={t('mail_js')} className="font-semibold text-pitch underline underline-offset-2" /></span>
        </div>
      </Section>

      <Section id="faq">
        <H2>{t('jr_faqH')}</H2>
        <div className="mt-4"><Faq items={[1, 2, 3, 4, 5, 6].map((i) => ({ q: t(`jr_q${i}` as never), a: t(`jr_a${i}` as never) }))} /></div>
        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink href="#register">{t('jr_cta1')} <span aria-hidden className="inline-block rtl:-scale-x-100">→</span></ButtonLink>
          <ButtonLink href="/contact" ghost>{t('jr_ask')}</ButtonLink>
        </div>
      </Section>
    </>
  );
}
