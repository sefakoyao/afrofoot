import { getLocale, getTranslations } from 'next-intl/server';
import { webUrl } from '@/lib/env';
import { dateFormats } from '@/lib/format';
import { LANG_NAMES, PAGE_PATH, SITE_TEXTS, TEXT_LOCALES, TEXT_PAGES, placeholdersOf, sectionsOf, textByKey, textsOfPage, type SiteText, type TextLocale, type TextPage } from '@/lib/site-texts';
import { TextsEditor } from './TextsEditor';
import { getSupabase } from '@/lib/supabase/server';

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '');
/** At most this many search results; a page always shows all of its texts. */
const MAX = 120;
/** Pages with a form: the texts all forms share are in the group Forms. */
const WITH_FORM: readonly TextPage[] = ['juniors', 'membership', 'join', 'calendar', 'sponsors', 'contact'];
type Saved = { locale: TextLocale; key: string; value: string };
type Hist = { id: number; locale: TextLocale; key: string; old_value: string | null; new_value: string | null; changed_at: string; profiles: { first_name: string; last_name: string } | null };
const norm = (s: string) => s.toLocaleLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[’‘`´]/g, "'").replace(/[“”«»]/g, '"').replace(/[‐-—]/g, '-').replace(/\s+/g, ' ');

/**
 * Website → Page texts (migration 0108), for admins (`base` /admin/content) and the communications people (/content, 0.148.0): the website's texts by page, in the four languages side by side, with a
 * search over every text in every language (to find a misspelling). One button saves every change (TextsEditor, 0.150.0);
 * Reset brings back the original; the history lists the latest changes with Undo. The website shows a saved text within about a minute.
 */
export async function PageTexts({ base, sp }: { base: '/admin/content' | '/content'; sp: Record<string, string | string[] | undefined> }) {
  const path = `${base}/texts`;
  const [t, fmt, supabase, locale] = await Promise.all([getTranslations('txt'), dateFormats(), getSupabase(), getLocale()]);
  const q = one(sp.q).trim().slice(0, 80);
  const edited = one(sp.edited) === '1';
  const page = (TEXT_PAGES as readonly string[]).includes(one(sp.page)) ? (one(sp.page) as TextPage) : q || edited ? null : 'home';
  const [{ data: savedRows, error }, { data: histRows }] = supabase ? await Promise.all([
    supabase.from('site_texts').select('locale, key, value').limit(6000),
    supabase.from('site_text_history').select('id, locale, key, old_value, new_value, changed_at, profiles:changed_by(first_name, last_name)').order('id', { ascending: false }).limit(25),
  ]) : [{ data: [], error: null }, { data: [] }];
  const saved = new Map<string, Saved>(((savedRows ?? []) as Saved[]).map((r) => [`${r.locale}|${r.key}`, r]));
  const current = (x: SiteText, l: TextLocale) => saved.get(`${l}|${x.key}`)?.value ?? x.defaults[l];
  const isEdited = (x: SiteText) => TEXT_LOCALES.some((l) => saved.has(`${l}|${x.key}`));
  const nq = norm(q);
  const list = (page ? textsOfPage(page) : SITE_TEXTS).filter((x) => (!edited || isEdited(x))
    && (!nq || norm(x.key).includes(nq) || TEXT_LOCALES.some((l) => norm(current(x, l)).includes(nq))));
  const shown = page && !nq ? list : list.slice(0, MAX);
  // a whole page: its texts by the parts of the page, from top to bottom, each headed by its own title on the website
  const lang = (TEXT_LOCALES as readonly string[]).includes(locale) ? (locale as TextLocale) : 'en';
  const titleOf = (key: string | null) => { const x = key ? textByKey(key) : undefined; return x ? current(x, lang).replace(/<\/?s>/g, '').split('\n').join(' ') : t('part_other'); };
  const visible = new Set(shown.map((x) => x.key));
  const sections = page && !nq ? sectionsOf(page).map((s) => ({ title: s.part ? t(`part_${s.part}`) : titleOf(s.title), path: s.path, keys: s.keys.filter((k) => visible.has(k)) })).filter((s) => s.keys.length) : [];
  const editedCount = (p: TextPage) => textsOfPage(p).filter(isEdited).length;
  const allEdited = SITE_TEXTS.filter(isEdited).length;
  const field = 'w-full rounded-control border border-line bg-raised px-3 py-2 text-[15px] leading-relaxed focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30';
  const chip = (on: boolean) => `inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-bold ${on ? 'border-fg bg-fg text-raised' : 'border-line bg-raised hover:border-accent'}`;
  const href = (p: TextPage) => `${path}?page=${p}`;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5" data-page-texts>
      <header>
        <h1 className="font-display text-2xl font-extrabold">{t('title')}</h1>
        <p className="mt-1 max-w-3xl text-muted">{t('lead')}</p>
      </header>
      {error ? <p className="rounded-control bg-gold p-3 font-semibold text-ink-950">{t('notReady')}</p> : null}

      <form method="get" action={path} className="flex flex-wrap items-center gap-2" role="search">
        <input type="search" name="q" defaultValue={q} placeholder={t('searchPh')} aria-label={t('search')} className={`${field} max-w-xl flex-1 basis-64`} data-texts-search />
        <button className="min-h-10 rounded-full bg-accent px-5 text-sm font-bold text-on-accent hover:brightness-110">{t('search')}</button>
        {q ? <a href={path} className="text-sm font-semibold text-pitch underline">{t('clear')}</a> : null}
      </form>

      <nav aria-label={t('pages')} className="flex flex-wrap gap-2" data-texts-pages>
        {TEXT_PAGES.map((p) => {
          const n = editedCount(p);
          return <a key={p} href={href(p)} aria-current={page === p && !q ? 'page' : undefined} className={chip(page === p && !q)} data-texts-page={p}>{t(`p_${p}`)}{n ? <span className="rounded-full bg-gold px-1.5 text-xs text-ink-950">{n}</span> : null}</a>;
        })}
        <a href={`${path}?edited=1`} className={chip(edited && !page)} data-texts-edited>{t('editedOnly')} <span className="tabular-nums">{allEdited}</span></a>
      </nav>

      <p className="text-sm text-muted" data-texts-count>
        {q ? t('found', { count: list.length, q }) : page ? t('onPage', { count: list.length }) : t('editedList', { count: list.length })}
        {page ? <> · <a href={`${webUrl()}${PAGE_PATH[page]}`} target="_blank" rel="noopener" className="font-semibold text-pitch underline">{t('openPage')} ↗</a></> : null}
        {list.length > shown.length ? <> · {t('more', { count: MAX })}</> : null}
      </p>

      {page && !nq ? (
        <p className="-mt-3 max-w-3xl text-sm text-muted" data-texts-note>
          {t('order')}{WITH_FORM.includes(page) ? <> {t('formNote')} <a href={href('forms')} className="font-semibold text-pitch underline">{t('p_forms')}</a>.</> : null}
        </p>
      ) : null}

      <TextsEditor key={`${page}|${q}|${edited}`} langs={TEXT_LOCALES.map((id) => ({ id, name: LANG_NAMES[id] }))} sections={sections.map((s) => ({ ...s, url: s.path && !s.path.includes('…') ? `${webUrl()}/${lang}${s.path === '/' ? '' : s.path}` : null }))} bar={base === '/admin/content' ? 'bottom-24 md:bottom-4' : 'bottom-4'}
        items={shown.map((x) => ({ key: x.key, page: page ? null : x.pages.map((p) => t(`p_${p}`)).join(', '), keep: placeholdersOf(x.defaults.en).join(' '), def: x.defaults, now: Object.fromEntries(TEXT_LOCALES.map((l) => [l, current(x, l)])) }))}
        history={((histRows ?? []) as unknown as Hist[]).map((h) => ({ id: h.id, key: h.key, before: h.old_value, after: h.new_value,
          meta: `${fmt.dateTime.format(new Date(h.changed_at))} · ${h.profiles ? `${h.profiles.first_name} ${h.profiles.last_name}` : '–'} · ${LANG_NAMES[h.locale] ?? h.locale}` }))}
        labels={{ edited: t('edited'), keep: t('keep'), original: t('original'), reset: t('reset'), saveAll: t('saveAll'), saving: t('saving'), unsaved: t('unsaved'), allSaved: t('allSaved'), notSaved: t('notSaved'),
          leave: t('leave'), restored: t('restored'), failed: t('tx_error'), none: t('none'), history: t('history'), noHistory: t('noHistory'), theOriginal: t('theOriginal'), undo: t('undo'), parts: t('parts'), openPart: t('openPage') }} />
    </div>
  );
}
