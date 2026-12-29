import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { startMonthQuiz, submitMonthQuiz } from '@/app/actions/month-quiz';
import { ScrollTop } from '@/components/quiz/ScrollTop';
import { ResultBanner } from '@/components/ResultBanner';
import { requireArea } from '@/lib/auth';
import { myMonthQuiz, quizDates, quizWords } from '@/lib/month-quiz';
import { getSupabase } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('mquiz'))('title') };
}
export const dynamic = 'force-dynamic';

/** Player area → Quiz → Quiz of the month: the open questions, or the last result with the explanations (migration 0155). */
export default async function MonthQuizPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireArea('me');
  const [sp, t, tq, w, d, quiz] = await Promise.all([searchParams, getTranslations('mquiz'), getTranslations('quiz'), quizWords(), quizDates(), getSupabase().then(myMonthQuiz)]);
  if (!quiz || (!quiz.open && !quiz.last)) redirect('/me/quiz');
  const btn = 'inline-flex min-h-12 items-center justify-center rounded-full px-7 font-display text-lg font-bold';
  const head = (
    <header>
      <h1 className="font-display text-2xl font-extrabold">{t('title')}</h1>
      <p className="text-muted first-letter:uppercase">{d.month(quiz.month)}</p>
    </header>
  );
  if (quiz.open) {
    const qs = quiz.open.questions;
    return (
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5" data-month-open={qs.length}>
        <ScrollTop key={quiz.open.id} />
        {head}
        <ResultBanner ns="mquiz" result={sp.result} />
        <p className="rounded-card bg-gold p-4 font-semibold text-black">{t('rules', { total: qs.length, need: Math.ceil(qs.length * 0.7) })}</p>
        <form action={submitMonthQuiz} className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <input type="hidden" name="id" value={quiz.open.id} /><input type="hidden" name="n" value={qs.length} />
          {qs.map((q, i) => (
            <fieldset key={q.id} className="min-w-0 rounded-card border border-line bg-raised p-4 sm:p-5" data-mq={i}>
              <legend className="float-start mb-3 w-full font-display text-lg font-extrabold leading-snug"><span className="me-2 inline-grid size-8 place-items-center rounded-full bg-fg text-sm text-white">{i + 1}</span><bdi>{w.question(q)}</bdi></legend>
              <div className="clear-both grid gap-2">
                {(q.options ?? []).map((o, n) => (
                  <label key={n} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-card border-2 border-line px-4 py-2 font-semibold hover:border-accent has-[:checked]:border-accent has-[:checked]:bg-accent/15">
                    <input type="radio" name={`p${i}`} value={n} required className="size-5 shrink-0 accent-accent" /><bdi>{w.pick(o)}</bdi></label>
                ))}
              </div>
            </fieldset>
          ))}
          <button className={`${btn} bg-accent text-on-accent hover:brightness-110`} data-month-submit>{t('submit')}</button>
        </form>
      </div>
    );
  }
  const last = quiz.last!;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5" data-month-result={last.passed ? 'passed' : 'failed'}>
      <ScrollTop key={`result-${quiz.attempts}`} />
      {head}
      <section className={`grid justify-items-center gap-2 rounded-card p-6 text-center ${last.passed ? 'bg-accent text-on-accent' : 'border-2 border-line bg-raised'}`} role="status">
        <p className="font-display text-6xl font-black tabular-nums" dir="ltr">{last.score}/{last.total}</p>
        <p className="font-display text-xl font-extrabold">{t(last.passed ? 'youPassed' : 'notYet')}</p>
        <p>{last.passed ? t('nextMonth') : t('needed', { need: Math.ceil(last.total * 0.7), day: d.day(quiz.closes) })}</p>
        {!quiz.passed ? <form action={startMonthQuiz}><button className={`${btn} mt-2 bg-accent text-on-accent hover:brightness-110`} data-month-start>{t('retake')}</button></form> : null}
      </section>
      <h2 className="font-display text-xl font-extrabold">{t('review')}</h2>
      <ol className="grid gap-3">
        {last.questions.map((q, i) => {
          const ok = q.picked === q.answer, src = w.source(q), x = w.explain(q);
          return (
            <li key={q.id} className={`rounded-card border border-s-8 border-line bg-raised p-4 ${ok ? 'border-s-accent' : 'border-s-danger'}`} data-review={ok ? 'right' : 'wrong'}>
              <p className="font-display text-lg font-extrabold leading-snug">{i + 1}. <bdi>{w.question(q)}</bdi></p>
              <p className="mt-2"><span className="font-bold text-pitch">{t('right')}:</span> <bdi>{w.pick(q.options?.[q.answer ?? 0])}</bdi></p>
              {!ok ? <p><span className="font-bold text-danger">{t('yours')}:</span> <bdi>{w.pick(q.options?.[q.picked ?? 0])}</bdi></p> : null}
              {x ? <p className="mt-1 text-sm text-muted"><bdi>{x}</bdi></p> : null}
              {src ? <p className="mt-1 text-xs text-muted">{tq('source')}: {src}</p> : null}
            </li>
          );
        })}
      </ol>
      <a href="/me/quiz" className="w-fit font-semibold text-pitch underline underline-offset-2">{t('practice')}</a>
    </div>
  );
}
