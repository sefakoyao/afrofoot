import { getPublicClient } from '@/lib/supabase';

/** The website's sponsors (table sponsors, active rows only by RLS; managed in Admin → Website → Sponsors, migration 0089). */
export interface Sponsor {
  id: string; name: string; tier: 'main' | 'official' | 'partner' | string; main_year: number | null; logo_path: string | null; website_url: string | null;
  description: string | null; sort_order: number; translations: Record<string, { description?: string }> | null;
}
const RANK: Record<string, number> = { main: 0, official: 1, partner: 2 };

/** Main sponsors first (newest year first), then official partners and partners, each by the admin's order. Empty when unreachable. */
export async function getSponsors(): Promise<Sponsor[]> {
  const db = getPublicClient();
  if (!db) return [];
  const base = 'id, name, tier, logo_path, website_url, description, sort_order, translations';
  const run = (cols: string) => db.from('sponsors').select(cols).order('sort_order').order('name');
  let res = await run(`${base}, main_year`);
  if (res.error) res = await run(base); // before 0089 there is no main_year
  if (res.error) return [];
  return ((res.data ?? []) as unknown as Sponsor[]).map((s) => ({ ...s, main_year: s.main_year ?? null }))
    .sort((a, b) => (RANK[a.tier] ?? 9) - (RANK[b.tier] ?? 9) || (b.main_year ?? 0) - (a.main_year ?? 0));
}

/** This year's main sponsor (Helsinki time), else a main sponsor without a year. */
export function mainSponsor(list: Sponsor[]): (Sponsor & { year: number }) | null {
  const year = Number(new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Europe/Helsinki' }).format(new Date()));
  const s = list.find((x) => x.tier === 'main' && x.main_year === year) ?? list.find((x) => x.tier === 'main' && x.main_year === null);
  return s ? { ...s, year: s.main_year ?? year } : null;
}

export const sponsorText = (s: Sponsor, locale: string) => s.translations?.[locale]?.description || s.description;

/** Uploaded logos live in public-media; a path starting with "/" is one of the website's own files. */
export function sponsorLogo(path: string | null): string | null {
  if (!path) return null;
  if (path.startsWith('/')) return path;
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').replace(/\/+$/, '');
  return base ? `${base}/storage/v1/object/public/public-media/${path}` : null;
}

/** The federation, shown at the end of the home page's partner strip. */
export const FEDERATION = { name: 'Palloliitto', logo: { src: '/images/palloliitto-logo.png', width: 384, height: 269 } };
