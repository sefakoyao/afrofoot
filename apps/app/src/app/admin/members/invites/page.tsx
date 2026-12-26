import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { isLocale, LOCALE_LABELS, LOCALES } from '@afrofoot/i18n';
import { cancelInvite, createInvite, emailInvite, renewInvite } from '@/app/actions/invites';
import { CopyButton } from '@/components/CopyButton';
import { ResultBanner } from '@/components/ResultBanner';
import { requireArea } from '@/lib/auth';
import { dateFormats, isolate } from '@/lib/format';
import { inviteText, PURPOSES, type Purpose, signupLink } from '@/lib/invites';
import { getSupabase } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('acc'))('invTitle') };
}

const input = 'min-h-11 w-full min-w-0 rounded-control border border-line bg-raised px-3 font-normal';
const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '');
type Row = { id: string; token: string; purpose: Purpose; first_name: string; last_name: string; email: string | null; locale: string; created_at: string; expires_at: string; sent_at: string | null;
  used_at: string | null; used_by: string | null; by: { first_name: string; last_name: string } | null };

/** Admin → People → Invitations (0133): make a personal sign-up link, send it, and see which ones were used. */
export default async function InvitesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireArea('admin');
  const sp = await searchParams;
  const [t, fmt, db] = await Promise.all([getTranslations('acc'), dateFormats(), getSupabase()]);
  const { data } = db ? await db.from('signup_invites')
    .select('id, token, purpose, first_name, last_name, email, locale, created_at, expires_at, sent_at, used_at, used_by, by:profiles!signup_invites_created_by_fkey(first_name, last_name)')
    .order('created_at', { ascending: false }).limit(200) : { data: [] };
  const rows = (data ?? []) as unknown as Row[];
  const now = Date.now();
  const open = rows.filter((r) => !r.used_at), used = rows.filter((r) => r.used_at);
  const texts = new Map(await Promise.all(open.map(async (r) => [r.id, await inviteText(r.locale, r.first_name, r.token, r.expires_at)] as const)));
  // from Requests → Enrolments: the person's details filled in
  const from = /^[0-9a-f-]{36}$/.test(one(sp.enrolment)) ? one(sp.enrolment) : '';
  const { data: pre } = from && db ? await db.from('player_enrolments').select('first_name, last_name, email, locale').eq('id', from).maybeSingle() : { data: null };
  const nameOf = (r: Row) => `${r.first_name} ${r.last_name}`.trim();

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <header>
        <h1 className="font-display text-3xl font-extrabold">{t('invTitle')}</h1>
        <p className="mt-1 max-w-3xl text-muted">{t('invLead')}</p>
      </header>
      <ResultBanner ns="acc" result={sp.result} />

      <form action={createInvite} className="grid gap-4 rounded-card border border-line bg-raised p-4 sm:grid-cols-2" data-invite-form>
        <h2 className="font-display text-xl font-extrabold sm:col-span-2">{t('newTitle')}</h2>
        <label className="grid gap-1 text-sm font-semibold">{t('firstName')}<input name="first_name" required maxLength={80} defaultValue={pre?.first_name ?? ''} className={input} /></label>
        <label className="grid gap-1 text-sm font-semibold">{t('lastName')}<input name="last_name" maxLength={80} defaultValue={pre?.last_name ?? ''} className={input} /></label>
        <label className="grid gap-1 text-sm font-semibold">{t('email')}<input name="email" type="email" maxLength={200} defaultValue={pre?.email ?? ''} className={input} dir="ltr" />
          <span className="text-xs font-normal text-muted">{t('emailHint')}</span></label>
        <label className="grid content-start gap-1 text-sm font-semibold">{t('language')}
          <select name="locale" defaultValue={pre?.locale && isLocale(pre.locale) ? pre.locale : 'en'} className={input}>{LOCALES.map((l) => <option key={l} value={l}>{LOCALE_LABELS[l].native}</option>)}</select></label>
        <fieldset className="grid gap-2 sm:col-span-2">
          <legend className="mb-1 text-sm font-semibold">{t('purpose')}</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {PURPOSES.map((p) => (
              <label key={p} className="flex cursor-pointer gap-3 rounded-control border-2 border-line p-3 has-[:checked]:border-accent has-[:checked]:bg-accent/10">
                <input type="radio" name="purpose" value={p} defaultChecked={p === 'player'} className="mt-0.5 size-5 shrink-0 accent-accent" />
                <span className="grid text-sm"><b>{t(`p_${p}`)}</b><span className="text-muted">{t(`p_${p}Hint`)}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        <button className="min-h-11 justify-self-start rounded-full bg-accent px-6 font-display font-bold text-on-accent hover:brightness-110" data-invite-create>{t('create')}</button>
      </form>

      <section className="grid gap-3" aria-labelledby="open-h">
        <h2 id="open-h" className="font-display text-xl font-extrabold">{t('openTitle', { count: open.length })}</h2>
        {open.length ? <ul className="grid gap-3">{open.map((r) => {
          const expired = new Date(r.expires_at).getTime() <= now;
          return (
            <li key={r.id} id={`i-${r.id}`} data-invite={expired ? 'expired' : 'open'} className={`grid scroll-mt-4 gap-3 rounded-card border bg-raised p-4 ${one(sp.open) === r.id ? 'border-2 border-accent' : 'border-line'}`}>
              <div>
                <p className="flex flex-wrap items-center gap-2 font-bold">{isolate(nameOf(r))}<span className="rounded-full bg-line px-2.5 py-0.5 text-xs">{t(`p_${r.purpose}`)}</span>
                  {expired ? <span className="rounded-full bg-danger/15 px-2.5 py-0.5 text-xs text-danger">{t('expired')}</span> : null}
                  {r.sent_at ? <span className="rounded-full bg-accent/20 px-2.5 py-0.5 text-xs text-pitch">{t('emailedOn', { date: fmt.date.format(new Date(r.sent_at)) })}</span> : null}</p>
                {r.email ? <p className="break-all text-sm text-muted" dir="ltr" style={{ textAlign: 'start' }}><bdi>{r.email}</bdi></p> : null}
                <p className="text-sm text-muted">{expired ? '' : `${t('until', { date: fmt.date.format(new Date(r.expires_at)) })} · `}{t('madeBy', { name: r.by ? isolate(nameOf(r.by as Row)) : '–' })}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {expired ? null : <>
                  <CopyButton value={signupLink(r.token)} label={t('copyLink')} wide />
                  <a href={`https://wa.me/?text=${encodeURIComponent(texts.get(r.id)!.body)}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-full bg-[#25D366] px-4 text-sm font-bold text-black hover:brightness-105" data-invite-whatsapp>WhatsApp</a>
                  {r.email ? <form action={emailInvite}><input type="hidden" name="id" value={r.id} /><button className="min-h-11 rounded-full bg-ink-950 px-4 text-sm font-bold text-white hover:brightness-125" data-invite-email>{r.sent_at ? t('emailAgain') : t('sendEmail')}</button></form> : null}
                </>}
                {expired ? <form action={renewInvite}><input type="hidden" name="id" value={r.id} /><button className="min-h-11 rounded-full border border-fg px-4 text-sm font-bold" data-invite-renew>{t('renew')}</button></form> : null}
                <form action={cancelInvite}><input type="hidden" name="id" value={r.id} /><button className="min-h-11 rounded-full px-3 text-sm font-semibold text-danger underline underline-offset-2" data-invite-cancel>{t('cancel')}</button></form>
              </div>
            </li>
          );
        })}</ul> : <p className="rounded-card border border-line bg-raised p-4 text-muted">{t('openNone')}</p>}
      </section>

      {used.length ? (
        <section className="grid gap-3" aria-labelledby="used-h">
          <h2 id="used-h" className="font-display text-xl font-extrabold">{t('usedTitle', { count: used.length })}</h2>
          <ul className="divide-y divide-line rounded-card border border-line bg-raised">{used.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3 text-sm" data-invite="used">
              <b>{isolate(nameOf(r))}</b><span className="rounded-full bg-line px-2.5 py-0.5 text-xs font-bold">{t(`p_${r.purpose}`)}</span>
              <span className="text-muted">{t('usedOn', { date: fmt.date.format(new Date(r.used_at!)) })}</span>
              {r.used_by ? <a href={`/admin/members/${r.used_by}`} className="ms-auto font-semibold text-pitch underline underline-offset-2">{t('seeAccount')}</a> : <span className="ms-auto text-muted">{t('accountGone')}</span>}
            </li>
          ))}</ul>
        </section>
      ) : null}
    </div>
  );
}
