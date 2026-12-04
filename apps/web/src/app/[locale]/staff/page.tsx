import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Card, H2, Hero, Section, Tag } from '@/components/Page';
import { staticPageMeta } from '@/lib/seo';
import { getPublicClient } from '@/lib/supabase';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return staticPageMeta((await params).locale, '/staff', 'n_staff', 'seo_staff');
}

// Rebuilt at most once a minute, so changes made in the app show without a deploy.
export const revalidate = 60;

type Row = { id: string; display_name: string; type: string; title: string | null; bio: string | null; photo_path: string | null; sort_order: number;
  translations: Record<string, { title?: string; bio?: string }> | null; public_email: string | null; public_phone: string | null };
const GROUPS = [['board', 'sf_board'], ['coaches', 'sf_coaches'], ['team', 'sf_team']] as const;
const groupOf = (type: string) => (type === 'board' ? 'board' : type.endsWith('coach') ? 'coaches' : 'team');

async function getStaff(): Promise<Row[]> {
  const db = getPublicClient();
  if (!db) return [];
  // public_staff (migration 0009/0087): only people an admin marked as shown, still active
  const { data, error } = await db.from('public_staff').select('id, display_name, type, title, bio, photo_path, sort_order, translations, public_email, public_phone').order('sort_order').order('display_name');
  if (error) {
    // before 0087 the view has no contact columns: show the page without them
    const old = await db.from('public_staff').select('id, display_name, type, title, bio, photo_path, sort_order, translations').order('sort_order').order('display_name');
    return ((old.data ?? []) as Row[]).map((r) => ({ ...r, public_email: null, public_phone: null }));
  }
  return (data ?? []) as Row[];
}

export default async function StaffPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('site');
  const staff = await getStaff();
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').replace(/\/+$/, '');
  const tr = (r: Row, k: 'title' | 'bio') => r.translations?.[locale]?.[k] || r[k];
  return (
    <>
      <Hero title={t('n_staff')} lead={t('sf_lead')} />
      {staff.length === 0 ? <Section><Card><p className="text-muted" data-staff-empty>{t('sf_empty')}</p></Card></Section> : null}
      {GROUPS.map(([g, label]) => {
        const list = staff.filter((r) => groupOf(r.type) === g);
        if (!list.length) return null;
        return (
          <Section key={g} id={g}>
            <H2>{t(label)}</H2>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-staff-group={g}>
              {list.map((r) => {
                const title = tr(r, 'title'), bio = tr(r, 'bio');
                const initials = r.display_name.split(/\s+/).map((x) => x[0]).slice(0, 2).join('');
                return (
                  <li key={r.id} className="contents">
                    <Card className="flex flex-col gap-3" data-staff-card={r.display_name}>
                      <div className="flex items-center gap-4">
                        {r.photo_path && base
                          // eslint-disable-next-line @next/next/no-img-element
                          ? <img src={`${base}/storage/v1/object/public/public-media/${r.photo_path}`} alt={t('sf_photo', { name: r.display_name })} width={88} height={88} loading="lazy" className="size-[88px] shrink-0 rounded-full object-cover shadow" />
                          : <span className="flex size-[88px] shrink-0 items-center justify-center rounded-full bg-pitch font-display text-2xl font-black text-white" aria-hidden>{initials}</span>}
                        <div className="min-w-0">
                          <h3 className="font-display text-xl font-extrabold"><bdi>{r.display_name}</bdi></h3>
                          {title ? <p className="mt-1"><Tag solid><bdi>{title}</bdi></Tag></p> : null}
                        </div>
                      </div>
                      {bio ? <p dir="auto" className="whitespace-pre-line text-start text-muted">{bio}</p> : null}
                      {r.public_email || r.public_phone ? (
                        <p className="mt-auto flex flex-col gap-1 border-t border-line pt-3 text-sm">
                          {r.public_email ? <a href={`mailto:${r.public_email}`} className="font-semibold text-pitch underline underline-offset-2" dir="ltr">{r.public_email}</a> : null}
                          {r.public_phone ? <a href={`tel:${r.public_phone.replace(/[^+\d]/g, '')}`} className="font-semibold text-pitch underline underline-offset-2" dir="ltr">{r.public_phone}</a> : null}
                        </p>
                      ) : null}
                    </Card>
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
