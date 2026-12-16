'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { savePassFrame } from '@/app/actions/photo';
import { cover, offset } from '@/lib/photo-frame';

type Frame = { zoom: number | null; x: number | null; y: number | null; opacity: number | null; vivid: number | null; tone: 'natural' | 'green' | 'mono' | null };
type Labels = Record<'title' | 'lead' | 'zoom' | 'opacity' | 'vivid' | 'tone' | 'natural' | 'green' | 'mono' | 'drag' | 'auto' | 'save' | 'saved' | 'reset' | 'error' | 'preview', string>;
// the photo's place on the card (api/pass/card.tsx: 1000 × 1600, photo 540 × 600 at 230, 290)
const CARD = { w: 1000, h: 1600 }, BOX = { left: 230, top: 290, w: 540, h: 600 };

/**
 * Adjust the photo on the player pass (migration 0103), like the announcement posters' photo controls: drag the photo on
 * the preview to move it (or use the arrow keys), zoom, fade (opacity), colour boost and tone. The preview is the real
 * card drawn with the values being tried (nothing is saved until Save). For the player (own pass) or an admin (`player`).
 */
export function PassPhotoEditor({ player, photoUrl, initial, labels }: { player?: string; photoUrl: string; initial: Frame; labels: Labels }) {
  const [f, setF] = useState<Frame>(initial);
  const [shown, setShown] = useState(initial);
  const [state, setState] = useState<'idle' | 'saved' | 'error'>('idle');
  const [pending, start] = useTransition();
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  useEffect(() => { const i = new Image(); i.onload = () => setNat({ w: i.naturalWidth, h: i.naturalHeight }); i.src = photoUrl; }, [photoUrl]);
  // the preview follows the sliders after a short pause
  useEffect(() => { const t = setTimeout(() => setShown(f), 350); return () => clearTimeout(t); }, [f]);
  const q = new URLSearchParams({ preview: '1', ...(player ? { player } : {}) });
  for (const [k, v] of Object.entries(shown)) if (v !== null) q.set(k, String(v));
  const zoom = f.zoom ?? 100;
  const c = nat ? cover(nat, BOX, zoom / 100) : null;
  const set = (patch: Partial<Frame>) => { setF((o) => ({ ...o, ...patch })); setState('idle'); };
  // moving the photo by (dx, dy) card pixels, as a new focus point
  const move = (dx: number, dy: number, from = { x: f.x ?? 50, y: f.y ?? 0 }) => {
    if (!c) return;
    const o = offset(c, from.x, from.y);
    const nx = c.spareX ? Math.max(0, Math.min(c.spareX, o.x - dx)) / c.spareX * 100 : 50, ny = c.spareY ? Math.max(0, Math.min(c.spareY, o.y - dy)) / c.spareY * 100 : 0;
    set({ x: Math.round(nx), y: Math.round(ny) });
  };
  const scale = () => (box.current?.parentElement?.clientWidth ?? CARD.w) / CARD.w;
  const save = (reset = false) => start(async () => {
    const r = await savePassFrame({ player, reset, ...(reset ? {} : f) });
    if (r.ok && reset) { const blank = { zoom: null, x: null, y: null, opacity: null, vivid: null, tone: null }; setF(blank); setShown(blank); }
    setState(r.ok ? 'saved' : 'error');
  });
  const slider = (key: 'zoom' | 'opacity' | 'vivid', min: number, max: number, def: number) => (
    <label className="grid gap-1 text-sm font-semibold">{labels[key]} <span className="text-xs font-normal text-muted">{f[key] ?? def}{key === 'vivid' ? '' : ' %'}</span>
      <input type="range" min={min} max={max} step={5} value={f[key] ?? def} onChange={(e) => set({ [key]: Number(e.target.value) } as Partial<Frame>)} className="w-full accent-accent" data-pass-slider={key} /></label>
  );
  return (
    <div className="grid gap-4 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]" data-pass-editor>
      <div className="relative mx-auto w-full max-w-[15rem] select-none overflow-hidden rounded-[1.2rem] bg-ink-950 shadow">
        {/* eslint-disable-next-line @next/next/no-img-element -- the card drawn by our own route */}
        <img src={`/api/pass?${q}`} alt={labels.preview} width={1000} height={1600} className="block h-auto w-full" draggable={false} data-pass-preview />
        <div ref={box} role="slider" tabIndex={0} aria-label={labels.drag} aria-valuetext={`${f.x ?? 50}% ${f.y ?? 0}%`} title={labels.drag}
          className="absolute cursor-grab touch-none rounded-[0.6rem] outline-2 outline-offset-2 outline-accent focus-visible:outline active:cursor-grabbing"
          style={{ left: `${(BOX.left / CARD.w) * 100}%`, top: `${(BOX.top / CARD.h) * 100}%`, width: `${(BOX.w / CARD.w) * 100}%`, height: `${(BOX.h / CARD.h) * 100}%` }}
          onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, ox: f.x ?? 50, oy: f.y ?? 0 }; }}
          onPointerMove={(e) => { const d = drag.current; if (!d) return; const k = scale(); move((e.clientX - d.x) / k, (e.clientY - d.y) / k, { x: d.ox, y: d.oy }); }}
          onPointerUp={() => { drag.current = null; }}
          onKeyDown={(e) => { const s = e.shiftKey ? 40 : 10; const d = ({ ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] } as Record<string, [number, number]>)[e.key]; if (d) { e.preventDefault(); move(d[0], d[1]); } }}
          data-pass-drag data-ready={nat ? 'yes' : 'no'} />
      </div>
      <div className="grid content-start gap-3">
        <div><p className="font-display text-lg font-extrabold">{labels.title}</p><p className="text-sm text-muted">{labels.lead}</p></div>
        <p className="rounded-control bg-accent/10 p-2 text-sm">{f.x === null && f.y === null ? labels.auto : labels.drag}</p>
        {slider('zoom', 100, 200, 100)}
        {slider('opacity', 30, 100, 100)}
        {slider('vivid', 0, 100, 10)}
        <fieldset className="grid gap-1.5"><legend className="text-sm font-semibold">{labels.tone}</legend>
          <div className="flex flex-wrap gap-2">{(['natural', 'green', 'mono'] as const).map((tn) => (
            <button key={tn} type="button" aria-pressed={(f.tone ?? 'natural') === tn} onClick={() => set({ tone: tn })} data-pass-tone={tn}
              className={`min-h-9 rounded-full border-2 px-4 text-sm font-bold ${(f.tone ?? 'natural') === tn ? 'border-accent bg-accent/10' : 'border-line'}`}>{labels[tn]}</button>))}</div>
        </fieldset>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => save()} disabled={pending} className="min-h-11 rounded-full bg-accent px-5 font-display font-bold text-on-accent hover:brightness-110 disabled:opacity-60" data-pass-save>{labels.save}</button>
          <button type="button" onClick={() => save(true)} disabled={pending} className="min-h-11 rounded-full border-2 border-fg px-4 text-sm font-bold" data-pass-reset>{labels.reset}</button>
          <span aria-live="polite" className={`text-sm font-semibold ${state === 'error' ? 'text-danger' : 'text-pitch'}`}>{state === 'saved' ? labels.saved : state === 'error' ? labels.error : ''}</span>
        </div>
      </div>
    </div>
  );
}
