import { NextResponse } from 'next/server';
import { TorneopalClient, syncFromSettings } from '@afrofoot/federation';
import { serviceClient } from '@/lib/supabase/service';

/**
 * League table, results, line-ups and players from Palloliitto without anyone pressing a button. Called by Supabase
 * (pg_cron, app.ping_league_sync, migration 0153, Vault secret "cron_secret") every morning and after the club's games,
 * with "Authorization: Bearer <CRON_SECRET>"; anything else is refused. Every run is recorded in sync_runs.
 */
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

async function handle(req: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const db = serviceClient(), key = process.env.TORNEOPAL_API_KEY?.trim();
  if (!db || !key) return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  const out = await syncFromSettings(db, TorneopalClient.fromEnv({ ...process.env, TORNEOPAL_API_KEY: key }), key);
  if (!out.ok) console.error('[league] automatic update failed:', out.reason, out.error);
  return NextResponse.json(out.ok ? { ok: true } : { ok: false, reason: out.reason }, { status: out.ok ? 200 : 500 });
}
export const GET = handle;
export const POST = handle;
