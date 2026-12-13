import { CREST_RATIO, clubBand, photoPlaceholder } from '@/lib/poster-art';
import type { PosterFormat } from '@/lib/poster';

const GREEN = '#3DAF2C', GOLD = '#EDF70F', INK = '#0b0b0b';
/** Layout options for the contract extension poster (being chosen; see the PR). */
export const EXT_LAYOUTS = ['yellow', 'stamp', 'band'] as const;
export type ExtLayout = (typeof EXT_LAYOUTS)[number];

export type ExtensionPoster = {
  layout: ExtLayout; format: PosterFormat; W: number; H: number; origin: string; crest: string | null; photo: string | null; preview: boolean;
  first: string; surname: string; shirt: number | null; position: string | null; country: string | null;
  until: string; since: number | null; message: string; sample: boolean;
};

/** The photo frame of each layout (the photo is cut to it before rendering). */
export function extensionFrame(layout: ExtLayout, format: PosterFormat, W: number, H: number) {
  const sq = format === 'square', story = format === 'story';
  if (layout === 'band') return { w: W, h: H };
  if (layout === 'stamp') return { w: W - (sq ? 112 : 128), h: Math.round(H * (story ? 0.52 : sq ? 0.44 : 0.52)) };
  return { w: Math.round(W * (sq ? 0.6 : 0.72)), h: H - yellowTop(format) - yellowPanel(format) };
}

const yellowTop = (f: PosterFormat) => (f === 'story' ? 330 : f === 'square' ? 200 : 236);
const yellowPanel = (f: PosterFormat) => (f === 'story' ? 560 : f === 'square' ? 300 : 380);
const stampTop = (f: PosterFormat) => (f === 'story' ? 400 : f === 'square' ? 240 : 290);
const year = (until: string) => (until.match(/\d{4}/)?.[0] ?? '');

export function extensionPoster(x: ExtensionPoster) {
  return x.layout === 'stamp' ? stamp(x) : x.layout === 'band' ? band(x) : yellow(x);
}

function Photo({ x, w, h, style }: { x: ExtensionPoster; w: number; h: number; style: Record<string, unknown> }) {
  if (x.photo) return <img src={x.photo} alt="" width={w} height={h} style={{ position: 'absolute', width: w, height: h, ...style }} />;
  if (!x.preview) return null;
  return (
    <div style={{ position: 'absolute', width: w, height: h, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', paddingBottom: 40, ...style, maskImage: undefined }}>
      <img src={photoPlaceholder(w, h)} alt="" width={w} height={h} style={{ position: 'absolute', left: 0, top: 0 }} />
      <span style={{ display: 'flex', fontSize: 26, fontWeight: 900, letterSpacing: 4, color: '#fff' }}>PLAYER PHOTO</span>
    </div>
  );
}
const Sample = ({ style }: { style: Record<string, unknown> }) => <div style={{ position: 'absolute', display: 'flex', background: '#fff', color: INK, fontSize: 22, fontWeight: 900, letterSpacing: 4, padding: '4px 12px', borderRadius: 6, ...style }}>SAMPLE</div>;
const chip = (text: string, bg: string, fg: string, size: number) => <span style={{ display: 'flex', alignItems: 'center', padding: '8px 18px', borderRadius: 10, background: bg, color: fg, fontSize: size, fontWeight: 900, letterSpacing: 2 }}>{text}</span>;

/**
 * A. Yellow: the only poster on the club's yellow. Black title "STILL ONE OF US", the photo in a black-edged frame,
 * a huge faint year behind, a black name panel with the contract year as a green stat.
 */
function yellow(x: ExtensionPoster) {
  const { W, H, format } = x, sq = format === 'square', story = format === 'story', pad = sq ? 56 : 64;
  const f = extensionFrame('yellow', format, W, H), top = yellowTop(format);
  const crestW = sq ? 104 : 124, y = year(x.until);
  const panelH = yellowPanel(format);
  return (
    <div style={{ width: W, height: H, display: 'flex', position: 'relative', background: GOLD, color: INK, fontFamily: 'Figtree', fontWeight: 700 }}>
      <span style={{ position: 'absolute', left: -20, top: top - 40, display: 'flex', fontFamily: 'Nevera', fontSize: Math.round(W * 0.46), lineHeight: 1, color: 'rgba(11,11,11,.07)' }}>{y || '+1'}</span>
      <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: 56, display: 'flex', alignItems: 'center', paddingLeft: pad, background: INK, color: GOLD, fontSize: 22, fontWeight: 900, letterSpacing: 5 }}>AFRO FOOT CLUB</div>
      <div style={{ position: 'absolute', left: pad, top: 84, display: 'flex', flexDirection: 'column' }}>
        <span style={{ display: 'flex', fontSize: sq ? 24 : 28, fontWeight: 900, letterSpacing: 6 }}>CONTRACT EXTENSION</span>
        <span style={{ display: 'flex', fontFamily: 'Nevera', fontSize: sq ? 70 : 84, lineHeight: 1, marginTop: 6 }}>STILL ONE OF US</span>
      </div>
      <Photo x={x} w={f.w} h={f.h} style={{ right: 0, top, borderTopLeftRadius: 28, maskImage: 'linear-gradient(180deg, #000 80%, transparent 100%)' }} />
      <img src={x.crest ?? `${x.origin}/afc-logo.png`} alt="" width={crestW} height={Math.round(crestW * CREST_RATIO)} style={{ position: 'absolute', left: pad, top: top + 20, width: crestW, height: Math.round(crestW * CREST_RATIO) }} />
      {x.sample ? <Sample style={{ left: pad, top: top + 40 + Math.round(crestW * CREST_RATIO) }} /> : null}
      <div style={{ position: 'absolute', left: 0, bottom: 0, width: W, height: panelH, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: `0 ${pad}px 24px`, background: INK, color: '#fff', gap: sq ? 8 : 12 }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 24 }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ display: 'flex', fontSize: sq ? 30 : 36, fontWeight: 900, letterSpacing: 6, color: GOLD }}>{x.first.slice(0, 24)}</span>
            <span style={{ display: 'flex', fontSize: Math.min(sq ? 88 : 104, Math.round(((sq ? 88 : 104) * 8) / Math.max(8, x.surname.length))), fontWeight: 900, lineHeight: 0.95 }}>{x.surname.slice(0, 22)}</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: sq ? '10px 20px' : '14px 26px', borderRadius: 18, background: GREEN, color: INK }}>
            <span style={{ display: 'flex', fontSize: sq ? 15 : 18, fontWeight: 900, letterSpacing: 3 }}>{y ? 'UNTIL' : 'ANOTHER'}</span>
            <span style={{ display: 'flex', fontSize: sq ? 46 : 58, fontWeight: 900, lineHeight: 1 }}>{y || 'SEASON'}</span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          {x.shirt != null ? chip(`#${x.shirt}`, GOLD, INK, sq ? 20 : 24) : null}
          {x.position ? chip(x.position, 'rgba(255,255,255,.14)', '#fff', sq ? 20 : 24) : null}
          {x.since ? chip(`SINCE ${x.since}`, 'rgba(255,255,255,.14)', '#fff', sq ? 20 : 24) : null}
        </div>
        <span style={{ display: 'flex', fontSize: sq ? 24 : 28, fontWeight: 900, color: GOLD }}>{x.message}</span>
        <span style={{ display: 'flex', fontSize: 20, color: 'rgba(255,255,255,.7)' }}>www.afrofoot.club · #afrofootclub</span>
      </div>
    </div>
  );
}

/**
 * B. Stamp: centred and symmetrical (the others are left-aligned). Dark with a green glow, the crest and "STAYING" on top,
 * the photo in the middle, a round yellow stamp "SIGNED UNTIL 2027" over its corner, the name centred below.
 */
function stamp(x: ExtensionPoster) {
  const { W, H, format } = x, sq = format === 'square', story = format === 'story', pad = sq ? 56 : 64;
  const f = extensionFrame('stamp', format, W, H), top = stampTop(format);
  const crestW = sq ? 70 : 84, y = year(x.until), seal = sq ? 190 : 230;
  return (
    <div style={{ width: W, height: H, display: 'flex', position: 'relative', background: INK, color: '#fff', fontFamily: 'Figtree', fontWeight: 700,
      backgroundImage: `radial-gradient(circle at 50% 30%, #2f9223 0%, #123f0d 38%, ${INK} 72%)` }}>
      <img src={clubBand(W, 440, 56)} alt="" width={W} height={56} style={{ position: 'absolute', left: 0, top: 0 }} />
      <span style={{ position: 'absolute', left: pad, top: 0, height: 56, display: 'flex', alignItems: 'center', fontSize: 22, fontWeight: 900, letterSpacing: 5, color: INK }}>AFRO FOOT CLUB</span>
      <div style={{ position: 'absolute', left: 0, top: story ? 120 : 72, width: W, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <img src={x.crest ?? `${x.origin}/afc-logo.png`} alt="" width={crestW} height={Math.round(crestW * CREST_RATIO)} style={{ width: crestW, height: Math.round(crestW * CREST_RATIO) }} />
        <span style={{ display: 'flex', fontFamily: 'Nevera', fontSize: sq ? 64 : 76, lineHeight: 1, marginTop: 8, letterSpacing: 4 }}>STAYING</span>
      </div>
      <Photo x={x} w={f.w} h={f.h} style={{ left: pad, top, borderRadius: 28, maskImage: 'linear-gradient(180deg, #000 70%, transparent 100%)' }} />
      <div style={{ position: 'absolute', right: pad - 16, top: top + f.h - seal - (sq ? 40 : 70), width: seal, height: seal, borderRadius: seal, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        background: GOLD, color: INK, border: `6px solid ${INK}`, transform: 'rotate(-12deg)', boxShadow: '0 10px 30px rgba(0,0,0,.45)' }}>
        <span style={{ display: 'flex', fontSize: sq ? 18 : 22, fontWeight: 900, letterSpacing: 3 }}>{y ? 'SIGNED UNTIL' : 'SIGNED FOR'}</span>
        <span style={{ display: 'flex', fontSize: y ? (sq ? 54 : 66) : sq ? 34 : 40, fontWeight: 900, lineHeight: 1 }}>{y || 'NEXT SEASON'}</span>
      </div>
      {x.sample ? <Sample style={{ left: pad + 20, top: top + 20 }} /> : null}
      <div style={{ position: 'absolute', left: pad, right: pad, bottom: story ? 120 : sq ? 56 : 70, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: sq ? 6 : 10 }}>
        <span style={{ display: 'flex', fontSize: Math.min(sq ? 80 : 96, Math.round(((sq ? 80 : 96) * 12) / Math.max(12, (x.first + ' ' + x.surname).length))), fontWeight: 900, lineHeight: 1 }}>
          <span style={{ color: GOLD, marginRight: 18 }}>{x.first.slice(0, 20)}</span>{x.surname.slice(0, 22)}</span>
        <span style={{ display: 'flex', fontSize: sq ? 20 : 24, fontWeight: 900, letterSpacing: 4, color: 'rgba(255,255,255,.8)' }}>
          {[x.shirt != null ? `#${x.shirt}` : '', x.position ?? '', x.since ? `SINCE ${x.since}` : ''].filter(Boolean).join('  ·  ')}</span>
        <span style={{ display: 'flex', textAlign: 'center', fontSize: sq ? 24 : 28, fontWeight: 900, color: GOLD, marginTop: 4 }}>{x.message}</span>
      </div>
      <div style={{ position: 'absolute', left: 0, bottom: 0, width: W, height: 12, display: 'flex', backgroundImage: `linear-gradient(90deg, ${GOLD}, ${GREEN}, ${GOLD})` }} />
      <span style={{ position: 'absolute', left: 0, width: W, bottom: 22, display: 'flex', justifyContent: 'center', fontSize: 18, color: 'rgba(255,255,255,.6)' }}>www.afrofoot.club · #afrofootclub</span>
    </div>
  );
}

/**
 * C. Band: the photo fills the whole poster; a tilted green band across it says "STAYING AT AFRO FOOT", the name on a
 * black band under it, the contract year in a yellow tab at the top right.
 */
function band(x: ExtensionPoster) {
  const { W, H, format } = x, sq = format === 'square', story = format === 'story', pad = sq ? 56 : 64;
  const crestW = sq ? 96 : 116, y = year(x.until);
  const bandTop = Math.round(H * (story ? 0.6 : sq ? 0.5 : 0.56));
  return (
    <div style={{ width: W, height: H, display: 'flex', position: 'relative', background: INK, color: '#fff', fontFamily: 'Figtree', fontWeight: 700 }}>
      <Photo x={x} w={W} h={H} style={{ left: 0, top: 0 }} />
      <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, display: 'flex', backgroundImage: `linear-gradient(180deg, rgba(11,11,11,.55) 0%, rgba(11,11,11,0) 22%, rgba(11,11,11,0) 45%, rgba(11,11,11,.85) 75%, ${INK} 100%)` }} />
      <img src={x.crest ?? `${x.origin}/afc-logo.png`} alt="" width={crestW} height={Math.round(crestW * CREST_RATIO)} style={{ position: 'absolute', left: pad, top: 40, width: crestW, height: Math.round(crestW * CREST_RATIO) }} />
      <div style={{ position: 'absolute', right: pad, top: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', padding: sq ? '18px 22px 16px' : '24px 28px 20px', background: GOLD, color: INK, borderRadius: '0 0 18px 18px' }}>
        <span style={{ display: 'flex', fontSize: sq ? 15 : 18, fontWeight: 900, letterSpacing: 3 }}>{y ? 'CONTRACT UNTIL' : 'CONTRACT'}</span>
        <span style={{ display: 'flex', fontSize: sq ? 48 : 60, fontWeight: 900, lineHeight: 1 }}>{y || 'EXTENDED'}</span>
      </div>
      {x.sample ? <Sample style={{ right: pad, top: sq ? 130 : 150 }} /> : null}
      <div style={{ position: 'absolute', left: -40, top: bandTop, width: W + 80, display: 'flex', flexDirection: 'column', transform: 'rotate(-5deg)' }}>
        <div style={{ display: 'flex', background: GREEN, color: INK, padding: `${sq ? 10 : 14}px ${pad + 40}px` }}>
          <span style={{ display: 'flex', fontFamily: 'Nevera', fontSize: sq ? 50 : 60, lineHeight: 1, whiteSpace: 'nowrap' }}>STAYING AT AFRO FOOT</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 18, background: INK, padding: `${sq ? 10 : 14}px ${pad + 40}px` }}>
          <span style={{ display: 'flex', fontSize: sq ? 34 : 42, fontWeight: 900, letterSpacing: 4, color: GOLD }}>{x.first.slice(0, 20)}</span>
          <span style={{ display: 'flex', fontSize: sq ? 58 : 72, fontWeight: 900, lineHeight: 1 }}>{x.surname.slice(0, 20)}</span>
        </div>
      </div>
      <div style={{ position: 'absolute', left: pad, right: pad, bottom: story ? 120 : sq ? 56 : 70, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', gap: 10 }}>
          {x.shirt != null ? chip(`#${x.shirt}`, GREEN, INK, sq ? 20 : 24) : null}
          {x.position ? chip(x.position, 'rgba(255,255,255,.16)', '#fff', sq ? 20 : 24) : null}
          {x.since ? chip(`SINCE ${x.since}`, 'rgba(255,255,255,.16)', '#fff', sq ? 20 : 24) : null}
        </div>
        <span style={{ display: 'flex', fontSize: sq ? 24 : 28, fontWeight: 900, color: GOLD }}>{x.message}</span>
      </div>
      <span style={{ position: 'absolute', right: pad, bottom: 24, display: 'flex', fontSize: 18, color: 'rgba(255,255,255,.7)' }}>www.afrofoot.club · #afrofootclub</span>
    </div>
  );
}
