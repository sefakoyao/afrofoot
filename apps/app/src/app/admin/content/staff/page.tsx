import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { setStaffState } from '@/app/actions/staff';
import { ResultBanner } from '@/components/ResultBanner';
import { STAFF_TYPES, StaffForm, staffPhotoUrl, type StaffRow } from '@/components/staff-page/StaffForm';
import { requireArea } from '@/lib/auth';
import { getSupabase } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> { return { title: (await getTranslations('staffPage'))('adminTitle') }; }

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '');
const btn = 'inline-flex min-h-9 items-center rounded-full border-2 px-3 text-sm font-bold';
const COLS = 'id, profile_id, first_name, last_name, type, title, bio, photo_path, is_public, sort_order, active, public_email, public_phone, translations';

/** Admin → Website → Staff: who is on the website's Staff page (migration 0087), with photo, title, description and public contacts. */
export default async function AdminStaffPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireArea('admin');
  const [sp, t, supabase] = await Promise.all([searchParams, getTranslations('staffPage'), getSupabase()]);
  if (!supabase) return null;
  const [s, p] = await Promise.all([
    supabase.from('staff_members').select(COLS).order('sort_order').order('last_name'),
    supabase.from('profiles').select('id, first_name, last_name, role').in('role', ['coach', 'club_admin', 'super_admin']).eq('status', 'active').order('first_name'),
  ]);
  const ready = !s.error;
  const rows = (s.data ?? []) as StaffRow[];
  const edit = one(sp.edit), showOld = one(sp.archived) === '1';
  const linked = new Set(rows.map((r) => r.profile_id).filter(Boolean));
  const accountsFor = (r?: StaffRow) => ((p.data ?? []) as { id: string; first_name: string; last_name: string }[])
    .filter((a) => !linked.has(a.id) || a.id === r?.profile_id).map((a) => ({ id: a.id, name: `${a.first_name} ${a.last_name}` }));
  const webUrl = (process.env.NEXT_PUBLIC_WEB_URL || 'https://www.afrofoot.club').replace(/\/+$/, '');
  const shown = rows.filter((r) => showOld || r.active);
  const group = (r: StaffRow) => (r.type === 'board' ? 'board' : r.type.endsWith('coach') ? 'coaches' : 'team');
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <header>
        <h1 className="font-display text-2xl font-extrabold">{t('adminTitle')}</h1>
        <p className="mt-1 max-w-3xl text-muted">{t('adminLead')} <a href={`${webUrl}/staff`} target="_blank" rel="noopener" className="font-semibold text-pitch underline">{t('viewPage')} ↗</a></p>
      </header>
      <ResultBanner ns="staffPage" result={!ready && one(sp.result).endsWith('_notReady') ? undefined : sp.result} />
      {!ready ? <p role="alert" className="rounded-card bg-gold p-3 text-sm font-semibold text-ink-950" data-staff-not-ready>{t('s_notReady')}</p> : null}
      <details id="new" open={rows.length === 0 || undefined} className="rounded-card border-2 border-accent bg-raised p-5" data-staff-new>
        <summary className="cursor-pointer font-display text-xl font-extrabold">+ {t('add')}</summary>
        <div className="mt-4"><StaffForm mode="admin" accounts={accountsFor()} /></div>
      </details>
      <p className="text-sm"><a href={`/admin/content/staff${showOld ? '' : '?archived=1'}`} className="font-semibold text-pitch underline">{showOld ? t('hideArchived') : t('showArchived')}</a></p>
      {(['board', 'coaches', 'team'] as const).map((g) => {
        const list = shown.filter((r) => group(r) === g);
        if (!list.length) return null;
        return (
          <section key={g} className="grid gap-2" aria-labelledby={`g-${g}`}>
            <h2 id={`g-${g}`} className="font-display text-lg font-extrabold">{t(`g_${g}`)}</h2>
            <ul className="grid gap-2">
              {list.map((r) => {
                const photo = staffPhotoUrl(r.photo_path);
                return (
                  <li key={r.id} className={`rounded-card border bg-raised p-4 ${one(sp.made) === r.id ? 'border-accent ring-2 ring-accent/30' : 'border-line'} ${r.active ? '' : 'opacity-70'}`} data-staff={`${r.first_name} ${r.last_name}`}>
                    <div className="flex flex-wrap items-center gap-4">
                      {photo
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={photo} alt="" className="size-14 rounded-full object-cover" />
                        : <span className="flex size-14 items-center justify-center rounded-full bg-fg/10 font-display font-black" aria-hidden>{r.first_name[0]}{r.last_name[0]}</span>}
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2"><bdi className="font-display font-extrabold">{r.first_name} {r.last_name}</bdi>
                          <span className="rounded-full bg-surface px-2 py-0.5 text-xs font-bold">{STAFF_TYPES.includes(r.type as never) ? t(`t_${r.type}` as 't_other') : r.type}</span>
                          <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${r.is_public && r.active ? 'bg-accent/20 text-pitch' : 'bg-line text-muted'}`} data-staff-visible={r.is_public && r.active ? 'yes' : 'no'}>
                            {!r.active ? t('archived') : r.is_public ? t('onSite') : t('hidden')}</span>
                          {r.profile_id ? <span className="rounded-full bg-surface px-2 py-0.5 text-xs font-semibold" title={t('accountHint')}>{t('hasAccount')}</span> : null}</p>
                        <p className="text-sm text-muted">{[r.title, r.public_email, r.public_phone].filter(Boolean).join(' · ') || t('noDetails')}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <a href={`/admin/content/staff?edit=${r.id}#s-${r.id}`} className={`${btn} border-fg`}>{t('edit')}</a>
                        {r.active ? (
                          <form action={setStaffState}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="op" value={r.is_public ? 'hide' : 'show'} />
                            <button className={`${btn} ${r.is_public ? 'border-line' : 'border-accent bg-accent text-on-accent'}`} data-staff-toggle>{r.is_public ? t('hide') : t('show')}</button></form>
                        ) : null}
                        <form action={setStaffState}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="op" value={r.active ? 'archive' : 'restore'} />
                          <button className={`${btn} border-line`}>{r.active ? t('archive') : t('restore')}</button></form>
                      </div>
                    </div>
                    {edit === r.id ? <div id={`s-${r.id}`} className="mt-4 border-t border-line pt-4"><StaffForm mode="admin" row={r} accounts={accountsFor(r)} /></div> : null}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
