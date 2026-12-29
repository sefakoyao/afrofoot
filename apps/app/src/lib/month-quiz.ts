import 'server-only';
import { getLocale, getTranslations } from 'next-intl/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { LOCALE_LABELS, isLocale } from '@afrofoot/i18n';

/** The quiz of the month (migration 0155): the database draws and marks it; this file reads it and puts it in words. */
type L10n = Record<string, string>;
/** As stored in quiz_attempts: a question of the bank (q) or one made from the club's data (club, vars). */
export type StoredQuestion = {
  id: string; topic?: string; q?: L10n; club?: string; vars?: Record<string, string | number>; options?: (L10n | string)[];
  answer?: number; picked?: number; x?: L10n | null; src?: string | null; right?: L10n | string;
};
export type MonthQuiz = {
  month: string; closes: string; attempts: number; best: number | null; total: number | null; passed: boolean;
  open: { id: string; questions: StoredQuestion[] } | null;
  last: { score: number; total: number; passed: boolean; questions: StoredQuestion[] } | null;
};
export type QuizResult = {
  player_id: string; name: string; teams: string[]; state: 'passed' | 'retake' | 'todo'; best: number | null; total: number | null; attempts: number;
  passed_at: string | null; last_at: string | null; reminded_at: string | null;
};

/** This month's quiz of the signed-in player; null when they have none (or before migration 0155). */
export async function myMonthQuiz(db: SupabaseClient | null): Promise<MonthQuiz | null> {
  if (!db) return null;
  const { data, error } = await db.rpc('my_month_quiz');
  return error ? null : (data as MonthQuiz | null);
}

/** Question, options and explanation in the reader's language. */
export async function quizWords() {
  const [t, locale] = await Promise.all([getTranslations('quiz'), getLocale()]);
  const pick = (o: L10n | string | null | undefined) => (typeof o === 'string' ? o : o ? o[locale] || o.en || '' : '');
  const club = (kind: 'q' | 'a', s: StoredQuestion) => t(`${kind}_${s.club}` as 'q_top', (s.vars ?? {}) as never);
  return {
    pick,
    question: (s: StoredQuestion) => (s.club ? club('q', s) : pick(s.q)),
    explain: (s: StoredQuestion) => (s.club ? club('a', s) : pick(s.x)),
    source: (s: StoredQuestion) => (s.club ? (s.club === 'founded' ? null : t('src_palloliitto')) : s.src ?? null),
  };
}

/** "January 2027" and "31 January" for the quiz's dates (plain days, no time zone). */
export async function quizDates() {
  const l = await getLocale(), intl = isLocale(l) ? LOCALE_LABELS[l].intl : 'en-GB';
  const f = (o: Intl.DateTimeFormatOptions) => { const x = new Intl.DateTimeFormat(intl, { ...o, timeZone: 'UTC' }); return (d: string) => x.format(new Date(`${d}T12:00:00Z`)); };
  const at = new Intl.DateTimeFormat(intl, { day: 'numeric', month: 'numeric', timeZone: 'Europe/Helsinki' });
  return { month: f({ month: 'long', year: 'numeric' }), day: f({ day: 'numeric', month: 'long' }), stamp: (iso: string) => at.format(new Date(iso)) };
}
