'use client';

import { useActionState } from 'react';
import { greetBirthday, type GreetState } from '@/app/actions/birthday';

/** Texts come from the server page: only a few text groups are sent to the browser (app/layout.tsx). */
export type GreetTexts = Record<'field' | 'placeholder' | 'button' | 'sending' | 'whoReads' | 'e_empty' | 'e_long' | 'e_closed' | 'e_failed', string>;

/** One short greeting per person; sending again replaces it. The page is not loaded again. */
export function GreetForm({ player, mine, texts: t }: { player: string; mine: string | null; texts: GreetTexts }) {
  const [state, action, busy] = useActionState<GreetState, FormData>(greetBirthday, { status: 'idle' });
  return (
    <form action={action} className="grid gap-2" data-greet>
      <input type="hidden" name="player" value={player} />
      <label className="grid gap-1 text-sm font-semibold">{t.field}
        <textarea name="text" required maxLength={280} rows={2} defaultValue={mine ?? ''} placeholder={t.placeholder} dir="auto" className="rounded-control border border-line bg-raised p-3 text-base font-normal outline-none focus:border-accent" /></label>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={busy} className="min-h-11 rounded-full bg-accent px-6 font-display font-bold text-on-accent hover:brightness-110 disabled:opacity-60" data-greet-send>{busy ? t.sending : t.button}</button>
        <span className="text-xs text-muted">{t.whoReads}</span>
      </div>
      <p aria-live="polite" className={`text-sm font-semibold ${state.status === 'error' ? 'text-danger' : 'text-pitch'}`}>{state.status === 'error' ? t[`e_${state.error ?? 'failed'}`] : ''}</p>
    </form>
  );
}
