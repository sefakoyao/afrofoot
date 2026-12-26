'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireArea } from '@/lib/auth';
import { coachesTeam } from '@/lib/coach';
import { MAX_PARTS, PLAYERS, THEMES, drillById } from '@/lib/drills';
import { getSupabase } from '@/lib/supabase/server';

/**
 * The plan of one training (migration 0137). Writes run as the coach; RLS (training_plans_coach) only allows their own teams.
 * Results: ?result=<key under train.*> on the training's page.
 */
const uuid = z.string().uuid();
const schema = z.object({
  theme: z.enum(THEMES),
  players: z.coerce.number().int().min(PLAYERS.min).max(PLAYERS.max),
  parts: z.array(z.object({ id: z.string().refine((v) => !!drillById(v)), min: z.number().int().min(5).max(90).multipleOf(5) }).strict()).min(1).max(MAX_PARTS),
});

function json(v: unknown): unknown { try { return JSON.parse(String(v)); } catch { return null; } }

async function mySession(fd: FormData) {
  const member = await requireArea('coach');
  const id = uuid.safeParse(fd.get('session_id'));
  if (!id.success) redirect('/coach/training?result=p_invalid');
  const supabase = await getSupabase();
  if (!supabase) redirect('/coach/training?result=p_error');
  const { data: s } = await supabase.from('training_sessions').select('id, team_season_id').eq('id', id.data).maybeSingle();
  if (!s || !(await coachesTeam(supabase, member.id, s.team_season_id))) redirect('/coach/training?result=p_notYours');
  return { supabase, id: id.data };
}

export async function savePlan(fd: FormData): Promise<void> {
  const { supabase, id } = await mySession(fd);
  const p = schema.safeParse({ theme: fd.get('theme'), players: fd.get('players'), parts: json(fd.get('parts')) });
  if (!p.success) redirect(`/coach/training?session=${id}&result=p_invalid`);
  const { error } = await supabase.from('training_plans').upsert({ session_id: id, ...p.data, updated_at: new Date().toISOString() }, { onConflict: 'session_id' });
  if (error) {
    console.error('[training plan] not saved', { code: error.code, message: error.message });
    redirect(`/coach/training?session=${id}&result=${error.code === '42501' ? 'p_notYours' : 'p_error'}`);
  }
  revalidatePath(`/coach/sessions/${id}`);
  redirect(`/coach/sessions/${id}?result=p_saved#plan`);
}

export async function deletePlan(fd: FormData): Promise<void> {
  const { supabase, id } = await mySession(fd);
  const { error } = await supabase.from('training_plans').delete().eq('session_id', id);
  if (error) console.error('[training plan] not removed', { code: error.code, message: error.message });
  revalidatePath(`/coach/sessions/${id}`);
  redirect(`/coach/sessions/${id}?result=${error ? 'p_error' : 'p_removed'}#plan`);
}
