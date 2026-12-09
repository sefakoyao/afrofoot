import { getLocale, getTranslations } from 'next-intl/server';
import { CURRENCY, LOCALE_LABELS, isLocale } from '@afrofoot/i18n';
import { MobilePayWebhook } from '@/components/admin/MobilePayWebhook';
import { dateFormats } from '@/lib/format';
import { mobilePayReady, mobilePayReport } from '@/lib/mobilepay';
import { getSupabase } from '@/lib/supabase/server';

const STATES = ['created', 'authorized', 'captured', 'aborted', 'expired', 'cancelled', 'failed', 'refund_needed'] as const;

/**
 * Admin → Invoices → MobilePay (0093): which settings this deployment sees (names only), the webhook, and the latest
 * MobilePay payments with their state. A payment for an invoice that was paid meanwhile is flagged for a refund.
 */
export async function MobilePayPanel() {
  const [t, fmt, rawLocale, supabase] = await Promise.all([getTranslations('inv'), dateFormats(), getLocale(), getSupabase()]);
  const tag = isLocale(rawLocale) ? LOCALE_LABELS[rawLocale].intl : 'en-GB';
  const money = new Intl.NumberFormat(tag, { style: 'currency', currency: CURRENCY });
  const report = mobilePayReport();
  const ready = mobilePayReady();
  const { data: rows, error } = supabase
    ? await supabase.from('online_payments').select('id, reference, amount_cents, captured_cents, state, created_at, payments(invoice_number, reference)').order('created_at', { ascending: false }).limit(20)
    : { data: null, error: null };
  const needs0093 = !!error && ['42P01', 'PGRST205', 'PGRST200'].includes(error.code ?? '');
  const refunds = (rows ?? []).filter((r) => r.state === 'refund_needed').length;
  return (
    <details className="rounded-card border border-line bg-raised p-6" id="mobilepay" open={refunds > 0} data-mp-panel>
      <summary className="cursor-pointer font-display text-xl font-extrabold">
        MobilePay{' '}
        <span className={`ms-2 inline-flex rounded-full px-3 py-0.5 align-middle text-xs font-bold ${ready ? 'bg-accent text-on-accent' : 'bg-surface text-muted'}`} data-mp-status={ready ? report.mode : 'off'}>
          {ready ? (report.mode === 'production' ? t('mp_live') : t('mp_test')) : t('mp_off')}
        </span>
      </summary>
      <p className="mt-1 text-sm text-muted">{t('mp_lead')}</p>
      {needs0093 ? <p className="mt-3 rounded-card bg-danger/5 p-3 text-sm" role="alert">{t('mp_needs0093')}</p> : null}
      <ul className="mt-4 grid gap-1 text-sm" data-mp-settings>
        {report.settings.map((s) => (
          <li key={s.name} className="flex flex-wrap items-center gap-2"><code dir="ltr">{s.name}</code><span className={s.set ? 'font-semibold text-pitch' : 'font-semibold text-danger'}>{s.set ? t('mp_set') : t('mp_missing')}</span></li>
        ))}
        <li className="flex flex-wrap items-center gap-2"><code dir="ltr">MOBILEPAY_WEBHOOK_SECRET</code><span className={report.webhookSecret ? 'font-semibold text-pitch' : 'text-muted'}>{report.webhookSecret ? t('mp_set') : t('mp_optional')}</span></li>
      </ul>
      <div className="mt-4 grid gap-2">
        <h3 className="font-display text-lg font-extrabold">{t('mp_webhookTitle')}</h3>
        <p className="text-sm text-muted">{t('mp_webhookLead')}</p>
        <MobilePayWebhook l={{ button: t('mp_register'), done: t('mp_registered'), exists: t('mp_exists'), secret: t('mp_secretHint'), off: t('mp_offHint'), refused: t('mp_refused') }} />
      </div>
      <h3 className="mt-6 font-display text-lg font-extrabold">{t('mp_latest')}</h3>
      {refunds ? <p className="mt-2 rounded-card border-2 border-danger/40 bg-danger/5 p-3 text-sm" role="alert" data-mp-refunds>{t('mp_refundHint', { n: refunds })}</p> : null}
      {rows?.length ? (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[32rem] text-sm">
            <thead><tr className="text-start text-muted"><th className="py-2 text-start">{t('mp_when')}</th><th className="text-start">{t('mp_invoice')}</th><th className="text-end">{t('mp_amount')}</th><th className="text-start ps-4">{t('mp_state')}</th></tr></thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => {
                const inv = (Array.isArray(r.payments) ? r.payments[0] : r.payments) as { invoice_number: string | null; reference: string | null } | null;
                const st = (STATES as readonly string[]).includes(r.state) ? r.state : 'failed';
                return (
                  <tr key={r.id} data-mp-row={st}>
                    <td className="py-2">{fmt.dateTime.format(new Date(r.created_at))}</td>
                    <td dir="ltr" className="text-start">{inv?.invoice_number ?? inv?.reference ?? '–'}</td>
                    <td className="text-end">{money.format((r.captured_cents || r.amount_cents) / 100)}</td>
                    <td className="ps-4"><span className={`inline-flex rounded-full px-3 py-0.5 text-xs font-bold ${st === 'captured' ? 'bg-pitch/15 text-pitch' : st === 'refund_needed' ? 'bg-danger/10 text-danger' : 'bg-surface'}`}>{t(`mps_${st}`)}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : <p className="mt-2 text-sm text-muted">{t('mp_none')}</p>}
    </details>
  );
}
