import { getTranslations } from 'next-intl/server';
import { startMonthQuiz } from '@/app/actions/month-quiz';
import { quizDates, type MonthQuiz } from '@/lib/month-quiz';

/** The player's quiz of the month: to do, retake or passed. */
export async function MonthQuizCard({ quiz }: { quiz: MonthQuiz }) {
  const [t, d] = await Promise.all([getTranslations('mquiz'), quizDates()]);
  const state = quiz.passed ? 'passed' : quiz.open ? 'open' : quiz.attempts ? 'retake' : 'todo';
  const btn = 'inline-flex min-h-11 items-center justify-center rounded-full px-6 font-display font-bold';
  return (
    <section aria-labelledby="mq-h" className={`grid gap-3 rounded-card border-2 p-5 sm:flex sm:items-center sm:justify-between sm:gap-5 ${quiz.passed ? 'border-line bg-raised' : 'border-accent bg-accent/10'}`} data-month-quiz={state}>
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 text-sm font-bold">
          <span className={`rounded-full px-3 py-0.5 ${quiz.passed ? 'bg-accent text-on-accent' : 'bg-gold text-black'}`}>{t(`state_${state === 'open' ? 'todo' : state}`)}</span>
          <span className="text-muted first-letter:uppercase">{d.month(quiz.month)}</span></p>
        <h2 id="mq-h" className="mt-1 font-display text-xl font-extrabold">{t('title')}</h2>
        <p className="text-sm text-muted">{quiz.passed ? t('passedLead', { score: quiz.best ?? 0, total: quiz.total ?? 10 }) : state === 'retake' ? t('retakeLead', { score: quiz.best ?? 0, total: quiz.total ?? 10, day: d.day(quiz.closes) }) : t('todoLead', { day: d.day(quiz.closes) })}</p>
      </div>
      {quiz.passed ? <a href="/me/quiz/month" className={`${btn} shrink-0 border-2 border-fg hover:bg-fg hover:text-white`}>{t('seeAnswers')}</a>
        : <form action={startMonthQuiz} className="shrink-0"><button className={`${btn} w-full bg-accent text-on-accent hover:brightness-110`} data-month-start>{t(state === 'open' ? 'goOn' : state === 'retake' ? 'retake' : 'start')}</button></form>}
    </section>
  );
}
