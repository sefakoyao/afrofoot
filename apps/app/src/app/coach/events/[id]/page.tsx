import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { EventEdit } from '@/components/staff/EventEdit';
import { coachScope } from '@/lib/staff';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('events'))('editTitle') };
}

/** Coach → Events → ⋯ → Edit: a whole-club event (read only) or one of the coach's teams' events (components/staff/EventEdit). */
export default async function CoachEventEditPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [scope, { id }, sp] = await Promise.all([coachScope(), params, searchParams]);
  return <EventEdit id={id} sp={sp} scope={scope} />;
}
