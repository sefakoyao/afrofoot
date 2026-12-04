import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { setSponsorState } from '@/app/actions/sponsors';
import { ResultBanner } from '@/components/ResultBanner';
import { SponsorForm, SPONSOR_TIERS, sponsorLogoUrl, type SponsorRow } from '@/components/sponsors/SponsorForm';
import { requireArea } from '@/lib/auth';
import { getSupabase } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> { return { title: (await getTranslations('sponsorsPage'))('adminTitle') }; }

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '');
const btn = 'inline-flex min-h-9 items-center rounded-full border-2 px-3 text-sm font-bold';
const COLS = 'id, name, tier, main_year, logo_path, website_url, description, sort_order, active, translations';
const RANK: Record<string, number> = { main: 0, official: 1, partner: 2 };

/** Admin → Website → Sponsors: the sponsors on the website's Sponsors page and the home page (migration 0089). */
export default async function AdminSponsorsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireArea('admin');
  const [sp, t, supabase] = await Promise.all([searchParams, getTranslations('sponsorsPage'), getSupabase()]);
  if (!supabase) return null;
  const s = await supabase.from('sponsors').select(COLS).order('sort_order').order('name');
  const ready = !s.error;
  const rows = ((s.data ?? []) as SponsorRow[]).sort((a, b) => (RANK[a.tier] ?? 9) - (RANK[b.tier] ?? 9) || (b.main_year ?? 0) - (a.main_year ?? 0));
  const edit = one(sp.edit);
  const webUrl = (process.env.NEXT_PUBLIC_WEB_URL || 'https://www.afrofoot.club').replace(/\/+$/, '');
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <header>
        <h1 className="font-display text-2xl font-extrabold">{t('adminTitle')}</h1>
        <p className="mt-1 max-w-3xl text-muted">{t('adminLead')} <a href={`${webUrl}/sponsors`} target="_blank" rel="noopener" className="font-semibold text-pitch underline">{t('viewPage')} ↗</a></p>
      </header>
      <ResultBanner ns="sponsorsPage" result={!ready && one(sp.result).endsWith('_notReady') ? undefined : sp.result} />
      {!ready ? <p role="alert" className="rounded-card bg-gold p-3 text-sm font-semibold text-ink-950" data-sponsors-not-ready>{t('p_notReady')}</p> : null}
      <details id="new" open={(ready && rows.length === 0) || undefined} className="rounded-card border-2 border-accent bg-raised p-5" data-sponsor-new>
        <summary className="cursor-pointer font-display text-xl font-extrabold">+ {t('add')}</summary>
        <div className="mt-4"><SponsorForm /></div>
      </details>
      {ready && rows.length === 0 ? <p className="text-muted">{t('empty')}</p> : null}
      <ul className="grid gap-2">
        {rows.map((r) => {
          const logo = sponsorLogoUrl(r.logo_path);
          return (
            <li key={r.id} className={`rounded-card border bg-raised p-4 ${one(sp.made) === r.id ? 'border-accent ring-2 ring-accent/30' : 'border-line'} ${r.active ? '' : 'opacity-70'}`} data-sponsor={r.name}>
              <div className="flex flex-wrap items-center gap-4">
                <span className="flex h-14 w-28 items-center justify-center rounded-control border border-line bg-white p-2">
                  {logo
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={logo} alt="" className="max-h-full max-w-full object-contain" />
                    : <span className="text-xs font-bold text-muted">{t('noLogo')}</span>}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2"><bdi className="font-display font-extrabold">{r.name}</bdi>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${r.tier === 'main' ? 'bg-gold text-ink-950' : 'bg-surface'}`}>
                      {SPONSOR_TIERS.includes(r.tier as never) ? t(`t_${r.tier}` as 't_main') : r.tier}{r.tier === 'main' && r.main_year ? ` ${r.main_year}` : ''}</span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${r.active ? 'bg-accent/20 text-pitch' : 'bg-line text-muted'}`} data-sponsor-visible={r.active ? 'yes' : 'no'}>
                      {r.active ? t('onSite') : t('hidden')}</span></p>
                  <p className="truncate text-sm text-muted">{r.website_url ? <a href={r.website_url} target="_blank" rel="noopener" className="underline">{r.website_url.replace(/^https:\/\//, '')}</a> : t('noWebsite')}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a href={`/admin/content/sponsors?edit=${r.id}#p-${r.id}`} className={`${btn} border-fg`}>{t('edit')}</a>
                  <form action={setSponsorState}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="op" value={r.active ? 'hide' : 'show'} />
                    <button className={`${btn} ${r.active ? 'border-line' : 'border-accent bg-accent text-on-accent'}`} data-sponsor-toggle>{r.active ? t('hide') : t('show')}</button></form>
                  <details className="relative">
                    <summary className={`${btn} cursor-pointer list-none border-line`}>{t('delete')}</summary>
                    <form action={setSponsorState} className="absolute end-0 z-10 mt-1 grid w-56 gap-2 rounded-card border border-line bg-raised p-3 text-sm shadow">
                      <input type="hidden" name="id" value={r.id} /><input type="hidden" name="op" value="delete" />
                      <span>{t('deleteConfirm')}</span>
                      <button className={`${btn} justify-self-start border-danger text-danger`} data-sponsor-delete>{t('deleteYes')}</button></form>
                  </details>
                </div>
              </div>
              {edit === r.id ? <div id={`p-${r.id}`} className="mt-4 border-t border-line pt-4"><SponsorForm row={r} /></div> : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
