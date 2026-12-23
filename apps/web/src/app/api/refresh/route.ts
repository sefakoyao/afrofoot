import { revalidatePath } from 'next/cache';
import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { isAdminRole, isRole } from '@afrofoot/db';

/**
 * Rebuilds the Staff pages at once after a change in the member app (release 0.136.0), instead of handing out the stored
 * copy for up to a minute and one more visit. The app calls it from its server with the signed-in person's access token;
 * the database says who that is. Allowed: active admins, and staff members with their own staff record. It reads
 * nothing back and changes no data: it only makes the next visit build the page again.
 */
export const dynamic = 'force-dynamic';
const reply = (status: number, ok = false) => NextResponse.json({ ok }, { status, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });

export async function POST(req: NextRequest): Promise<Response> {
  const token = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/.exec(req.headers.get('authorization') ?? '')?.[1];
  if (!token || token.length > 8000) return reply(401);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return reply(503);
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: { user } } = await db.auth.getUser(token);
  if (!user) return reply(401);
  const { data: me } = await db.from('profiles').select('role, status').eq('id', user.id).maybeSingle();
  if (!me || me.status !== 'active' || !isRole(me.role)) return reply(403);
  if (!isAdminRole(me.role)) {
    const { data: own } = await db.from('staff_members').select('id').eq('profile_id', user.id).limit(1).maybeSingle();
    if (!own) return reply(403);
  }
  revalidatePath('/[locale]/staff', 'page');
  revalidatePath('/[locale]/staff/[id]', 'page');
  return reply(200, true);
}
