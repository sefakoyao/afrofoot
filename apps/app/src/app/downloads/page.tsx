import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { isAdminRole } from '@afrofoot/db';
import { DownloadsPage } from '@/components/training/Downloads';
import { requireArea, requireMember } from '@/lib/auth';
import { trainingTexts } from '@/lib/training-texts';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('train'))('dlTitle') };
}

/**
 * Downloaded trainings (lib/downloads, public/sw.js). This page is saved on the device, so nothing about the signed-in
 * person or the club's members may ever be on it: only the exercises. What was downloaded is read in the browser.
 */
export default async function Page() {
  const area = isAdminRole((await requireMember('/downloads')).role) ? 'admin' : 'coach';
  await requireArea(area);
  const { ui, texts } = await trainingTexts();
  return (
    <main className="mx-auto grid w-full max-w-6xl grid-cols-[minmax(0,1fr)] gap-4 px-4 py-4 md:py-8">
      <header className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- a plain file, so it can be saved for use without internet */}
        <img src="/afc-logo.png" alt="Afro Foot Club" width={40} height={40} className="shrink-0" />
        <h1 className="font-display text-2xl font-extrabold">{ui.dlTitle}</h1>
      </header>
      <DownloadsPage texts={texts} ui={ui} back={`/${area}/training`} />
    </main>
  );
}
