/**
 * Where the player photo sits on a player announcement poster and how it is framed, shared by the poster renderer
 * (api/content/announce) and the preview's drag-to-move (PosterPreview), so both compute exactly the same crop.
 * Framing: the photo covers its frame, zoomed in (1–2), and the focus point (px, py in the query: 0–100 %) says which part of the
 * spare width/height is cut away: 0 = left/top edge kept, 100 = right/bottom edge kept.
 */
const SIZES = { portrait: { w: 1080, h: 1350 }, story: { w: 1080, h: 1920 }, square: { w: 1080, h: 1080 } } as const;
type Format = keyof typeof SIZES;
export type Frame = { left: number; top: number; w: number; h: number; W: number; H: number };

/** Where the tryout poster's band with the facts starts (tryout.tsx); the photo's window ends 205 px above it. */
export const tryoutBand = (format: string) => (format === 'story' ? 1180 : format === 'square' ? 712 : 926);

/** The photo frame in poster pixels: the whole poster for a new signing and a contract extension, the window beside the slash for a tryout, the right-hand block otherwise. */
export function photoFrame(kind: string, format: string): Frame {
  const f: Format = format in SIZES ? (format as Format) : 'portrait';
  const { w: W, h: H } = SIZES[f];
  if (kind === 'extension' || kind === 'welcome') return { left: 0, top: 0, w: W, h: H, W, H };
  if (kind === 'tryout') return { left: 280, top: 0, w: W - 280, h: tryoutBand(f) - 205, W, H };
  const sq = f === 'square', story = f === 'story';
  const top = story ? 330 : sq ? 210 : 250, w = sq ? 600 : 760, h = H - top - (story ? 380 : sq ? 250 : 260);
  return { left: W - w, top, w, h, W, H };
}

/** The photo's size after covering the frame and zooming, and how far it reaches past the frame (the spare room). */
export function cover(img: { w: number; h: number }, frame: { w: number; h: number }, zoom: number) {
  const s = Math.max(frame.w / img.w, frame.h / img.h) * zoom;
  const w = Math.max(frame.w, Math.round(img.w * s)), h = Math.max(frame.h, Math.round(img.h * s));
  return { w, h, spareX: w - frame.w, spareY: h - frame.h };
}

/** The crop's offset inside the covered photo for a focus point. */
export const offset = (c: { spareX: number; spareY: number }, fx: number, fy: number) => ({ x: Math.round((c.spareX * fx) / 100), y: Math.round((c.spareY * fy) / 100) });

/** Focus point from the query (px, py), else from the older presets (pos), else top centre (faces). */
export function focus(q: { get(k: string): string | null }, defaultY = 0): { fx: number; fy: number } {
  const n = (k: string) => { const v = Number(q.get(k)); return q.get(k) !== null && q.get(k) !== '' && Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : null; };
  const fx = n('px'), fy = n('py');
  if (fx !== null || fy !== null) return { fx: fx ?? 50, fy: fy ?? defaultY };
  if (defaultY !== 0 && !q.get('pos')) return { fx: 50, fy: defaultY };
  return ({ center: { fx: 50, fy: 50 }, bottom: { fx: 50, fy: 100 }, left: { fx: 0, fy: 50 }, right: { fx: 100, fy: 50 } } as Record<string, { fx: number; fy: number }>)[q.get('pos') ?? ''] ?? { fx: 50, fy: 0 };
}
export const zoomOf = (v: string | null) => (v === null ? 1 : Math.max(100, Math.min(200, Math.round(Number(v) || 100))) / 100);
