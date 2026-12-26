import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageTexts } from '@/components/content/PageTexts';
import { requireArea } from '@/lib/auth';

export async function generateMetadata(): Promise<Metadata> { return { title: (await getTranslations('txt'))('title') }; }
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireArea('admin');
  return <PageTexts base="/admin/content" sp={await searchParams} />;
}
