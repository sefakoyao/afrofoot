import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { LOCALE_LABELS, isLocale, type Locale } from '@afrofoot/i18n';

// the applicant's language, whatever the admin's own language is (static imports, as in i18n/request.ts)
const loaders: Record<Locale, () => Promise<{ default: { reply: Record<string, string> } }>> = {
  en: () => import('@afrofoot/i18n/messages/en.json'),
  fi: () => import('@afrofoot/i18n/messages/fi.json'),
  fr: () => import('@afrofoot/i18n/messages/fr.json'),
  ar: () => import('@afrofoot/i18n/messages/ar.json'),
};

/**
 * Replying to try-out applicants (Admin → Requests → Tryouts, migration 0082): the ready texts in the applicant's
 * language, and each applicant's history (emails and WhatsApp chats started from the app).
 */
export const TEMPLATES = ['invite', 'waitlist', 'decline', 'welcome', 'custom'] as const;
export type Template = (typeof TEMPLATES)[number];
export type ReplyTexts = Record<Template, { subject: string; body: string }>;

/** The ready texts in the applicant's language (English when the language is unknown), with {name}, {date}, {time}, {place}, {app}. */
export async function replyTexts(locale: string | null | undefined): Promise<{ texts: ReplyTexts; intl: string; locale: string }> {
  const l = locale && isLocale(locale) ? locale : 'en';
  const m = (await loaders[l]()).default.reply;
  const en = l === 'en' ? m : (await loaders.en()).default.reply;
  const pick = (k: string) => m[k] ?? en[k] ?? '';
  const texts = Object.fromEntries(TEMPLATES.map((k) => [k, { subject: pick(`${k}_s`), body: pick(`${k}_b`) }])) as ReplyTexts;
  return { texts, intl: LOCALE_LABELS[l].intl, locale: l };
}

/** One ready text (messages → reply) in a person's own language, English when it is missing there. */
export async function messageTexts(locale: string | null | undefined): Promise<(key: string) => string> {
  const m = (await loaders[locale && isLocale(locale) ? locale : 'en']()).default.reply;
  const en = (await loaders.en()).default.reply;
  return (k) => m[k] ?? en[k] ?? '';
}

export interface Sent {
  id: string; request_id: string; channel: 'email' | 'whatsapp'; template: Template; subject: string | null; body: string; to: string;
  at: string; by: string | null; status: string | null; error: string | null;
}

/** The history of these applicants, newest first; null when migration 0082 is not installed. */
export async function applicantHistory(db: SupabaseClient, ids: string[]): Promise<Map<string, Sent[]> | null> {
  const out = new Map<string, Sent[]>();
  if (!ids.length) return out;
  const { data, error } = await db.from('applicant_messages')
    .select('id, request_id, channel, template, subject, body, to_address, created_at, outbox_id, profiles!applicant_messages_sent_by_fkey(first_name, last_name)')
    .in('request_id', ids).order('created_at', { ascending: false }).limit(500);
  if (error) return null;
  const rows = (data ?? []) as unknown as { id: string; request_id: string; channel: 'email' | 'whatsapp'; template: Template; subject: string | null; body: string; to_address: string; created_at: string; outbox_id: string | null; profiles: { first_name: string; last_name: string } | null }[];
  const outIds = rows.map((r) => r.outbox_id).filter((x): x is string => !!x);
  const { data: ob } = outIds.length ? await db.from('email_outbox').select('id, status, error').in('id', outIds) : { data: [] };
  const st = new Map(((ob ?? []) as { id: string; status: string; error: string | null }[]).map((o) => [o.id, o]));
  for (const r of rows) {
    const list = out.get(r.request_id) ?? [];
    list.push({ id: r.id, request_id: r.request_id, channel: r.channel, template: r.template, subject: r.subject, body: r.body, to: r.to_address, at: r.created_at,
      by: r.profiles ? `${r.profiles.first_name} ${r.profiles.last_name}`.trim() : null, status: r.outbox_id ? st.get(r.outbox_id)?.status ?? null : null, error: r.outbox_id ? st.get(r.outbox_id)?.error ?? null : null });
    out.set(r.request_id, list);
  }
  return out;
}
