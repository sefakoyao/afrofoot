import type { Metadata } from 'next';
import { draftMode } from 'next/headers';
import { OG_JUNIORS, staticPageMeta } from '@/lib/seo';
import { setRequestLocale } from 'next-intl/server';
import { JuniorGirls } from '@/components/juniors/JuniorGirls';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const meta = await staticPageMeta((await params).locale, '/juniors/girls', 'jr_gi_tag', 'seo_jr_girls', OG_JUNIORS);
  // a preview (migration 0080) is never indexed
  return (await draftMode()).isEnabled ? { ...meta, robots: { index: false, follow: false } } : meta;
}

/** Bringing girls into football (release 0.173.0), for partners, women who invite and coach, and families, with the preview banner for admins in preview mode. */
export default async function JuniorGirlsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <JuniorGirls locale={locale} preview={(await draftMode()).isEnabled} />;
}
