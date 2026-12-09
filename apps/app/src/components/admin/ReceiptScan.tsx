'use client';

import { useActionState, useState, useTransition } from 'react';
import { addExpense, discardReceipt, scanReceipt, type ScanState } from '@/app/actions/finance';

type Labels = Record<
  'title' | 'lead' | 'file' | 'fileHint' | 'read' | 'reading' | 'checkTitle' | 'checkLead' | 'manualLead' | 'notReceipt' | 'otherCurrency'
  | 'date' | 'category' | 'amount' | 'vat' | 'vatHint' | 'vendor' | 'description' | 'save' | 'discard' | 'choose' | 'aiNote'
  | 'r_receiptFile' | 'r_receiptSize' | 'r_receiptStore' | 'r_error' | 'noKey',
  string
>;
const IDLE: ScanState = { status: 'idle' };
const input = 'min-h-11 w-full rounded-control border border-line bg-raised px-3 text-[16px] sm:text-sm';
const euro = (v: string | null) => (v && /^\d+(\.\d{1,2})?$/.test(v) ? Number(v).toFixed(2).replace('.', ',') : '');

/**
 * Admin → Finance → Expenses: "Add from a receipt". Step 1 uploads the PDF or photo (stored privately) and has it read;
 * step 2 shows the fields filled in from the receipt, to check and correct, then saves the expense with the receipt attached.
 * Discard removes the uploaded file. Without the reading service the fields are left empty to fill in by hand.
 */
export function ReceiptScan({ seasonId, defaultDay, categories, labels }: { seasonId: string; defaultDay: string; categories: { value: string; label: string }[]; labels: Labels }) {
  const [round, setRound] = useState(0);
  return <Scan key={round} seasonId={seasonId} defaultDay={defaultDay} categories={categories} labels={labels} reset={() => setRound((r) => r + 1)} />;
}

function Scan({ seasonId, defaultDay, categories, labels: l, reset }: { seasonId: string; defaultDay: string; categories: { value: string; label: string }[]; labels: Labels; reset: () => void }) {
  const [state, action, pending] = useActionState(scanReceipt, IDLE);
  const [discarding, start] = useTransition();

  if (state.status !== 'ok') {
    return (
      <form action={action} className="grid grid-cols-[minmax(0,1fr)] gap-3" data-receipt-upload>
        <label className={`grid cursor-pointer place-items-center gap-2 rounded-card border-2 border-dashed px-4 py-7 text-center transition ${pending ? 'border-accent bg-accent/5' : 'border-line hover:border-accent'}`}>
          <svg viewBox="0 0 24 24" className="size-9 text-pitch" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M6 2.5h9l4 4V21l-2.2-1.4L14.6 21l-2.3-1.4L10 21l-2.2-1.4L5.6 21 5 20.6V3a.5.5 0 0 1 .5-.5Z" /><path d="M9 9h6M9 12.5h6M9 16h3.5" />
          </svg>
          <span className="font-display text-lg font-extrabold">{l.file}</span>
          <span className="text-sm text-muted">{l.fileHint}</span>
          <input type="file" name="receipt" required accept="application/pdf,image/jpeg,image/png,image/webp" className="w-full min-w-0 max-w-full text-sm file:me-3 file:rounded-full file:border-0 file:bg-fg file:px-4 file:py-2 file:font-bold file:text-raised" data-receipt-file />
        </label>
        {state.status === 'error' ? <p role="alert" className="rounded-control bg-danger/10 px-3 py-2 text-sm font-semibold text-danger" data-receipt-error>{l[state.code]}</p> : null}
        <button disabled={pending} className="inline-flex min-h-11 items-center justify-center gap-2 justify-self-start rounded-full bg-accent px-6 font-display font-bold text-on-accent hover:brightness-110 disabled:opacity-70" data-receipt-read>
          {pending ? <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-on-accent border-t-transparent" /> : null}
          {pending ? l.reading : l.read}
        </button>
      </form>
    );
  }

  const f = state.fields;
  const read = !!f && f.is_receipt;
  const cat = f && categories.some((c) => c.value === f.category) ? f.category : '';
  const date = f?.date && /^\d{4}-\d{2}-\d{2}$/.test(f.date) ? f.date : defaultDay;
  const pdf = state.type === 'application/pdf';
  return (
    <form action={addExpense} className="grid grid-cols-[minmax(0,1fr)] gap-4" data-receipt-review>
      <input type="hidden" name="season_id" value={seasonId} />
      <input type="hidden" name="receipt_path" value={state.path} />
      <input type="hidden" name="receipt_name" value={state.name} />
      <input type="hidden" name="receipt_type" value={state.type} />
      <input type="hidden" name="read" value={read ? '1' : ''} />
      <div className="flex flex-wrap items-center gap-3 rounded-card bg-surface p-3">
        <span aria-hidden className={`grid size-11 shrink-0 place-items-center rounded-xl text-xs font-black ${pdf ? 'bg-danger/15 text-danger' : 'bg-accent/15 text-pitch'}`}>{pdf ? 'PDF' : 'IMG'}</span>
        <span className="grid min-w-0 flex-1 leading-tight">
          <bdi className="truncate font-semibold">{state.name}</bdi>
          <span className="text-xs text-muted">{read ? l.checkLead : state.aiError === 'no_key' ? l.noKey : l.manualLead}</span>
        </span>
        {read ? <span className="rounded-full bg-gold px-3 py-1 text-xs font-black text-ink-950" data-receipt-read-ok>{l.checkTitle}</span> : null}
      </div>
      {f && !f.is_receipt ? <p role="alert" className="rounded-control bg-danger/10 px-3 py-2 text-sm font-semibold text-danger">{l.notReceipt}</p> : null}
      {read && f.currency && f.currency.toUpperCase() !== 'EUR' ? <p role="alert" className="rounded-control bg-gold px-3 py-2 text-sm font-semibold text-ink-950">{l.otherCurrency.replace('{currency}', f.currency)}</p> : null}
      {read && f.note ? <p className="rounded-control border border-line px-3 py-2 text-sm"><b>{l.aiNote}</b> <span dir="auto">{f.note}</span></p> : null}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="grid gap-1 text-sm font-semibold">{l.date}<input type="date" name="incurred_on" required defaultValue={date} className={input} data-receipt-date /></label>
        <label className="grid gap-1 text-sm font-semibold">{l.category}
          <select name="category" required defaultValue={read ? cat : ''} className={input} data-receipt-category>
            <option value="" disabled>{l.choose}</option>
            {categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select></label>
        <label className="grid gap-1 text-sm font-semibold">{l.amount}<input name="amount" required inputMode="decimal" placeholder="0,00" defaultValue={read ? euro(f.total) : ''} className={`${input} text-end tabular-nums`} data-receipt-amount /></label>
        <label className="grid gap-1 text-sm font-semibold">{l.vat}<input name="vat" inputMode="decimal" placeholder="0,00" defaultValue={read ? euro(f.vat) : ''} className={`${input} text-end tabular-nums`} data-receipt-vat />
          <span className="text-xs font-normal text-muted">{l.vatHint}</span></label>
        <label className="grid gap-1 text-sm font-semibold lg:col-span-2">{l.vendor}<input name="vendor" maxLength={120} defaultValue={read ? (f.vendor ?? '').slice(0, 120) : ''} className={input} dir="auto" data-receipt-vendor /></label>
        <label className="grid gap-1 text-sm font-semibold sm:col-span-2 lg:col-span-3">{l.description}<input name="description" maxLength={200} defaultValue={read ? f.description.slice(0, 200) : ''} className={input} dir="auto" data-receipt-description /></label>
      </div>
      <div className="flex flex-wrap gap-2">
        <button className="min-h-11 rounded-full bg-accent px-6 font-display font-bold text-on-accent hover:brightness-110" data-receipt-save>{l.save}</button>
        <button type="button" disabled={discarding} onClick={() => start(async () => { await discardReceipt(state.path); reset(); })}
          className="min-h-11 rounded-full border border-line px-5 font-bold hover:border-danger hover:text-danger disabled:opacity-60" data-receipt-discard>{l.discard}</button>
      </div>
    </form>
  );
}
