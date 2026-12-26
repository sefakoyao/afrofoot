'use server';

import { getTranslations } from 'next-intl/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requirePublisher } from '@/lib/auth';
import { LANG_NAMES, TEXT_LOCALES, checkText, textByKey, type TextLocale } from '@/lib/site-texts';
import { getSupabase } from '@/lib/supabase/server';

/**
 * Website → Page texts (migration 0108), under /admin/content and /content. Since 0.150.0 the page is not loaded again: each
 * action answers with what it saved ("locale|key" → the text now on the website) and what is wrong. A text equal to its
 * default removes the saved one; any other is checked (placeholders, plain text, a valid message). RLS decides who may
 * (admins and the communications people).
 */
export type TextsResult = { ok: boolean; notice: string; saved: Record<string, string>; errors: Record<string, string> };

const idOf = (l: string, key: string) => `${l}|${key}`;
const refresh = () => { revalidatePath('/admin/content/texts'); revalidatePath('/content/texts'); };
type DbError = { code?: string; message?: string };
async function failed(result: 'tx_invalid' | DbError): Promise<TextsResult> {
  const t = await getTranslations('txt');
  if (typeof result !== 'string') console.error('[texts] save refused', { code: result.code, message: result.message });
  const key = typeof result === 'string' ? result : result.code === '42501' ? 'tx_notAllowed' : result.code === '42P01' ? 'tx_notReady' : 'tx_error';
  return { ok: false, notice: t(key), saved: {}, errors: {} };
}

const Changes = z.array(z.object({ locale: z.enum(TEXT_LOCALES), key: z.string().max(160), value: z.string().max(20000) })).min(1).max(1000);

/** Every changed text of the page at once. The correct ones are saved together; the others come back with the reason. */
export async function saveSiteTexts(input: { locale: string; key: string; value: string }[]): Promise<TextsResult> {
  await requirePublisher();
  const p = Changes.safeParse(input);
  if (!p.success) return failed('tx_invalid');
  const supabase = await getSupabase();
  if (!supabase) return failed({});
  const t = await getTranslations('txt');
  const saved: Record<string, string> = {}, errors: Record<string, string> = {};
  const write = new Map<string, { locale: TextLocale; key: string; value: string }>(), remove = new Map<TextLocale, string[]>();
  for (const c of p.data) {
    const item = textByKey(c.key), id = idOf(c.locale, c.key);
    if (!item) return failed('tx_invalid');
    const value = c.value.replace(/\r\n/g, '\n').trim(), def = item.defaults[c.locale];
    if (value === def.trim()) { remove.set(c.locale, [...(remove.get(c.locale) ?? []), c.key]); saved[id] = def; continue; }
    const bad = checkText(def, value);
    if (bad) { errors[id] = t(bad as 'e_empty', { lang: LANG_NAMES[c.locale] }); continue; }
    write.set(id, { locale: c.locale, key: c.key, value }); saved[id] = value;
  }
  if (write.size) {
    const { error } = await supabase.from('site_texts').upsert([...write.values()], { onConflict: 'locale,key' });
    if (error) return failed(error);
  }
  for (const [l, keys] of remove) {
    const { error } = await supabase.from('site_texts').delete().eq('locale', l).in('key', keys);
    if (error) { refresh(); return failed(error); }
  }
  const n = Object.keys(saved).length, wrong = Object.keys(errors).length;
  if (n) refresh();
  return { ok: !wrong, notice: [n ? t('savedMany', { count: n }) : '', wrong ? t('toFix', { count: wrong }) : ''].filter(Boolean).join(' '), saved, errors };
}

/** One text back to its original, in every language. */
export async function resetSiteText(key: string): Promise<TextsResult> {
  await requirePublisher();
  const item = textByKey(String(key));
  if (!item) return failed('tx_invalid');
  const supabase = await getSupabase();
  if (!supabase) return failed({});
  const { error } = await supabase.from('site_texts').delete().eq('key', item.key);
  if (error) return failed(error);
  refresh();
  return { ok: true, notice: (await getTranslations('txt'))('reset_done'), saved: Object.fromEntries(TEXT_LOCALES.map((l) => [idOf(l, item.key), item.defaults[l]])), errors: {} };
}

/** A change from the history is reversed. */
export async function undoSiteText(change: number): Promise<TextsResult> {
  await requirePublisher();
  const id = z.number().int().positive().safeParse(change);
  if (!id.success) return failed('tx_invalid');
  const supabase = await getSupabase();
  if (!supabase) return failed({});
  const { data: h } = await supabase.from('site_text_history').select('locale, key, old_value').eq('id', id.data).maybeSingle();
  const item = h ? textByKey(h.key) : undefined;
  if (!h || !item || !(TEXT_LOCALES as readonly string[]).includes(h.locale)) return failed('tx_invalid');
  const { error } = h.old_value === null
    ? await supabase.from('site_texts').delete().eq('locale', h.locale).eq('key', h.key)
    : await supabase.from('site_texts').upsert({ locale: h.locale, key: h.key, value: h.old_value }, { onConflict: 'locale,key' });
  if (error) return failed(error);
  refresh();
  return { ok: true, notice: (await getTranslations('txt'))('undone'), saved: { [idOf(h.locale, h.key)]: h.old_value ?? item.defaults[h.locale as TextLocale] }, errors: {} };
}
