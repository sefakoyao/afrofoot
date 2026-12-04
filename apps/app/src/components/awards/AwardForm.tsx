import { getTranslations } from 'next-intl/server';
import { saveAward } from '@/app/actions/awards';
import { StaffPhotoPicker } from '@/components/staff-page/StaffPhotoPicker';
import { staffPhotoUrl } from '@/components/staff-page/StaffForm';

export const AWARD_KINDS = ['club', 'player', 'team'] as const;
export type AwardRow = {
  id: string; kind: string; title: string; awarded_by: string | null; recipient: string | null; description: string | null; year: number;
  photo_path: string | null; photo_credit: string | null; featured: boolean; is_public: boolean; sort_order: number;
  translations: { fi?: { title?: string; description?: string } } | null;
};
export const awardPhotoUrl = staffPhotoUrl;

const field = 'min-h-11 w-full min-w-0 rounded-control border border-line bg-raised px-3 font-normal';

/** One award on the website's Team page (migration 0088): photo (kept whole, not cropped), names, year, credit, visibility. */
export async function AwardForm({ row }: { row?: AwardRow }) {
  const t = await getTranslations('awardsPage');
  const year = new Date().getFullYear();
  return (
    <form action={saveAward} encType="multipart/form-data" className="grid gap-4" data-award-form={row?.id ?? 'new'}>
      {row ? <input type="hidden" name="id" value={row.id} /> : null}
      <StaffPhotoPicker current={awardPhotoUrl(row?.photo_path ?? null)} initials="🏆" crop={false} max={1600}
        labels={{ choose: t('photoAdd'), change: t('photoChange'), remove: t('photoRemove'), note: t('photoNote') }} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-semibold">{t('title')}<input name="title" required minLength={2} maxLength={120} defaultValue={row?.title} placeholder={t('titlePh')} className={field} data-award-title /></label>
        <label className="grid gap-1 text-sm font-semibold">{t('titleFi')}<input name="title_fi" maxLength={120} lang="fi" defaultValue={row?.translations?.fi?.title ?? ''} className={field} /></label>
        <label className="grid gap-1 text-sm font-semibold">{t('kind')}
          <select name="kind" defaultValue={row?.kind ?? 'player'} className={field} data-award-kind>{AWARD_KINDS.map((k) => <option key={k} value={k}>{t(`k_${k}`)}</option>)}</select></label>
        <label className="grid gap-1 text-sm font-semibold">{t('year')}<input name="year" type="number" required min={1990} max={2100} defaultValue={row?.year ?? year} className={field} data-award-year /></label>
        <label className="grid gap-1 text-sm font-semibold">{t('recipient')}<input name="recipient" maxLength={120} defaultValue={row?.recipient ?? ''} className={field} data-award-recipient />
          <span className="text-xs font-normal text-muted">{t('recipientHint')}</span></label>
        <label className="grid gap-1 text-sm font-semibold">{t('awardedBy')}<input name="awarded_by" maxLength={120} defaultValue={row?.awarded_by ?? ''} placeholder={t('awardedByPh')} className={field} data-award-by /></label>
        <label className="grid gap-1 text-sm font-semibold">{t('description')}<textarea name="description" rows={3} maxLength={600} defaultValue={row?.description ?? ''} className={`${field} py-2`} /></label>
        <label className="grid gap-1 text-sm font-semibold">{t('descriptionFi')}<textarea name="description_fi" rows={3} maxLength={600} lang="fi" defaultValue={row?.translations?.fi?.description ?? ''} className={`${field} py-2`} /></label>
        <label className="grid gap-1 text-sm font-semibold">{t('credit')}<input name="photo_credit" maxLength={80} defaultValue={row?.photo_credit ?? ''} placeholder={t('creditPh')} className={field} data-award-credit /></label>
        <label className="grid gap-1 text-sm font-semibold">{t('order')}<input name="sort_order" type="number" min={0} max={999} defaultValue={row?.sort_order ?? 100} className={field} />
          <span className="text-xs font-normal text-muted">{t('orderHint')}</span></label>
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <label className="inline-flex items-center gap-2 font-semibold"><input type="checkbox" name="featured" defaultChecked={row?.featured ?? false} className="size-5 accent-accent" data-award-featured />{t('featured')}</label>
        <label className="inline-flex items-center gap-2 font-semibold"><input type="checkbox" name="is_public" defaultChecked={row ? row.is_public : true} className="size-5 accent-accent" data-award-public />{t('isPublic')}</label>
      </div>
      <p className="text-xs text-muted">{t('featuredHint')}</p>
      <button className="min-h-11 justify-self-start rounded-full bg-accent px-6 font-display font-bold text-on-accent hover:brightness-110" data-award-save>{row ? t('save') : t('add')}</button>
    </form>
  );
}
