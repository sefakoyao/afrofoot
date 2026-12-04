'use client';

import { useState } from 'react';
import { createOtherInvoice } from '@/app/actions/other-invoices';

type Contact = { id: string; name: string; kind: string; language: string };
type Model = { id: string; name: string; description: string; note: string | null; unit: string; amount_cents: number; vat_percent: number; terms_days: number };
type Line = { description: string; note: string; quantity: string; unit: string; price: string; vat: string };
type Labels = Record<'contact' | 'choose' | 'model' | 'noModel' | 'issued' | 'due' | 'desc' | 'note' | 'qty' | 'unit' | 'price' | 'vat' | 'addLine' | 'removeLine' | 'notes'
  | 'earlier' | 'earlierHint' | 'number' | 'reference' | 'create' | 'total' | 'language' | 'lang_en' | 'lang_fi' | 'u_pcs' | 'u_h' | 'u_day' | 'u_month', string>;

const MAX = 5;
const empty: Line = { description: '', note: '', quantity: '1', unit: 'pcs', price: '', vat: '0' };
const addDays = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const money = (c: number) => (c / 100).toFixed(2);

/**
 * New invoice (Admin → Finance → Other invoices): a contact, a model (fills the first line, its validity note, the amount,
 * VAT and the payment terms), dates, up to five lines. The server checks everything again.
 */
export function OtherInvoiceForm({ contacts, models, today, labels, contactId }: { contacts: Contact[]; models: Model[]; today: string; labels: Labels; contactId?: string }) {
  const [issued, setIssued] = useState(today);
  const [due, setDue] = useState(addDays(today, 14));
  const [model, setModel] = useState('');
  const [lang, setLang] = useState(contacts.find((c) => c.id === contactId)?.language === 'fi' ? 'fi' : 'en');
  const [lines, setLines] = useState<Line[]>([{ ...empty }]);
  const pick = (id: string) => {
    setModel(id);
    const m = models.find((x) => x.id === id);
    if (!m) return;
    setLines((ls) => [{ description: m.description, note: m.note ?? '', quantity: '1', unit: m.unit, price: money(m.amount_cents), vat: String(m.vat_percent) }, ...ls.slice(1)]);
    setDue(addDays(issued, m.terms_days));
  };
  const set = (i: number, k: keyof Line, v: string) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  const num = (s: string) => Number(s.replace(',', '.')) || 0;
  const total = lines.reduce((sum, l) => { const net = Math.round(num(l.quantity) * num(l.price) * 100); return sum + net + Math.round(net * num(l.vat) / 100); }, 0);
  const field = 'min-h-10 w-full min-w-0 rounded-control border border-line bg-raised px-3 font-normal';
  return (
    <form action={createOtherInvoice} className="grid gap-4" data-oinv-form>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-semibold">{labels.contact}
          <select name="contact_id" required defaultValue={contactId ?? ''} onChange={(e) => setLang(contacts.find((c) => c.id === e.target.value)?.language === 'fi' ? 'fi' : 'en')} className={field} data-oinv-contact>
            <option value="" disabled>{labels.choose}</option>
            {contacts.map((c) => <option key={c.id} value={c.id}>{c.name} · {labels[`lang_${c.language}` as 'lang_en']}</option>)}
          </select></label>
        <label className="grid gap-1 text-sm font-semibold">{labels.model}
          <select name="model_id" value={model} onChange={(e) => pick(e.target.value)} className={field} data-oinv-model>
            <option value="">{labels.noModel}</option>
            {models.map((m) => <option key={m.id} value={m.id}>{m.name} · €{money(m.amount_cents)}</option>)}
          </select></label>
        <label className="grid gap-1 text-sm font-semibold">{labels.issued}
          <input type="date" name="issued_on" required value={issued} onChange={(e) => { const m = models.find((x) => x.id === model); setIssued(e.target.value); if (m && e.target.value) setDue(addDays(e.target.value, m.terms_days)); }} className={field} data-oinv-issued /></label>
        <label className="grid gap-1 text-sm font-semibold">{labels.due}
          <input type="date" name="due_on" required min={issued} value={due} onChange={(e) => setDue(e.target.value)} className={field} data-oinv-due /></label>
        <label className="grid gap-1 text-sm font-semibold">{labels.language}
          <select name="language" value={lang} onChange={(e) => setLang(e.target.value)} className={field} data-oinv-language>
            <option value="en">{labels.lang_en}</option><option value="fi">{labels.lang_fi}</option>
          </select></label>
      </div>
      <fieldset className="grid gap-3">
        {lines.map((l, i) => (
          <div key={i} className="grid gap-2 rounded-control border border-line bg-surface p-3 sm:grid-cols-[minmax(0,3fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)]" data-oinv-line={i}>
            <label className="grid gap-1 text-xs font-semibold sm:col-span-5">{labels.desc}
              <input name={`l${i}_description`} maxLength={200} value={l.description} onChange={(e) => set(i, 'description', e.target.value)} className={field} /></label>
            <label className="grid gap-1 text-xs font-semibold sm:col-span-5">{labels.note}
              <input name={`l${i}_note`} maxLength={200} value={l.note} onChange={(e) => set(i, 'note', e.target.value)} placeholder="Validity 1.1.2027 – 31.12.2027" className={field} /></label>
            <label className="grid gap-1 text-xs font-semibold">{labels.qty}
              <input name={`l${i}_quantity`} inputMode="decimal" value={l.quantity} onChange={(e) => set(i, 'quantity', e.target.value)} className={field} /></label>
            <label className="grid gap-1 text-xs font-semibold">{labels.unit}
              <select name={`l${i}_unit`} value={l.unit} onChange={(e) => set(i, 'unit', e.target.value)} className={field}>
                {(['pcs', 'h', 'day', 'month'] as const).map((u) => <option key={u} value={u}>{labels[`u_${u}`]}</option>)}
              </select></label>
            <label className="grid gap-1 text-xs font-semibold">{labels.price}
              <input name={`l${i}_price`} inputMode="decimal" value={l.price} onChange={(e) => set(i, 'price', e.target.value)} placeholder="2500" className={field} /></label>
            <label className="grid gap-1 text-xs font-semibold">{labels.vat}
              <input name={`l${i}_vat`} inputMode="decimal" value={l.vat} onChange={(e) => set(i, 'vat', e.target.value)} className={field} /></label>
            {i > 0 ? <button type="button" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} className="self-end justify-self-start text-sm font-semibold text-danger underline">{labels.removeLine}</button> : null}
          </div>
        ))}
        {lines.length < MAX ? <button type="button" onClick={() => setLines((ls) => [...ls, { ...empty }])} className="justify-self-start text-sm font-semibold text-pitch underline underline-offset-2" data-oinv-add-line>+ {labels.addLine}</button> : null}
      </fieldset>
      <label className="grid gap-1 text-sm font-semibold">{labels.notes}
        <textarea name="notes" rows={2} maxLength={1000} className={`${field} py-2`} /></label>
      <details className="rounded-control bg-surface p-3 text-sm">
        <summary className="cursor-pointer font-semibold">{labels.earlier}</summary>
        <p className="mt-1 text-xs text-muted">{labels.earlierHint}</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <label className="grid gap-1 text-xs font-semibold">{labels.number}<input name="number" maxLength={40} placeholder="202612-1" className={field} data-oinv-number /></label>
          <label className="grid gap-1 text-xs font-semibold">{labels.reference}<input name="reference" maxLength={24} inputMode="numeric" placeholder="20261203011" className={field} data-oinv-reference /></label>
        </div>
      </details>
      <div className="flex flex-wrap items-center gap-4">
        <button className="min-h-11 rounded-full bg-accent px-6 font-display font-bold text-on-accent hover:brightness-110" data-oinv-create>{labels.create}</button>
        <span className="text-sm">{labels.total}: <b data-oinv-total>€{money(total)}</b></span>
      </div>
    </form>
  );
}
