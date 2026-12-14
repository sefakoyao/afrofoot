import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { EventEdit } from '@/components/staff/EventEdit';
import { requireArea } from '@/lib/auth';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('events'))('editTitle') };
}

/** Admin → Events → ⋯ → Edit: change a club event and its sign-up (components/staff/EventEdit). */
export default async function AdminEventEditPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireArea('admin');
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  return <EventEdit id={id} sp={sp} scope={{ area: 'admin' }} />;
}
