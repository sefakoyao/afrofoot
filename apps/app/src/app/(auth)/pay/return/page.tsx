import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { syncMobilePay } from '@/lib/mobilepay-sync';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('me'))('howToPay'), robots: { index: false } };
}

/**
 * Where MobilePay sends the player back (returnUrl). The page asks MobilePay for the payment's state (never trusts the
 * address), captures an approved payment and records it on the invoice, then says what happened.
 */
export default async function PayReturnPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const ref = typeof sp.ref === 'string' ? sp.ref : '';
  const [t, { state, code }] = await Promise.all([getTranslations('me'), syncMobilePay(ref)]);
  const again = code ? `/pay?code=${encodeURIComponent(code)}` : '/pay';
  const pill = 'inline-flex min-h-11 items-center justify-center rounded-full px-6 font-display font-bold';

  const [title, lead, tone] =
    state === 'captured' ? [t('mpThanks'), t('mpThanksLead'), 'border-accent/50']
    : state === 'refund_needed' ? [t('mpThanks'), t('mpRefund'), 'border-accent/50']
    : state === 'created' || state === 'authorized' ? [t('mpWaiting'), t('mpWaitingLead'), 'border-line']
    : [t('mpFailed'), t('mpCancelled'), 'border-danger/40 bg-danger/5'];

  return (
    <div className="grid gap-4" data-mp-return={state}>
      <h1 className="font-display text-2xl font-extrabold">{title}</h1>
      <p className={`rounded-card border-2 p-4 ${tone}`} role="status">{lead}</p>
      <div className="flex flex-wrap gap-3">
        {state === 'created' || state === 'authorized'
          ? <Link href={`/pay/return?ref=${encodeURIComponent(ref)}`} prefetch={false} className={`${pill} bg-accent text-on-accent hover:brightness-110`}>{t('mpRefresh')}</Link>
          : state === 'captured' || state === 'refund_needed' ? null
          : <Link href={again} className={`${pill} bg-accent text-on-accent hover:brightness-110`}>{t('mpTryAgain')}</Link>}
        <Link href="/me/membership" className={`${pill} border-2 border-fg hover:bg-fg hover:text-raised`}>{t('mpToMembership')}</Link>
      </div>
    </div>
  );
}
