'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireArea } from '@/lib/auth';
import { getSupabase } from '@/lib/supabase/server';

/**
 * Admin → Finance → Other invoices (migration 0085): contacts, invoice models, and invoices to sponsors and other
 * customers. Every form is checked here (zod, the same limits as the database) and again by the database (RLS, checks).
 */
const PAGE = '/admin/finance/other';
const uuid = z.string().uuid();
const opt = (max: number) => z.string().trim().max(max).transform((v) => v || null);
const cents = z.string().trim().regex(/^\d{1,6}([.,]\d{1,2})?$/, 'o_amount').transform((v) => Math.round(Number(v.replace(',', '.')) * 100)).refine((c) => c >= 1, 'o_amount');
const vat = z.string().trim().regex(/^\d{1,2}([.,]\d{1,2})?$/, 'o_vat').transform((v) => Number(v.replace(',', '.'))).refine((n) => n <= 50, 'o_vat');
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'o_date');

function go(tab: string, result: string, extra: Record<string, string> = {}): never {
  redirect(`${PAGE}?${new URLSearchParams({ tab, result, ...extra })}`);
}
async function db(tab: string) {
  await requireArea('admin');
  const supabase = await getSupabase();
  if (!supabase) go(tab, 'o_error');
  return supabase;
}
const fail = (tab: string, error: { code?: string; message?: string }): never => {
  console.error('[other-invoices] refused', { tab, code: error.code, message: error.message });
  go(tab, error.code === '42P01' || error.code === 'PGRST205' || error.code === 'PGRST202' ? 'o_notReady' : error.code === '23505' ? 'o_duplicate'
    : error.code === '23514' || error.code === '22023' ? 'o_invalid' : error.code === '42501' ? 'o_notAllowed' : 'o_error');
};
const done = (tab: string, result: string, extra: Record<string, string> = {}): never => { revalidatePath(PAGE); go(tab, result, extra); };

// ---------- contacts ----------
const contactSchema = z.object({
  kind: z.enum(['business', 'association', 'individual']),
  name: z.string().trim().min(2, 'o_name').max(160, 'o_name'),
  contact_person: opt(120), street: opt(160), postal_code: opt(20), city: opt(80),
  country: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, 'o_country'),
  business_id: z.string().trim().refine((v) => v === '' || /^[0-9]{7}-[0-9]$/.test(v), 'o_businessId').transform((v) => v || null),
  vat_id: z.string().transform((v) => v.replace(/\s+/g, '').toUpperCase()).refine((v) => v === '' || /^[A-Z]{2}[0-9A-Z]{2,13}$/.test(v), 'o_vatId').transform((v) => v || null),
  email: z.string().trim().refine((v) => v === '' || z.string().email().safeParse(v).success, 'o_email').transform((v) => v || null),
  phone: z.string().trim().refine((v) => v === '' || /^\+[0-9][0-9 ()-]{5,19}$/.test(v), 'o_phone').transform((v) => v || null),
  language: z.enum(['en', 'fi']),
  notes: opt(1000),
});
const contactFields = ['kind', 'name', 'contact_person', 'street', 'postal_code', 'city', 'country', 'business_id', 'vat_id', 'email', 'phone', 'language', 'notes'];
const read = (fd: FormData, keys: string[]) => Object.fromEntries(keys.map((k) => [k, String(fd.get(k) ?? '')]));

export async function saveContact(fd: FormData): Promise<void> {
  const id = String(fd.get('id') ?? '');
  const p = contactSchema.safeParse(read(fd, contactFields));
  if (!p.success) go('contacts', p.error.issues[0]?.message?.startsWith('o_') ? p.error.issues[0].message : 'o_invalid', id ? { edit: id } : {});
  const supabase = await db('contacts');
  const row = p.data as Record<string, unknown>;
  const { error } = id ? await supabase.from('billing_contacts').update(row).eq('id', uuid.parse(id)) : await supabase.from('billing_contacts').insert(row);
  if (error) fail('contacts', error);
  done('contacts', id ? 'o_contactSaved' : 'o_contactAdded');
}

export async function archiveContact(fd: FormData): Promise<void> {
  const id = uuid.safeParse(fd.get('id'));
  if (!id.success) go('contacts', 'o_invalid');
  const supabase = await db('contacts');
  const { error } = await supabase.from('billing_contacts').update({ archived_at: fd.get('restore') === '1' ? null : new Date().toISOString() }).eq('id', id.data);
  if (error) fail('contacts', error);
  done('contacts', fd.get('restore') === '1' ? 'o_restored' : 'o_archived');
}

// ---------- models ----------
const modelSchema = z.object({
  name: z.string().trim().min(2, 'o_name').max(120, 'o_name'),
  description: z.string().trim().min(2, 'o_description').max(200, 'o_description'),
  note: opt(200),
  unit: z.enum(['pcs', 'h', 'day', 'month']),
  amount: cents, vat,
  terms_days: z.coerce.number().int().min(0, 'o_terms').max(120, 'o_terms'),
});

export async function saveModel(fd: FormData): Promise<void> {
  const id = String(fd.get('id') ?? '');
  const p = modelSchema.safeParse(read(fd, ['name', 'description', 'note', 'unit', 'amount', 'vat', 'terms_days']));
  if (!p.success) go('models', p.error.issues[0]?.message?.startsWith('o_') ? p.error.issues[0].message : 'o_invalid', id ? { edit: id } : {});
  const row = { name: p.data.name, description: p.data.description, note: p.data.note, unit: p.data.unit, amount_cents: p.data.amount, vat_percent: p.data.vat, terms_days: p.data.terms_days };
  const supabase = await db('models');
  const { error } = id ? await supabase.from('invoice_models').update(row).eq('id', uuid.parse(id)) : await supabase.from('invoice_models').insert(row);
  if (error) fail('models', error);
  done('models', id ? 'o_modelSaved' : 'o_modelAdded');
}

export async function archiveModel(fd: FormData): Promise<void> {
  const id = uuid.safeParse(fd.get('id'));
  if (!id.success) go('models', 'o_invalid');
  const supabase = await db('models');
  const { error } = await supabase.from('invoice_models').update({ archived_at: fd.get('restore') === '1' ? null : new Date().toISOString() }).eq('id', id.data);
  if (error) fail('models', error);
  done('models', fd.get('restore') === '1' ? 'o_restored' : 'o_archived');
}

// ---------- invoices ----------
const lineSchema = z.object({ description: z.string().trim().max(200), note: z.string().trim().max(200), quantity: z.string().trim(), unit: z.enum(['pcs', 'h', 'day', 'month']), price: z.string().trim(), vat: z.string().trim() });
const MAX_LINES = 5;

export async function createOtherInvoice(fd: FormData): Promise<void> {
  const contact = uuid.safeParse(fd.get('contact_id'));
  if (!contact.success) go('invoices', 'o_contact');
  const model = String(fd.get('model_id') ?? '');
  const issued = date.safeParse(fd.get('issued_on')), due = date.safeParse(fd.get('due_on'));
  if (!issued.success || !due.success || due.data < issued.data) go('invoices', 'o_date');
  const lines: { description: string; note: string | null; quantity: number; unit: string; unit_price_cents: number; vat_percent: number }[] = [];
  for (let i = 0; i < MAX_LINES; i++) {
    const l = lineSchema.safeParse({ description: String(fd.get(`l${i}_description`) ?? ''), note: String(fd.get(`l${i}_note`) ?? ''), quantity: String(fd.get(`l${i}_quantity`) ?? '1'),
      unit: String(fd.get(`l${i}_unit`) ?? 'pcs'), price: String(fd.get(`l${i}_price`) ?? ''), vat: String(fd.get(`l${i}_vat`) ?? '0') });
    if (!l.success) go('invoices', 'o_invalid');
    if (!l.data.description && !l.data.price) continue;
    const price = cents.safeParse(l.data.price), v = vat.safeParse(l.data.vat || '0');
    const qty = Number(l.data.quantity.replace(',', '.'));
    if (l.data.description.length < 2) go('invoices', 'o_description');
    if (!price.success) go('invoices', 'o_amount');
    if (!v.success) go('invoices', 'o_vat');
    if (!(qty > 0 && qty <= 100000)) go('invoices', 'o_quantity');
    lines.push({ description: l.data.description, note: l.data.note || null, quantity: qty, unit: l.data.unit, unit_price_cents: price.data, vat_percent: v.data });
  }
  if (!lines.length) go('invoices', 'o_noLines');
  // an invoice made before: its own number and reference, both or neither
  const number = String(fd.get('number') ?? '').trim(), reference = String(fd.get('reference') ?? '').replace(/\s+/g, '');
  if ((number === '') !== (reference === '')) go('invoices', 'o_numberRef');
  if (number && (!/^[A-Za-z0-9-]{1,40}$/.test(number) || !/^\d{4,20}$/.test(reference))) go('invoices', 'o_numberRef');
  const supabase = await db('invoices');
  const lang = z.enum(['en', 'fi']).safeParse(fd.get('language'));
  const args = {
    p_contact: contact.data, p_issued: issued.data, p_due: due.data, p_lines: lines, p_model: uuid.safeParse(model).success ? model : null,
    p_number: number || null, p_reference: reference || null, p_notes: String(fd.get('notes') ?? '').slice(0, 1000) || null,
  };
  let { data, error } = await supabase.rpc('create_other_invoice', { ...args, p_language: lang.success ? lang.data : null });
  // before 0086 the function has no language argument: the contact's language is used
  if (error?.code === 'PGRST202') ({ data, error } = await supabase.rpc('create_other_invoice', args));
  if (error) { if (/reference/.test(error.message ?? '')) go('invoices', 'o_reference'); fail('invoices', error); }
  done('invoices', 'o_created', { made: String(data) });
}

export async function setOtherInvoiceStatus(fd: FormData): Promise<void> {
  const id = uuid.safeParse(fd.get('id'));
  const status = z.enum(['unpaid', 'paid', 'cancelled']).safeParse(fd.get('status'));
  if (!id.success || !status.success) go('invoices', 'o_invalid');
  const paidOn = date.safeParse(fd.get('paid_on'));
  const supabase = await db('invoices');
  const { error } = await supabase.from('other_invoices').update({ status: status.data, ...(status.data === 'paid' && paidOn.success ? { paid_on: paidOn.data } : {}) }).eq('id', id.data);
  if (error) fail('invoices', error);
  done('invoices', status.data === 'paid' ? 'o_paid' : status.data === 'cancelled' ? 'o_cancelled' : 'o_unpaid');
}

/** 0086: the invoice's language (how its PDF is printed) can be changed; everything else stays as made. */
export async function setOtherInvoiceLanguage(fd: FormData): Promise<void> {
  const id = uuid.safeParse(fd.get('id'));
  const lang = z.enum(['en', 'fi']).safeParse(fd.get('language'));
  if (!id.success || !lang.success) go('invoices', 'o_invalid');
  const supabase = await db('invoices');
  const { error } = await supabase.from('other_invoices').update({ language: lang.data }).eq('id', id.data);
  if (error?.code === '23514') go('invoices', 'o_needs0086');
  if (error) fail('invoices', error);
  done('invoices', 'o_language');
}
