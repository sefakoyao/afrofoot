import type { Metadata } from 'next';
import { draftMode } from 'next/headers';
import { OG_JUNIORS, staticPageMeta } from '@/lib/seo';
import { setRequestLocale } from 'next-intl/server';
import { JuniorParents } from '@/components/juniors/JuniorParents';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const meta = await staticPageMeta((await params).locale, '/juniors/parents', 'jr_pi_h', 'seo_jr_parents', OG_JUNIORS);
  // a preview (migration 0080) is never indexed
  return (await draftMode()).isEnabled ? { ...meta, robots: { index: false, follow: false } } : meta;
}

/** Info for parents of the juniors (release 0.145.0), with the preview banner for admins in preview mode. */
export default async function JuniorParentsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <JuniorParents locale={locale} preview={(await draftMode()).isEnabled} />;
}
