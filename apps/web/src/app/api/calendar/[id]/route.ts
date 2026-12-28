import { icsOf, type ScheduleRow } from '@/lib/schedule';
import { SITE_URL } from '@/lib/seo';
import { getPublicClient } from '@/lib/supabase';

/** "Add to my calendar" on the calendar page: one public event (view public_schedule) as an .ics file. */
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await params;
  const db = /^[0-9a-f-]{36}$/i.test(id) ? getPublicClient() : null;
  const { data } = db ? await db.from('public_schedule').select('*').eq('id', id).maybeSingle() : { data: null };
  if (!data) return new Response('Not found', { status: 404 });
  return new Response(icsOf(data as ScheduleRow, `${SITE_URL}/calendar`), { headers: {
    'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'attachment; filename="afro-foot-club.ics"', 'Cache-Control': 'no-store',
  } });
}
