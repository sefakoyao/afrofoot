import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { canManageMember, isPlayerRole, isRole, type Role } from '@afrofoot/db';
import { isLocale, LOCALE_LABELS, LOCALES } from '@afrofoot/i18n';
import { declineMember, updateMember } from '@/app/actions/members';
import { TeamSelect } from '@/components/admin/TeamSelect';
import { requireArea } from '@/lib/auth';
import { dateFormats, isolate } from '@/lib/format';
import type { Purpose } from '@/lib/invites';
import { currentTeams, type Group } from '@/lib/roster';
import { getSupabase } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('acc'))('checkTitle') };
}

interface Tryout { id: string; at: string; status: string; name: string; email: string; phone: string; born: string; position: string; previous_team: string | null; finland: boolean | null; tryout_on: string | null; note: string | null; match: 'invite' | 'email' | 'phone' | 'name' }
interface Check { email_confirmed: boolean; phone_confirmed: boolean; last_sign_in: string | null; providers: string[]; tryouts: Tryout[];
  invite: { purpose: Purpose; at: string; email: string | null; name: string; by: string | null } | null }

/**
 * One account, for the check before approving (0133): how it was made, the invitation behind it, and any tryout request
 * from the same person (by invitation, email, phone number or name). A waiting account is approved or declined here.
 */
export default async function AccountPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireArea('admin');
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound();
  const [t, ta, tr, ts, tq, tp, fmt, db] = await Promise.all([getTranslations('acc'), getTranslations('admin'), getTranslations('role'), getTranslations('status'), getTranslations('req'), getTranslations('position'), dateFormats(), getSupabase()]);
  if (!db) notFound();
  const { data: m } = await db.from('profiles').select('id, email, phone, first_name, last_name, role, status, locale, created_at').eq('id', id).maybeSingle();
  if (!m) notFound();
  const [{ data: raw, error }, { data: player }, teams] = await Promise.all([db.rpc('account_check', { p_profile: id }), db.from('players').select('id').eq('profile_id', id).maybeSingle(), currentTeams(db)]);
  if (error) console.error('[members] account check failed', { code: error.code, message: error.message });
  const c = raw as Check | null;
  const role: Role = isRole(m.role) ? m.role : 'player';
  const name = `${m.first_name} ${m.last_name}`.trim();
  const pending = m.status === 'pending';
  const manageable = canManageMember(actor, { id: m.id, role }) && m.id !== actor.id;
  const helper = c?.invite?.purpose === 'helper' && role === 'player';
  const sure = c?.tryouts.some((x) => x.match !== 'name');
  const verdict = !c ? null : c.invite ? 'invited' : sure ? 'tryout' : c.tryouts.length ? 'nameOnly' : 'nothing';
  const confirmed = !!c && (c.email_confirmed || c.phone_confirmed);
  const day = (d: string) => fmt.date.format(new Date(d.length === 10 ? `${d}T12:00:00Z` : d));
  const Fact = ({ k, children }: { k: string; children: ReactNode }) => (children ? <div><dt className="text-xs text-muted">{k}</dt><dd className="break-words font-semibold">{children}</dd></div> : null);
  const box = 'grid gap-3 rounded-card border border-line bg-raised p-4';

  return (
    <div className="grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-5" data-account={m.status}>
      <header>
        <Link href={pending ? '/admin/members?f=pending' : '/admin/members'} className="text-sm font-semibold text-pitch underline underline-offset-2">{t('back')}</Link>
        <h1 className="mt-2 flex flex-wrap items-center gap-3 font-display text-3xl font-extrabold">{name ? isolate(name) : ta('noName')}
          <span className={`rounded-full px-3 py-1 font-sans text-xs font-bold ${m.status === 'active' ? 'bg-accent/20 text-pitch' : pending ? 'bg-ink-950 text-white' : 'bg-danger/15 text-danger'}`}>{ts(m.status)}</span></h1>
      </header>

      {pending && verdict ? (
        <div role="status" data-verdict={verdict} className={`grid gap-1 rounded-card p-4 ${verdict === 'invited' || verdict === 'tryout' ? 'bg-accent/15' : 'bg-gold text-ink-950'}`}>
          <p className="font-display text-lg font-extrabold">{t(`v_${verdict}`)}</p>
          <p className="text-sm">{t(`v_${verdict}Sub`)}</p>
          {!confirmed ? <p className="text-sm font-semibold" data-not-confirmed>{t('notConfirmed')}</p> : null}
        </div>
      ) : null}

      <section className={box}>
        <h2 className="font-display text-xl font-extrabold">{t('account')}</h2>
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <Fact k={t('email')}>{m.email ? <a href={`mailto:${m.email}`} className="break-all text-pitch underline" dir="ltr">{m.email}</a> : null}</Fact>
          <Fact k={t('phone')}>{m.phone ? <a href={`tel:${m.phone.replace(/\s+/g, '')}`} className="text-pitch underline" dir="ltr">{m.phone}</a> : null}</Fact>
          <Fact k={t('confirmed')}>{c ? (confirmed ? t('yes') : t('no')) : null}</Fact>
          <Fact k={t('made')}>{fmt.dateTime.format(new Date(m.created_at))}</Fact>
          <Fact k={t('madeWith')}>{c?.providers.length ? c.providers.map((x) => (['email', 'phone'].includes(x) ? t(x as 'email') : x === 'google' ? 'Google' : x === 'facebook' ? 'Facebook' : x)).join(', ') : null}</Fact>
          <Fact k={ta('colRole')}>{helper ? t('p_helper') : tr(role)}</Fact>
          <Fact k={t('lastSignIn')}>{c?.last_sign_in && !pending ? fmt.dateTime.format(new Date(c.last_sign_in)) : null}</Fact>
          <Fact k={t('playerRecord')}>{player ? <Link href={`/admin/members/players/${player.id}`} className="text-pitch underline">{t('open')}</Link> : null}</Fact>
        </dl>
      </section>

      {c ? (
        <section className={box} data-check-invite={c.invite ? 'yes' : 'no'}>
          <h2 className="font-display text-xl font-extrabold">{t('invitation')}</h2>
          {c.invite ? (
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <Fact k={t('invitedBy')}>{c.invite.by ? isolate(c.invite.by) : '–'}</Fact>
              <Fact k={t('invitedOn')}>{day(c.invite.at)}</Fact>
              <Fact k={t('invitedAs')}>{t(`p_${c.invite.purpose}`)}</Fact>
              <Fact k={t('invitedName')}>{[c.invite.name, c.invite.email].filter(Boolean).join(' · ')}</Fact>
            </dl>
          ) : <p className="text-sm text-muted">{t('noInvitation')}</p>}
        </section>
      ) : null}

      {c ? (
        <section className={box} data-check-tryouts={c.tryouts.length}>
          <h2 className="font-display text-xl font-extrabold">{t('tryouts')}</h2>
          {c.tryouts.length ? c.tryouts.map((x) => (
            <article key={x.id} className="grid gap-3 rounded-control bg-surface p-3" data-tryout-match={x.match}>
              <p className="flex flex-wrap items-center gap-2 text-sm font-bold"><span className="rounded-full bg-ink-950 px-2.5 py-0.5 text-xs text-white">{tq(`st_${x.status}` as 'st_new')}</span>
                <span className={x.match === 'name' ? 'rounded-full bg-gold px-2.5 py-0.5 text-xs text-ink-950' : 'rounded-full bg-accent/20 px-2.5 py-0.5 text-xs text-pitch'}>{t(`m_${x.match}`)}</span></p>
              <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
                <Fact k={t('name')}>{isolate(x.name)}</Fact>
                <Fact k={t('email')}><span dir="ltr" className="break-all">{x.email}</span></Fact>
                <Fact k={t('phone')}><span dir="ltr">{x.phone}</span></Fact>
                <Fact k={t('born')}>{day(x.born)}</Fact>
                <Fact k={tq('f_position')}>{['goalkeeper', 'defender', 'midfielder', 'forward'].includes(x.position) ? tp(x.position as 'goalkeeper') : x.position}</Fact>
                <Fact k={tq('f_previous')}>{x.previous_team}</Fact>
                <Fact k={tq('f_finland')}>{x.finland === true ? tq('yes') : x.finland === false ? tq('no') : tq('notAsked')}</Fact>
                <Fact k={tq('tryoutOn')}>{x.tryout_on ? day(x.tryout_on) : null}</Fact>
                <Fact k={t('applied')}>{day(x.at)}</Fact>
                <Fact k={tq('note')}>{x.note}</Fact>
              </dl>
              <a href={`/admin/requests?kind=tryout&show=all&open=${x.id}#r-${x.id}`} className="text-sm font-semibold text-pitch underline underline-offset-2">{t('openRequest')}</a>
            </article>
          )) : <p className="text-sm text-muted">{t('noTryouts')}</p>}
        </section>
      ) : <p className="rounded-card bg-gold p-4 font-semibold text-ink-950">{t('checkFailed')}</p>}

      {pending && manageable ? (
        <section className="grid gap-4 sm:grid-cols-2">
          <form action={updateMember} className={`${box} content-start`} data-approve-form>
            <h2 className="font-display text-xl font-extrabold">{ta('approve')}</h2>
            <input type="hidden" name="id" value={m.id} /><input type="hidden" name="back" value="/admin/members?f=pending" /><input type="hidden" name="op" value="approve" />
            {isPlayerRole(role) && !helper && teams.length
              ? <label className="grid gap-1 text-sm font-semibold">{ta('assignGroup')}<TeamSelect teams={teams} groupLabel={(g: Group) => ta(`group_${g}`)} emptyLabel={ta('noGroup')} /></label>
              : <p className="text-sm text-muted">{t('approveHint')}</p>}
            <button className="min-h-11 rounded-full bg-accent px-5 font-display font-bold text-on-accent hover:brightness-110" data-approve>{ta('approveNow')}</button>
          </form>
          <form action={declineMember} className={`${box} content-start`} data-decline-form>
            <h2 className="font-display text-xl font-extrabold">{t('decline')}</h2>
            <input type="hidden" name="id" value={m.id} />
            <p className="text-sm text-muted">{t('declineHint')}</p>
            {m.email ? (
              <>
                <label className="flex items-start gap-3 text-sm font-semibold"><input type="checkbox" name="message" className="mt-0.5 size-5 shrink-0 accent-accent" data-decline-message /><span>{t('declineMessage')}</span></label>
                <label className="grid gap-1 text-sm font-semibold">{t('language')}
                  <select name="locale" defaultValue={isLocale(m.locale) ? m.locale : 'en'} className="min-h-11 rounded-control border border-line bg-raised px-3 font-normal">{LOCALES.map((l) => <option key={l} value={l}>{LOCALE_LABELS[l].native}</option>)}</select></label>
              </>
            ) : null}
            <label className="flex items-start gap-3 text-sm font-semibold"><input type="checkbox" name="sure" required className="mt-0.5 size-5 shrink-0 accent-accent" data-decline-sure /><span>{t('declineSure')}</span></label>
            <button className="min-h-11 rounded-full border-2 border-danger px-5 font-display font-bold text-danger hover:bg-danger/10" data-decline>{t('declineNow')}</button>
          </form>
        </section>
      ) : null}
    </div>
  );
}
