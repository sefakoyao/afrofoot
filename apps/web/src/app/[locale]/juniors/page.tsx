import type { Metadata } from 'next';
import { draftMode } from 'next/headers';
import { staticPageMeta } from '@/lib/seo';
import { setRequestLocale } from 'next-intl/server';
import { TeamInfo } from '@/components/TeamInfo';
import { JuniorsSection } from '@/components/juniors/JuniorsSection';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const meta = await staticPageMeta((await params).locale, '/juniors', 'au_j', 'seo_juniors');
  // the preview (migration 0080) is never indexed
  return (await draftMode()).isEnabled ? { ...meta, robots: { index: false, follow: false } } : meta;
}

/** Public: the short juniors page. Preview mode (admins, Admin → Website → Preview pages): the new junior section. */
export default async function JuniorsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  if ((await draftMode()).isEnabled) return <JuniorsSection locale={locale} />;
  return <TeamInfo variant="j" />;
}
