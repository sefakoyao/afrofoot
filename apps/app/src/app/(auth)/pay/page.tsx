import { encodeEmail } from '@afrofoot/ui/email';
import { ProtectedEmail } from '@afrofoot/ui/protected-email';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { MpNotice } from '@/components/MpNotice';
import { PayDetails, type PayItem } from '@/components/PayDetails';
import { loadBilling } from '@/lib/invoice/data';
import { mobilePayReady } from '@/lib/mobilepay';
import { getSupabase } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('me'))('howToPay') };
}

type Found = { kind: 'open'; item: PayItem } | { kind: 'paid'; number: string } | { kind: 'none' } | null;

/**
 * Public payment page (no sign-in): players whose sign-in is blocked for overdue fees (migration 0022) can still pay.
 * Shows the club's public account details (site_settings 'billing', is_public). With ?code= (0093) it finds one invoice
 * by its invoice or reference number and shows what is needed to pay it - amount, reference, barcode, MobilePay -
 * never a name. A player's other invoices stay behind sign-in.
 */
export default async function PayPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const [t, supabase] = await Promise.all([getTranslations('me'), getSupabase()]);
  const billing = supabase ? await loadBilling(supabase) : null;
  const code = typeof sp.code === 'string' ? sp.code.trim().slice(0, 30) : '';

  let found: Found = null;
  if (code && supabase) {
    const { data, error } = await supabase.rpc('lookup_invoice', { p_code: code });
    const row = (Array.isArray(data) ? data[0] : data) as { payment_id: string; invoice_number: string | null; reference: string | null; open_cents: number; due_on: string | null; is_paid: boolean; overdue: boolean } | undefined;
    if (error) found = null; // 0093 not run yet: the search form stays, the bank details still show
    else if (!row) found = { kind: 'none' };
    else if (row.is_paid || row.open_cents <= 0) found = { kind: 'paid', number: row.invoice_number ?? row.reference ?? code };
    else if (row.reference) found = { kind: 'open', item: { id: row.payment_id, invoiceNumber: row.invoice_number, reference: row.reference, amountCents: row.open_cents, dueOn: row.due_on, overdue: row.overdue } };
    else found = { kind: 'none' };
  }
  const input = 'min-h-11 w-full min-w-0 rounded-card border border-line bg-raised px-4 text-base';

  return (
    <div className="grid gap-4">
      <h1 className="font-display text-2xl font-extrabold">{t('howToPay')}</h1>
      <p className="text-muted">{t('payPublicLead')}</p>

      <form method="get" action="/pay" className="grid gap-2 rounded-card border-2 border-accent/50 p-4" role="search" data-pay-find>
        <label htmlFor="pay-code" className="font-display text-lg font-extrabold">{t('findTitle')}</label>
        <p className="text-sm text-muted">{t('findLead')}</p>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <input id="pay-code" name="code" defaultValue={code} required minLength={3} maxLength={30} inputMode="text" autoComplete="off" dir="ltr"
            placeholder="2026-00012" className={input} />
          <button className="inline-flex min-h-11 items-center rounded-full bg-accent px-5 font-display font-bold text-on-accent hover:brightness-110">{t('findButton')}</button>
        </div>
      </form>

      <MpNotice code={sp.mp} />
      {found?.kind === 'none' ? <p role="status" className="rounded-card border-2 border-danger/40 bg-danger/5 p-4" data-pay-none>{t('findNone')}</p> : null}
      {found?.kind === 'paid' ? <p role="status" className="rounded-card border-2 border-accent/50 p-4" data-pay-paid>{t('findPaid', { number: found.number })}</p> : null}

      {billing
        ? <PayDetails billing={billing} items={found?.kind === 'open' ? [found.item] : undefined} mobilePay={found?.kind === 'open' && mobilePayReady() ? 'pay' : undefined} />
        : <p className="rounded-card bg-surface p-4">{t('payNotReady')}</p>}
      <p className="text-sm text-muted">{t('payPublicRef')}</p>
      {billing?.email ? <p className="text-sm">{t('payContact')} <ProtectedEmail code={encodeEmail(billing.email)} fallback={t('mailJs')} className="font-semibold text-pitch underline" />{billing.phone ? <> · <a href={`tel:${billing.phone.replace(/\s+/g, '')}`} dir="ltr" className="font-semibold text-pitch underline">{billing.phone}</a></> : null}</p> : null}
      <Link href="/login" className="text-center text-sm font-semibold text-pitch underline underline-offset-2">{t('payBackToLogin')}</Link>
    </div>
  );
}
