import { getTranslations } from 'next-intl/server';
import { LOCALE_LABELS, type Locale } from '@afrofoot/i18n';
import { H2, Section } from '@/components/Page';
import { GIRLS_WAYS, HELP_PARAM } from '@/lib/juniorHelp';
import { JUNIOR_KEYS, pick } from '@/lib/labels';
import { GirlsPlaying, GroupShirts, InviteScene, LivelyCard, RollingBars } from './JuniorGirlsPlay';
import { JuniorTabs, PreviewBanner } from './JuniorPages';
import { PitchBackdrop } from './JuniorsArt';
import { JuniorSteps } from './JuniorSteps';
import { LivelyPicture } from './LivelyPictures';
import { SourceLink } from './SourceLink';

/** Girls in lower secondary school active in a sports club, 2024: LIITU trend report 2016–2024, page 143. */
const ACTIVE = { finnish: 0.43, foreign: 0.31 };
const REPORT = 'https://www.liikuntaneuvosto.fi/wp-content/uploads/2026/12/LIITU-trendiraportti-2016%E2%80%932024.pdf#page=143';
/** One season, April to December 2027, in euros; the amounts in the texts (jr_gi_p1, jr_gi_p2) are the same. */
const FAMILY = 45, SEASON = 325, GIRLS = 12;

const PARTNER = `/contact?${HELP_PARAM}=${GIRLS_WAYS.partner}`, WOMEN = `/contact?${HELP_PARAM}=${GIRLS_WAYS.women}`;
const BUTTON = 'inline-flex min-h-12 items-center rounded-full px-6 py-2.5 font-display font-black';
const DARK = `${BUTTON} bg-ink-950 text-white hover:bg-pitch`, GREEN = `${BUTTON} bg-accent text-ink-950 hover:brightness-110`, WHITE = `${BUTTON} border-2 border-ink-950 bg-white text-ink-950 hover:bg-[#e0f4db]`;
const SOFT = 'rounded-[36px] bg-white p-5 text-ink-950 shadow-[0_6px_0_#d3dccd] sm:p-7';
const CARD = 'mt-4 overflow-hidden rounded-[36px] bg-white text-ink-950 shadow-[0_6px_0_#d3dccd] md:grid'; // as in JuniorTogether: a client file's constants can't be read here
const TITLE = 'font-display text-xl font-extrabold leading-tight';

/**
 * "Girls in the game" (release 0.173.0): the side page of the juniors for partners, for women who invite, support and
 * coach, and for families. Since 0.175.0 in the look of the juniors page, with figures and icons that move
 * (JuniorGirlsPlay). The partner and the women come to the contact page with their message started (lib/juniorHelp); a
 * girl is signed up on the juniors page.
 */
export async function JuniorGirls({ locale, preview = false }: { locale: string; preview?: boolean }) {
  const t = await getTranslations('site');
  const percent = new Intl.NumberFormat(LOCALE_LABELS[locale as Locale]?.intl ?? 'en-GB', { style: 'percent' });
  const steps = pick(t as unknown as (k: string) => string, JUNIOR_KEYS);
  for (const i of [1, 2, 3, 4]) {
    steps[`jr_step${i}`] = steps[`jr_step${i}_s`] = t(`jr_gi_s${i}` as never);
    steps[`jr_step${i}_v`] = t(`jr_gi_s${i}_v` as never);
  }
  return (
    <div data-junior-girls>
      {preview ? <PreviewBanner locale={locale} path="/juniors/girls" /> : null}

      <section className="relative isolate overflow-hidden bg-gold text-ink-950" data-girls-hero>
        <PitchBackdrop />
        <div className="relative mx-auto grid max-w-6xl gap-4 px-4 pt-12 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:gap-x-10 md:pt-10">
          <div className="grid content-start gap-4 md:pb-10">
            <span className="w-fit rounded-full bg-accent px-3.5 py-1.5 text-sm font-black text-ink-950">{t('jr_gi_tag')}</span>
            <h1 className="font-display text-5xl font-black leading-[1.02] tracking-tight rtl:leading-tight lg:text-6xl">{t('jr_gi_h')}</h1>
            <p className="w-fit rounded-full bg-white px-3.5 py-1 text-sm font-black text-pitch shadow-sm">{t('jr_start')}</p>
            <div className="mt-1 flex flex-wrap gap-3">
              <SourceLink href="/juniors#register" className={DARK}>{t('jr_gi_b2')}</SourceLink>
              <SourceLink href={PARTNER} className={WHITE}>{t('jr_gi_b1')}</SourceLink>
            </div>
          </div>
          <div className="md:flex md:flex-col md:justify-end"><GirlsPlaying className="mx-auto mt-2 w-full max-w-[560px] md:mt-0" /></div>
        </div>
      </section>

      <JuniorTabs at="girls" />

      {/* one message, two readers (release 0.174.0): the family that brings a girl, the partner that makes a place possible */}
      <Section id="places">
        <div className="grid gap-5 md:grid-cols-2" data-girls-readers>
          {([['jr_gi_famH', 'jr_gi_fam', 'jr_gi_b2', '/juniors#register', GREEN, 'girls'], ['jr_gi_supH', 'jr_gi_sup', 'jr_gi_b1', PARTNER, WHITE, 'friends']] as const).map(([h, text, button, href, style, art]) => (
            <LivelyCard key={h} icon={<LivelyPicture name={art} />} wide="w-36" className={SOFT}>
              <H2>{t(h)}</H2>
              <p className="mb-5 mt-2 text-lg">{t(text)}</p>
              <SourceLink href={href} className={`${style} mt-auto`}>{t(button)}</SourceLink>
            </LivelyCard>
          ))}
        </div>
      </Section>

      <Section id="why">
        <H2>{t('jr_gi_whH')}</H2>
        <div className={`${CARD} md:grid-cols-[1.15fr_1fr]`}>
          <div className="p-5 sm:p-7">
            <p className="text-muted">{t('jr_gi_whLead')}</p>
            <RollingBars bars={[
              { label: t('jr_gi_whA'), share: ACTIVE.finnish, value: percent.format(ACTIVE.finnish), gold: false },
              { label: t('jr_gi_whB'), share: ACTIVE.foreign, value: percent.format(ACTIVE.foreign), gold: true },
            ]} />
            <p className="mt-5 font-display text-xl font-extrabold">{t('jr_gi_whS')}</p>
            <p className="mt-3 text-sm"><a href={REPORT} target="_blank" rel="noopener" className="font-semibold text-pitch underline underline-offset-2">{t('jr_gi_src')}</a></p>
          </div>
          <InviteScene invite={t('jr_gi_inv')} />
        </div>
      </Section>

      <Section id="women">
        <H2>{t('jr_gi_roH')}</H2>
        <p className="mt-2 max-w-3xl text-muted">{t('jr_gi_roLead')}</p>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {(['invite', 'support', 'womancoach'] as const).map((art, i) => (
            <LivelyCard key={art} icon={<LivelyPicture name={art} />} wide="w-32" className={`rounded-[28px] p-5 text-ink-950 ${i === 1 ? 'bg-gold' : 'bg-[#dff3da]'}`}>
              <h3 className={TITLE}>{t(`jr_gi_r${i + 1}` as never)}</h3><p className="mt-1">{t(`jr_gi_r${i + 1}_v` as never)}</p>
            </LivelyCard>
          ))}
        </div>
      </Section>

      <Section id="how">
        <div className="grid gap-x-6 gap-y-10 md:grid-cols-2">
          <div>
            <H2>{t('jr_gi_stH')}</H2>
            <p className="mt-2 text-muted">{t('jr_st_lead')}</p>
            <JuniorSteps labels={steps} />
          </div>
          <div id="price" className="flex scroll-mt-28 flex-col">
            <H2>{t('jr_gi_prH')}</H2>
            <p className="mt-2 text-muted">{t('jr_gi_prLead')}</p>
            <div className={`${SOFT} mt-4 grid flex-1 content-center gap-5`}>
              <GroupShirts girls={GIRLS} family={FAMILY / SEASON} />
              <p className="w-fit rounded-full bg-gold px-5 py-2 font-display font-extrabold">{t('jr_gi_group')}</p>
              <ul className="flex flex-wrap gap-x-10 gap-y-3">
                {([['jr_gi_p1', 'jr_gi_p1_v', 'bg-gold'], ['jr_gi_p2', 'jr_gi_p2_v', 'bg-accent']] as const).map(([k, v, color]) => (
                  <li key={k}><span className="flex items-center gap-2.5 font-display text-2xl font-black"><span aria-hidden className={`size-5 rounded-full border-2 border-ink-950 ${color}`} />{t(k)}</span><span>{t(v)}</span></li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </Section>

      <Section id="partners">
        <div className="rounded-[36px] bg-[#e0f4db] p-5 text-ink-950 sm:p-8">
          <H2>{t('jr_gi_paH')}</H2>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {(['goal', 'diploma', 'report'] as const).map((art, i) => (
              <LivelyCard key={art} icon={<LivelyPicture name={art} />} className="rounded-[24px] bg-white p-5">
                <h3 className={TITLE}>{t(`jr_gi_c${i + 1}` as never)}</h3><p className="mt-1">{t(`jr_gi_c${i + 1}_v` as never)}</p>
              </LivelyCard>
            ))}
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
            <p className="font-semibold">{t('jr_gi_names')}</p>
            <SourceLink href={PARTNER} className={GREEN}>{t('jr_gi_cta')}</SourceLink>
          </div>
        </div>
      </Section>

      <Section id="join">
        <div className="rounded-[36px] bg-gold p-5 text-ink-950 sm:p-8">
          <h2 className="font-display text-3xl font-extrabold">{t('jr_gi_jH')}</h2>
          <p className="mt-2 max-w-3xl text-lg">{t('jr_gi_jLead').replace(/(\d)–(\d)/g, '$1–\u2060$2')}</p>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {([['jr_gi_f1', 'jr_gi_f1_b', '/juniors#register', GREEN, 'team'], ['jr_gi_f2', 'jr_gi_f2_b', WOMEN, WHITE, 'talk']] as const).map(([h, button, href, style, art]) => (
              <LivelyCard key={h} icon={<LivelyPicture name={art} />} className="rounded-[24px] bg-white p-5">
                <h3 className={`${TITLE} mb-4`}>{t(h)}</h3><SourceLink href={href} className={`${style} mt-auto`}>{t(button)}</SourceLink>
              </LivelyCard>
            ))}
          </div>
        </div>
      </Section>
    </div>
  );
}
