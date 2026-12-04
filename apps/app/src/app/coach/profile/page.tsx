import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ResultBanner } from '@/components/ResultBanner';
import { StaffForm, type StaffRow } from '@/components/staff-page/StaffForm';
import { requireArea } from '@/lib/auth';
import { getSupabase } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> { return { title: (await getTranslations('staffPage'))('selfTitle') }; }

/** Coach → My staff profile: the coach's own entry on the website's Staff page (title, description, photo, public contacts). */
export default async function CoachStaffProfile({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const member = await requireArea('coach');
  const [sp, t, supabase] = await Promise.all([searchParams, getTranslations('staffPage'), getSupabase()]);
  const { data } = supabase
    ? await supabase.from('staff_members').select('id, profile_id, first_name, last_name, type, title, bio, photo_path, is_public, sort_order, active, public_email, public_phone, translations').eq('profile_id', member.id).maybeSingle()
    : { data: null };
  const row = data as StaffRow | null;
  const webUrl = (process.env.NEXT_PUBLIC_WEB_URL || 'https://www.afrofoot.club').replace(/\/+$/, '');
  return (
    <div className="grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-5">
      <header>
        <h1 className="font-display text-2xl font-extrabold">{t('selfTitle')}</h1>
        <p className="mt-1 text-muted">{t('selfLead')} <a href={`${webUrl}/staff`} target="_blank" rel="noopener" className="font-semibold text-pitch underline">{t('viewPage')} ↗</a></p>
      </header>
      <ResultBanner ns="staffPage" result={sp.result} />
      {row ? (
        <section className="rounded-card border border-line bg-raised p-5" data-staff-self>
          <p className="mb-4 font-display text-lg font-extrabold"><bdi>{row.first_name} {row.last_name}</bdi>
            <span className={`ms-2 rounded-full px-2 py-0.5 align-middle text-xs font-bold ${row.is_public && row.active ? 'bg-accent/20 text-pitch' : 'bg-line text-muted'}`}>{row.is_public && row.active ? t('onSite') : t('hidden')}</span></p>
          <StaffForm mode="self" row={row} />
          <p className="mt-4 text-xs text-muted">{t('selfAdminNote')}</p>
        </section>
      ) : <p className="rounded-card border border-line bg-raised p-5" data-staff-none>{t('s_noStaff')}</p>}
    </div>
  );
}
