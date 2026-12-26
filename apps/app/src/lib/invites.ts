import 'server-only';
import { DEFAULT_LOCALE, isLocale, LOCALE_LABELS } from '@afrofoot/i18n';
import { messageTexts } from '@/lib/applicants';
import { webUrl } from '@/lib/env';
import { appUrl } from '@/lib/social/publish';
import { getSupabase } from '@/lib/supabase/server';

/**
 * Accounts by invitation only (migration 0133). An admin makes a personal link (Admin → People → Invitations, or the
 * Welcome reply to a tryout applicant); the database refuses every new account without one.
 */
export const PURPOSES = ['player', 'coach', 'helper'] as const;
export type Purpose = (typeof PURPOSES)[number];
export const TOKEN = /^[0-9a-f]{64}$/;
export const signupLink = (token: string) => `${appUrl()}/signup?invite=${token}`;
/** The tryout form on the website, in the visitor's language (English has no prefix). */
export const tryoutUrl = (locale: string) => `${webUrl()}${locale === DEFAULT_LOCALE || !isLocale(locale) ? '' : `/${locale}`}/join#tryout`;

export type InviteState = 'open' | 'used' | 'expired' | 'unknown' | 'error';
export interface InviteView { state: InviteState; first_name?: string; last_name?: string; email?: string | null }

/** Is this sign-up link good? Says nothing about the person unless it is. */
export async function checkInvite(token: unknown): Promise<InviteView> {
  if (typeof token !== 'string' || !TOKEN.test(token)) return { state: 'unknown' };
  const db = await getSupabase();
  if (!db) return { state: 'error' };
  const { data, error } = await db.rpc('signup_invite', { p_token: token });
  if (error || !data) { console.error('[invites] link not checked', { code: error?.code }); return { state: 'error' }; }
  return data as InviteView;
}
export const INVITE_ERROR: Record<Exclude<InviteState, 'open'>, string> = { used: 'inviteUsed', expired: 'inviteExpired', unknown: 'inviteNeeded', error: 'signUpUnavailable' };

/** The ready message with the link, in the invited person's language. */
export async function inviteText(locale: string, firstName: string, token: string, expiresAt: string): Promise<{ subject: string; body: string }> {
  const m = await messageTexts(locale);
  const l = isLocale(locale) ? locale : DEFAULT_LOCALE;
  const date = new Intl.DateTimeFormat(LOCALE_LABELS[l].intl, { day: 'numeric', month: 'long', timeZone: 'Europe/Helsinki' }).format(new Date(expiresAt));
  const body = m('signup_b').replace(/ ?\{name\}/, firstName ? ` ${firstName}` : '').replace('{app}', signupLink(token)).replace('{date}', date);
  return { subject: m('signup_s'), body };
}
