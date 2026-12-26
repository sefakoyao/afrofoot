'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { isAdminRole } from '@afrofoot/db';
import { requirePublisher } from '@/lib/auth';
import { TEXT_LOCALES, checkText, textByKey } from '@/lib/site-texts';
import { getSupabase } from '@/lib/supabase/server';

/**
 * Website → Page texts (migration 0108), under /admin/content and /content. Save: for each language, a text equal to its default removes the saved
 * one, any other text is checked (placeholders, plain text, a valid message) and saved. Reset: back to the defaults.
 * Undo: a change from the history is reversed. RLS decides who may (admins and the communications people).
 */
const back = z.string().regex(/^(\/admin)?\/content\/texts(\?[\w=&%.+-]*)?$/);
/** Only publishers go on; the answer is the page to go back to: the one the form came from, else their own Page texts. */
async function start(fd: FormData): Promise<string> {
  const m = await requirePublisher();
  const to = back.safeParse(fd.get('back'));
  return to.success ? to.data : isAdminRole(m.role) ? '/admin/content/texts' : '/content/texts';
}
const refresh = () => { revalidatePath('/admin/content/texts'); revalidatePath('/content/texts'); };
/** Back to the list; a text's own result (saved, or what is wrong in which language) is shown on that text. */
const go = (to: string, result: string, key?: string, lang?: string): never => {
  const q = new URLSearchParams({ result, ...(key ? { key } : {}), ...(lang ? { lang } : {}) });
  redirect(`${to}${to.includes('?') ? '&' : '?'}${q}${key ? `#t-${key}` : ''}`);
};

export async function saveSiteText(fd: FormData): Promise<void> {
  const to = await start(fd);
  const item = textByKey(String(fd.get('key') ?? ''));
  if (!item) return go(to, 'tx_invalid');
  const supabase = await getSupabase();
  if (!supabase) return go(to, 'tx_error');
  // check every language first, so a text is saved in all of them or in none
  const plan: { l: (typeof TEXT_LOCALES)[number]; value: string | null }[] = [];
  for (const l of TEXT_LOCALES) {
    const raw = fd.get(`v_${l}`);
    if (typeof raw !== 'string') continue;
    const value = raw.replace(/\r\n/g, '\n').trim();
    const def = item.defaults[l];
    if (value === def.trim()) { plan.push({ l, value: null }); continue; }
    const bad = checkText(def, value);
    if (bad) return go(to, `tx_${bad}`, item.key, l);
    plan.push({ l, value });
  }
  for (const { l, value } of plan) {
    const { error } = value === null
      ? await supabase.from('site_texts').delete().eq('locale', l).eq('key', item.key)
      : await supabase.from('site_texts').upsert({ locale: l, key: item.key, value }, { onConflict: 'locale,key' });
    if (error) { console.error('[texts] save refused', { code: error.code, message: error.message }); return go(to, error.code === '42501' ? 'tx_notAllowed' : error.code === '42P01' ? 'tx_notReady' : 'tx_error', item.key); }
  }
  refresh();
  go(to, 'tx_saved', item.key);
}

export async function resetSiteText(fd: FormData): Promise<void> {
  const to = await start(fd);
  const item = textByKey(String(fd.get('key') ?? ''));
  if (!item) return go(to, 'tx_invalid');
  const supabase = await getSupabase();
  if (!supabase) return go(to, 'tx_error');
  const { error } = await supabase.from('site_texts').delete().eq('key', item.key);
  if (error) return go(to, error.code === '42501' ? 'tx_notAllowed' : 'tx_error', item.key);
  refresh();
  go(to, 'tx_reset', item.key);
}

export async function undoSiteText(fd: FormData): Promise<void> {
  const to = await start(fd);
  const id = z.coerce.number().int().positive().safeParse(fd.get('id'));
  if (!id.success) return go(to, 'tx_invalid');
  const supabase = await getSupabase();
  if (!supabase) return go(to, 'tx_error');
  const { data: h } = await supabase.from('site_text_history').select('locale, key, old_value').eq('id', id.data).maybeSingle();
  const item = h ? textByKey(h.key) : undefined;
  if (!h || !item || !(TEXT_LOCALES as readonly string[]).includes(h.locale)) return go(to, 'tx_invalid');
  const { error } = h.old_value === null
    ? await supabase.from('site_texts').delete().eq('locale', h.locale).eq('key', h.key)
    : await supabase.from('site_texts').upsert({ locale: h.locale, key: h.key, value: h.old_value }, { onConflict: 'locale,key' });
  if (error) return go(to, error.code === '42501' ? 'tx_notAllowed' : 'tx_error', h.key);
  refresh();
  go(to, 'tx_undone', h.key);
}
