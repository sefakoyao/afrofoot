import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { TrainingIdeas } from '@/components/training/TrainingIdeas';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('train'))('nav') };
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <TrainingIdeas sp={await searchParams} area="admin" />;
}
