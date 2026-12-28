import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { QuizResults } from '@/components/quiz/QuizResults';
import { requireArea } from '@/lib/auth';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('mquiz'))('resultsTitle') };
}

/** Results of the quiz of the month (migration 0155). */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireArea('admin');
  return <QuizResults area="admin" sp={await searchParams} />;
}
