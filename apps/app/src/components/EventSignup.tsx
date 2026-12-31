'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { answerEvent } from '@/app/actions/events';

/**
 * A member's answer to a club event that is open for sign-up (migration 0099): "I'm in" or "Can't make it", saved in
 * place. The database decides whether a place is left and whether sign-up is still open.
 */
export function EventSignup({ event, initial, hold = false }: { event: string; initial: 'yes' | 'no' | null; /** overdue fees (0174) */ hold?: boolean }) {
  const t = useTranslations('events');
  const [answer, setAnswer] = useState(initial);
  const [msg, setMsg] = useState<'full' | 'closed' | 'hold' | 'error' | null>(null);
  const [pending, start] = useTransition();
  const send = (a: 'yes' | 'no') => start(async () => {
    const r = await answerEvent({ event, answer: a });
    if (r.ok) { setAnswer(a); setMsg(null); } else setMsg(r.code ?? 'error');
  });
  const btn = (a: 'yes' | 'no', label: string) => (
    <button type="button" onClick={() => send(a)} disabled={pending || (hold && a === 'yes' && answer !== 'yes')} aria-pressed={answer === a} data-signup-answer={a}
      className={`min-h-11 flex-1 rounded-full border-2 px-4 font-display text-sm font-bold transition disabled:opacity-60 ${answer === a ? (a === 'yes' ? 'border-accent bg-accent text-on-accent' : 'border-fg bg-fg text-raised') : 'border-line bg-raised hover:border-accent'}`}>{label}</button>
  );
  return (
    <div className="grid gap-1.5">
      <div className="flex gap-2">{btn('yes', t('answerIn'))}{btn('no', t('answerCant'))}</div>
      <p aria-live="polite" className={`text-xs ${msg ? 'font-semibold text-danger' : 'text-muted'}`}>
        {msg ? t(`signupMsg_${msg}`) : answer === 'yes' ? t('signupSavedYes') : answer === 'no' ? t('signupSavedNo') : ''}
      </p>
    </div>
  );
}
