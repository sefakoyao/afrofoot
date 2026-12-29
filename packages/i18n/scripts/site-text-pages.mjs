// Builds packages/i18n/src/site-pages.json for Admin → Website → Page texts: for every page of the website, the texts it
// shows (namespaces site, nav, events, privacyPolicy), by section and in the order of the page (site-order.json, release 0.154.0).
// It reads the website's code from each page under apps/web/src/app/[locale]/ and follows every component where it is used:
// t('key'), labels.key, quoted keys in lists, t(`prefix_${…}`), t(`${key}_end`) and lists made from a prefix ('jr_x' → jr_x1…).
// A text on several pages is listed on each of them. A form's texts are where the form is; those
// several forms share and no page shows at once (messages, the date picker) are under "forms".
// Run after adding or moving website texts:  pnpm texts:pages
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const web = join(root, 'apps/web/src');
const NAMESPACES = ['site', 'nav', 'events', 'privacyPolicy'];
const en = JSON.parse(readFileSync(join(root, 'packages/i18n/src/messages/en.json'), 'utf8'));
const keys = new Set();
const walk = (o, p) => { for (const [k, v] of Object.entries(o)) { if (typeof v === 'string') keys.add(`${p}.${k}`); else if (v && typeof v === 'object') walk(v, `${p}.${k}`); } };
for (const ns of NAMESPACES) if (en[ns]) walk(en[ns], ns);

// the website's pages; pages with the same name are one group
const PAGES = [
  ['layout', 'app/[locale]/layout.tsx'], ['home', 'app/[locale]/page.tsx'], ['juniors', 'app/[locale]/juniors/page.tsx'], ['juniors', 'app/[locale]/juniors/parents/page.tsx'], ['juniors', 'app/[locale]/juniors/girls/page.tsx'],
  ['membership', 'app/[locale]/membership/page.tsx'], ['join', 'app/[locale]/join/page.tsx'], ['team', 'app/[locale]/team/page.tsx'],
  ['women', 'app/[locale]/women/page.tsx'], ['calendar', 'app/[locale]/calendar/page.tsx'], ['calendar', 'app/[locale]/calendar/[id]/page.tsx'],
  ['results', 'app/[locale]/results/[id]/page.tsx'], ['news', 'app/[locale]/news/page.tsx'], ['news', 'app/[locale]/news/[slug]/page.tsx'],
  ['news', 'app/[locale]/news/page/[n]/page.tsx'], ['sponsors', 'app/[locale]/sponsors/page.tsx'], ['staff', 'app/[locale]/staff/page.tsx'],
  ['staff', 'app/[locale]/staff/[id]/page.tsx'], ['contact', 'app/[locale]/contact/page.tsx'], ['privacy', 'app/[locale]/privacy/page.tsx'],
];

const resolveImport = (from, spec) => {
  let base;
  if (spec.startsWith('@/')) base = join(web, spec.slice(2));
  else if (spec.startsWith('.')) base = resolve(dirname(from), spec);
  else return null;
  for (const c of [base, `${base}.tsx`, `${base}.ts`, join(base, 'index.tsx'), join(base, 'index.ts')]) if (existsSync(c) && statSync(c).isFile()) return c;
  return null;
};
const all = [...keys];
/** Imported names of a file: name → file. */
const importsOf = (file, src) => {
  const out = new Map();
  for (const m of src.matchAll(/import\s+(?:type\s+)?([^'"]+?)\s+from\s*['"]([^'"]+)['"]/g)) {
    const to = resolveImport(file, m[2]);
    if (to) for (const n of m[1].matchAll(/[A-Za-z_][A-Za-z0-9_]*/g)) out.set(n[0], to);
  }
  return out;
};
// the namespaces a file reads; "site" when it only receives labels
const nsOf = (src) => {
  const found = [...src.matchAll(/(?:getTranslations|useTranslations)\(\s*(?:\{[^}]*namespace:\s*)?['"]([A-Za-z]+)['"]/g)].map((m) => m[1]);
  return found.length ? [...new Set(found)].filter((n) => NAMESPACES.includes(n)) : ['site'];
};
const natural = (a, b) => a.localeCompare(b, 'en', { numeric: true });

/** Adds the texts of a file and of the components it uses to `out`, in the order of the code. */
const LABELS = join(web, 'lib/labels.ts');
function scan(file, out, seen) {
  if (seen.has(file) || file === LABELS) return;
  seen.add(file);
  const src = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const imports = importsOf(file, src), ns = nsOf(src), used = new Set();
  const ends = [...src.matchAll(/`\$\{[^}`]+\}([A-Za-z0-9_]+)`/g)].map((m) => m[1]);   // `${k}_v`
  const code = src.replace(/import\s[^;]*?from\s*['"][^'"]+['"];?/g, '');
  const add = (k) => { for (const n of ns) if (keys.has(`${n}.${k}`)) out.add(`${n}.${k}`); };
  const token = /['"`]([A-Za-z][A-Za-z0-9_.]*)(\$\{|['"`])|\b(?:labels|l|t)\??\.([A-Za-z][A-Za-z0-9_]*)|<([A-Z][A-Za-z0-9]*)|\b([A-Za-z_][A-Za-z0-9_]*)\b/g;
  for (const m of code.matchAll(token)) {
    if (m[1] && m[2] === '${') { if (m[1].length > 2 || m[1].includes('_')) for (const n of ns) all.filter((k) => k.startsWith(`${n}.${m[1]}`)).sort(natural).forEach((k) => out.add(k)); }
    else if (m[1]) {
      add(m[1]);
      for (const e of ends) add(m[1] + e);
      if (/_|\d$/.test(m[1]) || keys.has(`site.${m[1]}1`)) for (const n of ns) all.filter((k) => k.startsWith(`${n}.${m[1]}`) && /^\d+(_[a-z]+)?$/.test(k.slice(n.length + 1 + m[1].length))).sort(natural).forEach((k) => out.add(k));
    } else if (m[3]) add(m[3]);
    else { const name = m[4] ?? m[5], to = imports.get(name); if (to && !used.has(name)) { used.add(name); scan(to, out, seen); } }
  }
}

const labels = readFileSync(LABELS, 'utf8');
const listOf = (name) => [...labels.slice(labels.indexOf(`export const ${name}`)).split('] as const')[0].matchAll(/'([A-Za-z0-9_]+)'/g)].map((m) => `site.${m[1]}`).filter((k) => keys.has(k));
const forms = new Set(listOf('FORM_KEYS').filter((k) => !k.startsWith('site.jr_')));
const pages = {};
for (const [page, rel] of PAGES) {
  const entry = join(web, rel);
  if (existsSync(entry)) scan(entry, (pages[page] ??= new Set()), new Set());
}
// lists of labels handed to the browser: whatever the code above did not reach
for (const [name, page] of [['JUNIOR_KEYS', 'juniors'], ['FORM_KEYS', 'juniors'], ['FEE_KEYS', 'membership']]) for (const k of listOf(name)) if (!forms.has(k)) pages[page].add(k);

// the order and the sections as the pages show them (site-order.json, made by site-text-order.mjs); a text the pages did not
// show then (a message, another step of a form) comes right after the text before it in the code
const order = JSON.parse(readFileSync(join(root, 'packages/i18n/src/site-order.json'), 'utf8'));
const FORM_PAGE = { tr: 'join', en: 'join', ji: 'juniors', inv: 'membership', sp: 'sponsors', ct: 'contact', es: 'calendar' };
const inOrder = (page) => new Set((order[page] ?? []).flatMap((s) => s.keys));
const onLayout = new Set([...pages.layout, ...inOrder('layout')]), placed = new Set();
const shown = new Set(Object.keys(order).flatMap((p) => [...inOrder(p)]));
const out = {};
for (const page of Object.keys(pages)) {
  const sections = (order[page] ?? []).map((s) => ({ ...s, keys: s.keys.filter((k) => keys.has(k)) }));
  const have = inOrder(page);
  // a text the pages did show, but not here, is not a text of this page
  const list = [...pages[page]].filter((k) => have.has(k) || (!shown.has(k) && (page === 'juniors' || !k.startsWith('site.jr_')))).filter((k) => page === 'layout' ? !forms.has(k) : !forms.has(k) && !onLayout.has(k));
  let last = null;
  const later = [];
  const after = (k, prev) => { const s = sections.find((x) => x.keys.includes(prev)); s.keys.splice(s.keys.indexOf(prev) + 1, 0, k); have.add(k); };
  const unseen = new Set(sections.filter((s) => s.part === 'search').flatMap((s) => s.keys));
  for (const k of list) {
    if (unseen.has(k)) continue;   // for search engines: never the neighbour of a text on the page
    if (!have.has(k)) { if (last) after(k, last); else { later.push(k); continue; } }
    else if (later.length) { const s = sections.find((x) => x.keys.includes(k)); for (const l of later.splice(0)) { s.keys.splice(s.keys.indexOf(k), 0, l); have.add(l); } }   // before the first text after them
    last = k;
  }
  // the form's own texts that show later: with the other texts of the same form
  for (const k of forms) if (FORM_PAGE[k.slice(5).split('_')[0]] === page && !have.has(k)) {
    const prefix = k.slice(0, k.indexOf('_') + 1), of = (s) => s.keys.filter((x) => forms.has(x) && x.startsWith(prefix));
    const home = sections.reduce((a, s) => (of(s).length > (a ? of(a).length : 0) ? s : a), null);
    if (home) after(k, of(home).at(-1)); else later.push(k);
  }
  if (later.length) { if (sections.length) { const s = sections.filter((x) => x.part !== 'search').at(-1); s.keys.push(...later); } else sections.push({ path: null, title: null, keys: later }); }
  out[page] = sections.filter((s) => s.keys.length);
  for (const s of out[page]) for (const k of s.keys) placed.add(k);
}
// texts several forms share, seen only while filling one in
const shared = [...forms].filter((k) => !placed.has(k));
out.forms = shared.length ? [{ path: null, title: null, keys: shared }] : [];
const count = (l) => l.reduce((n, s) => n + s.keys.length, 0);

writeFileSync(join(root, 'packages/i18n/src/site-pages.json'), `${JSON.stringify(out, null, 2)}\n`);
console.log(`site-pages.json: ${new Set(Object.values(out).flat().flatMap((s) => s.keys)).size} of ${keys.size} texts are on the website`, Object.fromEntries(Object.entries(out).map(([p, l]) => [p, count(l)])));
