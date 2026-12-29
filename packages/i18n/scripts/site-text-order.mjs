// Reads the order of the website's texts from the website itself, for Admin → Website → Page texts (release 0.154.0):
// builds the website against a small stand-in for the database that marks every text with its number and gives made-up
// games, news and events, opens each page and notes the texts from top to bottom, by section of the page.
// Writes packages/i18n/src/site-order.json; then run `pnpm texts:pages`, which combines it with the website's code.
// Run after moving things on the website:  pnpm texts:order   (about a minute; needs Playwright with Chromium)
import { spawn } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..'), web = join(root, 'apps/web');
const DB = 5601, WEB = 3021;
const en = JSON.parse(readFileSync(join(root, 'packages/i18n/src/messages/en.json'), 'utf8'));
const keys = ['site', 'nav', 'events', 'privacyPolicy'].flatMap((ns) => Object.entries(en[ns]).filter(([, v]) => typeof v === 'string').map(([k]) => `${ns}.${k}`));
const texts = keys.map((key, i) => ({ locale: 'en', key, value: `⟦${i}⟧${key.split('.').reduce((o, p) => o[p], en)}` }));

// ---- made-up content, so that every section of a page has something to show
const at = (days, h = 18) => { const d = new Date(Date.now() + days * 864e5); d.setUTCHours(h, 0, 0, 0); return d.toISOString(); };
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const year = new Date().getFullYear(), league = { competition_external_id: 'c1', competition: 'League', category: 'Division', group_name: 'A', season: year, synced_at: at(0) };
const game = (n, days, hg, ag) => ({ ...league, external_id: String(n), kind: 'league', kickoff_at: at(days), home_name: 'Afro Foot Club', away_name: `Team ${n}`, home_goals: hg, away_goals: ag, venue: 'Pitch 1',
  status: hg === null ? 'fixture' : 'played', home_is_club: true, away_is_club: false, ht_home: hg === null ? null : 1, ht_away: hg === null ? null : 0, attendance: 40, home_logo: null, away_logo: null, has_details: true });
const event = (n, kind) => ({ id: id(n), kind, title: `Event ${n}`, description: 'About', starts_at: at(6), ends_at: at(6, 20), signup_closes_at: at(5), spots_left: 9, venue: 'Hall', venue_address: 'Street 1', city: 'Helsinki', maps_url: null, team_name: 'Men' });
const sched = (n, event_type, more = {}) => ({ ...event(n, event_type === 'event' ? 'social' : null), event_type, status: 'scheduled', division: 'Division', home_away: 'home', goals_for: null, goals_against: null, team_name: 'Men', ...more });
const scorer = (n) => ({ rank: n, season: year, display_name: `Player ${n}`, goals: 9 - n, appearances: 10, current_player: n < 3, first_season: 2021, last_season: year, since_season: 2021 });
const post = (n) => ({ id: id(n), slug: `post-${n}`, title: `Post ${n}`, excerpt: 'Short', body_md: 'Text', cover_path: null, published_at: at(-n), translations: null, status: 'published' });
const staff = (n, type) => ({ id: id(n), display_name: `Person ${n}`, type, title: 'Title', bio: 'About', photo_path: null, sort_order: n, translations: null, public_email: 'a@example.test', public_phone: '+358401234567' });
const T = {
  site_texts: texts,
  public_league_fixtures: [game(101, -8, 2, 1), game(102, -15, 1, 1), game(103, -22, 0, 1), game(104, 5, null, null)],
  public_league_match_events: ['goal', 'yellow', 'red', 'goal'].map((kind, i) => ({ seq: i, kind, minute: 10 * i + 5, side: i % 2 ? 'away' : 'home', is_club: !(i % 2), player_name: 'Player', score_home: 1, score_away: 0, match_external_id: '101' })),
  public_match_streams: [{ url: 'https://app.veo.co/live/x', match_external_id: '101' }],
  public_standings: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ ...league, position: n, team_name: n === 2 ? 'Afro Foot Club' : `Team ${n}`, is_club: n === 2, played: 8, won: 5, drawn: 1, lost: 2, goals_for: 20, goals_against: 9, points: 24 - n })),
  public_open_events: [event(21, 'tryout'), event(22, 'social')],
  public_schedule: [sched(31, 'practice'), sched(32, 'game', { status: 'postponed' }), sched(33, 'friendly'), sched(34, 'event')],
  public_top_scorers: [1, 2, 3].map(scorer), public_season_top_scorers: [1, 2, 3].map(scorer),
  public_squad: [1, 2, 3, 4].map((n) => ({ id: id(40 + n), player_id: id(40 + n), display_name: `Player ${n}`, first_name: 'Player', last_name: String(n), shirt_number: n, position: ['GK', 'DF', 'MF', 'FW'][n - 1], goals: n, appearances: 8, assists: 1, minutes: 500, yellow_cards: 0, red_cards: 0, stats_season: year, nationality: ['FI'], photo_path: null, team_name: 'Men' })),
  public_staff: [staff(51, 'board'), staff(52, 'head_coach'), staff(53, 'team_manager')],
  sponsors: [['main', 61], ['official', 62], ['partner', 63]].map(([tier, n]) => ({ id: id(n), name: `Company ${n}`, tier, main_year: null, logo_path: null, website_url: 'https://example.test', description: 'About', sort_order: n, translations: null })),
  public_awards: [{ id: id(71), kind: 'club', title: 'Award', awarded_by: 'City', recipient: 'Club', description: 'About', year, photo_path: null, photo_credit: null, featured: true, sort_order: 1, translations: null }],
  news_posts: Array.from({ length: 14 }, (_, i) => post(i + 1)),
};
const db = createServer((q, r) => {
  const u = new URL(q.url, 'http://x'), table = u.pathname.split('/').pop();
  let rows = T[table] ?? [];
  for (const [k, v] of u.searchParams) if (rows[0] && k in rows[0]) { if (v.startsWith('eq.')) rows = rows.filter((x) => String(x[k]) === v.slice(3)); else if (v.startsWith('neq.')) rows = rows.filter((x) => String(x[k]) !== v.slice(4)); }
  const total = rows.length, from = Number(u.searchParams.get('offset') ?? 0); rows = rows.slice(from, from + Number(u.searchParams.get('limit') ?? 5000));
  const one = String(q.headers.accept).includes('pgrst.object');
  r.writeHead(one && !rows.length ? 406 : 200, { 'content-type': 'application/json', 'content-range': `${from}-${from + rows.length}/${total}` }); r.end(JSON.stringify(one ? rows[0] ?? { code: 'PGRST116', message: '0 rows' } : rows));
}).listen(DB);

const PAGES = [['home', '/', '/en'], ['juniors', '/juniors'], ['juniors', '/juniors/parents'], ['juniors', '/juniors/girls'], ['membership', '/membership'], ['join', '/join'], ['team', '/team'], ['women', '/women'], ['calendar', '/calendar'],
  ['calendar', '/calendar/…', `/en/calendar/${id(22)}`], ['results', '/results/…', '/en/results/101'], ['news', '/news'], ['news', '/news/…', '/en/news/post-1'], ['sponsors', '/sponsors'], ['staff', '/staff'], ['staff', '/staff/…', `/en/staff/${id(52)}`],
  ['contact', '/contact'], ['privacy', '/privacy']];

/** In the page: the marked texts from top to bottom, with the part of the page and the heading they are under. */
function read() {
  const out = [], main = document.querySelector('main');
  const nums = (s) => [...(s ?? '').matchAll(/⟦(\d+)⟧/g)].map((m) => Number(m[1]));
  let box = null, n = 0, titled = false;
  const visit = (el) => {
    if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(el.tagName)) return;
    const part = el.closest('header') && !main?.contains(el) ? 'menu' : el.closest('footer') && !main?.contains(el) ? 'footer' : 'page';
    let sec = null;
    for (let e = el; e && e !== document.body; e = e.parentElement) if (e.tagName === 'SECTION') sec = e;
    const head = part === 'page' && /^H[12]$/.test(el.tagName) && nums(el.textContent).length, small = part === 'page' && el.tagName === 'H3';
    if (sec !== box || (head && titled)) { box = sec; n++; titled = false; }
    if (head) titled = true;
    const add = (s, h) => { for (const k of nums(s)) out.push({ k, part, n, head: !!h, small }); };
    for (const a of ['aria-label', 'alt', 'title', 'placeholder', 'value']) add(el.getAttribute(a));
    for (const c of el.childNodes) if (c.nodeType === 3) add(c.data, head || el.closest('h1,h2')); else if (c.nodeType === 1) visit(c);
  };
  visit(document.body);
  const meta = nums([document.title, ...[...document.querySelectorAll('meta[content]')].map((m) => m.content)].join(' '));
  return { out, meta };
}

const env = { ...process.env, NEXT_PUBLIC_SUPABASE_URL: `http://localhost:${DB}`, NEXT_PUBLIC_SUPABASE_ANON_KEY: 'stand-in', NEXT_TELEMETRY_DISABLED: '1' };
rmSync(join(web, '.next/cache/fetch-cache'), { recursive: true, force: true });   // texts of an earlier build
let server;
try {
  await new Promise((ok, no) => spawn('npx', ['next', 'build'], { cwd: web, env, stdio: ['ignore', 'ignore', 'inherit'] }).on('exit', (c) => (c ? no(new Error('the website did not build')) : ok())));
  server = spawn('npx', ['next', 'start', '-p', String(WEB)], { cwd: web, env, stdio: 'ignore', detached: true });
  for (let i = 0; i < 40; i++) { try { await fetch(`http://localhost:${WEB}/en`); break; } catch { await new Promise((r) => setTimeout(r, 300)); } }
  const browser = await chromium.launch(), order = {};
  const reads = await Promise.all(PAGES.map(async ([, path, url]) => {
    const p = await browser.newPage(); const r = await p.goto(`http://localhost:${WEB}${url ?? `/en${path}`}`, { waitUntil: 'load' });
    if (r.status() !== 200) throw new Error(`${path}: ${r.status()}`);
    await p.waitForTimeout(500); return p.evaluate(read);
  }));
  await browser.close();
  PAGES.forEach(([page, path], i) => {
    const { out, meta } = reads[i], secs = new Map(), seen = new Set((order[page] ?? []).flatMap((s) => s.keys));
    for (const x of out) {
      if (x.part !== 'page') { if (i === 0) { const l = (order.layout ??= []); let s = l.find((y) => y.part === x.part); if (!s) l.push((s = { path: '/', part: x.part, title: null, keys: [] })); if (!l.some((y) => y.keys.includes(keys[x.k]))) s.keys.push(keys[x.k]); } continue; }
      const s = secs.get(x.n) ?? { path, title: null, keys: [] }; secs.set(x.n, s);
      if (x.head && !s.title) s.title = keys[x.k];
      if (x.small && !s.small) s.small = keys[x.k];
      if (!seen.has(keys[x.k])) { seen.add(keys[x.k]); s.keys.push(keys[x.k]); }
    }
    // without a heading: its first small heading, else its first text
    const list = [...secs.values()].filter((s) => s.keys.length).map(({ small, ...s }) => ({ ...s, title: s.title ?? small ?? s.keys[0] })), search = [...new Set(meta.map((k) => keys[k]))].filter((k) => !seen.has(k));
    if (search.length) list.push({ path, part: 'search', title: null, keys: search });
    order[page] = [...(order[page] ?? []), ...list];
  });
  writeFileSync(join(root, 'packages/i18n/src/site-order.json'), `${JSON.stringify(order, null, 2)}\n`);
  console.log('site-order.json:', Object.fromEntries(Object.entries(order).map(([p, l]) => [p, `${l.length} parts, ${l.reduce((n, s) => n + s.keys.length, 0)} texts`])));
} finally {
  if (server) try { process.kill(-server.pid); } catch { /* already gone */ }
  db.close(); rmSync(join(web, '.next'), { recursive: true, force: true });   // a build with marked texts must never be used
}
process.exit(0);
