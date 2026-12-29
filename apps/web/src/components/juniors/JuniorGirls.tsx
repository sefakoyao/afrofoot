import { getTranslations } from 'next-intl/server';
import { LOCALE_LABELS, type Locale } from '@afrofoot/i18n';
import { Ball } from '@afrofoot/ui/football';
import { GIRLS_WAYS, HELP_PARAM } from '@/lib/juniorHelp';
import { Kid } from './JuniorKids';
import { PreviewBanner } from './JuniorPages';
import { LivelyPicture } from './LivelyPictures';
import { SourceLink } from './SourceLink';

/** Girls in lower secondary school active in a sports club, 2024: LIITU trend report 2016–2024, page 143. */
const ACTIVE = { finnish: 0.43, foreign: 0.31 };
const REPORT = 'https://www.liikuntaneuvosto.fi/wp-content/uploads/2026/12/LIITU-trendiraportti-2016%E2%80%932024.pdf#page=143';
/** One season, April to December 2027, in euros; the amounts in the texts (jr_gi_p1, jr_gi_p2) are the same. */
const FAMILY = 45, SEASON = 325;

const PARTNER = `/contact?${HELP_PARAM}=${GIRLS_WAYS.partner}`, WOMEN = `/contact?${HELP_PARAM}=${GIRLS_WAYS.women}`;
const WRAP = 'mx-auto max-w-6xl px-4';
const TITLE = 'font-display text-3xl font-black leading-tight text-ink-950 md:text-4xl';
const LEAD = 'mt-2 max-w-3xl text-lg text-ink-950/75';
const CARD = 'rounded-[24px] bg-white p-5 text-ink-950 sm:p-6';
const BUTTON = 'inline-flex min-h-12 items-center rounded-full px-6 py-2.5 font-display font-black';
const DARK = `${BUTTON} bg-ink-950 text-white hover:bg-pitch`, GREEN = `${BUTTON} bg-accent text-ink-950 hover:brightness-110`, WHITE = `${BUTTON} border-2 border-ink-950 bg-white text-ink-950 hover:bg-[#e0f4db]`;

/**
 * "Girls in the game" (release 0.173.0): the side page of the juniors for partners, for women who invite, support and
 * coach, and for families. The juniors page itself stays as it was, with one line that leads here. The partner and the
 * women come to the contact page with their message started (lib/juniorHelp); a girl is signed up on the juniors page.
 */
export async function JuniorGirls({ locale, preview = false }: { locale: string; preview?: boolean }) {
  const t = await getTranslations('site');
  const percent = new Intl.NumberFormat(LOCALE_LABELS[locale as Locale]?.intl ?? 'en-GB', { style: 'percent' });
  const cards = (prefix: 'jr_gi_r' | 'jr_gi_c') => (
    <ul className="mt-6 grid gap-4 md:grid-cols-3">
      {[1, 2, 3].map((i) => <li key={i} className={`${CARD} border border-line`}><h3 className="font-display text-xl font-extrabold">{t(`${prefix}${i}` as never)}</h3><p className="mt-1">{t(`${prefix}${i}_v` as never)}</p></li>)}
    </ul>
  );
  return (
    <div data-junior-girls>
      {preview ? <PreviewBanner locale={locale} path="/juniors/girls" /> : null}

      <section className="overflow-hidden bg-gold text-ink-950">
        <div className={`${WRAP} grid gap-6 pt-10 lg:grid-cols-[1.45fr_1fr] lg:items-end lg:pt-12`}>
          <div className="grid gap-4 lg:pb-12">
            <SourceLink href="/juniors" className="w-fit rounded-full bg-accent px-3.5 py-1.5 text-sm font-black text-ink-950 hover:bg-white">{t('jr_tag')}</SourceLink>
            <h1 className="font-display text-5xl font-black leading-[1.02] tracking-tight rtl:leading-tight lg:text-6xl">{t('jr_gi_h')}</h1>
            {/* one message, two readers (release 0.174.0): the family that brings a girl, the partner that makes a place possible */}
            <div className="mt-1 grid gap-4 sm:grid-cols-2" data-girls-readers>
              {([['jr_gi_famH', 'jr_gi_fam', 'jr_gi_b2', '/juniors#register', DARK], ['jr_gi_supH', 'jr_gi_sup', 'jr_gi_b1', PARTNER, WHITE]] as const).map(([h, text, button, href, style]) => (
                <div key={h} className="flex flex-col items-start rounded-[24px] bg-white p-5">
                  <h2 className="font-display text-xl font-extrabold">{t(h)}</h2>
                  <p className="mb-4 mt-1">{t(text)}</p>
                  <SourceLink href={href} className={`${style} mt-auto`}>{t(button)}</SourceLink>
                </div>
              ))}
            </div>
          </div>
          <svg aria-hidden="true" viewBox="0 0 440 320" className="mx-auto block h-auto w-full max-w-[520px] overflow-visible">
            <ellipse cx="220" cy="340" rx="290" ry="78" fill="#3DAF2C" />
            <g transform="translate(10 14)"><Kid name="braids" /></g><g transform="translate(242 -4)"><Kid name="scarf" /></g>
            <ellipse cx="218" cy="303" rx="30" ry="6" fill="#1f7a14" opacity=".35" /><Ball x={216} y={274} r={27} />
          </svg>
        </div>
      </section>

      <section className="bg-white py-12">
        <div className={`${WRAP} grid items-center gap-8 md:grid-cols-[1.6fr_1fr]`}>
          <div>
            <h2 className={TITLE}>{t('jr_gi_whH')}</h2>
            <p className={LEAD}>{t('jr_gi_whLead')}</p>
            <dl data-girls-figures>
              {([['jr_gi_whA', ACTIVE.finnish, 'bg-accent'], ['jr_gi_whB', ACTIVE.foreign, 'bg-gold']] as const).map(([k, v, color]) => (
                <div key={k} className="mt-4">
                  <dt className="font-bold text-ink-950">{t(k)}</dt>
                  <dd className="mt-1.5 h-14 overflow-hidden rounded-full bg-[#eceae2]">
                    <span className={`flex h-full items-center justify-end rounded-full px-5 font-display text-2xl font-black text-ink-950 ${color}`} style={{ width: `${v * 100}%` }}>{percent.format(v)}</span>
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-5 font-display text-xl font-extrabold text-ink-950">{t('jr_gi_whS')}</p>
            <p className="mt-3 text-sm"><a href={REPORT} target="_blank" rel="noopener" className="font-semibold text-pitch underline underline-offset-2">{t('jr_gi_src')}</a></p>
          </div>
          <div className="mx-auto w-full max-w-[280px]"><LivelyPicture name="girls" /></div>
        </div>
      </section>

      <section className="py-12"><div className={WRAP}>
        <h2 className={TITLE}>{t('jr_gi_roH')}</h2>
        <p className={LEAD}>{t('jr_gi_roLead')}</p>
        {cards('jr_gi_r')}
      </div></section>

      <section className="bg-[#e0f4db] py-12"><div className={WRAP}>
        <h2 className={TITLE}>{t('jr_gi_stH')}</h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <li key={i} className={CARD}>
              <span aria-hidden className="grid size-11 place-items-center rounded-full bg-gold font-display text-xl font-black">{i}</span>
              <h3 className="mt-3 font-display text-xl font-extrabold">{t(`jr_gi_s${i}` as never)}</h3><p className="mt-1">{t(`jr_gi_s${i}_v` as never)}</p>
            </li>
          ))}
        </ol>
      </div></section>

      <section className="bg-white py-12"><div className={WRAP}>
        <h2 className={TITLE}>{t('jr_gi_prH')}</h2>
        <p className={LEAD}>{t('jr_gi_prLead')}</p>
        <div aria-hidden className="mt-6 flex h-16 overflow-hidden rounded-[24px] border-2 border-ink-950"><span className="bg-gold" style={{ width: `${(FAMILY / SEASON) * 100}%` }} /><span className="flex-1 bg-accent" /></div>
        <ul className="mt-4 flex flex-wrap gap-x-10 gap-y-3 text-ink-950">
          {([['jr_gi_p1', 'jr_gi_p1_v', 'bg-gold'], ['jr_gi_p2', 'jr_gi_p2_v', 'bg-accent']] as const).map(([k, v, color]) => (
            <li key={k}><span className="flex items-center gap-2.5 font-display text-2xl font-black"><span aria-hidden className={`size-5 rounded-full border-2 border-ink-950 ${color}`} />{t(k)}</span><span>{t(v)}</span></li>
          ))}
        </ul>
        <p className="mt-5 w-fit rounded-full border-2 border-ink-950 px-5 py-2 font-bold text-ink-950">{t('jr_gi_group')}</p>
      </div></section>

      <section className="py-12"><div className={WRAP}>
        <h2 className={TITLE}>{t('jr_gi_paH')}</h2>
        {cards('jr_gi_c')}
        <p className="my-5 text-lg text-ink-950/75">{t('jr_gi_names')}</p>
        <SourceLink href={PARTNER} className={GREEN}>{t('jr_gi_cta')}</SourceLink>
      </div></section>

      <section className="bg-gold py-12 text-ink-950"><div className={WRAP}>
        <h2 className={TITLE}>{t('jr_gi_jH')}</h2>
        <p className="mt-2 max-w-3xl text-lg">{t('jr_gi_jLead')}</p>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className={CARD}><h3 className="mb-4 font-display text-xl font-extrabold">{t('jr_gi_f1')}</h3><SourceLink href="/juniors#register" className={GREEN}>{t('jr_gi_f1_b')}</SourceLink></div>
          <div className={CARD}><h3 className="mb-4 font-display text-xl font-extrabold">{t('jr_gi_f2')}</h3><SourceLink href={WOMEN} className={WHITE}>{t('jr_gi_f2_b')}</SourceLink></div>
        </div>
      </div></section>
    </div>
  );
}
