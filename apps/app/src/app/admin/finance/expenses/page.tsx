import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { addExpense, deleteExpense } from '@/app/actions/finance';
import { ReceiptScan } from '@/components/admin/ReceiptScan';
import { ResultBanner } from '@/components/ResultBanner';
import { SeasonPicker } from '@/components/admin/SeasonPicker';
import { requireArea } from '@/lib/auth';
import { dateFormats } from '@/lib/format';
import { COST_CATEGORIES, moneyFormat, pickSeason, type CostCategory } from '@/lib/finance';
import { getSupabase } from '@/lib/supabase/server';
import { helsinkiToday } from '@/lib/time';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('fin'))('expTitle') };
}

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '');
const input = 'min-h-10 w-full rounded-control border border-line bg-raised px-3';
type Expense = { id: string; category: CostCategory; amount_cents: number; incurred_on: string; description: string | null; vendor?: string | null; vat_cents?: number | null; receipt_path?: string | null; receipt_name?: string | null };

/**
 * Admin → Finance → Expenses (migration 0054): record what the club spends, per category, for a season. Migration 0092: add one
 * from a receipt (read automatically, checked by the admin, stored privately) and open each expense's receipt.
 */
export default async function ExpensesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireArea('admin');
  const sp = await searchParams;
  const [t, locale, fmt, supabase] = await Promise.all([getTranslations('fin'), getLocale(), dateFormats(), getSupabase()]);
  if (!supabase) return null;
  const eur = moneyFormat(locale);
  const { seasons, season } = await pickSeason(supabase, one(sp.season));
  if (!season) return <p className="rounded-card bg-raised p-6 text-muted">{t('noSeason')}</p>;
  const cat = COST_CATEGORIES.find((c) => c === one(sp.category));
  const list = (cols: string) => { let q = supabase.from('expenses').select(cols).eq('season_id', season.id).order('incurred_on', { ascending: false }).limit(500); if (cat) q = q.eq('category', cat); return q; };
  // the receipt columns need migration 0092; an older database is read without them
  let { data, error } = await list('id, category, amount_cents, incurred_on, description, vendor, vat_cents, receipt_path, receipt_name');
  if (error) ({ data } = await list('id, category, amount_cents, incurred_on, description'));
  const rows = (data ?? []) as unknown as Expense[];
  const today = helsinkiToday();
  const defaultDay = today >= season.starts_on && today <= season.ends_on ? today : season.ends_on < today ? season.ends_on : season.starts_on;
  const href = (c?: string) => `/admin/finance/expenses?${new URLSearchParams({ season: season.id, ...(c ? { category: c } : {}) })}`;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold">{t('expTitle')}</h1>
          <p className="mt-1 max-w-3xl text-muted">{t('expLead')}</p>
        </div>
        <SeasonPicker seasons={seasons} current={season.id} label={t('season')} action="/admin/finance/expenses" />
      </header>
      <ResultBanner ns="fin" result={sp.result} />

      <section className="rounded-card border-2 border-accent bg-raised p-4 sm:p-6" aria-labelledby="rc-h" data-receipts>
        <h2 id="rc-h" className="font-display text-lg font-extrabold">{t('rcTitle')}</h2>
        <p className="mb-3 mt-1 max-w-3xl text-sm text-muted">{t('rcLead')}</p>
        <ReceiptScan seasonId={season.id} defaultDay={defaultDay} categories={COST_CATEGORIES.map((c) => ({ value: c, label: t(`cat_${c}`) }))}
          labels={Object.fromEntries((['file', 'fileHint', 'read', 'reading', 'checkTitle', 'checkLead', 'manualLead', 'notReceipt', 'otherCurrency', 'vat', 'vatHint', 'vendor', 'save', 'discard', 'aiNote', 'noKey'] as const)
            .map((k) => [k, t(`rc_${k}`)])
            .concat([['title', t('rcTitle')], ['lead', t('rcLead')], ['date', t('e_date')], ['category', t('e_category')], ['amount', t('e_amount')], ['description', t('e_description')], ['choose', t('choose')],
              ['r_receiptFile', t('r_receiptFile')], ['r_receiptSize', t('r_receiptSize')], ['r_receiptStore', t('r_receiptStore')], ['r_error', t('r_error')]])) as Parameters<typeof ReceiptScan>[0]['labels']} />
      </section>

      <section className="rounded-card border border-line bg-raised p-4 sm:p-6" aria-labelledby="add-h">
        <h2 id="add-h" className="font-display text-lg font-extrabold">{t('expAdd', { season: season.name })}</h2>
        <form action={addExpense} className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1.2fr_1fr_2fr_auto] lg:items-end" data-expense-form>
          <input type="hidden" name="season_id" value={season.id} />
          <label className="grid gap-1 text-sm font-semibold">{t('e_date')}<input type="date" name="incurred_on" required defaultValue={defaultDay} className={input} /></label>
          <label className="grid gap-1 text-sm font-semibold">{t('e_category')}
            <select name="category" required defaultValue={cat ?? ''} className={input}><option value="" disabled>{t('choose')}</option>{COST_CATEGORIES.map((c) => <option key={c} value={c}>{t(`cat_${c}`)}</option>)}</select></label>
          <label className="grid gap-1 text-sm font-semibold">{t('e_amount')}<input name="amount" required inputMode="decimal" placeholder="0,00" className={`${input} text-end`} data-expense-amount /></label>
          <label className="grid gap-1 text-sm font-semibold">{t('e_description')}<input name="description" maxLength={200} placeholder={t('e_descriptionEg')} className={input} /></label>
          <button className="min-h-10 rounded-full bg-accent px-6 font-display font-bold text-on-accent hover:brightness-110">{t('e_add')}</button>
        </form>
      </section>

      <section className="rounded-card border border-line bg-raised p-4 sm:p-6" aria-labelledby="list-h">
        <h2 id="list-h" className="font-display text-lg font-extrabold">{t('expList')}</h2>
        <nav className="mt-3 flex flex-wrap gap-2" aria-label={t('e_category')}>
          {[undefined, ...COST_CATEGORIES].map((c) => (
            <a key={c ?? 'all'} href={href(c)} aria-current={c === cat ? 'page' : undefined} data-exp-filter={c ?? 'all'}
              className={`inline-flex min-h-9 items-center rounded-full border-2 px-3 text-sm font-semibold ${c === cat ? 'border-accent bg-accent text-on-accent' : 'border-line hover:border-accent'}`}>{c ? t(`cat_${c}`) : t('all')}</a>
          ))}
        </nav>
        {rows.length ? (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm" data-expenses>
              <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
                <tr><th scope="col" className="px-2 py-2 text-start">{t('e_date')}</th><th scope="col" className="px-2 py-2 text-start">{t('e_category')}</th><th scope="col" className="px-2 py-2 text-start">{t('e_description')}</th><th scope="col" className="px-2 py-2 text-end">{t('e_amount')}</th><th scope="col"><span className="sr-only">{t('b_actions')}</span></th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((e) => (
                  <tr key={e.id} data-expense={e.category}>
                    <td className="whitespace-nowrap px-2 py-2">{fmt.date.format(new Date(`${e.incurred_on}T12:00:00Z`))}</td>
                    <td className="px-2 py-2">{t(`cat_${e.category}`)}</td>
                    <td className="px-2 py-2">
                      <span className="flex items-start gap-2">
                        <span className="grid min-w-0 flex-1"><span dir="auto">{e.description ?? '–'}</span>
                          {e.vendor || e.vat_cents ? <span className="text-xs text-muted"><bdi>{e.vendor ?? ''}</bdi>{e.vendor && e.vat_cents != null ? ' · ' : ''}{e.vat_cents != null ? t('rc_vatShort', { amount: eur(e.vat_cents) }) : ''}</span> : null}</span>
                        {e.receipt_path ? <a href={`/api/finance/receipt/${e.id}`} target="_blank" rel="noopener" title={e.receipt_name ?? t('rc_open')} aria-label={`${t('rc_open')}: ${e.receipt_name ?? ''}`}
                          className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full border border-line px-2.5 text-xs font-bold text-pitch hover:border-accent" data-receipt-link>
                          <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M6 2.5h9l4 4V21l-2.2-1.4L14.6 21l-2.3-1.4L10 21l-2.2-1.4L5.6 21 5 20.6V3a.5.5 0 0 1 .5-.5ZM9 9h6M9 13h6" /></svg>{t('rc_receipt')}</a> : null}
                      </span>
                    </td>
                    <td className="px-2 py-2 text-end tabular-nums">{eur(e.amount_cents)}</td>
                    <td className="px-2 py-2 text-end">
                      <form action={deleteExpense}><input type="hidden" name="id" value={e.id} /><input type="hidden" name="season_id" value={season.id} />
                        <button className="min-h-8 rounded-full border border-danger px-3 text-xs font-bold text-danger hover:bg-danger/10" data-delete-expense>{t('e_delete')}</button></form>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-line font-bold">
                <tr data-exp-sum><th scope="row" colSpan={3} className="px-2 py-2 text-start">{t('total')}</th><td className="px-2 py-2 text-end tabular-nums">{eur(rows.reduce((a, e) => a + e.amount_cents, 0))}</td><td /></tr>
              </tfoot>
            </table>
          </div>
        ) : <p className="mt-3 text-muted" data-exp-empty>{t('expNone')}</p>}
      </section>
    </div>
  );
}
