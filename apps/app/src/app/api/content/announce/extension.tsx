import { CREST_RATIO, photoPlaceholder } from '@/lib/poster-art';
import type { PosterFormat } from '@/lib/poster';
import type { PosterStats } from '@/lib/announce';
import type { Scheme } from './tryout';

const GREEN = '#3DAF2C', GOLD = '#EDF70F', INK = '#0b0b0b';

/**
 * The colour schemes of the tryout poster (gold, green, white, night), applied to this design (release 0.120.1): the tilted
 * band, the name band, the contract tab and the accents. Club colours only; yellow only as a fill with black text or as
 * text on black. "green" is the original look of the contract extension poster.
 */
type Palette = { band: string; bandFg: string; nameBg: string; nameFg: string; firstFg: string; tabBg: string; tabFg: string; accent: string; accentFg: string; label: string };
const PALETTES: Record<Scheme, Palette> = {
  gold:  { band: GOLD, bandFg: INK, nameBg: INK, nameFg: '#fff', firstFg: GOLD, tabBg: GREEN, tabFg: INK, accent: GOLD, accentFg: INK, label: GOLD },
  green: { band: GREEN, bandFg: INK, nameBg: INK, nameFg: '#fff', firstFg: GOLD, tabBg: GOLD, tabFg: INK, accent: GREEN, accentFg: INK, label: GOLD },
  white: { band: '#ffffff', bandFg: INK, nameBg: INK, nameFg: '#fff', firstFg: GREEN, tabBg: GREEN, tabFg: INK, accent: GREEN, accentFg: INK, label: '#ffffff' },
  night: { band: INK, bandFg: GOLD, nameBg: '#ffffff', nameFg: INK, firstFg: '#1f7a14', tabBg: GOLD, tabFg: INK, accent: GOLD, accentFg: INK, label: GOLD },
};

export type ExtensionPoster = {
  /** extension: "STAYING AT AFRO FOOT"; welcome (new signing, release 0.120.1): "WELCOME TO AFRO FOOT", the country and where the player comes from */
  variant: 'extension' | 'welcome';
  scheme: Scheme;
  /** new signing: the nationality as a chip, and the line "Joins from … · contract until …"; the season shown when no contract year is given */
  country?: string | null; detail?: string; season?: number;
  format: PosterFormat; W: number; H: number; origin: string; crest: string | null; photo: string | null; preview: boolean;
  first: string; surname: string; shirt: number | null; position: string | null;
  until: string; since: number | null; message: string; sample: boolean;
  /** how dark the shade over the photo is, 0–100 % (100: the full shade, which keeps the texts easy to read) */
  shade: number;
  /** the sponsor's logo (data URL, with its width/height ratio) and the label above it, e.g. "MAIN PARTNER 2027"; null: no sponsor */
  sponsor: { logo: string; ratio: number; label: string } | null;
  /** the figures over the chips, e.g. "2026 SEASON": 18 games, 7 goals, 4 assists; null: none */
  stats: PosterStats | null;
};

/** The photo frame: the whole poster (the photo is cut to it before rendering). */
export const extensionFrame = (W: number, H: number) => ({ w: W, h: H });

/** The contract end's year ("2027", "31.12.2027" → 2027); empty when none was typed. */
export const untilYear = (until: string) => until.match(/\d{4}/)?.[0] ?? '';

const chip = (text: string, bg: string, fg: string, size: number) => <span style={{ display: 'flex', alignItems: 'center', padding: '8px 18px', borderRadius: 10, background: bg, color: fg, fontSize: size, fontWeight: 900, letterSpacing: 2 }}>{text}</span>;

/**
 * The contract extension and new signing posters (Admin → Website → Player announcement), in one of four colour schemes: the photo fills the whole poster; a tilted green band says "STAYING AT AFRO FOOT", with
 * the name on a black band under it; the contract year in a yellow tab at the top right; the figures (games, goals, assists
 * or clean sheets), the chips and the message at the bottom, and the sponsor's logo on a white card at the bottom right (the main sponsor of the contract year by default).
 */
export function extensionPoster(x: ExtensionPoster) {
  const { W, H, format } = x, sq = format === 'square', story = format === 'story', pad = sq ? 56 : 64;
  const crestW = sq ? 96 : 116, y = untilYear(x.until);
  const bandTop = Math.round(H * (story ? 0.6 : sq ? 0.5 : 0.56));
  const bottom = story ? 120 : sq ? 56 : 70;
  const k = Math.max(0, Math.min(100, x.shade)) / 100;
  // the texts keep a soft shadow, so they stay readable over a lighter shade
  const glow = k < 0.85 ? '0 2px 10px rgba(0,0,0,.75)' : undefined;
  // the sponsor card: the logo at most logoW × logoH, keeping its shape
  const logoW = sq ? 220 : 260, logoH = sq ? 56 : 66;
  const lw = x.sponsor ? Math.round(Math.min(logoW, logoH * x.sponsor.ratio)) : 0, lh = x.sponsor ? Math.round(lw / x.sponsor.ratio) : 0;
  const cardW = logoW + 48;
  const c = PALETTES[x.scheme] ?? PALETTES.green, welcome = x.variant === 'welcome';
  const tabLabel = y ? 'CONTRACT UNTIL' : welcome ? 'NEW SIGNING' : 'CONTRACT';
  const tabValue = y || (welcome ? String(x.season ?? '') || 'NEW' : 'EXTENDED');
  return (
    <div style={{ width: W, height: H, display: 'flex', position: 'relative', background: INK, color: '#fff', fontFamily: 'Figtree', fontWeight: 700 }}>
      {x.photo ? <img src={x.photo} alt="" width={W} height={H} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }} />
        : x.preview ? (
          <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <img src={photoPlaceholder(W, H)} alt="" width={W} height={H} style={{ position: 'absolute', left: 0, top: 0 }} />
            <span style={{ display: 'flex', fontSize: 26, fontWeight: 900, letterSpacing: 4 }}>PLAYER PHOTO</span>
          </div>
        ) : null}
      <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, display: 'flex', backgroundImage: `linear-gradient(180deg, rgba(11,11,11,${(0.55 * k).toFixed(3)}) 0%, rgba(11,11,11,0) 22%, rgba(11,11,11,0) 45%, rgba(11,11,11,${(0.85 * k).toFixed(3)}) 75%, rgba(11,11,11,${k.toFixed(3)}) 100%)` }} />
      <img src={x.crest ?? `${x.origin}/afc-logo.png`} alt="" width={crestW} height={Math.round(crestW * CREST_RATIO)} style={{ position: 'absolute', left: pad, top: 40, width: crestW, height: Math.round(crestW * CREST_RATIO) }} />
      <div style={{ position: 'absolute', right: pad, top: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', padding: sq ? '18px 22px 16px' : '24px 28px 20px', background: c.tabBg, color: c.tabFg, borderRadius: '0 0 18px 18px' }}>
        <span style={{ display: 'flex', fontSize: sq ? 15 : 18, fontWeight: 900, letterSpacing: 3 }}>{tabLabel}</span>
        <span style={{ display: 'flex', fontSize: sq ? 48 : 60, fontWeight: 900, lineHeight: 1 }}>{tabValue}</span>
      </div>
      {x.sample ? <div style={{ position: 'absolute', right: pad, top: sq ? 130 : 150, display: 'flex', background: '#fff', color: INK, fontSize: 22, fontWeight: 900, letterSpacing: 4, padding: '4px 12px', borderRadius: 6 }}>SAMPLE</div> : null}
      <div style={{ position: 'absolute', left: -40, top: bandTop, width: W + 80, display: 'flex', flexDirection: 'column', transform: 'rotate(-5deg)' }}>
        <div style={{ display: 'flex', background: c.band, color: c.bandFg, padding: `${sq ? 10 : 14}px ${pad + 40}px`, ...(x.scheme === 'night' ? { borderTop: `6px solid ${GREEN}` } : {}) }}>
          <span style={{ display: 'flex', fontSize: sq ? 50 : 60, fontWeight: 900, lineHeight: 1, letterSpacing: 1, whiteSpace: 'nowrap' }}>{welcome ? 'WELCOME TO AFRO FOOT' : 'STAYING AT AFRO FOOT'}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 18, background: c.nameBg, color: c.nameFg, padding: `${sq ? 10 : 14}px ${pad + 40}px` }}>
          <span style={{ display: 'flex', fontSize: sq ? 34 : 42, fontWeight: 900, letterSpacing: 4, color: c.firstFg }}>{x.first.slice(0, 20)}</span>
          <span style={{ display: 'flex', fontSize: sq ? 58 : 72, fontWeight: 900, lineHeight: 1 }}>{x.surname.slice(0, 20)}</span>
        </div>
      </div>
      <div style={{ position: 'absolute', left: pad, right: pad + (x.sponsor ? cardW + 24 : 0), bottom, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {x.stats ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 6 }}>
            <span style={{ display: 'flex', fontSize: sq ? 14 : 16, fontWeight: 900, letterSpacing: 3, color: 'rgba(255,255,255,.85)', ...(glow ? { textShadow: glow } : {}) }}>{x.stats.caption}</span>
            <div style={{ display: 'flex', alignItems: 'stretch' }}>
              {x.stats.items.map((it, i) => (
                <div key={it.label} style={{ display: 'flex', flexDirection: 'column', paddingLeft: i ? (sq ? 22 : 28) : 0, paddingRight: sq ? 22 : 28, borderLeft: i ? `3px solid ${c.accent}` : 'none' }}>
                  <span style={{ display: 'flex', fontSize: sq ? 50 : 62, fontWeight: 900, lineHeight: 1, ...(glow ? { textShadow: glow } : {}) }}>{String(it.value)}</span>
                  <span style={{ display: 'flex', fontSize: sq ? 14 : 16, fontWeight: 900, letterSpacing: 2, color: c.label, marginTop: 4, ...(glow ? { textShadow: glow } : {}) }}>{it.label}</span>
                </div>
              ))}
            </div>
          </div>
        ) : null}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {x.shirt != null ? chip(`#${x.shirt}`, c.accent, c.accentFg, sq ? 20 : 24) : null}
          {x.position ? chip(x.position, 'rgba(255,255,255,.16)', '#fff', sq ? 20 : 24) : null}
          {welcome && x.country ? chip(x.country.slice(0, 20), 'rgba(255,255,255,.16)', '#fff', sq ? 20 : 24) : null}
          {!welcome && x.since ? chip(`SINCE ${x.since}`, 'rgba(255,255,255,.16)', '#fff', sq ? 20 : 24) : null}
        </div>
        {x.detail ? <span style={{ display: 'flex', fontSize: sq ? 20 : 24, color: 'rgba(255,255,255,.88)', ...(glow ? { textShadow: glow } : {}) }}>{x.detail}</span> : null}
        <span style={{ display: 'flex', fontSize: sq ? 24 : 28, fontWeight: 900, color: c.label, ...(glow ? { textShadow: glow } : {}) }}>{x.message}</span>
      </div>
      {x.sponsor ? (
        <div style={{ position: 'absolute', right: pad, bottom, width: cardW, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <span style={{ display: 'flex', fontSize: sq ? 14 : 16, fontWeight: 900, letterSpacing: 3, color: 'rgba(255,255,255,.85)' }}>{x.sponsor.label}</span>
          <div style={{ width: cardW, height: logoH + 36, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fff', borderRadius: 16 }}>
            <img src={x.sponsor.logo} alt="" width={lw} height={lh} style={{ width: lw, height: lh }} />
          </div>
        </div>
      ) : null}
      <span style={{ position: 'absolute', right: pad, bottom: 24, display: 'flex', fontSize: 18, color: 'rgba(255,255,255,.7)' }}>www.afrofoot.club · #afrofootclub</span>
    </div>
  );
}
