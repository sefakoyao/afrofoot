'use client';

import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from 'react';
import { submitJuniorInterest } from '@/app/actions';
import { Field, Honeypot, type Labels, PhoneInput, Select, TextArea, TextInput } from '@/components/forms/fields';
import { RobotCheck } from '@/components/forms/RobotCheck';
import { Link } from '@/i18n/routing';
import { IDLE } from '@/lib/formState';
import { juniorInterestSchema } from '@/lib/schemas';
import { ClubShirt } from './ClubShirt';

const GROUP_YEARS = ['2018', '2019', '2020', '2021'];                      // the group, one tap each
const OTHER_YEARS = ['2014', '2015', '2016', '2017', '2022', '2023'];      // the rest of what the database takes (0107)
const LANGS = [['fi', 'ji_l_fi'], ['en', 'ji_l_en'], ['fr', 'ji_l_fr'], ['ar', 'ji_l_ar'], ['sv', 'ji_l_sv'], ['other', 'ji_l_other']] as const;
const GENDERS = [['girl', 'ji_g_girl'], ['boy', 'ji_g_boy'], ['', 'ji_g_none']] as const;
const BALL_AT = ['0%', '42%', 'calc(100% - 88px)'];

/** What each step checks before going on: the field, and its own message where the schema's is too general. */
const rules = juniorInterestSchema.shape;
const STEPS = [
  [['child_first_name', 'ji_e_name'], ['child_birth_year', 'ji_e_year']],
  [['guardian_name', 'ji_e_gname'], ['guardian_email', 'tr_e_mail'], ['guardian_phone', 'ph_err']],
  [['privacy', 'tr_e_c']],
] as const;

/** A big button to tap: a real radio button, so the keyboard and screen readers work. */
function Chip({ name, value, label, checked, onPick }: { name: string; value: string; label: string | undefined; checked: boolean; onPick: () => void }) {
  return (
    <label className="relative cursor-pointer">
      <input type="radio" name={name} value={value} checked={checked} onChange={onPick} className="peer absolute inset-0 opacity-0" />
      <span className="flex min-h-12 items-center rounded-full border-2 border-line bg-raised px-4 font-display font-extrabold text-fg peer-checked:border-ink-950 peer-checked:bg-gold peer-checked:text-ink-950 peer-focus-visible:ring-4 peer-focus-visible:ring-accent/40">{label}</span>
    </label>
  );
}

const Tick = ({ name, children, ...rest }: { name: string; children: React.ReactNode } & React.InputHTMLAttributes<HTMLInputElement>) => (
  <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border-2 border-line bg-raised px-4 py-3 text-[15px] font-semibold has-[:checked]:border-ink-950 has-[:checked]:bg-gold has-[:checked]:text-ink-950">
    <input type="checkbox" name={name} {...rest} className="size-5 shrink-0 accent-black" /><span>{children}</span>
  </label>
);

/**
 * Juniors page → Register your interest (table junior_interest, migration 0107), in three small steps (release 0.122.0):
 * the child, the parent, sending. The club shirt on top gets the child's name and birth year as they are filled in, and
 * the ball rolls to the goal. Every step stays in the form (only hidden), so going back loses nothing. The campaign
 * source (?utm_source=… of the ad that brought the visitor) goes with it, so the club sees which ads work.
 */
export function JuniorInterestForm({ labels, locale, privacyHref }: { labels: Labels; locale: string; privacyHref: string }) {
  const [state, run, pending] = useActionState(submitJuniorInterest, IDLE);
  const form = useRef<HTMLFormElement>(null);
  const headings = useRef<(HTMLHeadingElement | null)[]>([]);
  const [step, setStep] = useState(0);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);
  const [child, setChild] = useState(0);          // counts the children sent: clears the per-child fields below
  const [name, setName] = useState('');
  const [year, setYear] = useState('');
  const [other, setOther] = useState(false);
  const [gender, setGender] = useState('');
  const [lang, setLang] = useState<string>((['fi', 'en', 'fr', 'ar'] as const).includes(locale as 'fi') ? locale : 'en');
  const [source, setSource] = useState('');

  useEffect(() => {
    try { setSource((new URLSearchParams(window.location.search).get('utm_source') ?? '').toLowerCase().slice(0, 40)); } catch { /* no source */ }
  }, []);
  useEffect(() => {
    if (state.status === 'ok') { setDone(true); show(3); }
    if (state.status === 'error') setErr(state.error);
  }, [state]);

  /** Focus the new step's heading (read out by screen readers), and bring the form's top back when it is out of view. */
  const show = (i: number) => requestAnimationFrame(() => {
    headings.current[i]?.focus({ preventScroll: true });
    const box = form.current?.closest('[data-junior-interest]');
    if (box && box.getBoundingClientRect().top < 80) box.scrollIntoView({ block: 'start' });   // 80: under the sticky header
  });
  const go = (i: number) => { setErr(''); setStep(i); show(i); };

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    const fd = new FormData(e.currentTarget);
    for (const [field, message] of STEPS[step] ?? []) {
      if (rules[field].safeParse(fd.get(field) ?? undefined).success) continue;
      setErr(message);
      const first = field === 'child_birth_year' ? (other ? 'year_other' : 'year_pick') : field;
      form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    if (step < 2) return go(step + 1);
    if (fd.get('robot_token') && !fd.get('robot_answer')) return setErr('rc_missing');
    setErr('');
    startTransition(() => run(fd));
  };
  const another = () => {
    setName(''); setYear(''); setOther(false); setGender(''); setChild((n) => n + 1); setDone(false);
    go(0);
  };

  const heading = (i: number, key: string) => (
    <h3 ref={(el) => { headings.current[i] = el; }} tabIndex={-1} className="font-display text-2xl font-black leading-tight outline-none sm:text-3xl">{labels[key]}</h3>
  );
  const group = 'text-sm font-semibold';
  const stepCls = (i: number) => (step === i ? 'grid gap-4' : 'hidden');

  return (
    <div className="scroll-mt-28 overflow-hidden rounded-[28px] border border-line bg-raised" data-junior-interest>
      <div className="bg-accent px-5 pb-3 pt-4 text-ink-950">
        <p className="flex justify-between font-display text-sm font-extrabold" aria-live="polite" data-junior-step={done ? 'done' : step + 1}>
          <span>{labels.jr_regH}</span><span dir="ltr">{done ? '3' : step + 1} / 3</span>
        </p>
        <div aria-hidden className="relative mt-2 h-11">
          <span className="absolute inset-x-0 bottom-2 me-12 border-t-4 border-dashed border-white" />
          <svg viewBox="0 0 48 44" className="absolute end-0 top-0 h-11 w-12" fill="none" stroke="#ffffff" strokeWidth="3"><path d="M3 42V4h42v38M3 16h42M3 29h42M17 4v38M31 4v38" /></svg>
          <svg viewBox="0 0 60 60" className="absolute bottom-0 size-8 transition-[inset-inline-start] duration-500 motion-reduce:transition-none" style={{ insetInlineStart: done ? 'calc(100% - 40px)' : BALL_AT[step] }}>
            <circle cx="30" cy="30" r="27" fill="#ffffff" stroke="#0b0b0b" strokeWidth="4" /><path d="M30 15 L43 24 L38 39 L22 39 L17 24 Z" fill="#0b0b0b" />
          </svg>
        </div>
      </div>

      <div className="grid sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]">
        <div className="grid place-items-center bg-[#e9f7e6] p-4 sm:content-start sm:pt-8">
          <ClubShirt name={name.trim()} placeholder={labels.ji_shirt ?? ''} year={year} small={step > 0 && !done} />
        </div>

        <div className={done ? 'grid content-start justify-items-start gap-3 p-5' : 'hidden'} data-junior-done>
          <h3 ref={(el) => { headings.current[3] = el; }} tabIndex={-1} className="font-display text-4xl font-black outline-none">{labels.ji_done_h}</h3>
          <p role="status" className="font-semibold">{done ? labels.ji_ok : ''}</p>
          <button type="button" onClick={another} className="mt-2 min-h-12 rounded-full bg-ink-950 px-6 font-display font-black text-white hover:bg-pitch">{labels.ji_more}</button>
          <p className="text-sm text-muted">{labels.ji_more_h}</p>
        </div>

        <form ref={form} onSubmit={onSubmit} onChange={() => setErr('')} noValidate className={done ? 'hidden' : 'relative grid content-start gap-4 p-5'} data-junior-form>
          <input type="hidden" name="locale" value={locale} /><input type="hidden" name="source" value={source} />
          <input type="hidden" name="child_birth_year" value={year} /><Honeypot />

          <div className={stepCls(0)}>
            {heading(0, 'ji_s1')}
            <Field label={labels.ji_cname} required><TextInput name="child_first_name" autoComplete="off" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <fieldset>
              <legend className={group}>{labels.ji_year} *</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {GROUP_YEARS.map((y) => <Chip key={y} name="year_pick" value={y} label={y} checked={!other && year === y} onPick={() => { setOther(false); setYear(y); }} />)}
                <Chip name="year_pick" value="other" label={labels.ji_other} checked={other} onPick={() => { setOther(true); setYear(''); }} />
              </div>
            </fieldset>
            {other ? (
              <Field label={labels.ji_which} required hint={labels.ji_year_h}>
                <Select name="year_other" value={year} onChange={(e) => setYear(e.target.value)}>
                  <option value="">{labels.ji_choose}</option>
                  {OTHER_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
                </Select>
              </Field>
            ) : null}
            <fieldset>
              <legend className={group}>{labels.ji_gender}</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {GENDERS.map(([v, k]) => <Chip key={k} name="child_gender" value={v} label={labels[k]} checked={gender === v} onPick={() => setGender(v)} />)}
              </div>
              <small className="mt-2 block text-muted">{labels.ji_gender_h}</small>
            </fieldset>
          </div>

          <div className={stepCls(1)}>
            {heading(1, 'ji_s2')}
            <Field label={labels.ji_gname} required><TextInput name="guardian_name" autoComplete="name" maxLength={120} /></Field>
            <Field label={labels.tr_email} required><TextInput name="guardian_email" type="email" autoComplete="email" maxLength={200} dir="ltr" className="rtl:text-right" /></Field>
            <Field label={labels.tr_phone} required><PhoneInput name="guardian_phone" labels={labels} /></Field>
            <fieldset>
              <legend className={group}>{labels.ji_lang}</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {LANGS.map(([v, k]) => <Chip key={v} name="contact_language" value={v} label={labels[k]} checked={lang === v} onPick={() => setLang(v)} />)}
              </div>
              {lang === 'other' ? <small className="mt-2 block text-muted">{labels.ji_l_note}</small> : null}
            </fieldset>
          </div>

          <div className={stepCls(2)}>
            {heading(2, 'ji_s3')}
            <Tick name="wants_trial" defaultChecked>{labels.ji_trial}</Tick>
            <Tick name="can_help">{labels.ji_help}</Tick>
            <Field label={labels.ji_msg}><TextArea key={child} name="message" rows={2} maxLength={1000} /></Field>
            <div>
              <Tick key={child} name="privacy">{labels.ji_privacy} *</Tick>
              <Link href={privacyHref} target="_blank" className="mt-2 inline-block text-sm font-semibold text-pitch underline underline-offset-2">{labels.priv_read}</Link>
            </div>
            <RobotCheck labels={labels} round={state} error={err.startsWith('rc_')} />
          </div>

          {err ? <p role="alert" className="rounded-2xl bg-danger/10 p-3 text-sm font-semibold text-danger">{labels[err] ?? labels.tr_e_req}</p> : null}
          <div className="flex gap-3">
            {step > 0 ? <button type="button" onClick={() => go(step - 1)} className="min-h-14 rounded-full border-[3px] border-ink-950 bg-white px-4 font-display font-black text-ink-950 sm:px-6 hover:bg-gold" data-junior-back>{labels.en_back}</button> : null}
            <button type="submit" disabled={pending} className="min-h-14 flex-1 rounded-full bg-ink-950 px-3 font-display text-base sm:text-lg font-black text-white hover:bg-pitch disabled:opacity-60">{step < 2 ? labels.en_next : labels.ji_send}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
