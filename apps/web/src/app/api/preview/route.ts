import { draftMode } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import { getPublicClient } from '@/lib/supabase';

/**
 * Preview of pages that are not public yet (migration 0080). An admin opens this from the app
 * (Admin → Website → Preview pages) with a pass: when the database accepts it, draft mode is switched on for this browser
 * and the page opens. Anything else goes to the home page. Only paths on this site are followed.
 */
const PREVIEW_PATHS = /^\/((fi|fr|ar)\/)?juniors(\/[a-z-]*)?$/;

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token') ?? '';
  const to = req.nextUrl.searchParams.get('to') ?? '/juniors';
  const target = PREVIEW_PATHS.test(to) ? to : '/juniors';
  const db = getPublicClient();
  const ok = /^[0-9a-f]{64}$/.test(token) && !!db && (await db.rpc('site_preview_ok', { p_token: token })).data === true;
  if (!ok) return NextResponse.redirect(new URL('/', req.url));
  (await draftMode()).enable();
  const res = NextResponse.redirect(new URL(target, req.url));
  res.headers.set('Cache-Control', 'no-store');
  res.headers.set('Referrer-Policy', 'no-referrer');
  return res;
}
