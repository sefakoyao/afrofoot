import 'server-only';
import { unstable_cache } from 'next/cache';
import type { AbstractIntlMessages } from 'next-intl';
import { getPublicClient } from './supabase';

/**
 * The website's texts as edited in Admin → Website → Page texts (table site_texts, migration 0108): one row per
 * language and key ("site.jr_h"). Read once a minute (cached), and laid over the texts of packages/i18n, which stay
 * the defaults. Only a key that exists as a text there is replaced, so a stray row can never add or break anything.
 */
const load = unstable_cache(async (locale: string): Promise<{ key: string; value: string }[]> => {
  const db = getPublicClient();
  if (!db) return [];
  const { data, error } = await db.from('site_texts').select('key, value').eq('locale', locale).limit(5000);
  return error ? [] : ((data ?? []) as { key: string; value: string }[]);
}, ['site-texts'], { revalidate: 60, tags: ['site-texts'] });

export async function withSiteTexts(locale: string, messages: AbstractIntlMessages): Promise<AbstractIntlMessages> {
  let rows: { key: string; value: string }[] = [];
  try { rows = await load(locale); } catch { return messages; }
  if (!rows.length) return messages;
  const out = structuredClone(messages) as Record<string, unknown>;
  for (const { key, value } of rows) {
    const path = key.split('.');
    let node: unknown = out;
    for (const part of path.slice(0, -1)) node = node && typeof node === 'object' ? (node as Record<string, unknown>)[part] : undefined;
    const last = path[path.length - 1]!;
    if (node && typeof node === 'object' && typeof (node as Record<string, unknown>)[last] === 'string' && typeof value === 'string' && value.trim()) {
      (node as Record<string, unknown>)[last] = value;
    }
  }
  return out as AbstractIntlMessages;
}
