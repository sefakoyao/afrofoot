'use client';

import { useActionState } from 'react';
import { registerMobilePayWebhook, type WebhookState } from '@/app/actions/pay';
import { CopyButton } from '@/components/CopyButton';

/** Admin → Invoices → MobilePay: registers the webhook and shows its signing secret once. Labels come from the page. */
export function MobilePayWebhook({ l }: { l: { button: string; done: string; exists: string; secret: string; off: string; refused: string } }) {
  const [state, action, pending] = useActionState<WebhookState, FormData>(registerMobilePayWebhook, { ok: false });
  return (
    <form action={action} className="grid gap-3" data-mp-webhook>
      <button disabled={pending} className="inline-flex min-h-11 items-center justify-self-start rounded-full border-2 border-fg px-6 font-display font-bold hover:bg-fg hover:text-raised disabled:opacity-60">{l.button}</button>
      {state.secret ? (
        <div className="grid gap-2 rounded-card border-2 border-accent/50 p-4" data-mp-secret>
          <p className="text-sm font-semibold">{l.done}</p>
          <p className="text-sm">{l.secret}</p>
          <div className="flex flex-wrap items-center gap-2">
            <code dir="ltr" className="select-all break-all rounded bg-surface px-2 py-1 text-sm">{state.secret}</code>
            <CopyButton value={state.secret} label="MOBILEPAY_WEBHOOK_SECRET" />
          </div>
        </div>
      ) : null}
      {state.error === 'exists' ? <p className="text-sm" data-mp-exists>{l.exists}</p> : null}
      {state.error === 'off' ? <p className="text-sm text-danger" role="alert">{l.off}</p> : null}
      {state.error === 'refused' ? <p className="text-sm text-danger" role="alert">{l.refused}</p> : null}
      {state.url ? <p dir="ltr" className="break-all text-xs text-muted">{state.url}</p> : null}
    </form>
  );
}
