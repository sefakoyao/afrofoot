import { getPublicClient } from '@/lib/supabase';

/** The website's staff (view public_staff, migrations 0009/0010/0087): people an admin marked as shown, still active. */
export type StaffMember = {
  id: string; display_name: string; type: string; title: string | null; bio: string | null; photo_path: string | null; sort_order: number;
  translations: Record<string, { title?: string; bio?: string }> | null; public_email: string | null; public_phone: string | null;
};
export const STAFF_GROUPS = [['board', 'sf_board'], ['coaches', 'sf_coaches'], ['team', 'sf_team']] as const;
export const staffGroup = (type: string) => (type === 'board' ? 'board' : type.endsWith('coach') ? 'coaches' : 'team');
export const staffText = (r: StaffMember, locale: string, k: 'title' | 'bio') => r.translations?.[locale]?.[k] || r[k];
export const staffInitials = (name: string) => name.split(/\s+/).map((x) => x[0]).slice(0, 2).join('');
export function staffPhoto(path: string | null): string | null {
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').replace(/\/+$/, '');
  return path && base ? `${base}/storage/v1/object/public/public-media/${path}` : null;
}

const COLS = 'id, display_name, type, title, bio, photo_path, sort_order, translations';
async function query(id?: string): Promise<StaffMember[]> {
  const db = getPublicClient();
  if (!db) return [];
  const run = (cols: string) => {
    const q = db.from('public_staff').select(cols).order('sort_order').order('display_name');
    return id ? q.eq('id', id) : q;
  };
  const { data, error } = await run(`${COLS}, public_email, public_phone`);
  if (!error) return (data ?? []) as unknown as StaffMember[];
  // before 0087 the view has no contact columns: show the page without them
  const old = await run(COLS);
  return ((old.data ?? []) as unknown as StaffMember[]).map((r) => ({ ...r, public_email: null, public_phone: null }));
}
export const getStaff = () => query();
export async function getStaffMember(id: string): Promise<StaffMember | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  return (await query(id))[0] ?? null;
}
