import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { resetSiteText, saveSiteText, undoSiteText } from '@/app/actions/site-texts';
import { ResultBanner } from '@/components/ResultBanner';
import { requireArea } from '@/lib/auth';
import { webUrl } from '@/lib/env';
import { dateFormats } from '@/lib/format';
import { PAGE_PATH, SITE_TEXTS, TEXT_LOCALES, TEXT_PAGES, placeholdersOf, type SiteText, type TextLocale, type TextPage } from '@/lib/site-texts';
import { getSupabase } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('txt'))('title') };
}

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '');
const LANG: Record<TextLocale, string> = { en: 'English', fi: 'Suomi', fr: 'Français', ar: 'العربية' };
const MAX = 120;
const DONE: Record<string, 'saved' | 'reset_done' | 'undone'> = { tx_saved: 'saved', tx_reset: 'reset_done', tx_undone: 'undone' };
type Saved = { locale: TextLocale; key: string; value: string };
type Hist = { id: number; locale: TextLocale; key: string; old_value: string | null; new_value: string | null; changed_at: string; profiles: { first_name: string; last_name: string } | null };
const norm = (s: string) => s.toLocaleLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

/**
 * Admin → Website → Page texts (migration 0108): the website's texts by page, in the four languages side by side, with a
 * search over every text in every language (to find a misspelling). Each text saves on its own; Reset brings back the
 * original; the history lists the latest changes with Undo. The website shows a saved text within about a minute.
 */
export default async function PageTextsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireArea('admin');
  const sp = await searchParams;
  const [t, fmt, supabase] = await Promise.all([getTranslations('txt'), dateFormats(), getSupabase()]);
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
  const list = SITE_TEXTS.filter((x) => (page ? x.page === page : true) && (!edited || isEdited(x))
    && (!nq || norm(x.key).includes(nq) || TEXT_LOCALES.some((l) => norm(current(x, l)).includes(nq))));
  // the text just saved stays in view, even when it no longer matches the search
  const justSaved = one(sp.key) ? SITE_TEXTS.find((x) => x.key === one(sp.key)) : undefined;
  if (justSaved && !list.includes(justSaved)) list.unshift(justSaved);
  const shown = list.slice(0, MAX);
  const editedCount = (p: TextPage) => SITE_TEXTS.filter((x) => x.page === p && isEdited(x)).length;
  const allEdited = SITE_TEXTS.filter(isEdited).length;
  const backParams = new URLSearchParams({ ...(page ? { page } : {}), ...(q ? { q } : {}), ...(edited ? { edited: '1' } : {}) });
  const back = `/admin/content/texts${backParams.size ? `?${backParams}` : ''}`;
  const resultKey = one(sp.key), result = one(sp.result), resultLang = one(sp.lang) as TextLocale;
  const field = 'w-full rounded-control border border-line bg-raised px-3 py-2 text-[15px] leading-relaxed focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30';
  const chip = (on: boolean) => `inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-bold ${on ? 'border-fg bg-fg text-raised' : 'border-line bg-raised hover:border-accent'}`;
  const href = (p: TextPage) => `/admin/content/texts?page=${p}`;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5" data-page-texts>
      <header>
        <h1 className="font-display text-2xl font-extrabold">{t('title')}</h1>
        <p className="mt-1 max-w-3xl text-muted">{t('lead')}</p>
      </header>
      {resultKey ? null : <ResultBanner ns="txt" result={result} />}
      {error ? <p className="rounded-control bg-gold p-3 font-semibold text-ink-950">{t('notReady')}</p> : null}

      <form method="get" action="/admin/content/texts" className="flex flex-wrap items-center gap-2" role="search">
        <input type="search" name="q" defaultValue={q} placeholder={t('searchPh')} aria-label={t('search')} className={`${field} max-w-xl flex-1 basis-64`} data-texts-search />
        <button className="min-h-10 rounded-full bg-accent px-5 text-sm font-bold text-on-accent hover:brightness-110">{t('search')}</button>
        {q ? <a href="/admin/content/texts" className="text-sm font-semibold text-pitch underline">{t('clear')}</a> : null}
      </form>

      <nav aria-label={t('pages')} className="flex flex-wrap gap-2" data-texts-pages>
        {TEXT_PAGES.map((p) => {
          const n = editedCount(p);
          return <a key={p} href={href(p)} aria-current={page === p && !q ? 'page' : undefined} className={chip(page === p && !q)} data-texts-page={p}>{t(`p_${p}`)}{n ? <span className="rounded-full bg-gold px-1.5 text-xs text-ink-950">{n}</span> : null}</a>;
        })}
        <a href="/admin/content/texts?edited=1" className={chip(edited && !page)} data-texts-edited>{t('editedOnly')} <span className="tabular-nums">{allEdited}</span></a>
      </nav>

      <p className="text-sm text-muted" data-texts-count>
        {q ? t('found', { count: list.length, q }) : page ? t('onPage', { count: list.length }) : t('editedList', { count: list.length })}
        {page ? <> · <a href={`${webUrl()}${PAGE_PATH[page]}`} target="_blank" rel="noopener" className="font-semibold text-pitch underline">{t('openPage')} ↗</a></> : null}
        {list.length > MAX ? <> · {t('more', { count: MAX })}</> : null}
      </p>

      {shown.length === 0 ? <p className="rounded-card border border-dashed border-line p-6 text-center text-muted">{t('none')}</p> : (
        <ul className="grid gap-4">
          {shown.map((x) => {
            const mine = resultKey === x.key;
            const ph = placeholdersOf(x.defaults.en);
            const ed = isEdited(x);
            return (
              <li key={x.key} id={`t-${x.key}`} className={`scroll-mt-24 rounded-card border bg-raised p-4 ${mine ? 'border-accent ring-2 ring-accent/30' : 'border-line'}`} data-text={x.key} data-edited={ed ? '1' : '0'}>
                <form action={saveSiteText} className="grid gap-3">
                  <input type="hidden" name="key" value={x.key} /><input type="hidden" name="back" value={back} />
                  <div className="flex flex-wrap items-center gap-2">
                    {ed ? <span className="rounded-full bg-gold px-2.5 py-0.5 text-xs font-bold text-ink-950" data-text-edited>{t('edited')}</span> : null}
                    {!page ? <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-semibold">{t(`p_${x.page}`)}</span> : null}
                    <code className="text-xs text-muted" dir="ltr">{x.key}</code>
                    {ph.length ? <span className="text-xs text-muted">{t('keep')} <code dir="ltr" className="font-bold text-fg">{ph.join(' ')}</code></span> : null}
                  </div>
                  {mine && result.startsWith('tx_e_') ? <p role="alert" className="rounded-control bg-danger/10 p-2 text-sm font-semibold text-danger" data-text-error>{t(result.slice(3) as 'e_empty', { lang: LANG[resultLang] ?? '' })}</p> : null}
                  {mine && result in DONE ? <p role="status" className="rounded-control bg-accent/15 p-2 text-sm font-semibold text-pitch" data-text-saved>{t(DONE[result]!)}</p> : null}
                  <div className="grid gap-3 md:grid-cols-2">
                    {TEXT_LOCALES.map((l) => {
                      const v = current(x, l), changed = saved.has(`${l}|${x.key}`);
                      return (
                        <label key={l} className="grid content-start gap-1 text-sm font-semibold">
                          <span className="flex items-center gap-2">{LANG[l]}{changed ? <span className="size-2 rounded-full bg-gold ring-1 ring-ink-950" aria-label={t('edited')} /> : null}</span>
                          <textarea name={`v_${l}`} defaultValue={v} rows={Math.min(8, Math.max(1, Math.ceil(v.length / 60)))} maxLength={4000} dir={l === 'ar' ? 'rtl' : 'ltr'} lang={l} required className={`${field} font-normal`} data-text-field={l} />
                          {changed ? <small className="font-normal text-muted" dir={l === 'ar' ? 'rtl' : 'ltr'}>{t('original')}: {x.defaults[l]}</small> : null}
                        </label>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button className="min-h-10 rounded-full bg-accent px-5 text-sm font-bold text-on-accent hover:brightness-110" data-text-save>{t('save')}</button>
                    {ed ? <button formAction={resetSiteText} className="min-h-10 rounded-full border border-line px-4 text-sm font-bold hover:border-danger hover:text-danger" data-text-reset>{t('reset')}</button> : null}
                  </div>
                </form>
              </li>
            );
          })}
        </ul>
      )}

      <section aria-labelledby="hist-h" className="grid gap-3 rounded-card border border-line bg-raised p-4" data-texts-history>
        <h2 id="hist-h" className="font-display text-lg font-extrabold">{t('history')}</h2>
        {(histRows ?? []).length === 0 ? <p className="text-sm text-muted">{t('noHistory')}</p> : (
          <ul className="grid gap-2">
            {((histRows ?? []) as unknown as Hist[]).map((h) => (
              <li key={h.id} className="grid gap-1 border-b border-line pb-2 text-sm last:border-0 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                <div className="min-w-0">
                  <p className="text-xs text-muted">{fmt.dateTime.format(new Date(h.changed_at))} · {h.profiles ? `${h.profiles.first_name} ${h.profiles.last_name}` : '–'} · {LANG[h.locale] ?? h.locale} · <code dir="ltr">{h.key}</code></p>
                  <p className="truncate" dir="auto"><s className="text-muted">{h.old_value ?? t('theOriginal')}</s> → <b>{h.new_value ?? t('theOriginal')}</b></p>
                </div>
                <form action={undoSiteText}><input type="hidden" name="id" value={h.id} /><input type="hidden" name="back" value={back} />
                  <button className="min-h-9 rounded-full border border-line px-3 text-xs font-bold hover:border-accent" data-text-undo>{t('undo')}</button></form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
