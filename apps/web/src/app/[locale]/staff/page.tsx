import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Card, H2, Hero, Section } from '@/components/Page';
import { Link } from '@/i18n/routing';
import { staticPageMeta } from '@/lib/seo';
import { STAFF_GROUPS, getStaff, staffGroup, staffInitials, staffPhoto, staffText } from '@/lib/staff';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return staticPageMeta((await params).locale, '/staff', 'n_staff', 'seo_staff');
}

// Rebuilt at most once a minute, so changes made in the app show without a deploy.
export const revalidate = 60;

/** Staff: big portraits in a grid (four across on a computer, two on a phone), name and title below; each opens its own page. */
export default async function StaffPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('site');
  const staff = await getStaff();
  return (
    <>
      <Hero title={t('n_staff')} lead={t('sf_lead')} />
      {staff.length === 0 ? <Section><Card><p className="text-muted" data-staff-empty>{t('sf_empty')}</p></Card></Section> : null}
      {STAFF_GROUPS.map(([g, label]) => {
        const list = staff.filter((r) => staffGroup(r.type) === g);
        if (!list.length) return null;
        return (
          <Section key={g} id={g}>
            <H2>{t(label)}</H2>
            <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4" data-staff-group={g}>
              {list.map((r) => {
                const title = staffText(r, locale, 'title'), photo = staffPhoto(r.photo_path);
                return (
                  <li key={r.id} data-staff-card={r.display_name}>
                    <Link href={`/staff/${r.id}`} className="group block rounded-card focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/40">
                      <div className="aspect-square overflow-hidden rounded-card bg-gradient-to-b from-[#f1f1ef] to-[#dededa] shadow-sm">
                        {photo
                          // eslint-disable-next-line @next/next/no-img-element
                          ? <img src={photo} alt={t('sf_photo', { name: r.display_name })} width={800} height={800} loading="lazy" decoding="async"
                              className="size-full object-cover object-top transition duration-300 group-hover:scale-[1.03]" />
                          : <span className="flex size-full items-center justify-center font-display text-6xl font-black text-ink-950/25" aria-hidden>{staffInitials(r.display_name)}</span>}
                      </div>
                      <p className="mt-3 font-display text-lg font-bold leading-tight text-pitch group-hover:underline group-hover:underline-offset-4"><bdi>{r.display_name}</bdi></p>
                      {title ? <p dir="auto" className="mt-1 text-start leading-snug text-muted">{title}</p> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Section>
        );
      })}
    </>
  );
}
