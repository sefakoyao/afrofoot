import { NextResponse, type NextRequest } from 'next/server';
import { verifyWebhook } from '@/lib/mobilepay';
import { syncMobilePay } from '@/lib/mobilepay-sync';
import { serviceClient } from '@/lib/supabase/service';

export const dynamic = 'force-dynamic';

/**
 * MobilePay webhook (registered by an admin on Admin → Invoices → MobilePay). The body only says which payment changed:
 * its state is read back from the MobilePay API before anything is recorded, so a forged call cannot mark an invoice
 * paid. With MOBILEPAY_WEBHOOK_SECRET set, the signature must also match. Each event is logged once (payment_events).
 */
export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (raw.length > 20_000) return new NextResponse(null, { status: 413 });
  const url = new URL(req.url);
  const signed = verifyWebhook(req.headers, `${url.pathname}${url.search}`, raw);
  if (signed === false) return new NextResponse(null, { status: 401 });

  let body: { reference?: unknown; name?: unknown; timestamp?: unknown; pspReference?: unknown };
  try { body = JSON.parse(raw) as typeof body; } catch { return new NextResponse(null, { status: 400 }); }
  const reference = typeof body.reference === 'string' ? body.reference : '';
  if (!/^[A-Za-z0-9-]{8,50}$/.test(reference)) return NextResponse.json({ ok: true });

  const db = serviceClient();
  if (db) {
    const eventId = `${reference}:${String(body.name ?? '').slice(0, 20)}:${String(body.timestamp ?? '').slice(0, 40)}:${String(body.pspReference ?? '').slice(0, 60)}`;
    const { data: op } = await db.from('online_payments').select('payment_id').eq('reference', reference).maybeSingle();
    const { error } = await db.from('payment_events').insert({ provider: 'mobilepay', event_id: eventId, payment_id: op?.payment_id ?? null, payload: body });
    if (error && error.code === '23505') return NextResponse.json({ ok: true, duplicate: true });
    if (!op) return NextResponse.json({ ok: true });
    const { state } = await syncMobilePay(reference);
    await db.from('payment_events').update({ processed_at: new Date().toISOString() }).eq('provider', 'mobilepay').eq('event_id', eventId);
    return NextResponse.json({ ok: true, state });
  }
  return NextResponse.json({ ok: true });
}
