import { getPublicClient } from '@/lib/supabase';
import { staffPhoto } from '@/lib/staff';

/** The awards on the Team page (view public_awards, migration 0088): what an admin marked as shown, newest year first. */
export type Award = {
  id: string; kind: string; title: string; awarded_by: string | null; recipient: string | null; description: string | null; year: number;
  photo_path: string | null; photo_credit: string | null; featured: boolean; sort_order: number;
  translations: Record<string, { title?: string; description?: string }> | null;
};
export const awardText = (a: Award, locale: string, k: 'title' | 'description') => a.translations?.[locale]?.[k] || a[k];
export const awardPhoto = staffPhoto;

/** Empty when the view is missing (database before 0088) or unreachable, so the section is simply not shown. */
export async function getAwards(): Promise<Award[]> {
  const db = getPublicClient();
  if (!db) return [];
  const { data, error } = await db.from('public_awards')
    .select('id, kind, title, awarded_by, recipient, description, year, photo_path, photo_credit, featured, sort_order, translations')
    .order('year', { ascending: false }).order('sort_order').order('title');
  return error ? [] : ((data ?? []) as Award[]);
}
