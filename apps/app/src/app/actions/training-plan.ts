'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { isAdminRole } from '@afrofoot/db';
import { requireArea, requireMember } from '@/lib/auth';
import { coachesTeam } from '@/lib/coach';
import { MAX_PARTS, PLAYERS, THEMES, drillById } from '@/lib/drills';
import { getSupabase } from '@/lib/supabase/server';

/**
 * The plan of one training (migration 0137). Writes run as the signed-in person; RLS (training_plans_coach) allows a coach's own teams, and admins.
 * Results: ?result=<key under train.*> on the training's page.
 */
const uuid = z.string().uuid();
const schema = z.object({
  theme: z.enum(THEMES),
  players: z.coerce.number().int().min(PLAYERS.min).max(PLAYERS.max),
  parts: z.array(z.object({ id: z.string().refine((v) => !!drillById(v)), min: z.number().int().min(5).max(90).multipleOf(5), a: z.number().int().min(1).max(11).optional(), b: z.number().int().min(0).max(11).optional() }).strict()).min(1).max(MAX_PARTS),
});

function json(v: unknown): unknown { try { return JSON.parse(String(v)); } catch { return null; } }

/** Coaches plan their own teams' trainings; admins (with the authenticator code) every team's. */
async function mySession(fd: FormData) {
  const admin = isAdminRole((await requireMember()).role);
  const member = await requireArea(admin ? 'admin' : 'coach');
  const ideas = `/${admin ? 'admin' : 'coach'}/training`;
  const id = uuid.safeParse(fd.get('session_id'));
  if (!id.success) redirect(`${ideas}?result=p_invalid`);
  const supabase = await getSupabase();
  if (!supabase) redirect(`${ideas}?result=p_error`);
  const { data: s } = await supabase.from('training_sessions').select('id, team_season_id').eq('id', id.data).maybeSingle();
  if (!s || !(admin || (await coachesTeam(supabase, member.id, s.team_season_id)))) redirect(`${ideas}?result=p_notYours`);
  const page = admin ? `/admin/events/${id.data}` : `/coach/sessions/${id.data}`;
  const done = (result: string) => `${page}?${admin ? 'type=training&' : ''}result=${result}#plan`;
  return { supabase, id: id.data, ideas, page, done };
}

export async function savePlan(fd: FormData): Promise<void> {
  const { supabase, id, ideas, page, done } = await mySession(fd);
  const p = schema.safeParse({ theme: fd.get('theme'), players: fd.get('players'), parts: json(fd.get('parts')) });
  if (!p.success) redirect(`${ideas}?session=${id}&result=p_invalid`);
  const { error } = await supabase.from('training_plans').upsert({ session_id: id, ...p.data, updated_at: new Date().toISOString() }, { onConflict: 'session_id' });
  if (error) {
    console.error('[training plan] not saved', { code: error.code, message: error.message });
    redirect(`${ideas}?session=${id}&result=${error.code === '42501' ? 'p_notYours' : 'p_error'}`);
  }
  revalidatePath(page);
  redirect(done('p_saved'));
}

export async function deletePlan(fd: FormData): Promise<void> {
  const { supabase, id, page, done } = await mySession(fd);
  const { error } = await supabase.from('training_plans').delete().eq('session_id', id);
  if (error) console.error('[training plan] not removed', { code: error.code, message: error.message });
  revalidatePath(page);
  redirect(done(error ? 'p_error' : 'p_removed'));
}
