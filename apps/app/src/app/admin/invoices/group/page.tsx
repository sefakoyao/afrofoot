import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { createGroupInvoices } from '@/app/actions/invoices';
import { ResultBanner } from '@/components/ResultBanner';
import { requireArea } from '@/lib/auth';
import { dateFormats, isolate } from '@/lib/format';
import { groupPreview } from '@/lib/group-invoice';
import { getSupabase } from '@/lib/supabase/server';
import { helsinkiToday } from '@/lib/time';

export async function generateMetadata(): Promise<Metadata> { return { title: (await getTranslations('inv'))('grTitle') }; }

const input = 'min-h-11 w-full min-w-0 rounded-control border border-line bg-raised px-3 font-normal';
const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '');

/**
 * Admin → Invoices → Invoice a group: the same invoice for every approved player on a current team list (e.g. the
 * December membership fee). Step 1: text, amount and due date, then Preview. Step 2: who gets an invoice and who is
 * skipped and why; tick and create. Nothing is created before step 2.
 */
export default async function GroupInvoicePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireArea('admin');
  const [sp, t, fmt, supabase] = await Promise.all([searchParams, getTranslations('inv'), dateFormats(), getSupabase()]);
  const today = helsinkiToday();
  // defaults: next month's fee, due on the 10th of that month (or this month's 10th while it is still ahead)
  const [y, m, d] = today.split('-').map(Number) as [number, number, number];
  const dueDefault = d <= 10 ? `${today.slice(0, 7)}-10` : new Date(Date.UTC(y, m, 10)).toISOString().slice(0, 10);
  const due = /^\d{4}-\d{2}-\d{2}$/.test(one(sp.due_on)) ? one(sp.due_on) : dueDefault;
  const monthLabel = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${due.slice(0, 7)}-01T12:00:00Z`));
  const description = one(sp.description) || `Membership fee – ${monthLabel}`;
  const amount = one(sp.amount) || '20';
  const show = one(sp.preview) === '1' && !!supabase;
  const preview = show ? await groupPreview(supabase!, due) : null;
  const cents = Math.round(Number(amount.replace(',', '.')) * 100) || 0;
  const eur = (c: number) => new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'EUR' }).format(c / 100);
  const day = (iso: string) => fmt.date.format(new Date(`${iso}T12:00:00Z`));
  // a skipped player with the same name as one on the list: probably one person with two records (merge them)
  const includedNames = new Set((preview?.included ?? []).map((p) => p.name.toLowerCase()));

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <header>
        <p className="text-sm"><Link href="/admin/invoices" className="font-semibold text-pitch underline underline-offset-2">← {t('title')}</Link></p>
        <h1 className="mt-1 font-display text-2xl font-extrabold">{t('grTitle')}</h1>
        <p className="mt-1 max-w-3xl text-muted">{t('grLead')}</p>
      </header>
      <ResultBanner ns="inv" result={sp.result} />
      {one(sp.result) === 'r_groupPartly' ? <p role="alert" className="rounded-card bg-danger/10 p-3 font-semibold text-danger">{t('grPartly', { n: Number(sp.n) || 0, f: Number(sp.f) || 0 })}</p> : null}

      <form method="get" className="grid gap-4 rounded-card border border-line bg-raised p-5 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)] sm:items-end" data-group-form>
        <input type="hidden" name="preview" value="1" />
        <label className="grid gap-1 text-sm font-semibold">{t('grDescription')}
          <input name="description" required minLength={3} maxLength={200} defaultValue={description} className={input} data-group-description /></label>
        <label className="grid gap-1 text-sm font-semibold">{t('grAmount')}
          <input name="amount" required inputMode="decimal" pattern="\d{1,4}([.,]\d{1,2})?" defaultValue={amount} className={input} data-group-amount /></label>
        <label className="grid gap-1 text-sm font-semibold">{t('grDue')}
          <input type="date" name="due_on" required defaultValue={due} className={input} data-group-due /></label>
        <p className="text-xs text-muted sm:col-span-2">{t('grWho')}</p>
        <button className="min-h-11 rounded-full border-2 border-fg px-6 font-display font-bold hover:bg-fg hover:text-raised" data-group-preview>{t('grPreview')}</button>
      </form>

      {preview ? (
        <section id="preview" className="grid scroll-mt-4 gap-4 rounded-card border-2 border-accent bg-raised p-5" aria-labelledby="gp-h" data-group-result>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="gp-h" className="font-display text-xl font-extrabold">{t('grIncluded', { count: preview.included.length })}</h2>
              <p className="text-sm text-muted">{isolate(description)} · {eur(cents)} · {t('grDueOn', { date: day(due) })}</p>
            </div>
            <p className="rounded-card bg-surface px-4 py-2 text-end"><span className="block text-xs text-muted">{t('grTotal')}</span><b className="font-display text-2xl" data-group-total>{eur(cents * preview.included.length)}</b></p>
          </div>
          {preview.included.length ? (
            <ol className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3" data-group-included>
              {preview.included.map((p, i) => (
                <li key={p.playerId} className="flex items-baseline gap-2 rounded-control bg-surface px-3 py-2 text-sm" data-group-player={p.playerId}>
                  <span className="w-6 shrink-0 text-end text-xs text-muted tabular-nums">{i + 1}</span>
                  <bdi className="font-semibold">{p.name}</bdi><span className="truncate text-xs text-muted">{p.teams.join(', ')}</span>
                </li>
              ))}
            </ol>
          ) : <p className="text-muted">{t('grNone')}</p>}

          {preview.skipped.length ? (
            <details className="rounded-card border border-line p-3" data-group-skipped>
              <summary className="cursor-pointer font-semibold">{t('grSkipped', { count: preview.skipped.length })}</summary>
              <ul className="mt-2 grid gap-1 text-sm">
                {preview.skipped.map((p) => { const twin = includedNames.has(p.name.toLowerCase()); return (
                  <li key={p.playerId} className="flex flex-wrap items-baseline gap-2" data-skip={p.reason}>
                    <bdi className="font-semibold">{p.name}</bdi>
                    <span className="rounded-full bg-line px-2 py-0.5 text-xs font-bold">{t(`grWhy_${p.reason}` as 'grWhy_already', { detail: p.detail && /^\d{4}-\d{2}-\d{2}$/.test(p.detail) ? day(p.detail) : p.detail ?? '' })}</span>
                    <span className="text-xs text-muted">{p.teams.join(', ')}</span>
                    {twin ? <a href="/admin/members/merge" className="rounded-full bg-gold px-2 py-0.5 text-xs font-bold text-ink-950 underline-offset-2 hover:underline" data-skip-twin>{t('grTwin')}</a> : null}
                  </li>
                ); })}
              </ul>
            </details>
          ) : null}

          {preview.included.length ? (
            <form action={createGroupInvoices} className="grid gap-3 border-t border-line pt-4" data-group-create>
              <input type="hidden" name="description" value={description} /><input type="hidden" name="amount" value={amount} />
              <input type="hidden" name="due_on" value={due} /><input type="hidden" name="count" value={preview.included.length} />
              <input type="hidden" name="back" value={`/admin/invoices/group?${new URLSearchParams({ description, amount, due_on: due, preview: '1' })}#preview`} />
              <label className="flex items-start gap-3 text-sm font-semibold"><input type="checkbox" name="confirm" required className="mt-0.5 size-5 accent-accent" data-group-confirm />{t('grConfirm', { count: preview.included.length })}</label>
              <p className="text-xs text-muted">{t('grNote')}</p>
              <button className="min-h-11 justify-self-start rounded-full bg-accent px-6 font-display font-bold text-on-accent hover:brightness-110" data-group-submit>{t('grCreate', { count: preview.included.length, total: eur(cents * preview.included.length) })}</button>
            </form>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
