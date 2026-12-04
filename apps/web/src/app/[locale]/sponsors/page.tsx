import type { Metadata } from 'next';
import { staticPageMeta } from '@/lib/seo';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { LOCALE_LABELS, type Locale } from '@afrofoot/i18n';
import { SponsorForm } from '@/components/forms/Forms';
import { Card, Check, H2, Hero, Section, Tag } from '@/components/Page';
import { FORM_KEYS, pick } from '@/lib/labels';
import Image from 'next/image';
import { getSponsors, mainSponsor, sponsorText } from '@/lib/sponsors';
import { SponsorLogo } from '@/components/SponsorLogo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return staticPageMeta((await params).locale, '/sponsors', 'n_sp', 'seo_sp');
}

const PACKAGES = [
  ['pk1', 'pk1s', ['pk1a', 'pk1b', 'pk1c', 'pk1d']], ['pk2', 'pk2s', ['pk2a', 'pk2b', 'pk2c']], ['pk3', 'pk3s', ['pk3a', 'pk3b']], ['pk4', 'pk4s', ['pk4a']],
] as const;

// Rebuilt at most once a minute, so sponsor changes in the app show without a deploy.
export const revalidate = 60;

export default async function SponsorsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('site');
  const sponsors = await getSponsors();
  const main = mainSponsor(sponsors);
  const others = sponsors.filter((s) => s.id !== main?.id);
  return (
    <>
      <Hero title={t('n_sp')} lead={t('sp_lead')} />
      <Section>
        <H2>{t('sp_cur')}</H2>
        {main ? (
          <Card className="mt-4 grid items-center gap-6 md:grid-cols-[auto_minmax(0,1fr)]" data-sponsor-main>
            <div className="flex min-h-28 items-center justify-center rounded-control border border-line bg-white px-6 md:min-w-72">
              <SponsorLogo s={main} className="h-16 w-auto max-w-64" label={t('sp_visit_name', { name: main.name })} />
            </div>
            <div className="grid justify-items-start gap-2">
              <span className="rounded-full bg-gold px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-ink-950">{t('sp_main_y', { year: main.year })}</span>
              <h3 className="font-display text-2xl font-extrabold"><bdi>{main.name}</bdi></h3>
              {sponsorText(main, locale) ? <p className="max-w-2xl text-muted" dir="auto">{sponsorText(main, locale)}</p> : null}
              {main.website_url ? (
                <a href={main.website_url} target="_blank" rel="noopener sponsored" className="mt-1 inline-block rounded-full bg-accent px-6 py-2.5 font-display font-bold text-on-accent hover:brightness-110" data-sponsor-visit>{t('sp_visit')} ↗</a>
              ) : null}
            </div>
          </Card>
        ) : null}
        <figure className="mt-4 overflow-hidden rounded-card border border-line">
          <Image src="/images/montel-deal.jpg" alt={t('montel_deal_alt')} width={1179} height={872} className="max-h-[28rem] w-full object-cover object-top" />
          <figcaption className="bg-raised p-3 font-semibold">{t('n1')}</figcaption>
        </figure>
        {others.length ? (
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {others.map((s) => (
              <Card key={s.id} data-sponsor-card={s.name}><Tag solid>{t(s.tier === 'main' ? 'sp_main' : 'sp_part')}{s.tier === 'main' && s.main_year ? ` ${s.main_year}` : ''}</Tag>
                <div className="mt-3 flex min-h-16 items-center rounded-control bg-white p-3"><SponsorLogo s={s} /></div>
                {sponsorText(s, locale) ? <p className="mt-2 text-muted" dir="auto">{sponsorText(s, locale)}</p> : null}
                {s.website_url ? <a href={s.website_url} target="_blank" rel="noopener sponsored" className="mt-2 inline-block text-sm font-semibold text-pitch underline">{t('sp_visit')} ↗</a> : null}</Card>
            ))}
          </div>
        ) : null}
      </Section>
      <Section id="howto">
        <H2>{t('sp_how')}</H2>
        <p className="mt-2 text-muted">{t('sp_how_lead')}</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {PACKAGES.map(([name, sub, items], i) => (
            <Card key={name} className={i === 0 ? 'border-accent' : ''}>
              <h3 className="font-display text-xl font-extrabold">{t(name)}</h3><p className="text-muted">{t(sub)}</p>
              <Check items={items.map((k) => t(k))} /><div className="mt-3"><Tag>{t('pk_price')}</Tag></div>
            </Card>
          ))}
        </div>
      </Section>
      <Section>
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <Card key={n}><span className="grid size-9 place-items-center rounded-full bg-accent font-black text-on-accent">{n}</span>
              <h3 className="mt-2 font-display text-lg font-extrabold">{t(`sp_s${n}`)}</h3><p className="text-muted">{t(`sp_s${n}p`)}</p></Card>
          ))}
        </div>
      </Section>
      <Section id="enquiry">
        <Card className="max-w-3xl">
          <h3 className="mb-3 font-display text-xl font-extrabold">{t('sp_form')}</h3>
          <SponsorForm labels={pick(t, FORM_KEYS)} locale={locale} intl={LOCALE_LABELS[locale as Locale]?.intl ?? 'en-GB'} packages={PACKAGES.map(([n]) => t(n))} />
        </Card>
      </Section>
    </>
  );
}
