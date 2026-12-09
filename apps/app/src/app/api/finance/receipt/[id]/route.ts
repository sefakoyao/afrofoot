import type { NextRequest } from 'next/server';
import { getMember, isVerifiedAdmin } from '@/lib/auth';
import { getSupabase } from '@/lib/supabase/server';

/**
 * Opens the receipt of one expense (migration 0092) from the private bucket, for admins only: the row and the file are both
 * read with the admin's own session, so RLS (expenses admin_all, "private-docs admin only") decides. ?download=1 saves it.
 */
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const member = await getMember();
  if (!member || member.status !== 'active' || !isVerifiedAdmin(member)) return new Response('Not allowed', { status: 403 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response('Not found', { status: 404 });
  const supabase = await getSupabase();
  if (!supabase) return new Response('Not available', { status: 503 });
  const { data: row } = await supabase.from('expenses').select('receipt_path, receipt_name, receipt_type').eq('id', id).maybeSingle();
  const r = row as { receipt_path: string | null; receipt_name: string | null; receipt_type: string | null } | null;
  if (!r?.receipt_path || !/^receipts\/[0-9a-f-]{36}\.(pdf|jpg|png|webp)$/.test(r.receipt_path)) return new Response('Not found', { status: 404 });
  const { data: file, error } = await supabase.storage.from('private-docs').download(r.receipt_path);
  if (error || !file) return new Response('Not found', { status: 404 });
  const type = r.receipt_type ?? 'application/octet-stream';
  const ext = r.receipt_path.split('.').pop();
  const base = (r.receipt_name ?? 'receipt').replace(/\.[a-z0-9]+$/i, '').replace(/[^\w .()-]/g, '_').slice(0, 100) || 'receipt';
  return new Response(await file.arrayBuffer(), {
    headers: {
      'Content-Type': type,
      'Content-Disposition': `${req.nextUrl.searchParams.get('download') === '1' ? 'attachment' : 'inline'}; filename="${base}.${ext}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
