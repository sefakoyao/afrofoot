import 'server-only';
import { capturePayment, getPayment, type MpPayment } from '@/lib/mobilepay';
import { serviceClient } from '@/lib/supabase/service';

export type SyncState = 'created' | 'authorized' | 'captured' | 'aborted' | 'expired' | 'cancelled' | 'failed' | 'refund_needed' | 'unknown';

const MAP: Record<MpPayment['state'], SyncState> = { CREATED: 'created', AUTHORIZED: 'authorized', ABORTED: 'aborted', EXPIRED: 'expired', TERMINATED: 'cancelled' };

/**
 * Brings one MobilePay attempt up to date. The state always comes from the MobilePay API (never from the browser or a
 * webhook body). An authorized payment is captured at once (a membership fee is due now) and recorded on the invoice.
 * Returns the attempt's state and the invoice it belongs to.
 */
export async function syncMobilePay(reference: string): Promise<{ state: SyncState; code: string | null }> {
  const db = serviceClient();
  if (!db || !/^[A-Za-z0-9-]{8,50}$/.test(reference)) return { state: 'unknown', code: null };
  const { data: row } = await db.from('online_payments').select('state, amount_cents, payments(invoice_number, reference)').eq('reference', reference).maybeSingle();
  if (!row) return { state: 'unknown', code: null };
  const inv = (Array.isArray(row.payments) ? row.payments[0] : row.payments) as { invoice_number: string | null; reference: string | null } | null;
  const code = inv?.invoice_number ?? inv?.reference ?? null;
  if (row.state === 'captured' || row.state === 'refund_needed') return { state: row.state, code };

  let mp: MpPayment;
  try {
    mp = await getPayment(reference);
  } catch (e) {
    console.error('[mobilepay] get payment', reference, e instanceof Error ? e.message : e);
    return { state: row.state as SyncState, code };
  }
  let state = MAP[mp.state] ?? 'failed';
  if (mp.state === 'AUTHORIZED') {
    const authorized = mp.aggregate?.authorizedAmount?.value ?? 0;
    let captured = mp.aggregate?.capturedAmount?.value ?? 0;
    const cancelled = mp.aggregate?.cancelledAmount?.value ?? 0;
    if (captured < authorized - cancelled) {
      try {
        const after = await capturePayment(reference, authorized - cancelled - captured);
        captured = after.aggregate?.capturedAmount?.value ?? authorized - cancelled;
      } catch (e) {
        console.error('[mobilepay] capture', reference, e instanceof Error ? e.message : e);
      }
    }
    if (captured > 0) {
      const { data, error } = await db.rpc('settle_online_payment', { p_reference: reference, p_captured: captured, p_psp: mp.pspReference ?? null });
      if (error) {
        console.error('[mobilepay] settle', reference, error.code, error.message);
        return { state: 'authorized', code };
      }
      return { state: data as SyncState, code };
    }
    state = 'authorized';
  }
  const { error } = await db.rpc('mark_online_payment', { p_reference: reference, p_state: state, p_psp: mp.pspReference ?? null });
  if (error) console.error('[mobilepay] mark', reference, error.code, error.message);
  return { state, code };
}
