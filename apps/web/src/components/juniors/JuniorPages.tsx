import { getTranslations } from 'next-intl/server';
import { Section, H2 } from '@/components/Page';
import { SourceLink } from './SourceLink';

/** The parts of the page for parents, in its order: the anchor and the heading's text. */
export const PARENT_PARTS = [['kit', 'jr_kitH'], ['team-kit', 'jr_tk_h'], ['screen-free', 'jr_sfH'], ['faq', 'jr_faqH'], ['help', 'jr_helpH']] as const;

/** The banner on top of the junior pages for admins in preview mode (migration 0080). */
export async function PreviewBanner({ locale, path }: { locale: string; path: string }) {
  const t = await getTranslations('site');
  const exitTo = locale === 'en' ? path : `/${locale}${path}`;
  return (
    <div className="sticky top-0 z-50 bg-gold text-black" role="note" data-preview-banner>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm font-semibold">
        <span>{t('jr_pv')}</span>
        <a href={`/api/preview/exit?to=${encodeURIComponent(exitTo)}`} className="rounded-full border-2 border-black px-3 py-0.5 font-bold hover:bg-black/10" data-preview-exit>{t('jr_pvExit')}</a>
      </div>
    </div>
  );
}

/** The two junior pages (release 0.145.0): "The juniors" and "Info for parents", under the hero of both; also on the girls' page, where neither is the current one. */
export async function JuniorTabs({ at }: { at: 'juniors' | 'parents' | 'girls' }) {
  const t = await getTranslations('site');
  return (
    <nav aria-label={t('jr_tag')} className="mx-auto max-w-6xl px-4 pt-6" data-junior-tabs>
      <div className="flex w-full gap-1.5 rounded-full border-[3px] border-[#dfe5da] bg-white p-1.5 sm:w-fit">
        {([['juniors', '/juniors', t('au_j')], ['parents', '/juniors/parents', t('jr_pi_h')]] as const).map(([k, href, text]) => (
          <SourceLink key={k} href={href} current={at === k}
            className={`flex min-h-12 flex-1 items-center justify-center rounded-full px-5 text-center font-display font-extrabold leading-tight text-ink-950 sm:flex-none ${at === k ? 'bg-gold' : 'hover:bg-[#e0f4db]'}`}>{text}</SourceLink>
        ))}
      </div>
    </nav>
  );
}

/** Last on the juniors page: what is on the page for parents. The ids keep older links such as /juniors#faq working. */
export async function ParentsCard() {
  const t = await getTranslations('site');
  return (
    <Section id="parents">
      <div className="grid gap-4 rounded-[36px] bg-[#e0f4db] p-5 text-ink-950 sm:p-8" data-parents-card>
        <H2>{t('jr_pi_h')}</H2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {PARENT_PARTS.map(([id, key]) => (
            <li key={id} id={id} className="scroll-mt-28">
              <SourceLink href={`/juniors/parents#${id}`} className="flex min-h-14 items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 font-display text-lg font-extrabold leading-tight text-ink-950 hover:bg-gold">
                <span>{t(key)}</span><span aria-hidden className="rtl:-scale-x-100">→</span>
              </SourceLink>
            </li>
          ))}
        </ul>
        <p className="w-fit rounded-2xl bg-gold px-4 py-2 font-display font-extrabold leading-tight">{t('jr_kitFee')}</p>
      </div>
    </Section>
  );
}

/** One line at the very end of the juniors page (release 0.173.0): the way to the page about bringing girls in. */
export async function GirlsLink() {
  const t = await getTranslations('site');
  return (
    <div className="mx-auto max-w-6xl px-4 pb-8" data-girls-link>
      <SourceLink href="/juniors/girls" className="flex min-h-14 items-center justify-between gap-3 rounded-2xl bg-gold px-5 py-3 font-display text-lg font-extrabold leading-tight text-ink-950 hover:brightness-95">
        <span>{t('jr_gi_card')}</span><span aria-hidden className="rtl:-scale-x-100">→</span>
      </SourceLink>
    </div>
  );
}
