import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { getTranslations } from 'next-intl/server';
import { updateRequest } from '@/app/actions/requests';
import { ApplicantReply } from '@/components/admin/ApplicantReply';
import { ResultBanner } from '@/components/ResultBanner';
import { applicantHistory, replyTexts } from '@/lib/applicants';
import { LOCALE_LABELS, isLocale } from '@afrofoot/i18n';
import { signupLink } from '@/lib/invites';
import { requireArea } from '@/lib/auth';
import { dateFormats, isolate } from '@/lib/format';
import { KINDS, STATUSES, loadRequests, type Kind, type Request } from '@/lib/requests';
import { getSupabase } from '@/lib/supabase/server';
import { helsinkiParts } from '@/lib/time';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('req'))('title') };
}

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '');
const input = 'min-h-10 w-full rounded-control border border-line bg-raised px-3';
const BADGE: Record<string, string> = {
  new: 'bg-accent text-on-accent', in_review: 'bg-ink-950 text-white', invoiced: 'bg-ink-950 text-white',
  accepted: 'bg-accent/20 text-pitch', paid: 'bg-accent/20 text-pitch', declined: 'bg-danger/15 text-danger', cancelled: 'bg-danger/15 text-danger', archived: 'bg-line text-muted',
};

/**
 * Admin → Requests: tryout requests, team enrolments, invoice requests and messages from the website, newest first.
 * Open requests by default; each one opens to its details, a status, and the admin's note (tryout date, invoice number).
 */
export default async function RequestsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireArea('admin');
  const sp = await searchParams;
  const [t, tp, fmt, supabase] = await Promise.all([getTranslations('req'), getTranslations('position'), dateFormats(), getSupabase()]);
  const kind = KINDS.find((k) => k === one(sp.kind));
  const all = one(sp.show) === 'all';
  const openId = one(sp.open);
  const rows = supabase ? await loadRequests(supabase, kind ? [kind] : KINDS, !all) : [];
  // try-out applicants (0082): the history of emails and WhatsApp chats, and the ready texts in each applicant's language
  const tryouts = rows.filter((r) => r.kind === 'tryout');
  const history = supabase ? await applicantHistory(supabase, tryouts.map((r) => r.id)) : null;
  // the applicants' open personal sign-up links (0133)
  const { data: open } = supabase && tryouts.length ? await supabase.from('signup_invites').select('request_id, token').in('request_id', tryouts.map((r) => r.id)).is('used_at', null).gt('expires_at', new Date().toISOString()) : { data: [] };
  const links = new Map((open ?? []).map((i) => [i.request_id as string, signupLink(i.token as string)]));
  const langs = [...new Set(tryouts.map((r) => (r.locale && isLocale(r.locale) ? r.locale : 'en')))];
  const texts = Object.fromEntries(await Promise.all(langs.map(async (l) => [l, await replyTexts(l)] as const)));
  const replyLabels = Object.fromEntries((['title', 'lead', 'template', 'date', 'time', 'place', 'subject', 'body', 'email', 'whatsapp', 'whatsappHint', 'noPhone', 'lang', 'invite', 'waitlist', 'decline', 'welcome', 'custom', 'acceptInvite', 'declineSend', 'acceptHint', 'declineHint', 'whatsappGuardian', 'makeLink', 'makingLink', 'linkHint', 'linkReady', 'linkFailed', 'linkHasAccount'] as const).map((k) => [k, t(`a_${k}` as 'a_title')])) as Parameters<typeof ApplicantReply>[0]['labels'];
  const counts = Object.fromEntries(KINDS.map((k) => [k, rows.filter((r) => r.kind === k && r.status === 'new').length])) as Record<Kind, number>;
  const href = (k?: Kind, show = all) => `/admin/requests?${new URLSearchParams({ ...(k ? { kind: k } : {}), ...(show ? { show: 'all' } : {}) })}`;
  const back = href(kind, all);
  const pos = (p?: string | null) => (p && ['goalkeeper', 'defender', 'midfielder', 'forward'].includes(p) ? tp(p as 'goalkeeper') : p ?? '');
  const summary = (r: Request) => {
    if (r.kind === 'tryout' || r.kind === 'enrolment') return [pos(r.position), r.age != null ? t('age', { age: r.age }) : null, r.previous_team, r.kind === 'enrolment' ? r.plan : null].filter(Boolean).join(' · ');
    if (r.kind === 'invoice') return [r.plan, r.player_name ? t('forPlayer', { name: r.player_name }) : null].filter(Boolean).join(' · ');
    return `${t(`topic_${r.topic}` as 'topic_general')} · ${(r.message ?? '').slice(0, 120)}${(r.message ?? '').length > 120 ? '…' : ''}`;
  };
  const Fact = ({ k, children }: { k: string; children: ReactNode }) => children ? <div><dt className="text-xs text-muted">{t(k as 'f_email')}</dt><dd className="font-semibold">{children}</dd></div> : null;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <header>
        <h1 className="font-display text-2xl font-extrabold">{t('title')}</h1>
        <p className="mt-1 max-w-3xl text-muted">{t('lead')}</p>
      </header>
      <ResultBanner ns="req" result={sp.result} />

      <nav aria-label={t('filter')} className="flex flex-wrap items-center gap-2" data-req-filters>
        {[undefined, ...KINDS].map((k) => (
          <a key={k ?? 'all'} href={href(k)} aria-current={k === kind ? 'page' : undefined} data-kind-filter={k ?? 'all'}
            className={`inline-flex min-h-10 items-center gap-2 rounded-full border-2 px-4 text-sm font-semibold ${k === kind ? 'border-accent bg-accent text-on-accent' : 'border-line hover:border-accent'}`}>
            {t(k ? `k_${k}` : 'k_all')}
            {k && !kind && counts[k] ? <span className="rounded-full bg-ink-950 px-1.5 text-xs text-white">{counts[k]}</span> : null}
          </a>
        ))}
        <a href={href(kind, !all)} className="ms-auto text-sm font-semibold text-pitch underline underline-offset-2" data-show-toggle>{all ? t('showOpen') : t('showAll')}</a>
      </nav>

      {rows.length ? (
        <ul className="grid gap-3">
          {rows.map((r) => (
            <li key={`${r.kind}-${r.id}`} id={`r-${r.id}`} className="scroll-mt-4" data-request={r.kind} data-status={r.status}>
              <details open={r.id === openId} className="rounded-card border border-line bg-raised open:shadow-sm">
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 p-4">
                  <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-bold">{t(`k_${r.kind}_one` as 'k_tryout_one')}</span>
                  <span className="font-display font-extrabold">{isolate(r.name)}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${BADGE[r.status] ?? 'bg-line'}`} data-status-badge>{t(`st_${r.status}` as 'st_new')}</span>
                  <span className="ms-auto text-sm text-muted">{fmt.dateTime.format(new Date(r.created_at))}</span>
                  <span className="basis-full text-sm text-muted">{summary(r)}</span>
                </summary>
                <div className="grid gap-4 border-t border-line p-4">
                  <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
                    <Fact k="f_email"><a href={`mailto:${r.email}`} className="text-pitch underline" dir="ltr">{r.email}</a></Fact>
                    <Fact k="f_phone">{r.phone ? <a href={`tel:${r.phone.replace(/\s+/g, '')}`} className="text-pitch underline" dir="ltr">{r.phone}</a> : null}</Fact>
                    <Fact k="f_position">{pos(r.position)}</Fact>
                    <Fact k="f_age">{r.age != null ? String(r.age) : null}</Fact>
                    <Fact k="f_nationality">{r.nationality}</Fact>
                    <Fact k="f_address">{r.address}</Fact>
                    <Fact k="f_previous">{r.previous_team}</Fact>
                    <Fact k="f_palloliitto">{r.palloliitto_url ? <a href={r.palloliitto_url} target="_blank" rel="noopener noreferrer" className="text-pitch underline">{t('open')}</a> : null}</Fact>
                    <Fact k="f_guardian">{r.guardian}</Fact>
                    <Fact k="f_plan">{r.plan}</Fact>
                    <Fact k="f_payment">{r.payment_method ? t(`pay_${r.payment_method}` as 'pay_invoice') : null}</Fact>
                    <Fact k="f_player">{r.player_name}</Fact>
                    <Fact k="f_reference">{r.reference}</Fact>
                    <Fact k="f_language">{r.locale ? r.locale.toUpperCase() : null}</Fact>
                    {r.kind === 'tryout' && r.event ? <Fact k="f_tryoutDate"><a href={`/admin/events/${r.event.id}`} className="text-pitch underline" data-tryout-event>{fmt.dateTime.format(new Date(r.event.starts_at))}</a></Fact> : null}
                    {r.kind === 'tryout' ? <Fact k="f_finland">{r.lives_in_finland === true ? t('yes') : r.lives_in_finland === false ? t('no') : t('notAsked')}</Fact> : null}
                    {r.kind === 'tryout' && r.phone && !/^\+?358/.test(r.phone.replace(/[\s()-]/g, '')) ? <div className="sm:col-span-2 lg:col-span-3"><p className="rounded-control bg-gold p-2 text-xs font-semibold text-ink-950" data-foreign-phone>{t('foreignPhone')}</p></div> : null}
                  </dl>
                  {r.message ? <p className="whitespace-pre-line rounded-control bg-surface p-3 text-sm" dir="auto">{r.message}</p> : null}
                  <form action={updateRequest} className="grid gap-3 rounded-control bg-surface p-3 sm:grid-cols-2 sm:items-end">
                    <input type="hidden" name="kind" value={r.kind} /><input type="hidden" name="id" value={r.id} /><input type="hidden" name="back" value={back} />
                    <label className="grid gap-1 text-sm font-semibold">{t('status')}
                      <select name="status" defaultValue={r.status} className={input} data-status-select>
                        {STATUSES[r.kind].map((st) => <option key={st} value={st}>{t(`st_${st}` as 'st_new')}</option>)}
                      </select></label>
                    {r.kind === 'tryout' ? <label className="grid gap-1 text-sm font-semibold">{t('tryoutOn')}<input type="date" name="tryout_on" defaultValue={r.tryout_on ?? ''} className={input} /></label> : null}
                    {r.kind === 'invoice' ? <label className="grid gap-1 text-sm font-semibold">{t('invoiceNumber')}<input name="invoice_number" maxLength={40} defaultValue={r.invoice_number ?? ''} className={input} /></label> : null}
                    {r.kind === 'tryout' || r.kind === 'enrolment' ? (
                      <label className="grid gap-1 text-sm font-semibold sm:col-span-2">{t('note')}
                        <textarea name="note" rows={2} maxLength={2000} defaultValue={r.note ?? ''} placeholder={t('noteHint')} className="rounded-control border border-line bg-raised p-2 font-normal" /></label>
                    ) : null}
                    <button className="min-h-10 justify-self-start rounded-full bg-accent px-5 font-display font-bold text-on-accent hover:brightness-110" data-save>{t('save')}</button>
                  </form>
                  {r.kind === 'enrolment' ? <a href={`/admin/members/invites?enrolment=${r.id}`} className="inline-flex min-h-11 items-center justify-self-start rounded-full border-2 border-accent px-5 font-display font-bold hover:bg-accent/10" data-enrolment-invite>{t('a_makeLink')}</a> : null}
                  {r.kind === 'tryout' ? (() => {
                    const l = r.locale && isLocale(r.locale) ? r.locale : 'en';
                    const sent = history?.get(r.id) ?? [];
                    return (
                      <>
                        {history === null ? <p className="rounded-control bg-gold p-3 text-sm font-semibold text-ink-950" data-reply-not-ready>{t('a_notReady')}</p> : (
                          <ApplicantReply id={r.id} firstName={r.name.split(' ')[0] ?? r.name} phone={r.phone} texts={texts[l]!.texts} intl={texts[l]!.intl} langName={LOCALE_LABELS[l].native}
                            guardianPhone={r.age != null && r.age < 18 ? r.guardian_phone ?? null : null} status={r.status}
                            tryoutOn={r.tryout_on ?? (r.event ? helsinkiParts(r.event.starts_at).date : null)} startTime={r.event ? helsinkiParts(r.event.starts_at).time : ''} place={r.event?.place ?? ''}
                            appLink={links.get(r.id) ?? null} back={back} labels={replyLabels} />
                        )}
                        <section className="grid gap-2" aria-label={t('a_history')} data-applicant-history>
                          <p className="text-sm font-semibold">{t('a_history')}</p>
                          {sent.length ? (
                            <ol className="grid gap-2">
                              {sent.map((m) => (
                                <li key={m.id} className="grid gap-1 rounded-control border border-line bg-surface p-3 text-sm" data-sent={m.channel}>
                                  <span className="flex flex-wrap items-center gap-2">
                                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${m.channel === 'whatsapp' ? 'bg-[#25D366] text-black' : 'bg-ink-950 text-white'}`}>{t(m.channel === 'whatsapp' ? 'a_chWhatsapp' : 'a_chEmail')}</span>
                                    <span className="text-xs font-semibold">{t(`a_${m.template}` as 'a_invite')}</span>
                                    {m.channel === 'email' ? <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${m.status === 'failed' || m.status === 'expired' ? 'bg-danger/15 text-danger' : m.status === 'sent' || m.status === 'delivered' ? 'bg-accent/20 text-pitch' : 'bg-line text-muted'}`} data-email-status={m.status ?? 'unknown'}>{t(`a_st_${m.status ?? 'queued'}` as 'a_st_queued')}</span> : null}
                                    <span className="ms-auto text-xs text-muted">{fmt.dateTime.format(new Date(m.at))}{m.by ? ` · ${m.by}` : ''}</span>
                                  </span>
                                  {m.subject ? <b dir="auto">{m.subject}</b> : null}
                                  <details><summary className="cursor-pointer text-xs text-muted">{t('a_showText')}</summary><p className="mt-1 whitespace-pre-line text-sm" dir="auto">{m.body}</p></details>
                                </li>
                              ))}
                            </ol>
                          ) : <p className="text-sm text-muted">{t('a_none')}</p>}
                        </section>
                      </>
                    );
                  })() : null}
                </div>
              </details>
            </li>
          ))}
        </ul>
      ) : <p className="rounded-card border border-line bg-raised p-5 text-muted" data-req-empty>{all ? t('emptyAll') : t('emptyOpen')}</p>}
      <p className="text-xs text-muted">{t('privacy')}</p>
    </div>
  );
}
