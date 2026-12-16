import { CREST_RATIO, clubBand } from '@/lib/poster-art';

const GREEN = '#3DAF2C', GOLD = '#EDF70F', INK = '#0b0b0b';
export const PASS_W = 1000, PASS_H = 1600;
/** the Palloliitto crest (public/images/palloliitto.png, 187 × 240) */
const FA_RATIO = 187 / 240;
export const PHOTO_W = 540, PHOTO_H = 600;

export type PassCard = {
  first: string; last: string; number: number | null; position: string | null; team: string | null; season: string | null;
  nationality: string[]; since: string | null; faId: string | null; photo: string | null; crest: string; qr: string | null; sample: boolean;
  /** the Palloliitto crest (data URL) shown with the FA ID */
  fa: string | null;
  /** the player record is active (players.status): an ACTIVE tag after the season */
  active: boolean;
  /** the club's phone number (site_settings contact) in the footer */
  phone: string | null;
  /** the photo's opacity, 30–100 % (0103) */
  photoOpacity?: number;
};

const POSITION: Record<string, string> = { goalkeeper: 'GOALKEEPER', defender: 'DEFENDER', midfielder: 'MIDFIELDER', forward: 'FORWARD' };

/**
 * The player pass (public.player_pass, migration 0100) as a card the size of a phone screen: the club tab and crest,
 * the player's photo with the shirt number, the name, position, team and nationality, then a white panel with the
 * player's FA ID (their number in TASO, Palloliitto's registration system) in large type and a QR code of it. In the club colours (yellow only as a fill with black
 * text) and Figtree, like the posters; English, like the posters, so a pass reads the same for everyone.
 */
export function passCard(p: PassCard) {
  const W = PASS_W, H = PASS_H, pad = 64;
  const crestW = 132, crestH = Math.round(crestW * CREST_RATIO);
  const last = p.last.toUpperCase();
  // one line: about 0.8 em per capital in Figtree Black, within the card's width
  const lastSize = Math.max(44, Math.min(104, Math.floor((W - 2 * pad) / (Math.max(4, last.length) * 0.8))));
  const initials = `${p.first[0] ?? ''}${p.last[0] ?? ''}`.toUpperCase();
  const chip = (text: string, solid = false) => (
    <span style={{ display: 'flex', alignItems: 'center', height: 46, padding: '0 20px', borderRadius: 999, fontSize: 22, fontWeight: 900, letterSpacing: 2,
      ...(solid ? { background: GOLD, color: INK } : { border: '2px solid rgba(255,255,255,.35)', color: '#fff' }) }}>{text}</span>
  );
  const id = p.faId;
  const faW = (h: number) => Math.round(h * FA_RATIO);
  return (
    <div style={{ width: W, height: H, display: 'flex', position: 'relative', background: INK, color: '#fff', fontFamily: 'Figtree', fontWeight: 700, overflow: 'hidden' }}>
      {/* floodlight glow and a diagonal club-colour sweep behind the photo */}
      <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, display: 'flex', backgroundImage: 'radial-gradient(circle at 85% 18%, rgba(61,175,44,.55), rgba(61,175,44,0) 55%)' }} />
      <div style={{ position: 'absolute', left: -200, top: 560, width: 1500, height: 150, display: 'flex', transform: 'rotate(-24deg)', backgroundImage: `linear-gradient(90deg, rgba(61,175,44,0), rgba(61,175,44,.28), rgba(237,247,15,.18), rgba(237,247,15,0))` }} />

      {/* the club tab and crest */}
      <img src={clubBand(W, 470, 60)} alt="" width={W} height={60} style={{ position: 'absolute', left: 0, top: 0 }} />
      <span style={{ position: 'absolute', left: pad, top: 0, height: 60, display: 'flex', alignItems: 'center', fontSize: 24, fontWeight: 900, letterSpacing: 6, color: INK }}>AFRO FOOT CLUB</span>
      <img src={p.crest} alt="" width={crestW} height={crestH} style={{ position: 'absolute', right: pad - 8, top: 84, width: crestW, height: crestH, objectFit: 'contain' }} />
      <div style={{ position: 'absolute', left: pad, top: 104, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <span style={{ display: 'flex', fontSize: 64, fontWeight: 900, letterSpacing: -1, lineHeight: 1 }}>PLAYER PASS</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span style={{ display: 'flex', fontSize: 24, fontWeight: 900, letterSpacing: 5, color: GREEN }}>{p.season ? `SEASON ${p.season.toUpperCase()}` : 'AFRO FOOT CLUB · HELSINKI'}</span>
          {p.active ? (
            <span style={{ display: 'flex', alignItems: 'center', gap: 7, height: 34, padding: '0 14px 0 10px', borderRadius: 999, background: GREEN, color: INK, fontSize: 18, fontWeight: 900, letterSpacing: 3 }}>
              <svg width="20" height="20" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill={INK} /><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke={GREEN} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
              ACTIVE
            </span>
          ) : null}
        </div>
      </div>

      {/* the photo (or the initials) with the shirt number */}
      <div style={{ position: 'absolute', left: (W - PHOTO_W) / 2, top: 290, width: PHOTO_W, height: PHOTO_H, display: 'flex', borderRadius: 44, overflow: 'hidden', border: `6px solid ${GREEN}`, background: '#1a1a1a' }}>
        {p.photo ? <img src={p.photo} alt="" width={PHOTO_W} height={PHOTO_H} style={{ width: PHOTO_W, height: PHOTO_H, objectFit: 'cover', opacity: (p.photoOpacity ?? 100) / 100 }} />
          : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 220, fontWeight: 900, color: INK, backgroundImage: `linear-gradient(160deg, ${GREEN}, #1d6b13)` }}>{initials}</div>}
        <div style={{ position: 'absolute', left: 0, bottom: 0, width: PHOTO_W, height: 200, display: 'flex', backgroundImage: 'linear-gradient(180deg, rgba(11,11,11,0), rgba(11,11,11,.75))' }} />
      </div>
      {p.number !== null ? (
        <div style={{ position: 'absolute', left: (W + PHOTO_W) / 2 - 120, top: 290 + PHOTO_H - 110, width: 170, height: 170, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 999, background: GOLD, color: INK, border: `8px solid ${INK}`, fontSize: p.number > 9 ? 84 : 96, fontWeight: 900, letterSpacing: -3 }}>{p.number}</div>
      ) : null}

      {/* name, position, team, nationality */}
      <div style={{ position: 'absolute', left: pad, right: pad, top: 290 + PHOTO_H + 34, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <span style={{ display: 'flex', fontSize: 40, fontWeight: 700, color: 'rgba(255,255,255,.85)' }}>{p.first}</span>
        <span style={{ display: 'flex', fontSize: lastSize, fontWeight: 900, lineHeight: 1, letterSpacing: -1, marginTop: 4, whiteSpace: 'nowrap' }}>{last}</span>
        <div style={{ display: 'flex', gap: 12, marginTop: 22 }}>
          {p.position && POSITION[p.position] ? chip(POSITION[p.position]!, true) : null}
          {p.team ? chip(p.team.toUpperCase()) : null}
          {p.nationality.length ? chip(p.nationality.slice(0, 2).join(' · ')) : null}
        </div>
      </div>

      {/* the player's FA ID (with the Palloliitto crest) and its QR code */}
      <div style={{ position: 'absolute', left: pad - 16, right: pad - 16, bottom: 74, height: 270, display: 'flex', alignItems: 'center', gap: 26, padding: '0 34px', borderRadius: 36, background: '#fff', color: INK }}>
        <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ display: 'flex', fontSize: 22, fontWeight: 900, letterSpacing: 5, color: 'rgba(11,11,11,.55)' }}>PLAYER'S FA ID</span>
          </div>
          {id ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 8 }}>
              {p.fa ? <img src={p.fa} alt="" width={faW(64)} height={64} style={{ width: faW(64), height: 64 }} /> : null}
              <span style={{ display: 'flex', fontSize: id.length > 9 ? 50 : 62, fontWeight: 900, letterSpacing: 3, lineHeight: 1 }}>{id}</span>
            </div>
          ) : <span style={{ display: 'flex', fontSize: 40, fontWeight: 900, lineHeight: 1.1, marginTop: 10 }}>Coming soon</span>}
          <span style={{ display: 'flex', fontSize: 21, color: 'rgba(11,11,11,.62)', marginTop: 12 }}>{id ? 'Suomen Palloliitto · Football Association of Finland' : 'The club adds it from TASO'}</span>
          {p.since ? <span style={{ display: 'flex', fontSize: 21, fontWeight: 900, letterSpacing: 3, marginTop: 14 }}>MEMBER SINCE {p.since}</span> : null}
        </div>
        {p.qr ? <img src={p.qr} alt="" width={190} height={190} style={{ width: 190, height: 190, flexShrink: 0 }} /> : null}
      </div>

      {p.sample ? <div style={{ position: 'absolute', right: pad, top: 250, display: 'flex', background: '#fff', color: INK, fontSize: 22, fontWeight: 900, letterSpacing: 4, padding: '4px 12px', borderRadius: 6 }}>SAMPLE</div> : null}
      <div style={{ position: 'absolute', left: 0, bottom: 0, width: W, height: 14, display: 'flex', backgroundImage: `linear-gradient(90deg, ${GREEN}, ${GOLD})` }} />
      <span style={{ position: 'absolute', left: 0, right: 0, bottom: 28, display: 'flex', justifyContent: 'center', fontSize: 20, letterSpacing: 2, color: 'rgba(255,255,255,.7)' }}>{`www.afrofoot.club · #afrofootclub${p.phone ? ` · ${p.phone}` : ''}`}</span>
    </div>
  );
}
