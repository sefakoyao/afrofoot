'use client';

import { useMemo, useState, useTransition } from 'react';
import { inviteApplicant } from '@/app/actions/invites';
import { emailApplicant, whatsappApplicant } from '@/app/actions/applicants';

type Template = 'invite' | 'waitlist' | 'decline' | 'welcome' | 'custom';
type Texts = Record<Template, { subject: string; body: string }>;
type Labels = Record<'title' | 'lead' | 'template' | 'date' | 'time' | 'place' | 'subject' | 'body' | 'email' | 'whatsapp' | 'whatsappHint' | 'noPhone' | 'lang' | 'acceptInvite' | 'declineSend' | 'acceptHint' | 'declineHint' | 'whatsappGuardian' | 'makeLink' | 'makingLink' | 'linkHint' | 'linkReady' | 'linkFailed' | 'linkHasAccount' | Template, string>;

/**
 * Reply to a try-out applicant (migration 0082): a ready text in the applicant's language, filled with their first name
 * and (for an invitation) the date, time and place — taken from the tryout date they applied for (0099); edit it, then
 * send it by email or open WhatsApp with it, to the applicant and, for an under-18, to the guardian too. Sending an
 * invitation accepts the applicant; sending the decline text declines them (actions/applicants.ts). Changing the ready
 * text or the invitation details writes the text again.
 */
export function ApplicantReply({ id, firstName, phone, guardianPhone, texts, intl, langName, tryoutOn, startTime = '', place: eventPlace = '', status, appLink: madeLink, back, labels }: {
  id: string; firstName: string; phone: string | null; guardianPhone?: string | null; texts: Texts; intl: string; langName: string; tryoutOn: string | null;
  startTime?: string; place?: string; status?: string; /** the applicant's personal sign-up link, when one is already open (0133) */ appLink: string | null; back: string; labels: Labels;
}) {
  const [template, setTemplate] = useState<Template>(status === 'accepted' ? 'welcome' : 'invite');
  const [date, setDate] = useState(tryoutOn ?? '');
  const [time, setTime] = useState(startTime);
  const [place, setPlace] = useState(eventPlace);
  const [appLink, setLink] = useState(madeLink);
  const [linkError, setLinkError] = useState('');
  const [making, startMaking] = useTransition();
  const makeLink = () => startMaking(async () => {
    const r = await inviteApplicant(id).catch(() => ({ error: 'failed' as const }));
    if ('link' in r) { setLink(r.link); setLinkError(''); } else setLinkError(r.error === 'hasAccount' ? labels.linkHasAccount : labels.linkFailed);
  });
  const needsLink = template === 'welcome' && !appLink;
  const fill = (s: string) => {
    const d = date ? new Intl.DateTimeFormat(intl, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`)) : '…';
    return s.replaceAll('{name}', firstName).replaceAll('{date}', d).replaceAll('{time}', time || '…').replaceAll('{place}', place || '…').replaceAll('{app}', appLink ?? '…');
  };
  const ready = useMemo(() => ({ subject: fill(texts[template].subject), body: fill(texts[template].body) }), [template, date, time, place, appLink]); // eslint-disable-line react-hooks/exhaustive-deps
  const [subject, setSubject] = useState(ready.subject);
  const [body, setBody] = useState(ready.body);
  const [seen, setSeen] = useState(ready);
  if (seen !== ready) { setSeen(ready); setSubject(ready.subject); setBody(ready.body); }
  const digits = (phone ?? '').replace(/[^\d]/g, '');
  const wa = digits.length >= 7 ? `https://wa.me/${digits}?text=${encodeURIComponent(body)}` : null;
  const gDigits = (guardianPhone ?? '').replace(/[^\d]/g, '');
  const waGuardian = gDigits.length >= 7 && gDigits !== digits ? `https://wa.me/${gDigits}?text=${encodeURIComponent(body)}` : null;
  const emailLabel = template === 'invite' ? labels.acceptInvite : template === 'decline' ? labels.declineSend : labels.email;
  const field = 'min-h-10 w-full min-w-0 rounded-control border border-line bg-raised px-3 font-normal';
  return (
    <form action={emailApplicant} className="grid gap-3 rounded-control border-2 border-accent/50 bg-raised p-3" data-applicant-reply>
      <input type="hidden" name="id" value={id} /><input type="hidden" name="back" value={back} /><input type="hidden" name="template" value={template} /><input type="hidden" name="date" value={template === 'invite' ? date : ''} />
      <div>
        <p className="font-display font-extrabold">{labels.title}</p>
        <p className="text-xs text-muted">{labels.lead} <span className="font-semibold">{labels.lang}: {langName}</span></p>
      </div>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={labels.template}>
        {(['invite', 'waitlist', 'decline', 'welcome', 'custom'] as const).map((k) => (
          <label key={k} className="inline-flex min-h-9 cursor-pointer items-center rounded-full border-2 border-line px-3 text-sm font-bold has-[:checked]:border-accent has-[:checked]:bg-accent/10">
            <input type="radio" name="tpl" value={k} checked={template === k} onChange={() => setTemplate(k)} className="sr-only" data-reply-template={k} />{labels[k]}
          </label>
        ))}
      </div>
      {template === 'invite' ? (
        <div className="grid gap-2 sm:grid-cols-3">
          <label className="grid gap-1 text-xs font-semibold">{labels.date}<input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={field} data-reply-date /></label>
          <label className="grid gap-1 text-xs font-semibold">{labels.time}<input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={field} data-reply-time /></label>
          <label className="grid gap-1 text-xs font-semibold">{labels.place}<input value={place} maxLength={120} onChange={(e) => setPlace(e.target.value)} placeholder="Myllypuro, Pallomylly" className={field} data-reply-place /></label>
        </div>
      ) : null}
      <label className="grid gap-1 text-sm font-semibold">{labels.subject}
        <input name="subject" value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} className={field} dir="auto" data-reply-subject /></label>
      <label className="grid gap-1 text-sm font-semibold">{labels.body}
        <textarea name="body" value={body} rows={8} maxLength={4000} required onChange={(e) => setBody(e.target.value)} className={`${field} py-2`} dir="auto" data-reply-body /></label>
      {needsLink ? (
        <div className="grid gap-2" data-needs-link>
          <button type="button" onClick={makeLink} disabled={making} className="min-h-11 justify-self-start rounded-full bg-accent px-5 font-display font-bold text-on-accent hover:brightness-110 disabled:opacity-60" data-make-link>{making ? labels.makingLink : labels.makeLink}</button>
          <p className="text-xs text-muted">{labels.linkHint}</p>
          {linkError ? <p role="alert" className="text-sm font-semibold text-danger">{linkError}</p> : null}
        </div>
      ) : null}
      {template === 'welcome' && appLink ? <p className="text-xs font-semibold text-pitch" data-link-ready>{labels.linkReady}</p> : null}
      <div className={needsLink ? 'hidden' : 'flex flex-wrap items-center gap-2'}>
        <button disabled={needsLink} className={`min-h-10 rounded-full px-5 font-display font-bold hover:brightness-110 ${template === 'decline' ? 'bg-ink-950 text-white' : 'bg-accent text-on-accent'}`} data-reply-email>{emailLabel}</button>
        {wa ? (
          <button formAction={whatsappApplicant} onClick={() => window.open(wa, '_blank', 'noopener')} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#25D366] px-5 font-display font-bold text-black hover:brightness-105" data-reply-whatsapp>{labels.whatsapp}</button>
        ) : <span className="text-xs text-muted">{labels.noPhone}</span>}
        {waGuardian ? (
          <button formAction={whatsappApplicant} onClick={() => window.open(waGuardian, '_blank', 'noopener')} className="inline-flex min-h-10 items-center gap-2 rounded-full border-2 border-[#25D366] px-5 font-display font-bold hover:bg-[#25D366]/15" data-reply-whatsapp-guardian>{labels.whatsappGuardian}</button>
        ) : null}
      </div>
      {template === 'invite' || template === 'decline' ? <p className="text-xs font-semibold" data-status-hint>{template === 'invite' ? labels.acceptHint : labels.declineHint}</p> : null}
      {wa ? <p className="text-xs text-muted">{labels.whatsappHint}</p> : null}
    </form>
  );
}
