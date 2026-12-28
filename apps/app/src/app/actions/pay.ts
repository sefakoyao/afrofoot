'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireArea } from '@/lib/auth';
import { createPayment, listWebhooks, mobilePayReady, newReference, registerWebhook } from '@/lib/mobilepay';
import { serviceClient } from '@/lib/supabase/service';

async function appOrigin(): Promise<string> {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, '');
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3001';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}

const startSchema = z.object({
  payment: z.string().uuid(),
  back: z.enum(['pay', 'me']).default('pay'),
});

/**
 * Starts a MobilePay payment for what is still owed on one invoice and sends the browser to MobilePay.
 * Open to everyone (the public payment page, also for players whose sign-in is blocked): it can only pay an open
 * invoice of the club, for the amount the database computes. Anything else goes back with ?mp=error.
 */
export async function startMobilePay(fd: FormData): Promise<void> {
  const parsed = startSchema.safeParse({ payment: fd.get('payment'), back: fd.get('back') ?? undefined });
  const back = parsed.success ? parsed.data.back : 'pay';
  const fail = (code: string | null, why: string) => redirect(back === 'me' ? `/me/membership?mp=${why}#how-to-pay` : `/pay?${code ? `code=${encodeURIComponent(code)}&` : ''}mp=${why}`);
  if (!parsed.success) return fail(null, 'error');
  const db = serviceClient();
  if (!db || !mobilePayReady()) return fail(null, 'off');

  // only the invoice's number, reference and status are read (no name)
  const { data: inv } = await db.from('payments').select('id, invoice_number, reference, status').eq('id', parsed.data.payment).maybeSingle();
  const code: string | null = inv?.invoice_number ?? inv?.reference ?? null;
  if (!inv) return fail(code, 'error');
  if (inv.status === 'paid') return fail(code, 'paid');
  if (inv.status === 'cancelled') return fail(null, 'error');

  const reference = newReference(code ?? 'invoice');
  const { data: amount, error } = await db.rpc('begin_online_payment', { p_payment: inv.id, p_reference: reference });
  if (error || typeof amount !== 'number') {
    if (error?.code === '23514') return fail(code, 'paid');
    console.error('[mobilepay] begin', error?.code, error?.message);
    return fail(code, error?.code === 'PGRST202' || error?.code === '42883' ? 'off' : 'error');
  }
  let url: string;
  try {
    url = await createPayment({
      reference,
      amountCents: amount,
      description: `Afro Foot Club ${inv.invoice_number ? `invoice ${inv.invoice_number}` : `reference ${inv.reference ?? ''}`}`.trim(),
      returnUrl: `${await appOrigin()}/pay/return?ref=${reference}`,
    });
  } catch (e) {
    console.error('[mobilepay] create', e instanceof Error ? e.message : e);
    await db.rpc('mark_online_payment', { p_reference: reference, p_state: 'failed' });
    return fail(code, 'error');
  }
  redirect(url);
}

export type WebhookState = { ok: boolean; secret?: string; error?: 'off' | 'refused' | 'exists'; url?: string };

/** Admin: registers this app's webhook address with MobilePay. The signing secret is shown once, to be put in Vercel. */
export async function registerMobilePayWebhook(_prev: WebhookState, _fd: FormData): Promise<WebhookState> {
  await requireArea('admin');
  if (!mobilePayReady()) return { ok: false, error: 'off' };
  const url = `${await appOrigin()}/api/pay/mobilepay`;
  try {
    const existing = await listWebhooks();
    if (existing.webhooks?.some((w) => w.url === url)) return { ok: true, error: 'exists', url };
    const res = await registerWebhook(url);
    return { ok: true, secret: res.secret, url };
  } catch (e) {
    console.error('[mobilepay] register webhook', e instanceof Error ? e.message : e);
    return { ok: false, error: 'refused', url };
  }
}
