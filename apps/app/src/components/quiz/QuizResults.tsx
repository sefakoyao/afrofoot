import { getTranslations } from 'next-intl/server';
import { remindMonthQuiz } from '@/app/actions/month-quiz';
import { quizDates, quizWords, type QuizResult, type StoredQuestion } from '@/lib/month-quiz';
import { getSupabase } from '@/lib/supabase/server';
import { helsinkiToday } from '@/lib/time';

const one = (v: unknown) => (typeof v === 'string' ? v : '');
const STATES = ['passed', 'retake', 'todo'] as const;

/** Results of the quiz of the month: admins see every player (/admin/quiz/results), coaches their own (/coach/quiz). Migration 0155. */
export async function QuizResults({ area, sp }: { area: 'admin' | 'coach'; sp: Record<string, string | string[] | undefined> }) {
  const [t, w, d, db] = await Promise.all([getTranslations('mquiz'), quizWords(), quizDates(), getSupabase()]);
  const page = area === 'admin' ? '/admin/quiz/results' : '/coach/quiz';
  const now = `${helsinkiToday().slice(0, 7)}-01`;
  const { data: list } = db ? await db.rpc('quiz_month_list') : { data: [] };
  const months = (list ?? []) as string[];
  const month = months.includes(one(sp.month)) ? one(sp.month) : months[0];
  const [{ data: rows, error }, { data: hardRows }] = db && month ? await Promise.all([db.rpc('quiz_month_results', { p_month: month }), db.rpc('quiz_month_hard', { p_month: month })]) : [{ data: [], error: null }, { data: [] }];
  const all = (rows ?? []) as QuizResult[], hard = (hardRows ?? []) as { question: StoredQuestion; asked: number; wrong: number }[];
  const teams = [...new Set(all.flatMap((r) => r.teams))].sort();
  const team = teams.includes(one(sp.team)) ? one(sp.team) : '';
  const state = STATES.find((s) => s === one(sp.state));
  const inTeam = all.filter((r) => !team || r.teams.includes(team));
  const shown = inTeam.filter((r) => !state || r.state === state);
  const count = (s: string) => inTeam.filter((r) => r.state === s).length;
  const href = (o: { month?: string; team?: string; state?: string }) => { const v = { month: month ?? '', team, state: state ?? '', ...o }; return `${page}?${new URLSearchParams(Object.entries(v).filter(([, x]) => x))}`; };
  const pill = (on: boolean) => `inline-flex min-h-10 items-center rounded-full border-2 px-4 text-sm font-semibold ${on ? 'border-accent bg-accent text-on-accent' : 'border-line bg-raised hover:border-accent'}`;
  const sent = one(sp.sent), current = month === now;
  const tone = { passed: 'bg-accent text-on-accent', retake: 'bg-gold text-black', todo: 'bg-line text-fg' };
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5" data-quiz-results>
      <header>
        <h1 className="font-display text-2xl font-extrabold">{t('resultsTitle')}</h1>
        <p className="mt-1 max-w-3xl text-muted">{t('resultsLead')}</p>
      </header>
      {area === 'admin' ? <QuizTabs on="results" /> : null}
      {sent === 'error' || error ? <p role="alert" className="rounded-card bg-danger/10 p-3 font-semibold text-danger">{t('m_error')}</p>
        : /^\d{1,4}$/.test(sent) ? <p role="status" className="rounded-card bg-accent/15 p-3 font-semibold text-pitch" data-sent={sent}>{t('sent', { count: Number(sent) })}</p> : null}
      {!month ? <p className="rounded-card border border-line bg-raised p-5 text-muted" data-quiz-none>{t('none')}</p> : (
        <>
          <nav aria-label={t('month')} className="flex flex-wrap gap-2">{months.map((m) => <a key={m} href={href({ month: m })} aria-current={m === month ? 'page' : undefined} className={pill(m === month)}><span className="first-letter:uppercase">{d.month(m)}</span></a>)}</nav>
          {teams.length > 1 ? <nav aria-label={t('team')} className="flex flex-wrap gap-2">{['', ...teams].map((x) => <a key={x} href={href({ team: x })} aria-current={x === team ? 'page' : undefined} className={pill(x === team)}><bdi>{x || t('allTeams')}</bdi></a>)}</nav> : null}
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {STATES.map((s) => (
              <a key={s} href={href({ state: state === s ? '' : s })} aria-current={state === s ? 'true' : undefined} data-count={s} className={`grid content-start gap-1 rounded-card border-2 bg-raised p-3 text-center hover:border-accent sm:p-4 ${state === s ? 'border-accent' : 'border-line'}`}>
                <span className="font-display text-3xl font-black tabular-nums">{count(s)}</span><span className="break-words text-xs font-semibold sm:text-sm">{t(`state_${s}`)}</span></a>
            ))}
          </div>
          {current && all.some((r) => r.state !== 'passed') ? (
            <form action={remindMonthQuiz} className="flex flex-wrap items-center gap-3"><input type="hidden" name="area" value={area} />
              <button className="min-h-11 rounded-full border-2 border-fg px-5 font-bold hover:bg-fg hover:text-white" data-remind-all>{t('remindAll')}</button><span className="text-sm text-muted">{t('remindNote')}</span></form>
          ) : null}
          {shown.length ? (
            <ul className="overflow-hidden rounded-card border border-line bg-raised">
              {shown.map((r) => (
                <li key={r.player_id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line p-4 last:border-b-0" data-result={r.state}>
                  <div className="min-w-0 flex-1 basis-52"><p className="font-display text-lg font-extrabold"><bdi>{r.name}</bdi></p>
                    <p className="text-sm text-muted">{[r.teams.join(', '), r.attempts ? t('tries', { count: r.attempts }) : '', r.last_at ? d.stamp(r.last_at) : ''].filter(Boolean).join(' · ')}</p>
                    {r.reminded_at && r.state !== 'passed' ? <p className="text-xs text-muted">{t('remindedOn', { day: d.stamp(r.reminded_at) })}</p> : null}</div>
                  {r.best !== null ? <span className="font-display text-2xl font-black tabular-nums" dir="ltr">{r.best}/{r.total}</span> : null}
                  <span className={`rounded-full px-3 py-1 text-sm font-bold ${tone[r.state]}`}>{t(`state_${r.state}`)}</span>
                  {current && r.state !== 'passed' ? <form action={remindMonthQuiz}><input type="hidden" name="area" value={area} /><input type="hidden" name="player" value={r.player_id} />
                    <button className="min-h-10 rounded-full border border-line px-4 text-sm font-bold hover:border-accent" data-remind aria-label={`${t('remind')}: ${r.name}`}>{t('remind')}</button></form> : null}
                </li>
              ))}
            </ul>
          ) : <p className="rounded-card border border-line bg-raised p-5 text-muted">{t('nobody')}</p>}
          {hard.length ? (
            <section aria-labelledby="hard-h" className="grid gap-3" data-hard>
              <h2 id="hard-h" className="font-display text-xl font-extrabold">{t('hardTitle')}</h2>
              <ol className="grid gap-2">{hard.map((h) => (
                <li key={h.question.id} className="flex items-start gap-4 rounded-card border border-line bg-raised p-4">
                  <span className="shrink-0 rounded-full bg-danger/10 px-3 py-1 text-sm font-bold text-danger">{t('wrongOf', { wrong: h.wrong, asked: h.asked })}</span>
                  <div className="min-w-0"><p className="font-semibold"><bdi>{w.question(h.question)}</bdi></p><p className="text-sm text-muted">{t('right')}: <bdi>{w.pick(h.question.right)}</bdi></p></div></li>
              ))}</ol>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}

/** Admin → Quiz: results and questions. */
export async function QuizTabs({ on }: { on: 'results' | 'questions' }) {
  const t = await getTranslations('mquiz');
  return (
    <nav aria-label={t('tabs')} className="flex flex-wrap gap-2 border-b border-line pb-3" data-quiz-tabs>
      {([['results', '/admin/quiz/results'], ['questions', '/admin/quiz']] as const).map(([k, h]) => <a key={k} href={h} aria-current={k === on ? 'page' : undefined} className={`inline-flex min-h-11 items-center rounded-full px-5 font-display font-bold ${k === on ? 'bg-fg text-white' : 'border-2 border-line hover:border-fg'}`}>{t(`tab_${k}`)}</a>)}
    </nav>
  );
}
