// Builds packages/i18n/src/site-pages.json for Admin → Website → Page texts: for every page of the website, the texts it
// shows (namespaces site, nav, events, privacyPolicy), in the order they come on the page (release 0.153.0).
// It reads the website's code from each page under apps/web/src/app/[locale]/ and follows every component where it is used:
// t('key'), labels.key, quoted keys in lists, t(`prefix_${…}`), t(`${key}_end`) and lists made from a prefix ('jr_x' → jr_x1…).
// A text on several pages is listed on each of them. Texts of the menu and footer are only under "layout", and those of the
// website's forms (FORM_KEYS in lib/labels.ts, except the junior page's own jr_ texts) only under "forms".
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
  ['layout', 'app/[locale]/layout.tsx'], ['home', 'app/[locale]/page.tsx'], ['juniors', 'app/[locale]/juniors/page.tsx'], ['juniors', 'app/[locale]/juniors/parents/page.tsx'],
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
for (const [page, set] of Object.entries(pages)) for (const k of [...set]) if (page !== 'layout' && (pages.layout.has(k) || forms.has(k))) set.delete(k);
pages.forms = forms;
for (const k of forms) pages.layout.delete(k);

const out = Object.fromEntries(Object.entries(pages).map(([p, set]) => [p, [...set]]));
writeFileSync(join(root, 'packages/i18n/src/site-pages.json'), `${JSON.stringify(out, null, 2)}\n`);
console.log(`site-pages.json: ${new Set(Object.values(out).flat()).size} of ${keys.size} texts are on the website`, Object.fromEntries(Object.entries(out).map(([p, l]) => [p, l.length])));
