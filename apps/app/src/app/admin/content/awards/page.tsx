import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { setAwardState } from '@/app/actions/awards';
import { ResultBanner } from '@/components/ResultBanner';
import { AwardForm, AWARD_KINDS, awardPhotoUrl, type AwardRow } from '@/components/awards/AwardForm';
import { requireArea } from '@/lib/auth';
import { getSupabase } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> { return { title: (await getTranslations('awardsPage'))('adminTitle') }; }

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '');
const btn = 'inline-flex min-h-9 items-center rounded-full border-2 px-3 text-sm font-bold';
const COLS = 'id, kind, title, awarded_by, recipient, description, year, photo_path, photo_credit, featured, is_public, sort_order, translations';

/** Admin → Website → Awards: the trophies and season awards in the Awards section of the website's Team page (migration 0088). */
export default async function AdminAwardsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireArea('admin');
  const [sp, t, supabase] = await Promise.all([searchParams, getTranslations('awardsPage'), getSupabase()]);
  if (!supabase) return null;
  const a = await supabase.from('club_awards').select(COLS).order('year', { ascending: false }).order('sort_order').order('title');
  const ready = !a.error;
  const rows = (a.data ?? []) as AwardRow[];
  const edit = one(sp.edit);
  const webUrl = (process.env.NEXT_PUBLIC_WEB_URL || 'https://www.afrofoot.club').replace(/\/+$/, '');
  const years = [...new Set(rows.map((r) => r.year))];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <header>
        <h1 className="font-display text-2xl font-extrabold">{t('adminTitle')}</h1>
        <p className="mt-1 max-w-3xl text-muted">{t('adminLead')} <a href={`${webUrl}/team#awards`} target="_blank" rel="noopener" className="font-semibold text-pitch underline">{t('viewPage')} ↗</a></p>
      </header>
      <ResultBanner ns="awardsPage" result={!ready && one(sp.result).endsWith('_notReady') ? undefined : sp.result} />
      {!ready ? <p role="alert" className="rounded-card bg-gold p-3 text-sm font-semibold text-ink-950" data-awards-not-ready>{t('a_notReady')}</p> : null}
      <details id="new" open={(ready && rows.length === 0) || undefined} className="rounded-card border-2 border-accent bg-raised p-5" data-award-new>
        <summary className="cursor-pointer font-display text-xl font-extrabold">+ {t('add')}</summary>
        <div className="mt-4"><AwardForm /></div>
      </details>
      {ready && rows.length === 0 ? <p className="text-muted">{t('empty')}</p> : null}
      {years.map((y) => (
        <section key={y} className="grid gap-2" aria-labelledby={`y-${y}`}>
          <h2 id={`y-${y}`} className="font-display text-lg font-extrabold">{y}</h2>
          <ul className="grid gap-2">
            {rows.filter((r) => r.year === y).map((r) => {
              const photo = awardPhotoUrl(r.photo_path);
              return (
                <li key={r.id} className={`rounded-card border bg-raised p-4 ${one(sp.made) === r.id ? 'border-accent ring-2 ring-accent/30' : 'border-line'}`} data-award={r.title}>
                  <div className="flex flex-wrap items-center gap-4">
                    {photo
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={photo} alt="" className="h-16 w-12 rounded-control object-cover" />
                      : <span className="flex h-16 w-12 items-center justify-center rounded-control bg-fg/10 text-xl" aria-hidden>🏆</span>}
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2"><bdi className="font-display font-extrabold">{r.title}</bdi>
                        <span className="rounded-full bg-surface px-2 py-0.5 text-xs font-bold">{AWARD_KINDS.includes(r.kind as never) ? t(`k_${r.kind}` as 'k_club') : r.kind}</span>
                        {r.featured ? <span className="rounded-full bg-gold px-2 py-0.5 text-xs font-bold text-ink-950">{t('featuredTag')}</span> : null}
                        <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${r.is_public ? 'bg-accent/20 text-pitch' : 'bg-line text-muted'}`} data-award-visible={r.is_public ? 'yes' : 'no'}>
                          {r.is_public ? t('onSite') : t('hidden')}</span></p>
                      <p className="text-sm text-muted">{[r.recipient, r.awarded_by, r.photo_credit ? `${t('creditShort')} ${r.photo_credit}` : null].filter(Boolean).join(' · ') || t('noDetails')}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <a href={`/admin/content/awards?edit=${r.id}#a-${r.id}`} className={`${btn} border-fg`}>{t('edit')}</a>
                      <form action={setAwardState}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="op" value={r.is_public ? 'hide' : 'show'} />
                        <button className={`${btn} ${r.is_public ? 'border-line' : 'border-accent bg-accent text-on-accent'}`} data-award-toggle>{r.is_public ? t('hide') : t('show')}</button></form>
                      <details className="relative">
                        <summary className={`${btn} cursor-pointer list-none border-line`}>{t('delete')}</summary>
                        <form action={setAwardState} className="absolute end-0 z-10 mt-1 grid w-56 gap-2 rounded-card border border-line bg-raised p-3 text-sm shadow">
                          <input type="hidden" name="id" value={r.id} /><input type="hidden" name="op" value="delete" />
                          <span>{t('deleteConfirm')}</span>
                          <button className={`${btn} justify-self-start border-danger text-danger`} data-award-delete>{t('deleteYes')}</button></form>
                      </details>
                    </div>
                  </div>
                  {edit === r.id ? <div id={`a-${r.id}`} className="mt-4 border-t border-line pt-4"><AwardForm row={r} /></div> : null}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
