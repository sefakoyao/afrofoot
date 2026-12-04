import { NextResponse, type NextRequest } from 'next/server';
import { getMember, isVerifiedAdmin } from '@/lib/auth';
import { loadBilling } from '@/lib/invoice/data';
import { renderOtherInvoicePdf, type OtherInvoicePdf } from '@/lib/invoice/other-pdf';
import { getSupabase } from '@/lib/supabase/server';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** PDF of an invoice to a sponsor or other customer (migration 0085). Admins only; the database checks again (RLS). */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const member = await getMember();
  if (!member || !isVerifiedAdmin(member)) return NextResponse.redirect(new URL('/login', request.nextUrl.origin));
  if (!UUID.test(id)) return new NextResponse('Not found', { status: 404 });
  const supabase = await getSupabase();
  if (!supabase) return new NextResponse('Not available', { status: 503 });
  const { data } = await supabase.from('other_invoices')
    .select('number, reference, issued_on, due_on, status, paid_on, language, customer, other_invoice_lines(position, description, note, quantity, unit, unit_price_cents, vat_percent)')
    .eq('id', id).maybeSingle();
  if (!data) return new NextResponse('Not found', { status: 404 });
  const billing = await loadBilling(supabase);
  const inv: OtherInvoicePdf = {
    number: data.number, reference: data.reference, issuedOn: data.issued_on, dueOn: data.due_on, status: data.status, paidOn: data.paid_on,
    language: ['fi', 'en'].includes(request.nextUrl.searchParams.get('lang') ?? '') ? request.nextUrl.searchParams.get('lang') as 'fi' | 'en' : data.language === 'fi' ? 'fi' : 'en', customer: data.customer as OtherInvoicePdf['customer'],
    lines: ((data.other_invoice_lines ?? []) as { position: number; description: string; note: string | null; quantity: number; unit: string; unit_price_cents: number; vat_percent: number }[])
      .sort((a, b) => a.position - b.position)
      .map((l) => ({ description: l.description, note: l.note, quantity: Number(l.quantity), unit: l.unit, unitPriceCents: l.unit_price_cents, vatPercent: Number(l.vat_percent) })),
    contactPerson: billing.contact_person || `${member.firstName} ${member.lastName}`.trim(),
  };
  const pdf = await renderOtherInvoicePdf(billing, inv);
  const name = `${inv.language === 'fi' ? 'LASKU' : 'INVOICE'}_${inv.number.replace(/[^A-Za-z0-9-]/g, '')}_${(inv.customer.name ?? '').replace(/[^A-Za-z0-9]+/g, '_').slice(0, 40)}.pdf`;
  return new NextResponse(Buffer.from(pdf), {
    headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${name}"`, 'Cache-Control': 'private, no-store' },
  });
}
