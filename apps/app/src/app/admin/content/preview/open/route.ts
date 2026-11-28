import { NextResponse, type NextRequest } from 'next/server';
import { requireArea } from '@/lib/auth';
import { webUrl } from '@/lib/env';
import { getSupabase } from '@/lib/supabase/server';

/**
 * Admin → Website → Preview pages (migration 0080): asks the database for a preview pass (admins only, two-step sign-in)
 * and sends the admin to the website, which switches on preview mode and opens the page. ?lang=en|fi|fr|ar.
 */
export async function GET(req: NextRequest) {
  await requireArea('admin');
  const lang = ['fi', 'fr', 'ar'].includes(req.nextUrl.searchParams.get('lang') ?? '') ? req.nextUrl.searchParams.get('lang')! : 'en';
  const back = new URL('/admin/content/preview', req.url);
  const supabase = await getSupabase();
  if (!supabase) { back.searchParams.set('result', 'r_error'); return NextResponse.redirect(back); }
  const { data, error } = await supabase.rpc('create_site_preview');
  if (error || typeof data !== 'string') {
    console.error('[preview] refused', { code: error?.code, message: error?.message });
    back.searchParams.set('result', error?.code === 'PGRST202' || error?.code === '42883' ? 'r_notReady' : 'r_error');
    return NextResponse.redirect(back);
  }
  const to = lang === 'en' ? '/juniors' : `/${lang}/juniors`;
  const res = NextResponse.redirect(`${webUrl()}/api/preview?${new URLSearchParams({ token: data, to })}`);
  res.headers.set('Cache-Control', 'no-store');
  res.headers.set('Referrer-Policy', 'no-referrer');
  return res;
}
