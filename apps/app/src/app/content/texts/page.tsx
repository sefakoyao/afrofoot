import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageTexts } from '@/components/content/PageTexts';

export async function generateMetadata(): Promise<Metadata> { return { title: (await getTranslations('txt'))('title') }; }
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <PageTexts base="/content" sp={await searchParams} />;
}
