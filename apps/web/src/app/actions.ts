'use server';

import type { ZodTypeAny, z } from 'zod';
import type { FormState } from '@/lib/formState';
import { getPublicClient } from '@/lib/supabase';
import { planId } from '@/lib/plans';
import { verify } from '@/lib/robot';
import { contactSchema, enrolmentSchema, eventSignupSchema, invoiceSchema, juniorInterestSchema, tryoutSchema } from '@/lib/schemas';


const text = (fd: FormData) => Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === 'string')) as Record<string, string>;
const bad = (error: string): FormState => ({ status: 'error', error });

/** Run the schema; return the first i18n error key or the parsed data. A filled honeypot field is treated as success without saving. */
function parse<S extends ZodTypeAny>(schema: S, raw: Record<string, string>): { data: z.infer<S> } | { state: FormState } {
  if (raw.website) return { state: { status: 'ok' } };
  const r = schema.safeParse(raw);
  if (!r.success) return { state: bad(r.error.issues[0]?.message ?? 'tr_e_req') };
  return { data: r.data };
}

/** Insert one row. A duplicate open request (unique index, code 23505) reports success so nobody can probe who has applied. */
async function insert(table: string, row: Record<string, unknown>, failKey: string): Promise<FormState> {
  const db = getPublicClient();
  if (!db) return bad(failKey);
  const { error } = await db.from(table).insert(row); // no .select(): the public role may insert but never read
  if (error && error.code !== '23505') return bad(failKey);
  return { status: 'ok' };
}

/**
 * Robot check of the contact and sponsor forms (lib/robot.ts). Returns an error key, or the challenge's nonce, which is
 * stored with the message: contact_messages.robot_nonce is unique (migration 0058), so one solved check sends one
 * message; a replay is answered like a success and dropped.
 */
function robot(fd: FormData): { error: string } | { nonce: string } {
  const { result, nonce } = verify(fd);
  if (result === 'ok' && nonce) return { nonce };
  if (result === 'tooFast') return { error: 'rc_fast' };
  if (result === 'expired') return { error: 'rc_expired' };
  return { error: fd.get('robot_answer') ? 'rc_wrong' : 'rc_missing' };
}

export async function submitContact(_: FormState, fd: FormData): Promise<FormState> {
  const p = parse(contactSchema, text(fd));
  if ('state' in p) return p.state;
  const r = robot(fd);
  if ('error' in r) return bad(r.error);
  return insert('contact_messages', { ...p.data, robot_nonce: r.nonce }, 'ct_err');
}

export async function submitTryout(_: FormState, fd: FormData): Promise<FormState> {
  const p = parse(tryoutSchema, text(fd));
  if ('state' in p) return p.state;
  const { dob, consent: _c, lives_in_finland: _f, ...d } = p.data;
  const row = { ...d, date_of_birth: dob, lives_in_finland: true };
  // before migration 0082 the column is missing: the answer was still checked above
  const db = getPublicClient();
  if (db) {
    const { error } = await db.from('tryout_requests').insert(row);
    if (!error || error.code === '23505') return { status: 'ok' };
    // the tryout date closed or filled up meanwhile (check_tryout_event, 0099)
    if (error.code === '23514' && d.event_id) return bad('tr_e_date');
    if (error.code !== 'PGRST204' && error.code !== '42703') return bad('ct_err');
  }
  const { event_id: _e, ...older } = d;   // before migration 0099 there are no tryout dates
  return insert('tryout_requests', { ...older, date_of_birth: dob }, 'ct_err');
}

export async function submitEnrolment(_: FormState, fd: FormData): Promise<FormState> {
  const p = parse(enrolmentSchema, text(fd));
  if ('state' in p) return p.state;
  const { dob, plan, terms: _t, privacy: _p, photo_consent, public_listing, ...d } = p.data;
  return insert('player_enrolments', {
    ...d, date_of_birth: dob, plan_id: await planId(plan),
    terms_accepted: true, privacy_accepted: true, photo_consent: photo_consent === 'on', public_listing: public_listing === 'on',
  }, 'ct_err');
}

export async function submitInvoice(_: FormState, fd: FormData): Promise<FormState> {
  const p = parse(invoiceSchema, text(fd));
  if ('state' in p) return p.state;
  const { plan, consent: _c, ...d } = p.data;
  const id = await planId(plan);
  if (!id) return bad('inv_err');
  return insert('invoice_requests', { ...d, plan_id: id, consent: true }, 'inv_err');
}

/**
 * A parent registers interest in the junior group (Juniors page → Register your interest, migration 0107), with the robot
 * check of the contact form. The same child again (unique index) answers like a success.
 */
export async function submitJuniorInterest(_: FormState, fd: FormData): Promise<FormState> {
  const p = parse(juniorInterestSchema, text(fd));
  if ('state' in p) return p.state;
  const r = robot(fd);
  if ('error' in r) return bad(r.error);
  const { privacy: _p, wants_trial, can_help, ...d } = p.data;
  return insert('junior_interest', { ...d, wants_trial: wants_trial === 'on', can_help: can_help === 'on', privacy_accepted: true, robot_nonce: r.nonce }, 'ji_err');
}

/** Sponsor enquiries are stored as contact messages with topic "partnership" and the company name. */
export async function submitSponsor(_: FormState, fd: FormData): Promise<FormState> {
  const raw = text(fd);
  const p = parse(contactSchema, { ...raw, topic: 'partnership', message: `${raw.package ? `[${raw.package}] ` : ''}${raw.message ?? ''}` });
  if ('state' in p) return p.state;
  const r = robot(fd);
  if ('error' in r) return bad(r.error);
  return insert('contact_messages', { ...p.data, robot_nonce: r.nonce }, 'sp_err');
}

/**
 * A visitor signs up for a public club event (Calendar → the event → Sign up). public.sign_up_for_event (migration 0099)
 * checks that sign-up is open and a place is left, stores the sign-up and emails a confirmation; signing up again with the
 * same email answers like a success. With the robot check of the contact form.
 */
export async function submitEventSignup(_: FormState, fd: FormData): Promise<FormState> {
  const p = parse(eventSignupSchema, text(fd));
  if ('state' in p) return p.state;
  const r = robot(fd);
  if ('error' in r) return bad(r.error);
  const db = getPublicClient();
  if (!db) return bad('es_err');
  const d = p.data;
  const { data, error } = await db.rpc('sign_up_for_event', { p_event: d.event_id, p_first: d.first_name, p_last: d.last_name, p_email: d.email, p_phone: d.phone ?? null, p_note: d.note ?? null, p_locale: d.locale });
  if (error) return bad(error.code === '22023' ? 'tr_e_req' : 'es_err');
  return data === 'ok' ? { status: 'ok' } : bad(data === 'full' ? 'es_full' : 'es_closed');
}
