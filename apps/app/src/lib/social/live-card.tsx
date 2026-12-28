import 'server-only';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import { FONT_BLACK_WOFF, FONT_BOLD } from '@/lib/invoice/assets';
import type { PosterSponsor } from '@/lib/poster-sponsor';

/**
 * The picture of a "We're LIVE" post (release 0.166.0): the two crests face to face, the club's side green and the other
 * side black (home team on the left), the league or cup beside Palloliitto's logo (Suomen Cup: the cup's own logo), the venue, and the short address www.afrofoot.club/live. A team
 * without a readable crest gets its initials. Square (1080 × 1080) or tall (1080 × 1920, for stories).
 */
export type LiveGame = { home_name: string; away_name: string; home_is_club: boolean; home_logo: string | null; away_logo: string | null; category: string | null; competition: string | null; kind?: string | null; venue: string | null };

const SPL = 262 / 202;   // Palloliitto's logo, height / width
const CUP = 400 / 265;   // Suomen Cup's logo, height / width
const GREEN = '#3DAF2C', GOLD = '#EDF70F', INK = '#0b0b0b';
const FONTS = [
  { name: 'Figtree', weight: 700 as const, style: 'normal' as const, data: Buffer.from(FONT_BOLD, 'base64') },
  { name: 'Figtree', weight: 900 as const, style: 'normal' as const, data: Buffer.from(FONT_BLACK_WOFF, 'base64') },
];
const file = async (name: string) => `data:image/png;base64,${(await readFile(join(process.cwd(), 'public', name))).toString('base64')}`;

type Crest = { src: string; ratio: number };
/** The other team's crest as a trimmed PNG; null when it cannot be read within a few seconds (then its initials show). */
async function readCrest(url: string | null): Promise<Crest | null> {
  if (!url || !/^https:\/\//.test(url)) return null;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!r.ok || Number(r.headers.get('content-length') ?? 0) > 5_000_000) return null;
    const { data, info } = await sharp(Buffer.from(await r.arrayBuffer())).trim().resize({ width: 500, height: 500, fit: 'inside', withoutEnlargement: true }).png().toBuffer({ resolveWithObject: true });
    return info.width < 20 || info.height < 20 ? null : { src: `data:image/png;base64,${data.toString('base64')}`, ratio: info.width / info.height };
  } catch { return null; }
}

/** "Pallo-Iirot 2" → "PI2", "HJK" → "HJK". */
export function initials(name: string): string {
  const w = name.split(/[\s/.-]+/).filter(Boolean);
  if (w.length <= 1) return (w[0] ?? '?').slice(0, 4).toUpperCase();
  return w.map((x) => (x.length <= 3 && x === x.toUpperCase() ? x : x[0]!)).join('').slice(0, 4).toUpperCase();
}
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

export async function liveCard(g: LiveGame, sponsor: PosterSponsor | null, tall = false): Promise<ImageResponse> {
  const W = 1080, H = tall ? 1920 : 1080, bar = tall ? 330 : 200, body = H - bar;
  // Suomen Cup (men): the cup's own logo from Palloliitto's material bank, white on black and black on green
  const cup = /suomen cup/i.test(`${g.competition ?? ''} ${g.category ?? ''}`) && !/nais/i.test(`${g.competition ?? ''} ${g.category ?? ''}`);
  const [crest, lion, spl, other] = await Promise.all([file('afc-logo.png'), file('posters/live/lion.png'), file(cup ? `posters/live/suomen-cup-${g.home_is_club ? 'white' : 'black'}.png` : 'posters/live/palloliitto.png'), readCrest(g.home_is_club ? g.away_logo : g.home_logo)]);
  // the diagonal: its x at the top and at the bottom of the picture, the same distance from the middle
  const x1 = W / 2 + 74, x2 = W / 2 - 74, edge = 12;
  const left = g.home_is_club ? GREEN : INK, right = g.home_is_club ? INK : GREEN;
  const crestW = tall ? 340 : 280, crestH = Math.round(crestW * 640 / 454), top = tall ? 480 : 262;
  const lionW = tall ? 900 : 760, half = 470;

  const side = (club: boolean, name: string) => {
    const text = cut(name, 40), longest = Math.max(...text.split(/[\s/-]+/).map((w) => w.length));
    const size = Math.min(tall ? 64 : 54, Math.floor((half - 60) / (longest * 0.6)), text.length > 26 ? 40 : 999);
    const box = 0.66 * crestW, cw = other ? Math.round(Math.min(box, crestH * 0.56 * other.ratio)) : 0;
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: half }}>
        <div style={{ position: 'relative', display: 'flex', width: crestW, height: crestH }}>
          {club ? <img src={crest} alt="" width={crestW} height={crestH} /> : (
            <>
              <svg width={crestW} height={crestH} viewBox="0 0 200 282" style={{ position: 'absolute', left: 0, top: 0 }}><path d="M100 6Q150 6 194 22V150Q194 226 100 276Q6 226 6 150V22Q50 6 100 6Z" fill="#fff" stroke="#d9d9d9" strokeWidth="6" /></svg>
              <div style={{ position: 'absolute', left: 0, top: 0, width: crestW, height: Math.round(crestH * 0.86), display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {other ? <img src={other.src} alt="" width={cw} height={Math.round(cw / other.ratio)} />
                  : <span style={{ display: 'flex', fontSize: crestW * (initials(name).length > 3 ? 0.27 : 0.33), fontWeight: 900, color: INK }}>{initials(name)}</span>}
              </div>
            </>
          )}
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', textAlign: 'center', width: half - 40, marginTop: tall ? 48 : 34, fontSize: size, fontWeight: 900, lineHeight: 1.08, color: club ? INK : '#fff' }}>{text}</div>
      </div>
    );
  };

  // a cup whose category is only "Miehet": the competition's own name ("Suomen Cup 2027")
  const league = cut((g.kind === 'cup' && !/cup/i.test(g.category ?? '') ? g.competition : g.category) || g.competition || '', 34), venue = cut(g.venue ?? '', 34);
  const ratio = cup ? CUP : SPL, splW = Math.round((tall ? 125 : 104) / SPL * (cup ? 1.3 * SPL / CUP : 1));
  const onRight = g.home_is_club ? '#fff' : INK;
  const sw = sponsor ? Math.round(Math.min(200, 56 * sponsor.ratio)) : 0;
  return new ImageResponse(
    (
      <div style={{ position: 'relative', width: W, height: H, display: 'flex', background: left, fontFamily: 'Figtree', fontWeight: 700 }}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
          <path d={`M${x1} 0H${W}V${H}H${x2}Z`} fill={right} />
          <path d={`M${x1 - edge} 0H${x1 + edge}L${x2 + edge} ${H}H${x2 - edge}Z`} fill={GOLD} />
        </svg>
        {/* the lion on the club's green side only: the black side hides the rest of it */}
        <img src={lion} alt="" width={lionW} height={Math.round(lionW * 753 / 760)} style={{ position: 'absolute', top: tall ? 380 : 150, left: g.home_is_club ? -Math.round(lionW * 0.28) : W - Math.round(lionW * 0.72) }} />
        <div style={{ position: 'absolute', left: 56, top: tall ? 190 : 56, display: 'flex', alignItems: 'center', background: '#D92D20', color: '#fff', borderRadius: 999, padding: tall ? '18px 44px' : '14px 36px', fontSize: tall ? 72 : 56, fontWeight: 900, letterSpacing: 4, lineHeight: 1 }}>
          <div style={{ width: 28, height: 28, borderRadius: 999, background: '#fff', marginRight: 20 }} />LIVE
        </div>
        <div style={{ position: 'absolute', right: 56, top: tall ? 200 : 62, width: 390, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', color: onRight }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', textAlign: 'right', width: tall ? 270 : 290, fontSize: tall ? 30 : 28, lineHeight: 1.2 }}>
            {league ? <span style={{ fontWeight: 900 }}>{league}</span> : null}{venue ? <span>{venue}</span> : null}
          </div>
          <img src={spl} alt="" width={splW} height={Math.round(splW * ratio)} style={{ marginLeft: 18 }} />
        </div>
        <div style={{ position: 'absolute', left: 0, top, width: W, display: 'flex', justifyContent: 'space-between', padding: '0 26px' }}>{side(g.home_is_club, g.home_name)}{side(!g.home_is_club, g.away_name)}</div>
        <div style={{ position: 'absolute', left: W / 2 - 60, top: top + Math.round(crestH / 2) - 60, width: 120, height: 120, borderRadius: 999, background: GOLD, color: INK, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 48, fontWeight: 900 }}>VS</div>
        <div style={{ position: 'absolute', left: 0, top: body, width: W, height: bar, background: GOLD, color: INK, display: 'flex', alignItems: tall ? 'flex-start' : 'center', justifyContent: 'space-between', padding: tall ? '44px 56px 0' : '0 56px' }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: 30 }}>Watch live · Katso suorana</span>
            <span style={{ fontSize: 60, fontWeight: 900, lineHeight: 1.1 }}>afrofoot.club/live</span>
          </div>
          {sponsor ? (
            <div style={{ display: 'flex', alignItems: 'center', background: '#fff', borderRadius: 16, padding: '14px 24px', fontSize: 20 }}>
              <span style={{ marginRight: 18 }}>BACKED BY</span><img src={sponsor.logo} alt="" width={sw} height={Math.round(sw / sponsor.ratio)} />
            </div>
          ) : null}
        </div>
      </div>
    ),
    { width: W, height: H, fonts: FONTS },
  );
}
