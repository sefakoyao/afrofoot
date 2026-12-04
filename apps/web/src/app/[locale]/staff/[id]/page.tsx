import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Section, Tag } from '@/components/Page';
import { Link } from '@/i18n/routing';
import { SITE_NAME, SITE_URL, jsonLd, localePath, pageMeta } from '@/lib/seo';
import { getStaffMember, staffGroup, staffInitials, staffPhoto, staffText } from '@/lib/staff';
import type { Locale } from '@afrofoot/i18n';

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ locale: string; id: string }> }): Promise<Metadata> {
  const { locale, id } = await params;
  const r = await getStaffMember(id);
  if (!r) return {};
  const title = staffText(r, locale, 'title');
  const photo = staffPhoto(r.photo_path);
  return pageMeta({ locale, path: `/staff/${id}`, title: title ? `${r.display_name} – ${title}` : r.display_name,
    description: (staffText(r, locale, 'bio') ?? title ?? r.display_name).slice(0, 160), image: photo ? { url: photo, alt: r.display_name } : undefined });
}

/** One staff member: a big photo, name, title, the full description and contact buttons. */
export default async function StaffMemberPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const r = await getStaffMember(id);
  if (!r) notFound();
  const t = await getTranslations('site');
  const title = staffText(r, locale, 'title'), bio = staffText(r, locale, 'bio'), photo = staffPhoto(r.photo_path);
  const group = staffGroup(r.type);
  const ld = { '@context': 'https://schema.org', '@type': 'Person', name: r.display_name, jobTitle: title ?? undefined, image: photo ?? undefined,
    email: r.public_email ?? undefined, telephone: r.public_phone ?? undefined, worksFor: { '@type': 'SportsOrganization', name: SITE_NAME },
    url: `${SITE_URL}${localePath(locale as Locale, `/staff/${id}`)}` };
  return (
    <Section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />
      <p><Link href={`/staff#${group}`} className="font-semibold text-pitch underline underline-offset-4" data-staff-back>← {t('sf_all')}</Link></p>
      <article className="mt-6 grid gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:items-start" data-staff-profile={r.display_name}>
        <div className="aspect-square overflow-hidden rounded-card bg-gradient-to-b from-[#f1f1ef] to-[#dededa] shadow-sm">
          {photo
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={photo} alt={t('sf_photo', { name: r.display_name })} width={800} height={800} className="size-full object-cover object-top" />
            : <span className="flex size-full items-center justify-center font-display text-8xl font-black text-ink-950/25" aria-hidden>{staffInitials(r.display_name)}</span>}
        </div>
        <div className="grid gap-4">
          <p><Tag solid>{t(group === 'board' ? 'sf_board' : group === 'coaches' ? 'sf_coaches' : 'sf_team')}</Tag></p>
          <h1 className="font-display text-4xl font-extrabold md:text-5xl"><bdi>{r.display_name}</bdi></h1>
          {title ? <p dir="auto" className="text-start text-xl font-semibold text-pitch">{title}</p> : null}
          {bio ? <p dir="auto" className="whitespace-pre-line text-start text-lg leading-relaxed">{bio}</p> : null}
          {r.public_email || r.public_phone ? (
            <div className="mt-2 flex flex-wrap gap-3">
              {r.public_email ? <a href={`mailto:${r.public_email}`} className="inline-flex min-h-11 items-center rounded-full bg-accent px-5 font-display font-bold text-on-accent hover:brightness-110" dir="ltr" data-staff-email>{r.public_email}</a> : null}
              {r.public_phone ? <a href={`tel:${r.public_phone.replace(/[^+\d]/g, '')}`} className="inline-flex min-h-11 items-center rounded-full border-2 border-fg px-5 font-display font-bold hover:bg-fg hover:text-raised" dir="ltr" data-staff-phone>{r.public_phone}</a> : null}
            </div>
          ) : null}
        </div>
      </article>
    </Section>
  );
}
