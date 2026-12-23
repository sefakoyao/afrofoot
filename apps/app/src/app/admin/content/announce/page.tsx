import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { removePosterPhoto, uploadPosterPhoto } from '@/app/actions/poster';
import { PosterPreview } from '@/components/admin/PosterPreview';
import { PublishPanel } from '@/components/admin/PublishPanel';
import { publishPanel } from '@/lib/publish-ui';
import { SCHEMES, TONES } from '@/app/api/content/announce/tryout';
import { DEFAULT_SHADE, DEFAULT_STRENGTH, EFFECTS, effect, type Effect } from '@/lib/poster-art';
import { ANNOUNCE_KINDS, ANNOUNCE_LIMITS, ANNOUNCE_ROLES, DEFAULT_MESSAGE, ROLE_KINDS, SAMPLE_STAFF, SPONSOR_NONE, STAT_SCOPES, type StatScope, STAFF_MESSAGE, announceableStaff, type AnnounceRole, TRYOUT_DEFAULTS, SAMPLE_PLAYER, announceSponsors, comingSeason, announceablePlayers, fillName, palloliittoOnlyPlayers, type AnnounceKind } from '@/lib/announce';
import { requireArea } from '@/lib/auth';
import { MEDIA_KINDS, PLAYER_MEDIA_KINDS, mediaItems, type MediaKind } from '@/lib/media';
import { focus } from '@/lib/photo-frame';
import { supabaseEnv } from '@/lib/env';
import { DEFAULT_VIVID, POSTER_FORMATS, type PosterFormat } from '@/lib/poster';
import { getSupabase } from '@/lib/supabase/server';
import { helsinkiParts } from '@/lib/time';

export async function generateMetadata(): Promise<Metadata> { return { title: (await getTranslations('announce'))('title') }; }

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
const chip = 'flex min-h-10 cursor-pointer flex-col items-center justify-center rounded-control border-2 border-line px-3 py-1 text-sm font-bold peer-checked:border-accent peer-checked:bg-accent/10 peer-focus-visible:ring-2 peer-focus-visible:ring-accent';
const tile = 'flex overflow-hidden rounded-control border-2 border-line bg-cover bg-center peer-checked:border-accent peer-checked:ring-2 peer-checked:ring-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent';
const field = 'min-h-11 w-full min-w-0 rounded-control border border-line bg-raised px-3 font-normal';
const SWATCH: Record<string, string> = { gold: 'linear-gradient(90deg,#0b0b0b 0 30%,#EDF70F 30%)', green: 'linear-gradient(90deg,#0b0b0b 0 30%,#3DAF2C 30%)', white: 'linear-gradient(90deg,#0b0b0b 0 30%,#ffffff 30%)', night: 'linear-gradient(90deg,#3DAF2C 0 12%,#0b0b0b 12%)' };

/**
 * Admin → Website → Player announcement: a "New signing", "Contract extension" or "Farewell" poster for one player, with
 * an editable message (empty = the default line), the previous club and contract end for a new signing (the new contract
 * end for an extension), a player photo from the Matchday poster's uploads and where it sits in its frame, and a live preview (/api/content/announce). Players hidden from the club website are not listed.
 */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireArea('admin');
  const sp = await searchParams;
  const [t, tp, supabase] = await Promise.all([getTranslations('announce'), getTranslations('poster'), getSupabase()]);
  if (!supabase) return null;
  const [players, fedOnly, sponsors, staffList] = await Promise.all([announceablePlayers(supabase), palloliittoOnlyPlayers(supabase), announceSponsors(supabase), announceableStaff(supabase)]);
  // the pictures come from the media library (Admin → Website → Media, 0097), each offered for the kinds it is marked for;
  // before 0097 from the matchday poster's uploads
  const library = await mediaItems(supabase);
  let media: { path: string; kinds: readonly MediaKind[]; player_id: string | null }[] = library.items;
  if (!library.ready) {
    const list = async (dir: string) => ((await supabase.storage.from('public-media').list(dir, { limit: 30, sortBy: { column: 'created_at', order: 'desc' } })).data ?? [])
      .filter((f) => /\.(jpg|jpeg|png)$/.test(f.name)).map((f) => `${dir}/${f.name}`);
    const [pl, bgs] = await Promise.all([list('posters/player'), list('posters/bg')]);
    media = [...pl.map((path) => ({ path, kinds: MEDIA_KINDS, player_id: null })), ...bgs.map((path) => ({ path, kinds: ['tryout'] as const, player_id: null }))];
  }
  // the chosen player's pictures first
  const chosen = one(sp.player);
  const forPlayer = media.filter((m) => m.kinds.some((k) => PLAYER_MEDIA_KINDS.includes(k))).sort((a, b) => Number(b.player_id === chosen) - Number(a.player_id === chosen));
  const photos = forPlayer.map((m) => m.path);
  const photoKinds = new Map(forPlayer.map((m) => [m.path, m.kinds.filter((k) => PLAYER_MEDIA_KINDS.includes(k)).join(' ')]));
  // the tryout poster's own photo: the pictures marked for tryouts
  const bgPhotos = media.filter((m) => m.kinds.includes('tryout')).map((m) => m.path);
  const base = supabaseEnv()?.url;
  const url = (p: string) => (base ? `${base}/storage/v1/object/public/public-media/${p}` : '');

  const kind: AnnounceKind = (ANNOUNCE_KINDS as readonly string[]).includes(one(sp.kind)) ? (one(sp.kind) as AnnounceKind) : 'welcome';
  const player = one(sp.player) === SAMPLE_PLAYER || players.some((p) => p.id === one(sp.player)) || fedOnly.some((p) => p.id === one(sp.player)) ? one(sp.player) : SAMPLE_PLAYER;
  const format: PosterFormat = (Object.keys(POSTER_FORMATS) as PosterFormat[]).includes(one(sp.format) as PosterFormat) ? (one(sp.format) as PosterFormat) : 'portrait';
  const photo = photos.some((p) => `media:${p}` === one(sp.photo)) ? one(sp.photo) : '';
  // where the photo sits in its frame: dragged on the preview (px, py: 0–100 %); empty = top centre (older links: pos)
  const focusPoint = (() => { const f = focus({ get: (k) => (sp[k] === undefined ? null : one(sp[k])) }); return sp.px === undefined && sp.py === undefined && !sp.pos ? { px: '', py: '' } : { px: String(f.fx), py: String(f.fy) }; })();
  // the contract extension's sponsor: "" = automatic (main sponsor of the contract year), "none", or a sponsor's id
  const sponsor = one(sp.sponsor) === SPONSOR_NONE || sponsors.some((s) => s.id === one(sp.sponsor)) ? one(sp.sponsor) : '';
  const zoom = sp.zoom !== undefined ? String(Math.max(100, Math.min(200, Math.round(Number(one(sp.zoom)) || 100)))) : '100';
  const msg = one(sp.msg).slice(0, ANNOUNCE_LIMITS.message), from = one(sp.from).slice(0, ANNOUNCE_LIMITS.from), until = one(sp.until).slice(0, ANNOUNCE_LIMITS.until);
  // the tryout poster's own fields (an event: date, times, place; empty lines use the defaults, "-" leaves one out)
  const tf = Object.fromEntries((['date', 'start', 'end', 'place', 'address', 'who', 'bring', 'signup'] as const).map((k) => [k, one(sp[k]).slice(0, 80)])) as Record<'date' | 'start' | 'end' | 'place' | 'address' | 'who' | 'bring' | 'signup', string>;
  // a tryout date (club event of kind tryout, migration 0099): its date, times and place fill the poster, and the poster's
  // QR code opens that date's application form. Without one, publishing saves the poster's details as a new tryout date.
  type TryoutEvent = { id: string; title: string; starts_at: string; ends_at: string; signup_open: boolean; locations: { name: string; address: string | null; city: string | null } | null };
  const { data: tryoutRows } = await supabase.from('club_events').select('id, title, starts_at, ends_at, signup_open, locations(name, address, city)')
    .eq('kind', 'tryout').eq('status', 'scheduled').gt('starts_at', new Date().toISOString()).order('starts_at').limit(20).then((r) => (r.error ? { data: [] } : r));
  const tryoutEvents = (tryoutRows ?? []) as unknown as TryoutEvent[];
  const tryoutEvent = tryoutEvents.find((e) => e.id === one(sp.event)) ?? null;
  // the place: one of the club's saved pitches (Teams & events → Places) fills the place and address; or typed in
  const { data: pitchRows } = await supabase.from('locations').select('id, name, address, city').eq('active', true).order('name').then((r) => (r.error ? { data: [] } : r));
  const pitches = (pitchRows ?? []) as { id: string; name: string; address: string | null; city: string | null }[];
  const pitch = tryoutEvent ? null : pitches.find((x) => x.id === one(sp.loc)) ?? null;
  if (pitch) Object.assign(tf, { place: pitch.name.slice(0, 80), address: [pitch.address, pitch.city].filter(Boolean).join(', ').slice(0, 80) });
  if (tryoutEvent) {
    const a = helsinkiParts(tryoutEvent.starts_at), b = helsinkiParts(tryoutEvent.ends_at);
    Object.assign(tf, { date: a.date, start: a.time, end: b.time }, tryoutEvent.locations ? { place: tryoutEvent.locations.name.slice(0, 80), address: [tryoutEvent.locations.address, tryoutEvent.locations.city].filter(Boolean).join(', ').slice(0, 80) } : {});
  }
  // the season on the tryout poster (FOOTBALL PLAYERS WANTED · 2027): the coming one by default, or the admin's choice
  const coming = comingSeason();
  const seasonChoices = [coming - 1, coming, coming + 1];
  const season = one(sp.season) === 'none' || seasonChoices.map(String).includes(one(sp.season)) ? one(sp.season) : String(coming);
  const evDay = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Helsinki' });
  const bg = bgPhotos.some((p) => `media:${p}` === one(sp.bg)) ? one(sp.bg) : '';
  const tone = (TONES as readonly string[]).includes(one(sp.tone)) ? one(sp.tone) : 'natural';
  const scheme = (SCHEMES as readonly string[]).includes(one(sp.scheme)) ? one(sp.scheme) : 'green';
  // the colours of the new signing and extension posters (release 0.120.1): the tryout's schemes, green by default
  const pscheme = (SCHEMES as readonly string[]).includes(one(sp.pscheme)) ? one(sp.pscheme) : 'green';
  const both = kind === 'welcome' || kind === 'extension';
  const fx: Effect = (EFFECTS as readonly string[]).includes(one(sp.fx)) ? (one(sp.fx) as Effect) : 'none';
  const pct = (k: string, d: number, max = 100) => (sp[k] !== undefined ? String(Math.max(0, Math.min(max, Math.round(Number(one(sp[k])) || 0)))) : String(d));
  const strength = pct('strength', DEFAULT_STRENGTH), shade = pct('shade', DEFAULT_SHADE, 90), vivid = pct('vivid', DEFAULT_VIVID);
  // the tryout's background photo: opacity (30–100 %) and its own colour boost (0 by default: the tone sets the look)
  const op = sp.op !== undefined ? String(Math.max(30, Math.min(100, Math.round(Number(one(sp.op)) || 100)))) : '100', tvivid = pct('tvivid', 0);
  const ball = one(sp.ball) === '0' ? '0' : '1';   // the football as the O of TRYOUTS
  const result = one(sp.result);
  // Publish (0074): the article's title and text to start from, for the poster the page shows now
  const pub = await publishPanel(supabase);
  // who a new signing or an extension is about: a player, a goalkeeper or a staff member
  const role: AnnounceRole = (ANNOUNCE_ROLES as readonly string[]).includes(one(sp.role)) ? (one(sp.role) as AnnounceRole) : 'player';
  const staffId = staffList.some((x) => x.id === one(sp.staff)) ? one(sp.staff) : SAMPLE_STAFF;
  const asStaff = role === 'staff' && ROLE_KINDS.includes(kind);
  const person = asStaff ? staffList.find((x) => x.id === staffId) : players.find((x) => x.id === player);
  const name = person ? `${person.first_name} ${person.last_name}` : asStaff ? '' : fedOnly.find((x) => x.id === player)?.name ?? '';
  const firstName = person ? person.first_name.split(/\s+/)[0] : name.split(/\s+/)[0] ?? '';
  const defaultMsg = (k: 'welcome' | 'extension') => (asStaff ? STAFF_MESSAGE[k] : DEFAULT_MESSAGE[k]);
  const stats: StatScope = (STAT_SCOPES as readonly string[]).includes(one(sp.stats)) ? (one(sp.stats) as StatScope) : 'season';
  const dark = sp.dark !== undefined ? String(Math.max(0, Math.min(100, Math.round(Number(one(sp.dark)) || 0)))) : '100';
  const tryDate = /^\d{4}-\d{2}-\d{2}$/.test(tf.date) ? new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${tf.date}T12:00:00Z`)) : '';
  const defaults = kind === 'tryout'
    ? { title: `Open football tryouts${tryDate ? ` – ${tryDate}` : ''}`, text: [msg || DEFAULT_MESSAGE.tryout, [tryDate, tf.start ? (tf.end ? `${tf.start}–${tf.end}` : tf.start) : '', [tf.place, tf.address].filter(Boolean).join(', ')].filter(Boolean).join(' · '), tf.signup || TRYOUT_DEFAULTS.signup].filter(Boolean).join('\n\n') }
    : kind === 'extension'
      ? { title: name ? `${name} stays at Afro Foot Club` : 'Another season at Afro Foot Club', text: [fillName(msg || defaultMsg('extension'), firstName || (asStaff ? 'Our coach' : 'Our player')), until ? `The new contract runs until ${until}.` : ''].filter(Boolean).join(' ') }
    : kind === 'welcome'
      ? { title: name ? `Welcome to Afro Foot Club, ${name}!` : 'Welcome to Afro Foot Club!', text: [fillName(msg || defaultMsg('welcome'), firstName || 'our new signing'), from ? `${name || 'Our new signing'} joins from ${from}.` : ''].filter(Boolean).join(' ') }
      : { title: name ? `Thank you, ${name}` : 'Thank you', text: msg || DEFAULT_MESSAGE.farewell };
  const isSample = kind !== 'tryout' && (asStaff ? staffId === SAMPLE_STAFF : player === SAMPLE_PLAYER);
  const q = new URLSearchParams({ kind, player, format, ...(kind === 'tryout' ? { scheme, bg, tone, fx, strength, shade, ball, ...(bg && focusPoint.px ? { px: focusPoint.px, py: focusPoint.py } : {}), ...(bg && zoom !== '100' ? { zoom } : {}), ...(bg && op !== '100' ? { op } : {}), ...(bg && tvivid !== '0' ? { tvivid } : {}) } : { vivid, ...(focusPoint.px ? { px: focusPoint.px, py: focusPoint.py } : {}), ...(zoom !== '100' ? { zoom } : {}) }), ...(photo ? { photo } : {}), ...(msg ? { msg } : {}), ...(from ? { from } : {}), ...(until ? { until } : {}), ...(both && sponsor ? { sponsor } : {}), ...(both && pscheme !== 'green' ? { pscheme } : {}),
    ...(ROLE_KINDS.includes(kind) && role !== 'player' ? { role } : {}), ...(asStaff ? { staff: staffId } : {}), ...(both && dark !== '100' ? { dark } : {}), ...(kind === 'extension' && !asStaff && stats !== 'season' ? { stats } : {}),
    ...Object.fromEntries(Object.entries(tf).filter(([, v]) => v)), ...(kind === 'tryout' && tryoutEvent ? { event: tryoutEvent.id } : {}), ...(kind === 'tryout' ? { season } : {}), ...(kind === 'tryout' && pitch ? { loc: pitch.id } : {}) });
  const pick = (name: string, value: string, checked: boolean, inner: React.ReactNode) => (
    <label className="relative"><input type="radio" name={name} value={value} defaultChecked={checked} className="peer sr-only" />{inner}</label>
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <header>
        <h1 className="font-display text-2xl font-extrabold">{t('title')}</h1>
        <p className="mt-1 max-w-3xl text-muted">{t('lead')}</p>
      </header>
      {/* fields that belong to one kind only: shown by the chosen kind */}
      <style>{`${ANNOUNCE_KINDS.map((k) => `[data-announce-form]:has(input[name=kind][value=${k}]:checked) [data-only]:not([data-only~=${k}])`).join(',')}{display:none}[data-announce-form]:has(input[name=kind][value=tryout]:checked)~section [data-sample-note]{display:none}[data-announce]:not(:has(option[value=sample]:checked)) [data-sample-note]{display:none}[data-staff-pick]{display:none}[data-announce-form]:has(input[name=role][value=staff]:checked):is(:has(input[name=kind][value=welcome]:checked),:has(input[name=kind][value=extension]:checked)) [data-staff-pick]{display:grid}[data-announce-form]:has(input[name=role][value=staff]:checked):is(:has(input[name=kind][value=welcome]:checked),:has(input[name=kind][value=extension]:checked)) [data-player-pick],[data-announce-form]:has(input[name=role][value=staff]:checked):is(:has(input[name=kind][value=welcome]:checked),:has(input[name=kind][value=extension]:checked)) [data-for-player]{display:none}[data-announce-form]:not(:has(input[name=role][value=staff]:checked):is(:has(input[name=kind][value=welcome]:checked),:has(input[name=kind][value=extension]:checked))) [data-for-staff]{display:none}`}</style>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] lg:items-start" data-announce>
        <form id="announce-form" method="get" className="grid min-w-0 gap-4 rounded-card border border-line bg-raised p-5" data-announce-form>
          <fieldset className="grid gap-2"><legend className="text-sm font-semibold">{t('kind')}</legend>
            <div className="grid grid-cols-2 gap-2">{ANNOUNCE_KINDS.map((k) => pick('kind', k, k === kind, <span className={chip}>{t(`k_${k}`)}</span>))}</div>
          </fieldset>
          <fieldset className="grid gap-2" data-only="welcome extension" data-announce-role><legend className="text-sm font-semibold">{t('role')}</legend>
            <div className="grid grid-cols-3 gap-2">{ANNOUNCE_ROLES.map((x) => pick('role', x, x === role, <span className={chip}>{t(`role_${x}`)}</span>))}</div>
          </fieldset>
          <fieldset className="grid gap-2" data-only="extension" data-for-player data-announce-stats><legend className="text-sm font-semibold">{t('stats')}</legend>
            <div className="grid grid-cols-3 gap-2">{STAT_SCOPES.map((x) => pick('stats', x, x === stats, <span className={chip}>{t(`stats_${x}`)}</span>))}</div>
            <span className="text-xs text-muted">{t('statsHint')}</span>
          </fieldset>
          <label className="grid gap-1 text-sm font-semibold" data-staff-pick>{t('staffMember')}
            <select name="staff" defaultValue={staffId} className={field} data-announce-staff>
              <option value={SAMPLE_STAFF}>{t('sampleStaff')}</option>
              {staffList.map((x) => <option key={x.id} value={x.id}>{x.last_name}, {x.first_name}</option>)}
            </select>
            <span className="text-xs font-normal text-muted">{t('staffNote')} <a href="/admin/content/staff" className="font-semibold text-pitch underline">{t('staffLink')}</a></span></label>
          <label className="grid gap-1 text-sm font-semibold" data-only="welcome extension farewell" data-player-pick>{t('player')}
            <select name="player" defaultValue={player} className={field} data-announce-player>
              <option value={SAMPLE_PLAYER}>{t('samplePlayer')}</option>
              {players.length ? <optgroup label={t('groupApp')}>{players.map((p) => <option key={p.id} value={p.id}>{p.last_name}, {p.first_name}</option>)}</optgroup> : null}
              {fedOnly.length ? <optgroup label={t('groupFed')}>{fedOnly.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup> : null}
            </select>
            <span className="text-xs font-normal text-muted">{players.length || fedOnly.length ? t('publicNote') : t('noPlayers')}</span></label>
          <div className="grid gap-3" data-only="tryout" data-tryout-fields>
            <label className="grid gap-1 text-sm font-semibold">{t('tEvent')}
              <select name="event" defaultValue={tryoutEvent?.id ?? ''} className={field} data-tryout-event>
                <option value="">{t('tEventNew')}</option>
                {tryoutEvents.map((e) => <option key={e.id} value={e.id}>{evDay.format(new Date(e.starts_at))} · {e.title}{e.signup_open ? '' : ` (${t('tEventClosed')})`}</option>)}
              </select>
              <span className="text-xs font-normal text-muted">{tryoutEvent ? <>{t('tEventFrom')} <a href={`/admin/events/${tryoutEvent.id}`} className="font-semibold text-pitch underline">{t('tEventEdit')}</a></> : t('tEventHint')}</span></label>
            <label className="grid gap-1 text-sm font-semibold">{t('tSeason')}
              <select name="season" defaultValue={season} className={field} data-tryout-season>
                {seasonChoices.map((y) => <option key={y} value={String(y)}>{y}</option>)}
                <option value="none">{t('tSeasonNone')}</option>
              </select>
              <span className="text-xs font-normal text-muted">{t('tSeasonHint')}</span></label>
            <label className="grid gap-1 text-sm font-semibold">{t('tDate')}<input type="date" name="date" defaultValue={tf.date} readOnly={!!tryoutEvent} className={`${field} read-only:bg-surface`} data-tryout-date /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="grid gap-1 text-sm font-semibold">{t('tStart')}<input type="time" name="start" defaultValue={tf.start} readOnly={!!tryoutEvent} className={`${field} read-only:bg-surface`} /></label>
              <label className="grid gap-1 text-sm font-semibold">{t('tEnd')}<input type="time" name="end" defaultValue={tf.end} readOnly={!!tryoutEvent} className={`${field} read-only:bg-surface`} /></label>
            </div>
            {!tryoutEvent && pitches.length ? (
              <label className="grid gap-1 text-sm font-semibold">{t('tPitch')}
                <select name="loc" defaultValue={pitch?.id ?? ''} className={field} data-tryout-pitch>
                  <option value="">{t('tPitchTyped')}</option>
                  {pitches.map((x) => <option key={x.id} value={x.id}>{x.name}{x.city ? ` · ${x.city}` : ''}</option>)}
                </select>
                <span className="text-xs font-normal text-muted">{t('tPitchHint')} <a href="/admin/places" className="font-semibold text-pitch underline">{t('tPitchManage')}</a></span></label>
            ) : null}
            <label className="grid gap-1 text-sm font-semibold">{t('tPlace')}<input name="place" maxLength={ANNOUNCE_LIMITS.place} defaultValue={tf.place} readOnly={!!pitch || !!tryoutEvent} className={`${field} read-only:bg-surface`} placeholder={t('tPlaceHint')} /></label>
            <label className="grid gap-1 text-sm font-semibold">{t('tAddress')}<input name="address" maxLength={ANNOUNCE_LIMITS.address} defaultValue={tf.address} readOnly={!!pitch || !!tryoutEvent} className={`${field} read-only:bg-surface`} placeholder={t('tAddressHint')} /></label>
            <label className="grid gap-1 text-sm font-semibold">{t('tWho')}<input name="who" maxLength={ANNOUNCE_LIMITS.who} defaultValue={tf.who} className={field} placeholder={TRYOUT_DEFAULTS.who} /></label>
            <label className="grid gap-1 text-sm font-semibold">{t('tBring')}<input name="bring" maxLength={ANNOUNCE_LIMITS.bring} defaultValue={tf.bring} className={field} placeholder={TRYOUT_DEFAULTS.bring} /></label>
            <label className="grid gap-1 text-sm font-semibold">{t('tSignup')}<input name="signup" maxLength={ANNOUNCE_LIMITS.signup} defaultValue={tf.signup} className={field} placeholder={TRYOUT_DEFAULTS.signup} /></label>
            <p className="text-xs text-muted">{t('tLinesHint')}</p>
          </div>
          <label className="grid gap-1 text-sm font-semibold">{t('message')}
            <textarea name="msg" rows={3} maxLength={ANNOUNCE_LIMITS.message} defaultValue={msg} className={`${field} py-2`} dir="auto" data-announce-msg />
            <span className="text-xs font-normal text-muted" data-only="welcome" data-for-player>{t('messageHint', { text: DEFAULT_MESSAGE.welcome })}</span>
            <span className="text-xs font-normal text-muted" data-only="extension" data-for-player>{t('messageHint', { text: DEFAULT_MESSAGE.extension })}</span>
            <span className="text-xs font-normal text-muted" data-only="welcome" data-for-staff>{t('messageHint', { text: STAFF_MESSAGE.welcome })}</span>
            <span className="text-xs font-normal text-muted" data-only="extension" data-for-staff>{t('messageHint', { text: STAFF_MESSAGE.extension })}</span>
            <span className="text-xs font-normal text-muted" data-only="farewell">{t('messageHint', { text: DEFAULT_MESSAGE.farewell })}</span>
            <span className="text-xs font-normal text-muted" data-only="welcome extension farewell" data-for-player>{t('nameHint', { tag: '{name}' })}</span>
            <span className="text-xs font-normal text-muted" data-only="welcome extension" data-for-staff>{t('nameHintStaff', { tag: '{name}' })}</span>
            <span className="text-xs font-normal text-muted" data-only="tryout">{t('messageHint', { text: DEFAULT_MESSAGE.tryout })}</span></label>
          <div className="grid gap-3 sm:grid-cols-2" data-only="welcome extension">
            <label className="grid gap-1 text-sm font-semibold" data-only="welcome">{t('from')}<input name="from" maxLength={ANNOUNCE_LIMITS.from} defaultValue={from} className={field} placeholder={t('fromHint')} /></label>
            <label className="grid gap-1 text-sm font-semibold"><span data-only="welcome">{t('until')}</span><span data-only="extension">{t('untilExt')}</span><input name="until" maxLength={ANNOUNCE_LIMITS.until} defaultValue={until} className={field} placeholder={t('untilHint')} /></label>
          </div>
          <label className="grid gap-1 text-sm font-semibold" data-only="welcome extension">{t('sponsor')}
            <select name="sponsor" defaultValue={sponsor} className={field} data-announce-sponsor>
              <option value="">{t('sponsorAuto')}</option>
              {sponsors.map((s) => <option key={s.id} value={s.id}>{s.name}{s.tier === 'main' && s.main_year ? ` (${s.main_year})` : ''}</option>)}
              <option value={SPONSOR_NONE}>{t('sponsorNone')}</option>
            </select>
            <span className="text-xs font-normal text-muted">{t('sponsorHint')} <a href="/admin/content/sponsors" className="font-semibold text-pitch underline">{t('sponsorLink')}</a></span></label>
          <p className="text-xs text-muted" data-only="farewell">{t('statsNote')}</p>
          <fieldset className="grid gap-2"><legend className="text-sm font-semibold">{t('format')}</legend>
            <div className="flex flex-wrap gap-2">{(Object.keys(POSTER_FORMATS) as PosterFormat[]).map((f) => pick('format', f, f === format,
              <span className={chip}>{t(`f_${f}`)}<span className="text-xs font-normal text-muted">{POSTER_FORMATS[f].w}×{POSTER_FORMATS[f].h}</span></span>))}</div>
          </fieldset>
          <fieldset className="grid gap-2" data-only="welcome extension" data-player-scheme><legend className="text-sm font-semibold">{t('tScheme')}</legend>
            <div className="grid grid-cols-4 gap-2">{SCHEMES.map((x) => pick('pscheme', x, x === pscheme, <span className={`${chip} gap-1`}><span aria-hidden className="h-3 w-full rounded-full border border-line" style={{ background: SWATCH[x] }} />{t(`scheme_${x}`)}</span>))}</div>
          </fieldset>
          <div className="grid gap-4" data-only="tryout" id="tryout-photo">
            <fieldset className="grid gap-2" data-tryout-scheme><legend className="text-sm font-semibold">{t('tScheme')}</legend>
              <div className="grid grid-cols-4 gap-2">{SCHEMES.map((x) => pick('scheme', x, x === scheme, <span className={`${chip} gap-1`}><span aria-hidden className="h-3 w-full rounded-full border border-line" style={{ background: SWATCH[x] }} />{t(`scheme_${x}`)}</span>))}</div>
            </fieldset>
            <fieldset className="grid gap-2" data-tryout-bg><legend className="text-sm font-semibold">{t('tBackground')}</legend>
              <div className="grid grid-cols-3 gap-2">
                {pick('bg', '', !bg, <span className={`${tile} aspect-[4/5] items-end bg-[#145010]`}><span className="w-full bg-black/70 px-1 py-0.5 text-center text-[11px] font-bold text-white">{t('tPitch')}</span></span>)}
                {bgPhotos.map((p) => pick('bg', `media:${p}`, `media:${p}` === bg, <span className={`${tile} aspect-[4/5]`} style={{ backgroundImage: `url(${url(p)})` }} />))}
              </div>
              <span className="text-xs text-muted">{t('tUploadHint')} <a href="/admin/content/media?show=tryout" className="font-semibold text-pitch underline">{t('photoLink')}</a></span>
            </fieldset>
            <fieldset className="grid gap-2"><legend className="text-sm font-semibold">{t('tTone')}</legend>
              <div className="grid grid-cols-3 gap-2">{TONES.map((x) => pick('tone', x, x === tone, <span className={chip}>{t(`tone_${x}`)}</span>))}</div>
            </fieldset>
            <fieldset className="grid gap-2" data-pick-effect><legend className="text-sm font-semibold">{tp('effect')}</legend>
              <div className="grid grid-cols-5 gap-1.5">{EFFECTS.map((e) => { const art = effect(e, 160, 200, 100, 0.55); return pick('fx', e, e === fx,
                <span className={`${tile} aspect-[4/5] flex-col items-stretch justify-end bg-ink-950 bg-cover`} style={art ? { backgroundImage: `url(${art})` } : undefined}>
                  <span className="bg-black/70 px-0.5 py-0.5 text-center text-[10px] font-bold leading-tight text-white">{tp(`fx_${e}`)}</span></span>); })}</div>
              <label className="grid gap-1 text-sm font-semibold">{tp('strength')}
                <input type="range" name="strength" min={0} max={100} step={5} defaultValue={strength} className="w-full accent-accent" /></label>
            </fieldset>
            <label className="grid gap-1 text-sm font-semibold">{tp('shade')}
              <input type="range" name="shade" min={0} max={90} step={5} defaultValue={shade} className="w-full accent-accent" />
              <span className="text-xs font-normal text-muted">{tp('shadeHint')}</span></label>
            <fieldset className="grid gap-2"><legend className="text-sm font-semibold">{t('tBall')}</legend>
              <div className="grid grid-cols-2 gap-2">{pick('ball', '1', ball === '1', <span className={chip}>{t('tBallOn')}</span>)}{pick('ball', '0', ball === '0', <span className={chip}>{t('tBallOff')}</span>)}</div>
            </fieldset>
          </div>
          <fieldset className="grid gap-2" data-announce-photo data-only="welcome extension farewell"><legend className="text-sm font-semibold"><span data-for-player>{t('photo')}</span><span data-for-staff>{t('photoStaff')}</span></legend>
            <div className="grid grid-cols-3 gap-2">
              {pick('photo', '', !photo, <span className={`${tile} aspect-[4/5] items-center justify-center bg-surface text-xs font-bold`}>{t('none')}</span>)}
              {photos.map((p) => <div key={p} className="contents" data-only={photoKinds.get(p)}>{pick('photo', `media:${p}`, `media:${p}` === photo, <span className={`${tile} aspect-[4/5]`} style={{ backgroundImage: `url(${url(p)})` }} />)}</div>)}
            </div>
            <span className="text-xs text-muted">{t('photoHint')} <a href="/admin/content/media" className="font-semibold text-pitch underline">{t('photoLink')}</a></span>
          </fieldset>
          <fieldset className="grid gap-2" data-announce-pos data-only="welcome extension farewell tryout"><legend className="text-sm font-semibold">{t('pos')}</legend>
            <input type="hidden" name="px" defaultValue={focusPoint.px} /><input type="hidden" name="py" defaultValue={focusPoint.py} />
            <p className="rounded-control bg-accent/10 p-2 text-sm">{t('posHint')}</p>
            <label className="grid gap-1 text-sm font-semibold">{t('zoom')}
              <input type="range" name="zoom" min={100} max={200} step={10} defaultValue={zoom} className="w-full accent-accent" /></label>
            <button type="button" className="min-h-9 justify-self-start rounded-full border-2 border-fg px-4 text-sm font-bold" data-photo-reset>{t('posReset')}</button>
            <span className="text-xs font-normal text-muted" data-only="tryout">{t('tPosHint')}</span>
          </fieldset>
          <div className="grid gap-3" data-only="tryout" data-tryout-photo-adjust>
            <label className="grid gap-1 text-sm font-semibold">{t('tOpacity')}
              <input type="range" name="op" min={30} max={100} step={5} defaultValue={op} className="w-full accent-accent" data-tryout-opacity />
              <span className="text-xs font-normal text-muted">{t('tOpacityHint')}</span></label>
            <label className="grid gap-1 text-sm font-semibold">{t('vivid')}
              <input type="range" name="tvivid" min={0} max={100} step={5} defaultValue={tvivid} className="w-full accent-accent" data-tryout-vivid />
              <span className="text-xs font-normal text-muted">{t('vividHint')}</span></label>
          </div>
          <label className="grid gap-1 text-sm font-semibold" data-only="welcome extension" data-announce-dark>{t('dark')}
            <input type="range" name="dark" min={0} max={100} step={5} defaultValue={dark} className="w-full accent-accent" />
            <span className="text-xs font-normal text-muted">{t('darkHint')}</span></label>
          <label className="grid gap-1 text-sm font-semibold" data-only="welcome extension farewell" data-announce-vivid>{t('vivid')}
            <input type="range" name="vivid" min={0} max={100} step={5} defaultValue={vivid} className="w-full accent-accent" />
            <span className="text-xs font-normal text-muted">{t('vividHint')}</span></label>
          <noscript><button className="min-h-11 justify-self-start rounded-full border-2 border-fg px-5 font-bold">{t('update')}</button></noscript>
        </form>
        <section className="grid justify-items-center gap-3 rounded-card border border-line bg-raised p-5" aria-label={t('preview')}>
          {result ? <p role={result === 'p_uploaded' || result === 'p_removed' ? 'status' : 'alert'} className={`w-full rounded-card p-3 text-sm font-semibold ${result === 'p_uploaded' || result === 'p_removed' ? 'bg-accent/15 text-pitch' : 'bg-danger/10 text-danger'}`} data-upload-result>{tp(result as 'p_uploaded')}</p> : null}
          <PosterPreview formId="announce-form" initial={q.toString()} alt={t('previewAlt')} download={t('download')} loading={t('loading')} story={format === 'story'} endpoint="/api/content/announce"
            framing={{ kinds: ['welcome', 'extension', 'farewell', 'tryout'], mediaBase: base ? `${base}/storage/v1/object/public/public-media` : '', hint: t('dragHint'), label: t('pos') }} />
          <p className="max-w-xl rounded-card bg-gold p-2 text-center text-xs font-semibold text-ink-950" data-sample-note>{t('sampleNote')}</p>
          {pub.allowed ? <PublishPanel key={`${isSample}|${defaults.title}|${defaults.text}`} formId="announce-form" source="announce" defaults={defaults} platforms={pub.platforms} labels={pub.labels} siteUrl={pub.siteUrl} sample={isSample} /> : null}
          {kind === 'tryout' ? (
            <div className="grid w-full gap-2 border-t border-line pt-4" data-tryout-upload>
              <h2 className="font-display text-lg font-extrabold">{t('tUploadTitle')}</h2>
              <form action={uploadPosterPhoto} className="flex flex-wrap items-end gap-3">
                <input type="hidden" name="keep" value={q.toString()} /><input type="hidden" name="page" value="announce" /><input type="hidden" name="kind" value="bg" />
                <input type="file" name="photo" accept="image/jpeg,image/png" required className="min-w-0 text-sm" />
                <button className="min-h-10 rounded-full border-2 border-fg px-4 font-bold">{tp('upload')}</button>
              </form>
              <p className="text-xs text-muted">{t('tUploadLead')}</p>
              {bg && bg.startsWith('media:posters/bg/') ? (
                <form action={removePosterPhoto}><input type="hidden" name="path" value={bg.slice(6)} /><input type="hidden" name="keep" value={q.toString()} /><input type="hidden" name="page" value="announce" />
                  <button className="min-h-9 rounded-full border border-danger px-3 text-xs font-bold text-danger hover:bg-danger/10">{t('tRemovePhoto')}</button></form>
              ) : null}
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
