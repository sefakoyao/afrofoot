'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { z } from 'zod';
import { requireArea } from '@/lib/auth';
import { COST_CATEGORIES } from '@/lib/finance';
import { RECEIPT_TYPES, readReceipt, type ReceiptFields, type ReceiptType } from '@/lib/receipt-ai';
import { getSupabase } from '@/lib/supabase/server';

/**
 * Admin → Finance: the season budget per cost category and the expenses (migration 0054). Checks mirror the tables:
 * amounts EUR 0–100 000 (budget) and EUR 0.01–100 000 (expense), descriptions up to 200 characters; receipts (migration
 * 0092): vendor up to 120 characters, VAT at most the amount, files in private-docs/receipts/. RLS: admins only.
 */
const uuid = z.string().uuid();
/** "1200", "1 200", "1200,50" → cents */
const cents = (min: number) => z.string().transform((v) => v.replace(/[\s ]/g, ''))
  .pipe(z.string().regex(/^\d{1,6}([.,]\d{1,2})?$/, 'r_amount')).transform((v) => Math.round(Number(v.replace(',', '.')) * 100))
  .pipe(z.number().int().min(min, 'r_amount').max(10000000, 'r_amount'));

function back(path: string, result: string, season?: string): never {
  const url = new URL(path, 'http://x');
  if (season) url.searchParams.set('season', season);
  url.searchParams.set('result', result);
  redirect(url.pathname + url.search);
}
async function db(path: string) {
  await requireArea('admin');
  const supabase = await getSupabase();
  if (!supabase) back(path, 'r_error');
  return supabase;
}

/** The six budget lines of a season at once; an empty field means no budget for that category. */
export async function saveBudget(fd: FormData): Promise<void> {
  const season = uuid.safeParse(fd.get('season_id'));
  if (!season.success) back('/admin/finance', 'r_invalid');
  const rows: { season_id: string; category: string; amount_cents: number }[] = [];
  const empty: string[] = [];
  for (const c of COST_CATEGORIES) {
    const raw = String(fd.get(`budget_${c}`) ?? '').trim();
    if (!raw) { empty.push(c); continue; }
    const p = cents(0).safeParse(raw);
    if (!p.success) back('/admin/finance', 'r_amount', season.data);
    rows.push({ season_id: season.data, category: c, amount_cents: p.data });
  }
  const supabase = await db('/admin/finance');
  if (rows.length) {
    const { error } = await supabase.from('season_budgets').upsert(rows.map((r) => ({ ...r, updated_at: new Date().toISOString() })));
    if (error) { console.error('[finance] budget refused', { code: error.code }); back('/admin/finance', 'r_error', season.data); }
  }
  if (empty.length) await supabase.from('season_budgets').delete().eq('season_id', season.data).in('category', empty);
  revalidatePath('/admin/finance');
  back('/admin/finance', 'r_budgetSaved', season.data);
}

const RECEIPT_PATH = /^receipts\/[0-9a-f-]{36}\.(pdf|jpg|png|webp)$/;
const optionalCents = z.string().transform((v) => v.replace(/[\s ]/g, '')).pipe(z.union([z.literal(''), z.string().regex(/^\d{1,6}([.,]\d{1,2})?$/, 'r_vat')]))
  .transform((v) => (v === '' ? null : Math.round(Number(v.replace(',', '.')) * 100)));
const expenseSchema = z.object({
  season_id: uuid,
  category: z.enum(COST_CATEGORIES),
  amount: cents(1),
  incurred_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'r_date'),
  description: z.string().trim().max(200, 'r_text'),
  vendor: z.string().trim().max(120, 'r_text'),
  vat: optionalCents,
  receipt_path: z.union([z.literal(''), z.string().regex(RECEIPT_PATH, 'r_invalid')]),
  receipt_name: z.string().trim().max(160, 'r_text'),
  receipt_type: z.union([z.literal(''), z.enum(RECEIPT_TYPES)]),
  read: z.enum(['', '1']),
}).refine((v) => v.vat === null || v.vat <= v.amount, { message: 'r_vat' }).refine((v) => !v.receipt_path === !v.receipt_type, { message: 'r_invalid' });
const FIELDS = ['season_id', 'category', 'amount', 'incurred_on', 'description', 'vendor', 'vat', 'receipt_path', 'receipt_name', 'receipt_type', 'read'] as const;

/**
 * Save an expense (typed by hand, or checked after reading a receipt). The season is the one the date falls in, so a receipt
 * from another season is booked there; otherwise the season chosen on the page. Receipt details need migration 0092.
 */
export async function addExpense(fd: FormData): Promise<void> {
  const p = expenseSchema.safeParse(Object.fromEntries(FIELDS.map((k) => [k, String(fd.get(k) ?? '')])));
  const season = String(fd.get('season_id') ?? '');
  if (!p.success) back('/admin/finance/expenses', p.error.issues[0]?.message?.startsWith('r_') ? p.error.issues[0].message : 'r_invalid', uuid.safeParse(season).success ? season : undefined);
  const v = p.data;
  const me = await requireArea('admin');
  const supabase = await db('/admin/finance/expenses');
  const { data: dated } = await supabase.from('seasons').select('id').lte('starts_on', v.incurred_on).gte('ends_on', v.incurred_on).order('starts_on', { ascending: false }).limit(1);
  const seasonId = (dated?.[0] as { id: string } | undefined)?.id ?? v.season_id;
  const row: Record<string, unknown> = { season_id: seasonId, category: v.category, amount_cents: v.amount, incurred_on: v.incurred_on, description: v.description || null, recorded_by: me.id };
  const extra = { vendor: v.vendor || null, vat_cents: v.vat, receipt_path: v.receipt_path || null, receipt_name: v.receipt_path ? (v.receipt_name || 'receipt') : null, receipt_type: v.receipt_type || null, read_from_receipt: v.read === '1' };
  const needsNew = v.category === 'administration' || Object.values(extra).some((x) => x !== null && x !== false);
  let { error } = await supabase.from('expenses').insert({ ...row, ...extra });
  // a database without migration 0092: the plain expense still works, a receipt or the new category does not
  if (error && (error.code === 'PGRST204' || error.code === '42703') && !needsNew) ({ error } = await supabase.from('expenses').insert(row));
  if (error) {
    console.error('[finance] expense refused', { code: error.code });
    back('/admin/finance/expenses', error.code === 'PGRST204' || error.code === '42703' || error.code === '23514' ? 'r_needs0092' : error.code === '23505' ? 'r_receiptTwice' : 'r_error', v.season_id);
  }
  revalidatePath('/admin/finance', 'layout');
  back('/admin/finance/expenses', 'r_expenseAdded', seasonId);
}

export type ScanState =
  | { status: 'idle' }
  | { status: 'error'; code: 'r_receiptFile' | 'r_receiptSize' | 'r_receiptStore' | 'r_error' }
  | { status: 'ok'; path: string; name: string; type: ReceiptType; fields: ReceiptFields | null; aiError: string | null };

const MAX_RECEIPT = 10 * 1024 * 1024;
/** The file type from its first bytes (never from the name or the browser's claim). */
function sniff(b: Buffer): ReceiptType | null {
  if (b.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  return null;
}

/**
 * Step 1 of "Add from a receipt": store the file in the private bucket (admins only) and read it. Photos are turned upright,
 * resized to at most 2400 px and kept as JPEG; PDFs are kept as they are (up to 10 MB). Nothing is booked yet.
 */
export async function scanReceipt(_prev: ScanState, fd: FormData): Promise<ScanState> {
  await requireArea('admin');
  const file = fd.get('receipt');
  if (!(file instanceof File) || file.size === 0) return { status: 'error', code: 'r_receiptFile' };
  if (file.size > MAX_RECEIPT) return { status: 'error', code: 'r_receiptSize' };
  let buf: Buffer = Buffer.from(await file.arrayBuffer());
  let type = sniff(buf);
  if (!type) return { status: 'error', code: 'r_receiptFile' };
  if (type !== 'application/pdf') {
    try { buf = await sharp(buf).rotate().resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer(); type = 'image/jpeg'; }
    catch { return { status: 'error', code: 'r_receiptFile' }; }
  }
  const supabase = await getSupabase();
  if (!supabase) return { status: 'error', code: 'r_error' };
  const path = `receipts/${randomUUID()}.${type === 'application/pdf' ? 'pdf' : 'jpg'}`;
  const { error } = await supabase.storage.from('private-docs').upload(path, buf, { contentType: type, upsert: false });
  if (error) { console.error('[finance] receipt not stored', { message: error.message }); return { status: 'error', code: 'r_receiptStore' }; }
  const name = (file.name || 'receipt').replace(/[\u0000-\u001f"\\/]/g, '').slice(0, 160) || 'receipt';
  const read = await readReceipt(buf, type);
  return { status: 'ok', path, name, type, fields: 'fields' in read ? read.fields : null, aiError: 'error' in read ? read.error : null };
}

/** "Discard": remove an uploaded receipt that was not booked (never one an expense uses). */
export async function discardReceipt(path: string): Promise<{ ok: boolean }> {
  await requireArea('admin');
  if (!RECEIPT_PATH.test(path)) return { ok: false };
  const supabase = await getSupabase();
  if (!supabase) return { ok: false };
  const { data } = await supabase.from('expenses').select('id').eq('receipt_path', path).limit(1);
  if (data?.length) return { ok: false };
  const { error } = await supabase.storage.from('private-docs').remove([path]);
  return { ok: !error };
}

export async function deleteExpense(fd: FormData): Promise<void> {
  const id = uuid.safeParse(fd.get('id'));
  const season = String(fd.get('season_id') ?? '');
  if (!id.success) back('/admin/finance/expenses', 'r_invalid');
  const supabase = await db('/admin/finance/expenses');
  const { data, error } = await supabase.from('expenses').delete().eq('id', id.data).select('*');
  if (error || !data?.length) back('/admin/finance/expenses', 'r_error', uuid.safeParse(season).success ? season : undefined);
  // its receipt goes with it (the audit trail keeps the expense's details)
  const path = (data[0] as { receipt_path?: string | null }).receipt_path;
  if (path && RECEIPT_PATH.test(path)) await supabase.storage.from('private-docs').remove([path]);
  revalidatePath('/admin/finance', 'layout');
  back('/admin/finance/expenses', 'r_expenseDeleted', uuid.safeParse(season).success ? season : undefined);
}
