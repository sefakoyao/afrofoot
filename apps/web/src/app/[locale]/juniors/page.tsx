import type { Metadata } from 'next';
import { draftMode } from 'next/headers';
import { OG_JUNIORS, staticPageMeta } from '@/lib/seo';
import { setRequestLocale } from 'next-intl/server';
import { JuniorsSection } from '@/components/juniors/JuniorsSection';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const meta = await staticPageMeta((await params).locale, '/juniors', 'au_j', 'seo_juniors', OG_JUNIORS);
  // a preview (migration 0080) is never indexed
  return (await draftMode()).isEnabled ? { ...meta, robots: { index: false, follow: false } } : meta;
}

/** The junior section (release 0.119.0: public), with the preview banner for admins in preview mode. */
export default async function JuniorsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <JuniorsSection locale={locale} preview={(await draftMode()).isEnabled} />;
}
