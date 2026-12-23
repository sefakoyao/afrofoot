import { NextResponse } from 'next/server';
import { runPitchScan } from '@/lib/pitches/scan';
import { serviceClient } from '@/lib/supabase/service';

/**
 * Pitch watch (migration 0094): checks the City of Helsinki football calendar for new free times. Called every 30
 * minutes by Supabase (pg_cron, migration 0114, Vault secret "cron_secret") with "Authorization: Bearer <CRON_SECRET>";
 * anything else is refused.
 */
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

async function handle(req: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const db = serviceClient();
  if (!db) return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  const r = await runPitchScan(db);
  return NextResponse.json(r, { status: r.ok || r.skipped || (r.failed > 0 && r.failed < r.pitches && !r.error) ? 200 : 500 });
}
export const GET = handle;
export const POST = handle;
