import { getTranslations } from 'next-intl/server';
import { saveSponsor } from '@/app/actions/sponsors';
import { StaffPhotoPicker } from '@/components/staff-page/StaffPhotoPicker';
import { staffPhotoUrl } from '@/components/staff-page/StaffForm';

export const SPONSOR_TIERS = ['main', 'official', 'partner'] as const;
export type SponsorRow = {
  id: string; name: string; tier: string; main_year: number | null; logo_path: string | null; website_url: string | null; description: string | null;
  sort_order: number; active: boolean; translations: { fi?: { description?: string } } | null;
};
/** Logos uploaded here live in public-media/sponsors/…; older paths (e.g. /images/…) are the website's own files. */
export const sponsorLogoUrl = (path: string | null) => (path?.startsWith('/') ? null : staffPhotoUrl(path));

const field = 'min-h-11 w-full min-w-0 rounded-control border border-line bg-raised px-3 font-normal';

/** One sponsor on the website (migration 0089): logo (PNG, transparency kept), level, main sponsor year, website, description. */
export async function SponsorForm({ row }: { row?: SponsorRow }) {
  const t = await getTranslations('sponsorsPage');
  return (
    <form action={saveSponsor} encType="multipart/form-data" className="grid gap-4" data-sponsor-form={row?.id ?? 'new'}>
      {row ? <input type="hidden" name="id" value={row.id} /> : null}
      <StaffPhotoPicker current={sponsorLogoUrl(row?.logo_path ?? null)} initials="Logo" crop={false} max={1200} png
        labels={{ choose: t('logoAdd'), change: t('logoChange'), remove: t('logoRemove'), note: t('logoNote') }} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-semibold">{t('name')}<input name="name" required minLength={2} maxLength={120} defaultValue={row?.name} className={field} data-sponsor-name /></label>
        <label className="grid gap-1 text-sm font-semibold">{t('website')}<input name="website_url" type="url" maxLength={300} pattern="https://.+" placeholder="https://" defaultValue={row?.website_url ?? ''} className={field} data-sponsor-url />
          <span className="text-xs font-normal text-muted">{t('websiteHint')}</span></label>
        <label className="grid gap-1 text-sm font-semibold">{t('tier')}
          <select name="tier" defaultValue={row?.tier ?? 'partner'} className={field} data-sponsor-tier>{SPONSOR_TIERS.map((k) => <option key={k} value={k}>{t(`t_${k}`)}</option>)}</select></label>
        <label className="grid gap-1 text-sm font-semibold">{t('mainYear')}<input name="main_year" type="number" min={2000} max={2100} defaultValue={row?.main_year ?? ''} placeholder={String(new Date().getFullYear())} className={field} data-sponsor-year />
          <span className="text-xs font-normal text-muted">{t('mainYearHint')}</span></label>
        <label className="grid gap-1 text-sm font-semibold">{t('description')}<textarea name="description" rows={3} maxLength={600} defaultValue={row?.description ?? ''} className={`${field} py-2`} data-sponsor-description /></label>
        <label className="grid gap-1 text-sm font-semibold">{t('descriptionFi')}<textarea name="description_fi" rows={3} maxLength={600} lang="fi" defaultValue={row?.translations?.fi?.description ?? ''} className={`${field} py-2`} /></label>
        <label className="grid gap-1 text-sm font-semibold">{t('order')}<input name="sort_order" type="number" min={0} max={999} defaultValue={row?.sort_order ?? 100} className={field} />
          <span className="text-xs font-normal text-muted">{t('orderHint')}</span></label>
      </div>
      <label className="inline-flex items-center gap-2 font-semibold"><input type="checkbox" name="active" defaultChecked={row ? row.active : true} className="size-5 accent-accent" data-sponsor-active />{t('isPublic')}</label>
      <button className="min-h-11 justify-self-start rounded-full bg-accent px-6 font-display font-bold text-on-accent hover:brightness-110" data-sponsor-save>{row ? t('save') : t('add')}</button>
    </form>
  );
}
