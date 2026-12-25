// Builds packages/i18n/src/site-pages.json: for every text the website shows (namespaces site, nav, events,
// privacyPolicy), the page it is on, so Admin → Website → Page texts can list texts by page (release 0.120.0).
// It reads the website's code: each page under apps/web/src/app/[locale]/ and every component it imports (and theirs),
// and the keys they use: t('key'), t(`prefix_${…}`) (every key with that prefix), quoted keys in arrays (FORM_KEYS).
// A key on more than one page goes to the first page in PAGES order; keys of the layout (menu, footer) are "layout".
// Run after adding or moving website texts:  node packages/i18n/scripts/site-text-pages.mjs
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const web = join(root, 'apps/web/src');
const NAMESPACES = ['site', 'nav', 'events', 'privacyPolicy'];
const en = JSON.parse(readFileSync(join(root, 'packages/i18n/src/messages/en.json'), 'utf8'));
const keys = new Set();
const walk = (o, p) => { for (const [k, v] of Object.entries(o)) { if (typeof v === 'string') keys.add(`${p}.${k}`); else if (v && typeof v === 'object') walk(v, `${p}.${k}`); } };
for (const ns of NAMESPACES) if (en[ns]) walk(en[ns], ns);

// pages, in the order a shared text is given to: the first page listed that uses it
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
const filesOf = (entry) => {
  const seen = new Set(), todo = [entry];
  while (todo.length) {
    const f = todo.pop();
    if (!f || seen.has(f) || !existsSync(f)) continue;
    seen.add(f);
    const src = readFileSync(f, 'utf8');
    for (const m of src.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) todo.push(resolveImport(f, m[1]));
  }
  return [...seen];
};
// the namespaces a file reads; "site" when it only receives labels (forms)
const nsOf = (src) => {
  const found = [...src.matchAll(/(?:getTranslations|useTranslations)\(\s*(?:\{[^}]*namespace:\s*)?['"]([A-Za-z]+)['"]/g)].map((m) => m[1]);
  return found.length ? [...new Set(found)].filter((n) => NAMESPACES.includes(n)) : ['site'];
};
const keysIn = (file) => {
  const src = readFileSync(file, 'utf8'), out = new Set();
  for (const ns of nsOf(src)) {
    for (const m of src.matchAll(/['"`]([A-Za-z][A-Za-z0-9_.]*)['"`]/g)) if (keys.has(`${ns}.${m[1]}`)) out.add(`${ns}.${m[1]}`);
    for (const m of src.matchAll(/`([A-Za-z][A-Za-z0-9_]*)\$\{/g)) for (const k of keys) if (k.startsWith(`${ns}.${m[1]}`)) out.add(k);
  }
  return out;
};

const map = {};
// the labels of the website's forms (lib/labels.ts: FORM_KEYS, FEE_KEYS) are one group, whatever page shows the form
for (const k of keysIn(join(web, 'lib/labels.ts'))) map[k] = 'forms';
for (const [page, rel] of PAGES) {
  const entry = join(web, rel);
  if (!existsSync(entry)) continue;
  for (const f of filesOf(entry)) for (const k of keysIn(f)) if (!(k in map)) map[k] = page;
}
// texts used by shared components (forms, cards) but reached only through labels
for (const f of readdirSync(join(web, 'lib')).map((n) => join(web, 'lib', n)).filter((f) => /\.tsx?$/.test(f))) for (const k of keysIn(f)) if (!(k in map)) map[k] = 'forms';

const sorted = Object.fromEntries(Object.entries(map).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(join(root, 'packages/i18n/src/site-pages.json'), `${JSON.stringify(sorted, null, 2)}\n`);
const counts = Object.values(sorted).reduce((m, p) => ((m[p] = (m[p] ?? 0) + 1), m), {});
console.log(`site-pages.json: ${Object.keys(sorted).length} of ${keys.size} texts are on the website`, counts);
