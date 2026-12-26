import 'server-only';
import { parse, TYPE, type MessageFormatElement } from '@formatjs/icu-messageformat-parser';
import en from '@afrofoot/i18n/messages/en.json';
import fi from '@afrofoot/i18n/messages/fi.json';
import fr from '@afrofoot/i18n/messages/fr.json';
import ar from '@afrofoot/i18n/messages/ar.json';
import PAGES_OF from '@afrofoot/i18n/site-pages.json';

/**
 * Admin → Website → Page texts (migration 0108): the website's texts, their defaults (packages/i18n) and the pages each is
 * on, in page order (packages/i18n/src/site-pages.json, made by packages/i18n/scripts/site-text-pages.mjs from the website's code).
 */
export const TEXT_LOCALES = ['en', 'fi', 'fr', 'ar'] as const;
export type TextLocale = (typeof TEXT_LOCALES)[number];
export const LANG_NAMES: Record<TextLocale, string> = { en: 'English', fi: 'Suomi', fr: 'Français', ar: 'العربية' };
/** The groups, in the order of the page menu; "layout" is the menu, the footer and the search engine texts. */
export const TEXT_PAGES = ['home', 'layout', 'juniors', 'membership', 'join', 'forms', 'team', 'women', 'calendar', 'results', 'news', 'sponsors', 'staff', 'contact', 'privacy'] as const;
export type TextPage = (typeof TEXT_PAGES)[number];
/** Where each group can be seen on the website. */
export const PAGE_PATH: Record<TextPage, string> = {
  home: '/', layout: '/', juniors: '/juniors', membership: '/membership', join: '/join', forms: '/join', team: '/team', women: '/women',
  calendar: '/calendar', results: '/team', news: '/news', sponsors: '/sponsors', staff: '/staff', contact: '/contact', privacy: '/privacy',
};

const ALL = { en, fi, fr, ar } as const;
/** A part of a page as visitors see it: `title` is the text that heads it, `part` the menu, the footer or the search engine texts. */
export type TextSection = { path: string | null; part?: 'menu' | 'footer' | 'search'; title: string | null; keys: string[] };
const pagesOf = PAGES_OF as Partial<Record<TextPage, TextSection[]>>;
export const sectionsOf = (page: TextPage): TextSection[] => pagesOf[page] ?? [];
const keysOf = (page: TextPage) => sectionsOf(page).flatMap((s) => s.keys);
const get = (o: unknown, key: string): string | undefined => {
  let n: unknown = o;
  for (const part of key.split('.')) n = n && typeof n === 'object' ? (n as Record<string, unknown>)[part] : undefined;
  return typeof n === 'string' ? n : undefined;
};
export type SiteText = { key: string; pages: TextPage[]; defaults: Record<TextLocale, string> };
const PAGES_BY_KEY = new Map<string, TextPage[]>();
for (const p of TEXT_PAGES) for (const key of keysOf(p)) PAGES_BY_KEY.set(key, [...(PAGES_BY_KEY.get(key) ?? []), p]);
/** Every text the website shows, with its four defaults and every page it is on. */
export const SITE_TEXTS: SiteText[] = [...PAGES_BY_KEY]
  .map(([key, pages]) => ({ key, pages, defaults: Object.fromEntries(TEXT_LOCALES.map((l) => [l, get(ALL[l], key) ?? get(en, key) ?? ''])) as Record<TextLocale, string> }))
  .filter((x) => x.defaults.en !== '');
const BY_KEY = new Map(SITE_TEXTS.map((x) => [x.key, x]));
export const textByKey = (key: string) => BY_KEY.get(key);
/** The texts of one page, in the order they come on it. */
export const textsOfPage = (page: TextPage): SiteText[] => keysOf(page).flatMap((k) => BY_KEY.get(k) ?? []);

/** The placeholders ({count}) and tags (<s>) of a message, or null when it is not a valid message. */
function shape(text: string): { args: string[]; tags: string[] } | null {
  try {
    const args = new Set<string>(), tags = new Set<string>();
    const walk = (els: MessageFormatElement[]) => {
      for (const e of els) {
        if (e.type === TYPE.argument || e.type === TYPE.number || e.type === TYPE.date || e.type === TYPE.time) args.add(e.value);
        else if (e.type === TYPE.plural || e.type === TYPE.select) { args.add(e.value); for (const o of Object.values(e.options)) walk(o.value); }
        else if (e.type === TYPE.tag) { tags.add(e.value); walk(e.children); }
      }
    };
    walk(parse(text));
    return { args: [...args].sort(), tags: [...tags].sort() };
  } catch { return null; }
}

/**
 * Checks a new text against its default: the same placeholders and tags (the website fills them in), a valid message,
 * plain text (no other markup, as the table requires), at most 4000 characters. Returns an error key under txt.*, or null.
 */
export function checkText(def: string, value: string): string | null {
  if (!value.trim()) return 'e_empty';
  if (value.length > 4000) return 'e_long';
  if (/[<>]/.test(value.replace(/<\/?s>/g, ''))) return 'e_markup';
  const want = shape(def), got = shape(value);
  if (!got) return 'e_format';
  if (want && (want.args.join() !== got.args.join() || want.tags.join() !== got.tags.join())) return 'e_placeholders';
  return null;
}
/** The placeholders of a default, to show next to the field ("{count}"). */
export const placeholdersOf = (def: string): string[] => shape(def)?.args.map((a) => `{${a}}`) ?? [];
