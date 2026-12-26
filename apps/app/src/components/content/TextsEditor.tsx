'use client';

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { resetSiteText, saveSiteTexts, undoSiteText, type TextsResult } from '@/app/actions/site-texts';

type Lang = { id: string; name: string };
export type EditorText = { key: string; page: string | null; keep: string; def: Record<string, string>; now: Record<string, string> };
/** A part of the page: its heading, the address it is on and its texts in order. */
export type EditorSection = { title: string; path: string | null; url: string | null; keys: string[] };
export type EditorHistory = { id: number; meta: string; key: string; before: string | null; after: string | null };
type Labels = Record<'edited' | 'keep' | 'original' | 'reset' | 'saveAll' | 'saving' | 'unsaved' | 'allSaved' | 'notSaved' | 'leave' | 'restored' | 'failed' | 'none' | 'history' | 'noHistory' | 'theOriginal' | 'undo' | 'parts' | 'openPart', string>;

const idOf = (lang: string, key: string) => `${lang}|${key}`;
const norm = (s: string) => s.replace(/\r\n/g, '\n').trim();
/** Unsaved texts of this tab, so a reload or the automatic sign-out does not lose them. */
const DRAFT = 'af-texts-draft';
const readDraft = (): Record<string, string> => { try { return JSON.parse(sessionStorage.getItem(DRAFT) ?? '{}') as Record<string, string>; } catch { return {}; } };
const writeDraft = (d: Record<string, string>) => { try { if (Object.keys(d).length) sessionStorage.setItem(DRAFT, JSON.stringify(d)); else sessionStorage.removeItem(DRAFT); } catch { /* private mode */ } };

const FIELD = 'w-full [field-sizing:content] rounded-control border bg-raised px-3 py-2 text-base font-normal leading-relaxed focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 md:text-[15px]';

/** One text in the four languages. `saved`, `dirty` and `errors` are strings, so typing in one text never draws the others again. */
const Row = memo(function Row({ item, langs, saved, dirty, errors, busy, labels, onReset }: {
  item: EditorText; langs: Lang[]; saved: string; dirty: string; errors: string; busy: boolean; labels: Labels; onReset: (key: string) => void;
}) {
  const now = JSON.parse(saved) as Record<string, string>, wrong = JSON.parse(errors) as Record<string, string>;
  const unsaved = dirty ? dirty.split(',') : [];
  const edited = langs.some((l) => norm(now[l.id] ?? '') !== norm(item.def[l.id] ?? ''));
  return (
    <li id={`t-${item.key}`} data-text={item.key} data-edited={edited ? '1' : '0'} data-unsaved={unsaved.length || undefined}
      className={`grid scroll-mt-24 gap-3 rounded-card border bg-raised p-4 ${Object.keys(wrong).length ? 'border-danger ring-2 ring-danger/20' : unsaved.length ? 'border-accent ring-2 ring-accent/30' : 'border-line'}`}>
      <div className="flex flex-wrap items-center gap-2">
        {unsaved.length ? <span className="rounded-full bg-ink-950 px-2.5 py-0.5 text-xs font-bold text-white" data-text-unsaved>{labels.notSaved}</span> : null}
        {edited ? <span className="rounded-full bg-gold px-2.5 py-0.5 text-xs font-bold text-ink-950" data-text-edited>{labels.edited}</span> : null}
        {item.page ? <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-semibold">{item.page}</span> : null}
        <code className="text-xs text-muted" dir="ltr">{item.key}</code>
        {item.keep ? <span className="text-xs text-muted">{labels.keep} <code dir="ltr" className="font-bold text-fg">{item.keep}</code></span> : null}
        {edited ? <button type="button" disabled={busy} onClick={() => onReset(item.key)} className="ms-auto min-h-9 rounded-full border border-line px-3 text-xs font-bold hover:border-danger hover:text-danger disabled:opacity-50" data-text-reset>{labels.reset}</button> : null}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {langs.map((l) => {
          const def = item.def[l.id] ?? '', start = item.now[l.id] ?? '', changed = norm(now[l.id] ?? '') !== norm(def), dir = l.id === 'ar' ? 'rtl' : 'ltr';
          return (
            <label key={l.id} className="grid content-start gap-1 text-sm font-semibold">
              <span className="flex items-center gap-2">{l.name}{changed ? <span className="size-2 rounded-full bg-gold ring-1 ring-ink-950" role="img" aria-label={labels.edited} /> : null}</span>
              <textarea defaultValue={start} rows={Math.min(8, Math.max(1, Math.ceil(start.length / 60)))} maxLength={4000} dir={dir} lang={l.id} data-text-field={idOf(l.id, item.key)} autoComplete="off"
                aria-invalid={wrong[l.id] ? true : undefined} className={`${FIELD} ${wrong[l.id] ? 'border-danger' : unsaved.includes(l.id) ? 'border-accent' : 'border-line'}`} />
              {wrong[l.id] ? <small role="alert" className="font-semibold text-danger" data-text-error>{wrong[l.id]}</small> : null}
              {changed ? <small className="font-normal text-muted" dir={dir}>{labels.original}: {def}</small> : null}
            </label>
          );
        })}
      </div>
    </li>
  );
});

/**
 * The texts of Page texts (0.150.0): change as many as you like, then one button in a bar at the bottom saves them all, without
 * loading the page again. Only the changed languages are sent. A text with a mistake stays unsaved, with the reason on it; the
 * others are saved. Leaving with unsaved texts asks first.
 */
export function TextsEditor({ items: given, sections, history, langs, labels, bar }: { items: EditorText[]; sections: EditorSection[]; history: EditorHistory[]; langs: Lang[]; labels: Labels; bar: string }) {
  // the list stays as it was opened: a text just corrected does not disappear from the search that found it
  const [items] = useState(given);
  const [saved, setSaved] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState<ReadonlySet<string>>(new Set());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const first = useMemo(() => new Map(items.flatMap((x) => langs.map((l) => [idOf(l.id, x.key), x.now[l.id] ?? ''] as const))), [items, langs]);
  const base = useCallback((id: string) => saved[id] ?? first.get(id) ?? '', [saved, first]);
  const field = (id: string) => root.current?.querySelector<HTMLTextAreaElement>(`textarea[data-text-field="${CSS.escape(id)}"]`) ?? null;

  /** Is this field different from what is saved? Called while typing. */
  const check = useCallback((id: string, value: string) => {
    const on = norm(value) !== norm(base(id));
    setNotice(null);
    setDirty((d) => { if (d.has(id) === on) return d; const n = new Set(d); if (on) n.add(id); else n.delete(id); return n; });
    setErrors((e) => { if (!(id in e)) return e; const n = { ...e }; delete n[id]; return n; });
    const draft = readDraft(); if (on) draft[id] = value; else delete draft[id]; writeDraft(draft);
  }, [base]);

  // texts typed before a reload or a sign-out come back, still unsaved
  useEffect(() => {
    const draft = readDraft(), back = Object.entries(draft).filter(([id, v]) => first.has(id) && norm(v) !== norm(first.get(id)!));
    writeDraft(Object.fromEntries(back));
    if (!back.length) return;
    for (const [id, v] of back) { const f = field(id); if (f) f.value = v; }
    setDirty(new Set(back.map(([id]) => id))); setNotice({ text: labels.restored, ok: true });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!dirty.size) return;
    let leaving = false;
    const unload = (e: BeforeUnloadEvent) => { if (!leaving) e.preventDefault(); };
    const ask = (e: Event) => { if (window.confirm(labels.leave)) { leaving = true; writeDraft({}); } else { e.preventDefault(); e.stopPropagation(); } };
    const click = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href]');
      if (!a || a.getAttribute('target') === '_blank' || a.getAttribute('href')!.startsWith('#') || e.metaKey || e.ctrlKey || e.shiftKey) return;
      ask(e);
    };
    window.addEventListener('beforeunload', unload); document.addEventListener('click', click, true); document.addEventListener('submit', ask, true);
    return () => { window.removeEventListener('beforeunload', unload); document.removeEventListener('click', click, true); document.removeEventListener('submit', ask, true); };
  }, [dirty.size, labels.leave]);

  /** Runs an action and takes over what it saved, without touching anything typed meanwhile. */
  async function run(action: () => Promise<TextsResult>, overwrite: boolean) {
    if (busy) return;
    setBusy(true); setNotice(null);
    try {
      const r = await action();
      const done = Object.entries(r.saved), draft = readDraft(), clean: string[] = [];
      for (const [id, value] of done) {
        const f = field(id);
        if (f && overwrite) f.value = value;
        if (!f || norm(f.value) === norm(value)) { clean.push(id); delete draft[id]; }
      }
      writeDraft(draft);
      setSaved((s) => ({ ...s, ...r.saved }));
      setDirty((d) => new Set([...d].filter((id) => !clean.includes(id))));
      setErrors((e) => ({ ...Object.fromEntries(Object.entries(e).filter(([id]) => !(id in r.saved))), ...r.errors }));
      setNotice({ text: r.notice, ok: r.ok });
      const bad = Object.keys(r.errors)[0];
      if (bad) field(bad)?.focus();
    } catch { setNotice({ text: labels.failed, ok: false }); } finally { setBusy(false); }
  }
  const save = () => run(() => saveSiteTexts([...dirty].flatMap((id) => { const f = field(id), i = id.indexOf('|'); return f ? [{ locale: id.slice(0, i), key: id.slice(i + 1), value: f.value }] : []; })), false);
  const runRef = useRef(run); runRef.current = run;
  const onReset = useCallback((key: string) => { void runRef.current(() => resetSiteText(key), true); }, []);

  const byKey = useMemo(() => new Map(items.map((x) => [x.key, x])), [items]);
  const row = (x: EditorText) => (
    <Row key={x.key} item={x} langs={langs} labels={labels} busy={busy} onReset={onReset}
      saved={JSON.stringify(Object.fromEntries(langs.map((l) => [l.id, base(idOf(l.id, x.key))])))}
      dirty={langs.filter((l) => dirty.has(idOf(l.id, x.key))).map((l) => l.id).join()}
      errors={JSON.stringify(Object.fromEntries(langs.filter((l) => errors[idOf(l.id, x.key)]).map((l) => [l.id, errors[idOf(l.id, x.key)]])))} />
  );

  return (
    <div ref={root} className="grid grid-cols-[minmax(0,1fr)] gap-5" data-texts-editor>
      {items.length === 0 ? <p className="rounded-card border border-dashed border-line p-6 text-center text-muted">{labels.none}</p> : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-8" onInput={(e) => { const f = e.target as HTMLTextAreaElement; const id = f.dataset.textField; if (id) check(id, f.value); }}>
          {sections.length > 1 ? (
            <nav aria-label={labels.parts} className="rounded-card border border-line bg-raised p-4" data-parts>
              <h2 className="font-display font-extrabold">{labels.parts}</h2>
              <ol className="mt-2 grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
                {sections.map((s, i) => {
                  const n = s.keys.reduce((c, k) => c + langs.filter((l) => dirty.has(idOf(l.id, k))).length, 0);
                  return <li key={i} className="min-w-0"><a href={`#part-${i + 1}`} className="flex min-h-10 items-center gap-2 text-sm font-semibold hover:text-pitch"><span className="w-6 shrink-0 text-end tabular-nums text-muted">{i + 1}</span><bdi className="truncate">{s.title}</bdi>
                    {n ? <span className="shrink-0 rounded-full bg-gold px-1.5 text-xs font-bold text-ink-950" aria-label={`${labels.unsaved}: ${n}`}>{n}</span> : null}</a></li>;
                })}
              </ol>
            </nav>
          ) : null}
          {(sections.length ? sections : [null]).map((s, i) => (
            <section key={i} id={s ? `part-${i + 1}` : undefined} aria-labelledby={s ? `part-${i + 1}-h` : undefined} className="grid scroll-mt-20 grid-cols-[minmax(0,1fr)] gap-4" data-part={s ? i + 1 : undefined}>
              {s ? (
                <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b-2 border-fg pb-2">
                  <span className="rounded-full bg-fg px-2.5 py-0.5 text-sm font-bold tabular-nums text-raised" dir="ltr">{i + 1} / {sections.length}</span>
                  <h2 id={`part-${i + 1}-h`} className="min-w-0 font-display text-xl font-extrabold"><bdi>{s.title}</bdi></h2>
                  {s.path ? s.url ? <a href={s.url} target="_blank" rel="noopener" aria-label={`${labels.openPart} ${s.path}`} className="ms-auto text-sm font-semibold text-pitch underline"><bdi dir="ltr">{s.path}</bdi> ↗</a> : <bdi dir="ltr" className="ms-auto text-sm text-muted">{s.path}</bdi> : null}
                </header>
              ) : null}
              <ul className="grid grid-cols-[minmax(0,1fr)] gap-4">{(s ? s.keys.flatMap((k) => byKey.get(k) ?? []) : items).map(row)}</ul>
            </section>
          ))}
        </div>
      )}

      {items.length ? (
        <div className={`sticky z-20 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-card border-2 border-ink-950 bg-raised p-3 shadow-2xl ${bar}`} data-save-bar>
          <p role="status" aria-live="polite" className={`min-w-0 flex-1 basis-40 text-sm font-semibold ${notice && !notice.ok ? 'text-danger' : ''}`} data-save-status>
            {busy ? labels.saving : notice ? notice.text : dirty.size ? <>{labels.unsaved}: <span className="tabular-nums">{dirty.size}</span></> : labels.allSaved}
          </p>
          <button type="button" onClick={() => void save()} disabled={busy || !dirty.size} className="min-h-12 w-full rounded-full bg-accent px-6 font-display sm:w-auto font-extrabold text-on-accent hover:brightness-110 disabled:opacity-40" data-save-all>
            {labels.saveAll}{dirty.size ? <span className="tabular-nums"> ({dirty.size})</span> : null}
          </button>
        </div>
      ) : null}

      <section aria-labelledby="hist-h" className="grid grid-cols-[minmax(0,1fr)] gap-3 rounded-card border border-line bg-raised p-4" data-texts-history>
        <h2 id="hist-h" className="font-display text-lg font-extrabold">{labels.history}</h2>
        {history.length === 0 ? <p className="text-sm text-muted">{labels.noHistory}</p> : (
          <ul className="grid gap-2">
            {history.map((h) => (
              <li key={h.id} className="grid gap-1 border-b border-line pb-2 text-sm last:border-0 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                <div className="min-w-0">
                  <p className="text-xs text-muted">{h.meta} · <code dir="ltr">{h.key}</code></p>
                  <p className="truncate" dir="auto"><s className="text-muted">{h.before ?? labels.theOriginal}</s> → <b>{h.after ?? labels.theOriginal}</b></p>
                </div>
                <button type="button" disabled={busy} onClick={() => void run(() => undoSiteText(h.id), true)} className="min-h-9 justify-self-start rounded-full border border-line px-3 text-xs font-bold hover:border-accent disabled:opacity-50" data-text-undo>{labels.undo}</button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
