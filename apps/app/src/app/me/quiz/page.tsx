import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Ball } from '@afrofoot/ui/football';
import { MonthQuizCard } from '@/components/quiz/MonthQuizCard';
import { Quiz } from '@/components/Quiz';
import { ResultBanner } from '@/components/ResultBanner';
import { requireArea } from '@/lib/auth';
import { myMonthQuiz } from '@/lib/month-quiz';
import { quizRound } from '@/lib/quiz';
import { getSupabase } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('quiz'))('title') };
}

/** Player area → Quiz: the quiz of the month (migration 0155), and practice: a new round of 5 questions each visit (0049), not saved. */
export default async function QuizPage({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  await requireArea('me');
  const [t, locale, supabase] = await Promise.all([getTranslations('quiz'), getLocale(), getSupabase()]);
  const [month, sp] = await Promise.all([myMonthQuiz(supabase), searchParams]);
  const questions = supabase ? await quizRound(supabase, locale, (k, v) => t(k as 'title', v as never)) : [];
  const labels = Object.fromEntries((['of', 'next', 'finish', 'right', 'wrong', 'again', 'score', 'perfect', 'good', 'keep', 'source', 'club', 'rules'] as const).map((k) => [k, t.raw(k) as string])) as Record<string, string>;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
    <ResultBanner ns="mquiz" result={sp.result} />
    {month ? <MonthQuizCard quiz={month} /> : null}
    <section className="rounded-card border border-line bg-raised p-5 sm:p-6" aria-labelledby="quiz-h" data-quiz>
      <h2 id="quiz-h" className="flex items-center gap-2 font-display text-2xl font-extrabold"><svg viewBox="0 0 24 24" className="size-7 shrink-0" aria-hidden="true"><Ball x={12} y={12} r={11} /></svg>{t('title')}</h2>
      <p className="mt-1 text-muted">{t('lead')}</p>
      <div className="mt-5">
        {questions.length ? <Quiz questions={questions} labels={labels as never} /> : <p className="text-muted">{t('empty')}</p>}
      </div>
    </section>
    </div>
  );
}
