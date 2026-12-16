'use client';

import { useEffect, useRef, useState } from 'react';
import { cover, offset, photoFrame } from '@/lib/photo-frame';

/** Drag-to-move for the player photo: which kinds have one, the public address of the pictures, and the hint text. */
type Framing = { kinds: string[]; mediaBase: string; hint: string; label: string };
const sizes = new Map<string, Promise<{ w: number; h: number }>>();
const natural = (src: string) => {
  if (!sizes.has(src)) sizes.set(src, new Promise((res, rej) => { const i = new Image(); i.onload = () => res({ w: i.naturalWidth, h: i.naturalHeight }); i.onerror = rej; i.src = src; }));
  return sizes.get(src)!;
};

/**
 * Live preview for the Matchday poster and the player announcement (endpoint): watches the settings form and shows the new poster as soon as anything changes
 * (no page reload; the strength slider waits a moment until it stops moving). Keeps the address and the upload forms'
 * "keep" fields in step, so an upload or a reload keeps the current choices.
 */
export function PosterPreview({ formId, initial, alt, download, loading, story, endpoint = '/api/content/xi', framing }: { formId: string; initial: string; alt: string; download: string; loading: string; story: boolean; endpoint?: string; framing?: Framing }) {
  const [query, setQuery] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [tall, setTall] = useState(story);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const form = document.getElementById(formId) as HTMLFormElement | null;
    if (!form) return;
    const read = () => {
      const q = new URLSearchParams();
      for (const [k, v] of new FormData(form)) if (typeof v === 'string' && v !== '') q.set(k, v);
      return q.toString();
    };
    const update = (wait: number) => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        const q = read();
        setQuery((old) => { if (old !== q) setBusy(true); return q; });
        setTall(new URLSearchParams(q).get('format') === 'story');
        window.history.replaceState(null, '', `?${q}`);
        document.querySelectorAll<HTMLInputElement>('input[name=keep]').forEach((i) => { i.value = q; });
      }, wait);
    };
    const onInput = (e: Event) => {
      const el = e.target as HTMLInputElement;
      // another photo starts from the default framing (top centre, no zoom)
      if ((el.name === 'photo' || el.name === 'bg') && e.type === 'change') for (const k of ['px', 'py']) { const h = form.elements.namedItem(k); if (h instanceof HTMLInputElement) h.value = ''; }
      if (el.type === 'range') { const out = el.parentElement?.querySelector('output'); if (out) out.textContent = `${el.value}%`; }
      update(el.type === 'range' ? 350 : 0);
    };
    // Reset the photo framing (drag-to-move and zoom) to top centre, no zoom
    const reset = form.querySelector<HTMLButtonElement>('[data-photo-reset]');
    const onReset = () => {
      for (const k of ['px', 'py']) { const h = form.elements.namedItem(k); if (h instanceof HTMLInputElement) h.value = ''; }
      const z = form.elements.namedItem('zoom'); if (z instanceof HTMLInputElement) z.value = '100';
      update(0);
    };
    reset?.addEventListener('click', onReset);
    form.addEventListener('change', onInput);
    form.addEventListener('input', onInput);
    form.addEventListener('submit', (e) => { e.preventDefault(); update(0); });
    return () => { form.removeEventListener('change', onInput); form.removeEventListener('input', onInput); reset?.removeEventListener('click', onReset); };
  }, [formId]);
  return (
    <>
      <div className={`relative w-full ${tall ? 'max-w-sm' : 'max-w-xl'}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`${endpoint}?${query}`} alt={alt} onLoad={() => setBusy(false)} onError={() => setBusy(false)}
          className={`w-full rounded-card shadow-lg transition-opacity ${busy ? 'opacity-60' : ''}`} data-poster-img data-busy={busy || undefined} />
        {framing ? <PhotoDrag query={query} formId={formId} framing={framing} /> : null}
        {busy ? (
          <span role="status" className="absolute inset-x-0 top-1/2 mx-auto flex w-fit -translate-y-1/2 items-center gap-2 rounded-full bg-ink-950/85 px-4 py-2 text-sm font-bold text-white">
            <span aria-hidden className="inline-block size-4 animate-spin rounded-full border-2 border-white border-t-transparent motion-reduce:animate-none" />{loading}</span>
        ) : null}
      </div>
      <a href={`${endpoint}?${query}&download=1`} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-6 font-display font-bold text-on-accent hover:brightness-110" data-poster-download>{download}</a>
    </>
  );
}

/**
 * Over the poster preview, the player photo's frame: drag the photo to move it inside the frame (or use the arrow keys),
 * scroll to zoom. While dragging, the photo itself is shown where it will be; on release the form's px/py are set and
 * the poster is drawn again with the same crop (lib/photo-frame.ts).
 */
function PhotoDrag({ query, formId, framing }: { query: string; formId: string; framing: Framing }) {
  const q = new URLSearchParams(query);
  // the tryout's background photo is "bg", and it is centred by default; the player photos start at the top centre
  const kind = q.get('kind') ?? '', photo = q.get(kind === 'tryout' ? 'bg' : 'photo') ?? '';
  const defaultY = kind === 'tryout' ? 50 : 0;
  const box = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState<{ src: string; c: ReturnType<typeof cover>; o: { x: number; y: number } } | null>(null);
  type Start = { x: number; y: number; ox: number; oy: number; c: ReturnType<typeof cover>; src: string };
  const start = useRef<Start | null>(null);
  const down = useRef<{ x: number; y: number } | null>(null);       // the press, kept while the photo's size is still loading
  const pending = useRef<{ x: number; y: number } | null>(null);    // a release that came before the size was known
  const on = framing.kinds.includes(kind) && photo.startsWith('media:');
  const frame = photoFrame(kind, q.get('format') ?? 'portrait');
  const src = `${framing.mediaBase}/${photo.slice(6)}`;
  // the settings form; none while the page is drawn on the server (the first render), so the defaults are used then
  const form = () => (typeof document === 'undefined' ? null : (document.getElementById(formId) as HTMLFormElement | null));
  const field = (k: string) => form()?.elements.namedItem(k) as HTMLInputElement | null;
  const zoom = () => Math.max(1, Math.min(2, Number(field('zoom')?.value ?? 100) / 100));
  const current = () => ({ px: field('px')?.value ? Number(field('px')!.value) : 50, py: field('py')?.value ? Number(field('py')!.value) : defaultY });
  const commit = (px: number, py: number) => {
    const a = field('px'), b = field('py');
    if (a) a.value = String(Math.round(px)); if (b) b.value = String(Math.round(py));
    form()?.dispatchEvent(new Event('change'));
  };
  // the photo's own size, loaded ahead so a drag starts at once
  useEffect(() => { if (on) natural(src).catch(() => null); }, [on, src]);
  // the mouse wheel zooms (a non-passive listener, so the page does not scroll meanwhile)
  useEffect(() => {
    const el = box.current;
    if (!el || !on) return;
    const wheel = (e: WheelEvent) => {
      const z = field('zoom'); if (!z) return;
      e.preventDefault();
      const v = Math.max(100, Math.min(200, Number(z.value) + (e.deltaY < 0 ? 10 : -10)));
      if (String(v) !== z.value) { z.value = String(v); z.dispatchEvent(new Event('input', { bubbles: true })); }
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  });
  if (!on) return null;
  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  const k = () => (box.current?.clientWidth ?? frame.w) / frame.w;   // screen pixels per poster pixel
  const at = (st: Start, x: number, y: number) => {
    const s = k();
    return { x: Math.max(0, Math.min(st.c.spareX, st.ox - (x - st.x) / s)), y: Math.max(0, Math.min(st.c.spareY, st.oy - (y - st.y) / s)) };
  };
  const move = (e: React.PointerEvent) => {
    const st = start.current; if (!st) return;
    setLive({ src: st.src, c: st.c, o: at(st, e.clientX, e.clientY) });
  };
  const finish = (st: Start, x: number, y: number) => {
    const o = at(st, x, y), cur = current();
    if (o.x === st.ox && o.y === st.oy) return;   // a click, not a drag
    commit(st.c.spareX ? (o.x / st.c.spareX) * 100 : cur.px, st.c.spareY ? (o.y / st.c.spareY) * 100 : cur.py);
  };
  return (
    <div ref={box} role="slider" tabIndex={0} aria-label={framing.label} aria-valuetext={`${current().px}% ${current().py}%`} title={framing.hint}
      className="group absolute cursor-grab touch-none overflow-hidden outline-none ring-accent hover:ring-2 focus-visible:ring-4 active:cursor-grabbing"
      style={{ left: pct(frame.left, frame.W), top: pct(frame.top, frame.H), width: pct(frame.w, frame.W), height: pct(frame.h, frame.H) }}
      data-photo-drag
      onPointerDown={async (e) => {
        const el = e.currentTarget; el.setPointerCapture(e.pointerId);
        const x = e.clientX, y = e.clientY;
        down.current = { x, y }; pending.current = null;
        const img = await natural(src).catch(() => null);
        if (!img || !down.current) return;
        const c = cover(img, frame, zoom()), cur = current(), o = offset(c, cur.px, cur.py);
        const st: Start = { x, y, ox: o.x, oy: o.y, c, src };
        const u = pending.current as { x: number; y: number } | null;   // released while the size was loading
        if (u) { pending.current = null; down.current = null; finish(st, u.x, u.y); return; }
        start.current = st;
        setLive({ src, c, o });
      }}
      onPointerMove={move}
      onPointerUp={(e) => {
        const st = start.current; start.current = null; setLive(null);
        if (!st) { if (down.current) pending.current = { x: e.clientX, y: e.clientY }; return; }
        down.current = null;
        finish(st, e.clientX, e.clientY);
      }}
      onPointerCancel={() => { start.current = null; down.current = null; pending.current = null; setLive(null); }}
      onKeyDown={(e) => {
        const d = ({ ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] } as Record<string, [number, number]>)[e.key];
        if (!d) return;
        e.preventDefault();
        const cur = current();
        commit(Math.max(0, Math.min(100, cur.px + d[0])), Math.max(0, Math.min(100, cur.py + d[1])));
      }}>
      {live ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={live.src} alt="" draggable={false} className="pointer-events-none absolute max-w-none select-none"
          style={{ width: live.c.w * k(), height: live.c.h * k(), left: -live.o.x * k(), top: -live.o.y * k() }} data-photo-drag-live />
      ) : (
        <span className="pointer-events-none absolute inset-x-0 bottom-3 mx-auto w-fit rounded-full bg-ink-950/80 px-3 py-1 text-xs font-bold text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">{framing.hint}</span>
      )}
    </div>
  );
}
