import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import * as z from 'zod/v4';
import { DRAFT_MODEL, draftingAvailable } from '@/lib/content/draft';
import { COST_CATEGORIES } from '@/lib/finance';

/**
 * Reads a receipt (Admin → Finance → Expenses, migration 0092): Claude looks at the PDF or photo and returns the date,
 * vendor, total, VAT, a short English description and a suggested cost category. The admin checks every field before the
 * expense is saved: nothing is booked from this answer alone. Receipts may be in Finnish or any language; the answer is
 * always in English.
 */
export const ReceiptFields = z.object({
  is_receipt: z.boolean().describe('false when the file is not a receipt, invoice or proof of payment'),
  date: z.string().nullable().describe('Payment or purchase date as YYYY-MM-DD, or null if not shown'),
  vendor: z.string().nullable().describe('Who was paid, in English where a common English name exists, e.g. "Finnish Patent and Registration Office (PRH)"; max 120 characters'),
  description: z.string().describe('What was bought or paid for, in plain English, max 200 characters, e.g. "Board change notification fee"'),
  total: z.string().nullable().describe('Total paid including VAT, as a number with a dot and two decimals, e.g. "30.00"; null if unclear'),
  vat: z.string().nullable().describe('VAT amount included in the total, e.g. "0.00"; null if not shown'),
  currency: z.string().describe('ISO currency code, e.g. EUR'),
  category: z.enum(COST_CATEGORIES).describe('team_fees: tournament or team entry fees; field_booking: pitch or hall rent; kits: shirts, balls, equipment; league_fees: federation or league fees and fines; licences: player licences and insurance through the federation; administration: registry, bank, accounting, software, postage, other office costs; other: anything else'),
  note: z.string().nullable().describe('One short sentence for the treasurer if something is unclear or unusual, otherwise null'),
});
export type ReceiptFields = z.infer<typeof ReceiptFields>;

const SYSTEM = `You read receipts for the treasurer of Afro Foot Club ry, an amateur football club in Helsinki, Finland.
Receipts are often in Finnish (e.g. "Kuitti", "Yhteensä" = total, "ALV" = VAT, "Maksupäivä" = payment date, "Maksun saaja" = payee).
Extract exactly what the document shows. Write the description and vendor in clear English. Never invent amounts or dates: use null
when a value is not on the document. Amounts are what the club paid, VAT included. If the document is not a receipt, invoice or
proof of payment, set is_receipt to false.`;

export const RECEIPT_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'] as const;
export type ReceiptType = (typeof RECEIPT_TYPES)[number];
export const receiptReadingAvailable = draftingAvailable;

let client: Anthropic | null = null;

export async function readReceipt(file: Buffer, type: ReceiptType): Promise<{ fields: ReceiptFields } | { error: 'no_key' | 'refused' | 'invalid' | 'bad_key' | 'busy' | 'api' }> {
  if (!receiptReadingAvailable()) return { error: 'no_key' };
  client ??= new Anthropic({ apiKey: (process.env['ANTHROPIC' + '_API_KEY'] ?? '').trim() });
  const data = file.toString('base64');
  const doc = type === 'application/pdf'
    ? { type: 'document' as const, source: { type: 'base64' as const, media_type: 'application/pdf' as const, data } }
    : { type: 'image' as const, source: { type: 'base64' as const, media_type: type, data } };
  try {
    const res = await client.beta.messages.parse({
      model: DRAFT_MODEL,
      max_tokens: 2000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
      output_config: { effort: 'low', format: zodOutputFormat(ReceiptFields) },
      messages: [{ role: 'user', content: [doc, { type: 'text', text: 'Read this receipt.' }] }],
    });
    if (res.stop_reason === 'refusal') return { error: 'refused' };
    const parsed = ReceiptFields.safeParse(res.parsed_output);
    return parsed.success ? { fields: parsed.data } : { error: 'invalid' };
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return { error: 'bad_key' };
    if (e instanceof Anthropic.RateLimitError) return { error: 'busy' };
    console.error('[receipt] reading failed', { message: e instanceof Error ? e.message : String(e) });
    return { error: 'api' };
  }
}
