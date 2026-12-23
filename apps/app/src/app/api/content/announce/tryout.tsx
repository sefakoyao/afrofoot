import { CREST_RATIO, effect, football, tryoutPitch, type Effect } from '@/lib/poster-art';
import type { PosterFormat } from '@/lib/poster';
import { tryoutBand } from '@/lib/photo-frame';
import { SponsorCard, type PosterSponsor } from '@/lib/poster-sponsor';

const GREEN = '#3DAF2C', GOLD = '#EDF70F', INK = '#0b0b0b';
export const TONES = ['natural', 'green', 'mono'] as const;
export type Tone = (typeof TONES)[number];
/**
 * Colour schemes, all in the club colours (green #3DAF2C, yellow #EDF70F, black, white; yellow only as a fill with black
 * text or as text on black): the striped panel with the title, the slash beside the photo and the band with the facts.
 */
export const SCHEMES = ['gold', 'green', 'white', 'night'] as const;
export type Scheme = (typeof SCHEMES)[number];
type Palette = { panel: string; stripe: string; slash: string; text: string; title: string; open: string; /** a box behind OPEN where the panel is light: the word also runs over the photo */ openBox: string | null; tag: string; tagText: string; base: string; baseText: string; rule: string; cta: string };
const PALETTES: Record<Scheme, Palette> = {
  green: { panel: GREEN, stripe: '#36a026', slash: GOLD, text: INK, title: INK, open: '#ffffff', openBox: null, tag: INK, tagText: '#ffffff', base: INK, baseText: '#ffffff', rule: GREEN, cta: GOLD },
  gold:  { panel: GOLD, stripe: '#e2ec0c', slash: GREEN, text: INK, title: INK, open: '#ffffff', openBox: INK, tag: GREEN, tagText: INK, base: INK, baseText: '#ffffff', rule: GOLD, cta: GOLD },
  white: { panel: '#ffffff', stripe: '#edf7eb', slash: GREEN, text: INK, title: INK, open: '#ffffff', openBox: INK, tag: GREEN, tagText: INK, base: GREEN, baseText: INK, rule: INK, cta: GOLD },
  night: { panel: INK, stripe: '#171717', slash: GREEN, text: '#ffffff', title: '#ffffff', open: '#ffffff', openBox: null, tag: GOLD, tagText: INK, base: GREEN, baseText: INK, rule: INK, cta: GOLD },
};

export type TryoutPoster = {
  /** the sponsor's logo under BACKED BY, beside the time and place; null: no sponsor */
  sponsor: PosterSponsor | null;
  format: PosterFormat; W: number; H: number; origin: string; crest: string | null;
  photo: string | null; /** the photo's opacity, 30–100 % (black shows through) */ photoOpacity?: number; tone: Tone; scheme: Scheme; fx: Effect; strength: number; shade: number; ball: boolean;
  date: string; start: string; end: string; place: string; address: string; who: string; bring: string; message: string; signup: string;
  /** the season after FOOTBALL PLAYERS WANTED (e.g. "2027"), chosen on the page; empty = none */
  season: string;
  /** a QR code (data URL) to the tryout's application page on the website, or null */
  qr: string | null;
};

/** The day, weekday and month from YYYY-MM-DD (English, like the other posters); null until a date is chosen. */
function when(iso: string) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T12:00:00Z`) : null;
  if (!d || Number.isNaN(d.getTime())) return null;
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { ...o, timeZone: 'UTC' }).format(d).toUpperCase();
  return { day: f({ day: 'numeric' }), weekday: f({ weekday: 'short' }), month: f({ month: 'short' }) };
}

/** Everything around the photo's window: the striped panel, the slash and the band below, one drawing over the photo. */
function panels(W: number, H: number, bt: number, c: Palette) {
  const l = bt - 215, r = bt - 275;   // the photo's lower edge, left and right
  let stripes = '';
  for (let x = 0; x < W + H * 0.2; x += 180) stripes += `<path d="M${x} 0h90L${x + 90 - H * 0.18} ${H}h-90Z" fill="${c.stripe}"/>`;
  return `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <defs><clipPath id="p"><path d="M0 0H430L300 ${l}L${W} ${r}V${H}H0Z"/></clipPath></defs>
    <g clip-path="url(#p)"><rect width="${W}" height="${H}" fill="${c.panel}"/>${stripes}</g>
    <path d="M404 0H430L300 ${l}L273 ${l + 2}Z" fill="${c.slash}"/>
    <path d="M0 ${bt}L${W} ${bt - 22}V${H}H0Z" fill="${c.base}"/></svg>`).toString('base64')}`;
}

/**
 * The open tryout poster (Admin → Website → Player announcement → Tryout), design "Kick-off" (release 0.133.0): a striped
 * panel in the chosen colours and a slanted window with the club's photo (natural, club green or black and white, with the
 * Matchday poster's effects and shade) or a floodlit pitch; FOOTBALL PLAYERS WANTED, and OPEN TRYOUTS in leaning letters
 * with a football as the O, so nobody has to guess the sport; below, the day in large figures, time and place, who it is
 * for and what to bring, the message, how to sign up and a QR code to the application form.
 */
export function tryoutPoster(p: TryoutPoster) {
  const { W, H } = p, sq = p.format === 'square', story = p.format === 'story', c = PALETTES[p.scheme];
  const pad = 52, bt = tryoutBand(p.format);
  const date = when(p.date), a = p.shade / 100;
  const time = p.start ? (p.end ? `${p.start}–${p.end}` : p.start) : 'Time TBA';
  const place = p.place || 'Place TBA';
  const crestH = sq ? 124 : 186, crestW = Math.round(crestH / CREST_RATIO);
  const pw = W - 280, ph = bt - 205;   // the photo's window (lib/photo-frame.ts has the same numbers)
  const art = p.fx === 'none' ? null : effect(p.fx, W, H, p.strength, sq ? 0.66 : 0.6);
  const lean = { transform: 'skewX(-9deg)', transformOrigin: '0% 100%' } as const;
  const T = 218, B = 218;   // the title's size and the ball's
  const tight = !!p.sponsor;   // the sponsor's card narrows the place's column
  const strong = (t: string) => <span style={{ display: 'flex', fontWeight: 900, letterSpacing: 2, marginRight: 10 }}>{t}</span>;

  return (
    <div style={{ width: W, height: H, display: 'flex', position: 'relative', background: INK, color: c.text, fontFamily: 'Figtree', fontWeight: 700 }}>
      {/* the photo's window: the club's photo in its own colours, club green or black and white; or the floodlit pitch */}
      <div style={{ position: 'absolute', left: W - pw, top: 0, width: pw, height: ph, display: 'flex', overflow: 'hidden' }}>
        {p.photo ? (
          <img src={p.photo} alt="" width={pw} height={ph} style={{ position: 'absolute', left: 0, top: 0, width: pw, height: ph, objectFit: 'cover', opacity: (p.photoOpacity ?? 100) / 100, ...(p.tone === 'natural' ? {} : { filter: 'grayscale(100%) contrast(115%)' }) }} />
        ) : <img src={tryoutPitch(pw, ph)} alt="" width={pw} height={ph} style={{ position: 'absolute', left: 0, top: 0 }} />}
        {p.photo && p.tone === 'green' ? <div style={{ position: 'absolute', left: 0, top: 0, width: pw, height: ph, display: 'flex', backgroundImage: 'linear-gradient(160deg, rgba(61,175,44,.62), rgba(14,60,10,.78))' }} /> : null}
      </div>
      {art ? <img src={art} alt="" width={W} height={H} style={{ position: 'absolute', left: 0, top: 0 }} /> : null}
      <div style={{ position: 'absolute', left: W - pw, top: 0, width: pw, height: ph, display: 'flex', backgroundImage: `linear-gradient(180deg, rgba(11,11,11,${(a * 0.45).toFixed(2)}) 0%, rgba(11,11,11,${(a * 0.2).toFixed(2)}) 45%, rgba(11,11,11,${(a * 0.8).toFixed(2)}) 100%)` }} />
      <img src={panels(W, H, bt, c)} alt="" width={W} height={H} style={{ position: 'absolute', left: 0, top: 0 }} />

      {/* the crest, the club's name and what this is about */}
      <div style={{ position: 'absolute', left: pad, top: story ? 250 : sq ? 34 : 44, display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
        <img src={p.crest ?? `${p.origin}/afc-logo.png`} alt="" width={crestW} height={crestH} style={{ width: crestW, height: crestH, objectFit: 'contain' }} />
        <span style={{ display: 'flex', flexDirection: 'column', fontWeight: 900, fontSize: sq ? 23 : 29, lineHeight: 1.12, letterSpacing: 2, marginTop: sq ? 10 : 18 }}><span>AFRO FOOT</span><span>CLUB</span></span>
        <span style={{ display: 'flex', flexDirection: 'column', fontWeight: 900, fontSize: sq ? 18 : 21, lineHeight: 1.3, letterSpacing: 2, marginTop: sq ? 14 : 26, padding: sq ? '7px 12px' : '10px 14px', background: c.tag, color: c.tagText }}><span>FOOTBALL</span><span>PLAYERS</span><span>{`WANTED${p.season ? ` · ${p.season}` : ''}`}</span></span>
      </div>

      {/* OPEN TRYOUTS, a football as the O */}
      <div style={{ position: 'absolute', left: pad, top: bt - 226 - (sq ? 122 : 146), display: 'flex', ...lean }}>
        <span style={{ display: 'flex', fontWeight: 900, fontSize: sq ? 112 : 136, lineHeight: 0.95, letterSpacing: -4, color: c.open, ...(c.openBox ? { background: c.openBox, padding: '0 22px 6px 14px' } : { textShadow: '0 6px 20px rgba(0,0,0,.4)' }) }}>OPEN</span>
      </div>
      <div style={{ position: 'absolute', left: pad - 4, top: bt - 226, height: T, display: 'flex', alignItems: 'center', fontWeight: 900, fontSize: T, lineHeight: 1, letterSpacing: -7.6, color: c.title, ...lean }}>
        {p.ball ? <span style={{ display: 'flex' }}>TRY</span> : <span style={{ display: 'flex' }}>TRYOUTS</span>}
        {p.ball ? <img src={football(B)} alt="" width={B} height={B} style={{ width: B, height: B, marginLeft: -28, marginRight: -14, transform: 'skewX(9deg) rotate(-14deg)' }} /> : null}
        {p.ball ? <span style={{ display: 'flex' }}>UTS</span> : null}
      </div>

      {/* the facts: the day in large figures, time and place; who, what to bring, the message, how to sign up and the QR code */}
      <div style={{ position: 'absolute', left: pad, top: bt + (sq ? 6 : 18), width: W - pad * 2, height: H - bt - (story ? 320 : sq ? 30 : 58), display: 'flex', flexDirection: 'column', justifyContent: 'space-between', color: c.baseText }}>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          {date ? <span style={{ display: 'flex', fontWeight: 900, fontSize: sq ? 150 : 188, lineHeight: 0.86, letterSpacing: sq ? -8 : -11 }}>{date.day}</span> : null}
          <span style={{ display: 'flex', flexDirection: 'column', fontWeight: 900, fontSize: sq ? 44 : 56, lineHeight: 1.02, marginLeft: date ? 28 : 0 }}><span>{date ? date.weekday : 'DATE'}</span><span>{date ? date.month : 'TBA'}</span></span>
          <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, flexBasis: 0, minWidth: 0, marginLeft: 34, paddingLeft: 26, borderLeft: `6px solid ${c.rule}` }}>
            <span style={{ display: 'flex', fontWeight: 900, fontSize: sq ? 42 : 52, lineHeight: 1.05, letterSpacing: -1 }}>{time}</span>
            <span style={{ display: 'flex', fontWeight: 900, fontSize: place.length > 40 ? (tight ? 21 : 26) : place.length > 24 && tight ? 24 : place.length > 24 ? 30 : sq ? 32 : 40, lineHeight: 1.12, marginTop: 4 }}>{place}</span>
            {p.address ? <span style={{ display: 'flex', fontSize: p.address.length > 40 ? (tight ? 17 : 20) : sq ? 21 : 25, lineHeight: 1.2, marginTop: 2 }}>{p.address}</span> : null}
          </div>
          {p.sponsor ? <div style={{ display: 'flex', flexShrink: 0, marginLeft: 20 }}><SponsorCard sponsor={p.sponsor} w={sq ? 190 : 230} h={sq ? 60 : 76} color={c.baseText} /></div> : null}
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', flexGrow: 1, flexBasis: 0, minWidth: 0, marginRight: 30 }}>
            {p.who || p.bring ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', fontSize: sq ? 19 : 22, lineHeight: 1.25 }}>
                {p.who ? <span style={{ display: 'flex', marginRight: 26 }}>{strong('FOR')}{p.who}</span> : null}
                {p.bring ? <span style={{ display: 'flex' }}>{strong('BRING')}{p.bring}</span> : null}
              </div>
            ) : null}
            <span style={{ display: 'flex', fontWeight: 900, fontSize: p.message.length > 90 ? (sq ? 21 : 23) : sq ? 25 : 27, lineHeight: 1.18, marginTop: sq ? 6 : 10 }}>{p.message}</span>
            {p.signup ? <span style={{ display: 'flex', fontWeight: 900, fontSize: sq ? 23 : 28, lineHeight: 1.2, marginTop: sq ? 10 : 14, padding: sq ? '8px 22px' : '10px 26px', borderRadius: 999, background: c.cta, color: INK }}>{p.signup}</span> : null}
          </div>
          {p.qr ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0, background: '#ffffff', borderRadius: 16, padding: sq ? 8 : 10 }}>
              <img src={p.qr} alt="" width={sq ? 130 : 164} height={sq ? 130 : 164} />
              <span style={{ display: 'flex', fontSize: sq ? 12 : 15, fontWeight: 900, letterSpacing: 1.5, marginTop: 4, color: INK }}>SCAN TO APPLY</span>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
