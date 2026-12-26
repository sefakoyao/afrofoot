import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Alert } from '@/components/fields';
import { SocialSignIn } from '@/components/SocialSignIn';
import { EmailSignUpForm, PhoneForm } from '@/components/signup/SignUpForms';
import { getMember, homeFor } from '@/lib/auth';
import { enabledProviders, phoneEnabled } from '@/lib/auth-providers';
import { webUrl } from '@/lib/env';
import { checkInvite, INVITE_ERROR, tryoutUrl } from '@/lib/invites';
import { newChallenge } from '@/lib/robot-check';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('auth'))('signUpTitle') };
}

/**
 * Only with a personal link from an admin (?invite=…, migration 0133); without a good one the page explains how to join.
 * Create an account: email and password, or a phone number (code by text message) once Phone is switched on in Supabase.
 * Google / Facebook below when set up. Every new account waits for approval; the football robot check guards both forms.
 */
export default async function SignUpPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams;
  const member = await getMember();
  if (member?.status === 'active') redirect(homeFor(member.role));
  const t0 = await getTranslations('auth');
  const invite = await checkInvite(q.invite);
  if (invite.state !== 'open') {
    return (
      <div data-signup-invite={invite.state}>
        <h1 className="font-display text-2xl font-extrabold">{t0('inviteOnlyTitle')}</h1>
        {invite.state !== 'unknown' || q.invite ? <div className="mt-4"><Alert tone="error">{t0(q.invite && invite.state === 'unknown' ? 'inviteUnknown' : INVITE_ERROR[invite.state])}</Alert></div> : null}
        <p className="mt-3">{t0('inviteOnlyLead')}</p>
        <div className="mt-5 grid gap-3">
          <a href={tryoutUrl(await getLocale())} className="flex min-h-12 items-center justify-center rounded-full bg-accent px-6 font-display font-bold text-on-accent hover:brightness-110" data-tryout-link>{t0('applyTryout')}</a>
          <Link href="/login" className="flex min-h-12 items-center justify-center rounded-full border-2 border-fg px-6 font-display font-bold hover:bg-fg hover:text-raised" data-signin-link>{t0('haveAccount')} {t0('signIn')}</Link>
        </div>
      </div>
    );
  }
  const token = String(q.invite);
  const person = { first_name: invite.first_name ?? '', last_name: invite.last_name ?? '', email: invite.email ?? '' };
  const [t, phone, providers] = await Promise.all([getTranslations('auth'), phoneEnabled(), enabledProviders()]);
  const withPhone = phone && q.with === 'phone';
  const challenge = newChallenge();
  const privacyHref = `${webUrl()}/privacy`;
  const tab = (active: boolean) => `flex min-h-11 flex-1 items-center justify-center rounded-full px-4 font-bold transition active:scale-[.98] ${active ? 'bg-ink-950 text-white' : 'text-fg hover:bg-accent/10'}`;
  return (
    <>
      <h1 className="font-display text-2xl font-extrabold">{t('signUpTitle')}</h1>
      <p className="mt-1 text-muted">{t('signUpLead')}</p>
      {/* one account per person: a second one (e.g. with the phone after the email) has to be merged by the club */}
      <p className="mb-5 mt-3 rounded-card bg-gold p-3 text-sm font-semibold text-ink-950" data-signup-once>{t('signUpOnce')}</p>
      {!challenge ? <Alert tone="info"><span data-signup-closed>{t('signUpClosed')}</span></Alert> : (
        <>
          {phone ? (
            <nav aria-label={t('signUpWith')} className="mb-5 flex gap-1 rounded-full border border-line bg-surface p-1 text-sm">
              <Link href={`/signup?invite=${token}`} aria-current={!withPhone ? 'page' : undefined} className={tab(!withPhone)} data-tab="email">{t('withEmail')}</Link>
              <Link href={`/signup?invite=${token}&with=phone`} aria-current={withPhone ? 'page' : undefined} className={tab(withPhone)} data-tab="phone">{t('withPhone')}</Link>
            </nav>
          ) : null}
          {withPhone ? <PhoneForm mode="signup" invite={token} person={person} challenge={challenge} privacyHref={privacyHref} /> : <EmailSignUpForm invite={token} person={person} challenge={challenge} privacyHref={privacyHref} />}
          {/* Google and Facebook give no link back: there the invitation is found by its email address */}
          {invite.email && providers.length ? <><SocialSignIn providers={providers} /><p className="mt-2 text-center text-xs text-muted">{t('socialInvite', { email: invite.email })}</p></> : null}
        </>
      )}
      <p className="mt-6 text-center text-sm">{t('haveAccount')} <Link href="/login" className="font-semibold text-pitch underline underline-offset-2" data-signin-link>{t('signIn')}</Link></p>
    </>
  );
}
