import type { ReactNode } from 'react';
import { getTranslations } from 'next-intl/server';
import { GIRLS_WAYS, HELP_PARAM } from '@/lib/juniorHelp';
import { JUNIOR_KEYS, pick } from '@/lib/labels';
import { GirlsPlaying, GroupShirts, LivelyPart, TeamHello } from './JuniorGirlsPlay';
import { JuniorTabs, PreviewBanner } from './JuniorPages';
import { PitchBackdrop } from './JuniorsArt';
import { JuniorSteps } from './JuniorSteps';
import { LivelyPicture } from './LivelyPictures';
import { SourceLink } from './SourceLink';

/** Girls in lower secondary school active in a sports club, 2024: LIITU trend report 2016–2024, page 143. */
const REPORT = 'https://www.liikuntaneuvosto.fi/wp-content/uploads/2026/12/LIITU-trendiraportti-2016%E2%80%932024.pdf#page=143';
/** One season, April to December 2027, in euros; the amounts in the texts (jr_gi_p1, jr_gi_p2) are the same. */
const FAMILY = 45, SEASON = 325, GIRLS = 12;

/** Keeps an age range like 6–9 on one line. */
const range = (text: string) => text.replace(/(\d)–(\d)-?/g, (m, a, b) => `${a}–\u2060${b}${m.endsWith('-') ? '\u2011' : ''}`);
const PARTNER = `/contact?${HELP_PARAM}=${GIRLS_WAYS.partner}`, WOMEN = `/contact?${HELP_PARAM}=${GIRLS_WAYS.women}`;
const BUTTON = 'inline-flex min-h-12 items-center rounded-full px-6 py-2.5 font-display font-black';
const DARK = `${BUTTON} bg-ink-950 text-white hover:bg-pitch`, WHITE = `${BUTTON} border-2 border-ink-950 bg-white text-ink-950 hover:bg-[#e0f4db]`;
const BIG = 'font-display text-4xl font-black leading-[1.05] tracking-tight rtl:leading-snug md:text-5xl';
const TITLE = 'font-display text-2xl font-black leading-tight';

/** A coloured part from edge to edge that begins as a hill. */
const Hill = ({ id, color, children }: { id: string; color: 'text-gold' | 'text-accent'; children: ReactNode }) => (
  <section id={id} className="mt-10 scroll-mt-28">
    <svg aria-hidden="true" viewBox="0 0 1200 80" preserveAspectRatio="none" className={`-mb-px block h-8 w-full md:h-16 ${color}`}><path d="M0 80Q600 -78 1200 80z" fill="currentColor" /></svg>
    <div className={color === 'text-gold' ? 'bg-gold' : 'bg-accent'}><div className="mx-auto max-w-6xl px-4 pb-14 pt-6 text-ink-950">{children}</div></div>
  </section>
);

/**
 * "Girls in the game" (release 0.173.0): the side page of the juniors for partners, for women who invite, support and
 * coach, and for families. Since 0.175.0 in the look of the juniors page, with figures and icons that move
 * (JuniorGirlsPlay); since 0.176.0 "One team" and no boxes: the texts stand on the page and on hills in the club's colours. The partner and the women come to the contact page with their message started (lib/juniorHelp); a
 * girl is signed up on the juniors page.
 */
export async function JuniorGirls({ locale, preview = false }: { locale: string; preview?: boolean }) {
  const t = await getTranslations('site');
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

      {/* one team (release 0.176.0): the invitation goes above all to girls with an immigrant background; every girl is welcome */}
      <section id="team" className="overflow-hidden pt-8 text-ink-950 md:pt-12">
        <div className="mx-auto grid max-w-6xl gap-4 px-4 md:grid-cols-[1.25fr_1fr] md:items-end md:gap-12">
          <h2 className="text-balance font-display text-[3.25rem] font-black leading-[1.02] tracking-tight text-pitch rtl:leading-tight md:text-7xl lg:text-[5.4rem]">{t('jr_gi_allH')}</h2>
          <p className="text-lg md:pb-2 md:text-xl">{range(t('jr_gi_all'))}</p>
        </div>
        <div className="relative mt-14 md:mt-10">
          <svg aria-hidden="true" viewBox="0 0 1200 200" preserveAspectRatio="none" className="absolute bottom-0 block h-20 w-full text-accent sm:h-32 md:h-48"><path d="M0 90Q600 -50 1200 90V200H0z" fill="currentColor" /></svg>
          <div className="relative mx-auto max-w-[940px] px-2 pb-5 md:pb-10"><TeamHello /></div>
        </div>
        <div className="-mt-px bg-accent"><div className="mx-auto grid max-w-6xl gap-12 px-4 pb-14 pt-4 md:grid-cols-2 md:gap-20" data-girls-readers>
          {([['jr_gi_famH', 'jr_gi_fam', 'jr_gi_b2', '/juniors#register', DARK], ['jr_gi_supH', 'jr_gi_sup', 'jr_gi_b1', PARTNER, WHITE]] as const).map(([h, text, button, href, style]) => (
            <div key={h} className="flex flex-col items-start">
              <h3 className={BIG}>{t(h)}</h3>
              <p className="mb-6 mt-3 text-lg">{t(text)}</p>
              <SourceLink href={href} className={`${style} mt-auto`}>{t(button)}</SourceLink>
            </div>
          ))}
        </div></div>
      </section>
      <p className="mx-auto max-w-6xl px-4 pt-7 text-muted"><span className="block max-w-3xl">{range(t('jr_gi_fact'))} <a href={REPORT} target="_blank" rel="noopener" className="font-semibold text-pitch underline underline-offset-2">{t('jr_gi_src')}</a></span></p>

      <section id="women" className="mx-auto max-w-6xl scroll-mt-28 px-4 pt-16 text-ink-950">
        <h2 className={`${BIG} text-pitch`}>{t('jr_gi_roH')}</h2>
        <p className="mt-3 max-w-2xl text-lg">{t('jr_gi_roLead')}</p>
        <div className="mt-8 grid gap-10 md:grid-cols-3 md:gap-12">
          {(['invite', 'support', 'womancoach'] as const).map((art, i) => (
            <LivelyPart key={art} icon={<LivelyPicture name={art} />} wide="w-44 md:w-52">
              <h3 className={TITLE}>{t(`jr_gi_r${i + 1}` as never)}</h3><p className="mt-1 text-lg">{t(`jr_gi_r${i + 1}_v` as never)}</p>
            </LivelyPart>
          ))}
        </div>
      </section>

      <section id="how" className="mx-auto max-w-6xl scroll-mt-28 px-4 pt-20">
        <h2 className={`${BIG} text-pitch`}>{t('jr_gi_stH')}</h2>
        <p className="mt-3 text-lg text-ink-950">{t('jr_st_lead')}</p>
        <JuniorSteps labels={steps} open />
      </section>

      <Hill id="price" color="text-gold">
        <div className="grid gap-x-16 gap-y-8 md:grid-cols-2 md:items-center">
          <div>
            <h2 className={BIG}>{t('jr_gi_prH')}</h2>
            <p className="mt-3 text-lg">{t('jr_gi_prLead')}</p>
            <ul className="mt-7 flex flex-wrap gap-x-12 gap-y-5">
              {([['jr_gi_p1', 'jr_gi_p1_v', 'bg-gold'], ['jr_gi_p2', 'jr_gi_p2_v', 'bg-accent']] as const).map(([k, v, color]) => (
                <li key={k} className="text-lg"><span className="flex items-center gap-2.5 font-display text-3xl font-black"><span aria-hidden className={`size-6 rounded-full border-[3px] border-ink-950 ${color}`} />{t(k)}</span>{t(v)}</li>
              ))}
            </ul>
          </div>
          <div><GroupShirts girls={GIRLS} family={FAMILY / SEASON} /><p className="mt-5 text-center font-display text-xl font-black">{t('jr_gi_group')}</p></div>
        </div>
      </Hill>

      <section id="partners" className="mx-auto grid max-w-6xl scroll-mt-28 gap-x-16 gap-y-10 px-4 pt-16 text-ink-950 md:grid-cols-[1fr_1.2fr]">
        <div>
          <h2 className={`${BIG} text-pitch`}>{t('jr_gi_paH')}</h2>
          <p className="mb-6 mt-4 text-lg">{t('jr_gi_names')}</p>
          <SourceLink href={PARTNER} className={DARK}>{t('jr_gi_cta')}</SourceLink>
        </div>
        <div className="grid gap-9">
          {(['goal', 'diploma', 'report'] as const).map((art, i) => (
            <LivelyPart key={art} icon={<LivelyPicture name={art} />} wide="w-28 shrink-0 md:w-36" className="flex items-center gap-6 md:gap-8">
              <div><h3 className={TITLE}>{t(`jr_gi_c${i + 1}` as never)}</h3><p className="mt-1 text-lg">{t(`jr_gi_c${i + 1}_v` as never)}</p></div>
            </LivelyPart>
          ))}
        </div>
      </section>

      <Hill id="join" color="text-accent">
        <h2 className={BIG}>{t('jr_gi_jH')}</h2>
        <p className="mt-3 max-w-3xl text-lg">{range(t('jr_gi_jLead'))}</p>
        <div className="mt-9 grid gap-10 md:grid-cols-2 md:gap-20">
          {([['jr_gi_f1', 'jr_gi_f1_b', '/juniors#register', DARK, 'girls'], ['jr_gi_f2', 'jr_gi_f2_b', WOMEN, WHITE, 'talk']] as const).map(([h, button, href, style, art]) => (
            <LivelyPart key={h} icon={<LivelyPicture name={art} />} wide="w-36">
              <h3 className={`${TITLE} mb-5`}>{t(h)}</h3><SourceLink href={href} className={style}>{t(button)}</SourceLink>
            </LivelyPart>
          ))}
        </div>
      </Hill>
    </div>
  );
}
