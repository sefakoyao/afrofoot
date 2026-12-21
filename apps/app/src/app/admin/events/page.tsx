import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { EventsView } from '@/components/staff/EventsView';
import { RecentGames } from '@/components/match/RecentGames';
import { requireArea } from '@/lib/auth';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('events'))('adminTitle') };
}

/** Admin → Teams & events → Events: the whole club (components/staff/EventsView), and the recent games for their goals and assists (0109). */
export default async function AdminEventsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireArea('admin');
  return <div className="grid grid-cols-[minmax(0,1fr)] gap-5"><EventsView sp={await searchParams} scope={{ area: 'admin' }} /><RecentGames /></div>;
}
