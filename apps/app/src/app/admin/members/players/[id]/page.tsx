import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { PassSection } from '@/components/pass/PassSection';
import { requireArea } from '@/lib/auth';
import { loadPass } from '@/lib/pass';
import { getSupabase } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> { return { title: (await getTranslations('pass'))('title') }; }

/**
 * Admin → People → Player records → a player's pass (migration 0100): the card the player sees on their profile, with
 * the TASO player ID to copy. The ID comes from the player's link to the Palloliitto results service (Palloliitto players).
 */
export default async function AdminPlayerPassPage({ params }: { params: Promise<{ id: string }> }) {
  await requireArea('admin');
  const [{ id }, t, supabase] = await Promise.all([params, getTranslations('pass'), getSupabase()]);
  if (!supabase || !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const pass = await loadPass(supabase, id);
  if (!pass) notFound();
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <Link href="/admin/members/players" className="w-fit text-sm font-semibold text-pitch hover:underline">← {t('backToRecords')}</Link>
      <PassSection pass={pass} player={id} admin />
      {!pass.tasoId ? <p className="text-sm text-muted">{t('linkHint')} <Link href="/admin/palloliitto" className="font-semibold text-pitch underline">{t('linkHere')}</Link></p> : null}
    </div>
  );
}
