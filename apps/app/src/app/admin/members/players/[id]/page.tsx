import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { PassSection } from '@/components/pass/PassSection';
import { ResultBanner } from '@/components/ResultBanner';
import { FaIdForm } from '@/components/pass/FaIdForm';
import { PhotoForm } from '@/components/profile/PhotoForm';
import { requireArea } from '@/lib/auth';
import { loadPass } from '@/lib/pass';
import { getSupabase } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> { return { title: (await getTranslations('pass'))('title') }; }

/**
 * Admin → People → Player records → a player's pass (migration 0100): the card the player sees on their profile, with
 * the player's FA ID to copy. The ID comes from the player's link to the Palloliitto results service (Palloliitto players).
 */
export default async function AdminPlayerPassPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireArea('admin');
  const [{ id }, sp, t, supabase] = await Promise.all([params, searchParams, getTranslations('pass'), getSupabase()]);
  if (!supabase || !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const pass = await loadPass(supabase, id);
  if (!pass) notFound();
  // the current photo for the form (admins read the player-photos folder; a short-lived signed address)
  const photoUrl = pass.photoPath ? (await supabase.storage.from('player-photos').createSignedUrl(pass.photoPath, 3600)).data?.signedUrl ?? null : null;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <Link href="/admin/members/players" className="w-fit text-sm font-semibold text-pitch hover:underline">← {t('backToRecords')}</Link>
      <ResultBanner ns="precs" result={sp.result} />
      <PassSection pass={pass} player={id} admin />
      <section className="grid gap-3 rounded-card border border-line bg-raised p-5" aria-labelledby="ph-h" data-admin-photo>
        <h2 id="ph-h" className="font-display text-lg font-extrabold">{t('photoTitle')}</h2>
        {pass.hasAccount ? (
          <>
            <p className="text-sm text-muted">{t('photoAdminHint')}</p>
            <PhotoForm player={id} name={`${pass.firstName} ${pass.lastName}`} current={photoUrl} />
          </>
        ) : <p className="text-sm text-muted">{t('photoNoAccount')}</p>}
      </section>
      <section className="grid gap-2 rounded-card border border-line bg-raised p-5" aria-labelledby="fa-h">
        <h2 id="fa-h" className="font-display text-lg font-extrabold">{t('faTitle')}</h2>
        <p className="text-sm text-muted">{t('faHint')}</p>
        <FaIdForm id={id} value={pass.faId} back={`/admin/members/players/${id}`} labels={{ label: t('chip'), save: t('faSave'), placeholder: t('faPlaceholder') }} />
      </section>
    </div>
  );
}
