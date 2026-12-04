import { getTranslations } from 'next-intl/server';
import { saveOwnStaffProfile, saveStaff } from '@/app/actions/staff';
import { StaffPhotoPicker } from './StaffPhotoPicker';

export const STAFF_TYPES = ['head_coach', 'assistant_coach', 'goalkeeper_coach', 'manager', 'physio', 'analyst', 'board', 'other'] as const;
export type StaffRow = {
  id: string; profile_id: string | null; first_name: string; last_name: string; type: string; title: string | null; bio: string | null; photo_path: string | null;
  is_public: boolean; sort_order: number; active: boolean; public_email: string | null; public_phone: string | null; translations: { fi?: { title?: string; bio?: string } } | null;
};
export const staffPhotoUrl = (path: string | null) =>
  path && process.env.NEXT_PUBLIC_SUPABASE_URL ? `${process.env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/+$/, '')}/storage/v1/object/public/public-media/${path}` : null;

const field = 'min-h-11 w-full min-w-0 rounded-control border border-line bg-raised px-3 font-normal';

/**
 * One staff member's page entry. mode "admin": everything (name, role, order, visibility, linked account);
 * mode "self": only the title, description, photo and public contact details.
 */
export async function StaffForm({ mode, row, accounts = [] }: { mode: 'admin' | 'self'; row?: StaffRow; accounts?: { id: string; name: string }[] }) {
  const t = await getTranslations('staffPage');
  const initials = row ? `${row.first_name[0] ?? ''}${row.last_name[0] ?? ''}` : '+';
  return (
    <form action={mode === 'admin' ? saveStaff : saveOwnStaffProfile} encType="multipart/form-data" className="grid gap-4" data-staff-form={row?.id ?? 'new'}>
      {row && mode === 'admin' ? <input type="hidden" name="id" value={row.id} /> : null}
      <StaffPhotoPicker current={staffPhotoUrl(row?.photo_path ?? null)} initials={initials}
        labels={{ choose: t('photoAdd'), change: t('photoChange'), remove: t('photoRemove'), note: t('photoNote') }} />
      {mode === 'admin' ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-semibold">{t('firstName')}<input name="first_name" required maxLength={80} defaultValue={row?.first_name} className={field} /></label>
          <label className="grid gap-1 text-sm font-semibold">{t('lastName')}<input name="last_name" required maxLength={80} defaultValue={row?.last_name} className={field} /></label>
          <label className="grid gap-1 text-sm font-semibold">{t('type')}
            <select name="type" defaultValue={row?.type ?? 'head_coach'} className={field}>{STAFF_TYPES.map((k) => <option key={k} value={k}>{t(`t_${k}`)}</option>)}</select></label>
          <label className="grid gap-1 text-sm font-semibold">{t('order')}<input name="sort_order" type="number" min={0} max={999} defaultValue={row?.sort_order ?? 100} className={field} />
            <span className="text-xs font-normal text-muted">{t('orderHint')}</span></label>
          <label className="grid gap-1 text-sm font-semibold sm:col-span-2">{t('account')}
            <select name="profile_id" defaultValue={row?.profile_id ?? ''} className={field}>
              <option value="">{t('noAccount')}</option>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select><span className="text-xs font-normal text-muted">{t('accountHint')}</span></label>
        </div>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-semibold">{t('title')}<input name="title" maxLength={80} defaultValue={row?.title ?? ''} placeholder={t('titlePh')} className={field} data-staff-title /></label>
        <label className="grid gap-1 text-sm font-semibold">{t('titleFi')}<input name="title_fi" maxLength={80} lang="fi" defaultValue={row?.translations?.fi?.title ?? ''} className={field} /></label>
        <label className="grid gap-1 text-sm font-semibold">{t('bio')}<textarea name="bio" rows={5} maxLength={1500} defaultValue={row?.bio ?? ''} className={`${field} py-2`} data-staff-bio /></label>
        <label className="grid gap-1 text-sm font-semibold">{t('bioFi')}<textarea name="bio_fi" rows={5} maxLength={1500} lang="fi" defaultValue={row?.translations?.fi?.bio ?? ''} className={`${field} py-2`} /></label>
        <label className="grid gap-1 text-sm font-semibold">{t('email')}<input name="public_email" type="email" maxLength={200} defaultValue={row?.public_email ?? ''} className={field} data-staff-email /></label>
        <label className="grid gap-1 text-sm font-semibold">{t('phone')}<input name="public_phone" type="tel" maxLength={24} placeholder="+358 40 123 4567" defaultValue={row?.public_phone ?? ''} className={field} data-staff-phone /></label>
        <p className="text-xs text-muted sm:col-span-2">{t('contactHint')}</p>
      </div>
      {mode === 'admin' ? (
        <label className="inline-flex items-center gap-2 font-semibold"><input type="checkbox" name="is_public" defaultChecked={row ? row.is_public : true} className="size-5 accent-accent" data-staff-public />{t('isPublic')}</label>
      ) : null}
      <button className="min-h-11 justify-self-start rounded-full bg-accent px-6 font-display font-bold text-on-accent hover:brightness-110" data-staff-save>{row ? t('save') : t('add')}</button>
    </form>
  );
}
