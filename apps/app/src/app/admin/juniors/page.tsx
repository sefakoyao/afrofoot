import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { updateJuniorInterest } from '@/app/actions/juniors';
import { CopyButton } from '@/components/CopyButton';
import { ResultBanner } from '@/components/ResultBanner';
import { requireArea } from '@/lib/auth';
import { dateFormats } from '@/lib/format';
import { GROUP_YEARS, JUNIOR_GROUPS, JUNIOR_STATUSES, juniorGroup, type JuniorStatus } from '@/lib/juniors';
import { getSupabase } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('jri'))('title') };
}

type Row = {
  id: string; child_first_name: string; child_birth_year: number; child_gender: 'girl' | 'boy' | null; guardian_name: string; guardian_email: string;
  guardian_phone: string; contact_language: string; wants_trial: boolean; can_help: boolean; message: string | null; source: string | null;
  status: JuniorStatus; notes: string | null; created_at: string;
};
const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '');
const BADGE: Record<JuniorStatus, string> = { new: 'bg-accent text-on-accent', contacted: 'bg-ink-950 text-white', registered: 'bg-accent/20 text-pitch', declined: 'bg-line text-muted' };
const input = 'min-h-10 w-full rounded-control border border-line bg-raised px-3';

/**
 * Admin → People → Junior interest (migration 0107): the families who registered interest on the juniors page, newest
 * first. On top: how many, by group, by birth year, girls and boys, who wants the trial dates or could help, and which ads brought
 * them (utm_source). Each entry: the guardian's contact details, a status and a note; the emails can be copied at once
 * for the trial invitation.
 */
export default async function JuniorInterestPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireArea('admin');
  const sp = await searchParams;
  const [t, fmt, supabase] = await Promise.all([getTranslations('jri'), dateFormats(), getSupabase()]);
  const show = one(sp.show) === 'all' ? 'all' : 'open';
  const { data, error } = supabase
    ? await supabase.from('junior_interest').select('id, child_first_name, child_birth_year, child_gender, guardian_name, guardian_email, guardian_phone, contact_language, wants_trial, can_help, message, source, status, notes, created_at').order('created_at', { ascending: false }).limit(1000)
    : { data: [], error: null };
  const all = (data ?? []) as Row[];
  const open = all.filter((r) => r.status === 'new' || r.status === 'contacted');
  const rows = show === 'all' ? all : open;
  const active = all.filter((r) => r.status !== 'declined');
  const years = Array.from({ length: 10 }, (_, i) => 2014 + i);
  const byYear = years.map((y) => [y, active.filter((r) => r.child_birth_year === y).length] as const);
  const maxYear = Math.max(1, ...byYear.map(([, n]) => n));
  const inGroup = active.filter((r) => (GROUP_YEARS as readonly number[]).includes(r.child_birth_year)).length;
  const girls = active.filter((r) => r.child_gender === 'girl').length, boys = active.filter((r) => r.child_gender === 'boy').length;
  const byGroup = JUNIOR_GROUPS.map((g) => [g, active.filter((r) => juniorGroup(r.child_birth_year, r.child_gender) === g).length] as const).filter(([g, n]) => g !== 'ask' || n > 0);
  const sources = Object.entries(active.reduce<Record<string, number>>((m, r) => { const k = r.source ?? '–'; m[k] = (m[k] ?? 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);
  const trialEmails = [...new Set(open.filter((r) => r.wants_trial).map((r) => r.guardian_email))];
  const back = show === 'all' ? '/admin/juniors?show=all' : '/admin/juniors';
  const tab = (key: 'open' | 'all', label: string, n: number) => (
    <a href={key === 'all' ? '/admin/juniors?show=all' : '/admin/juniors'} aria-current={show === key ? 'page' : undefined}
      className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-sm font-bold ${show === key ? 'border-fg bg-fg text-raised' : 'border-line bg-raised hover:border-accent'}`}>{label} <span className="tabular-nums">{n}</span></a>
  );
  const Stat = ({ v, k }: { v: number; k: string }) => <div className="rounded-card bg-surface p-3"><b className="block font-display text-3xl font-black tabular-nums">{v}</b><span className="text-sm text-muted">{k}</span></div>;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5" data-junior-interest>
      <header>
        <h1 className="font-display text-2xl font-extrabold">{t('title')}</h1>
        <p className="mt-1 max-w-3xl text-muted">{t('lead')}</p>
      </header>
      <ResultBanner ns="jri" result={sp.result} />
      {error ? <p className="rounded-control bg-gold p-3 font-semibold text-ink-950">{t('notReady')}</p> : null}

      <section className="grid gap-4 rounded-card border border-line bg-raised p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]" aria-label={t('summary')} data-junior-summary>
        <div className="grid grid-cols-2 content-start gap-3">
          <Stat v={active.length} k={t('sChildren')} />
          <Stat v={inGroup} k={t('sInGroup')} />
          <Stat v={girls} k={t('sGirls')} />
          <Stat v={boys} k={t('sBoys')} />
          <Stat v={active.filter((r) => r.wants_trial).length} k={t('sTrial')} />
          <Stat v={active.filter((r) => r.can_help).length} k={t('sHelp')} />
        </div>
        <div className="grid content-start gap-4">
          <div>
            <h2 className="font-display font-extrabold">{t('byGroup')}</h2>
            <ul className="mt-2 grid grid-cols-3 gap-2" data-junior-groups>
              {byGroup.map(([g, n]) => (
                <li key={g} data-group={g} className={`rounded-card p-3 ${g === 'ask' ? 'col-span-3 bg-gold text-ink-950' : 'bg-accent/15'}`}><b className="block font-display text-2xl font-black tabular-nums">{n}</b><span className="text-sm">{t(`gr_${g}`)}</span></li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="font-display font-extrabold">{t('byYear')}</h2>
            <ul className="mt-2 grid gap-1" data-junior-years>
              {byYear.map(([y, n]) => (
                <li key={y} className="grid grid-cols-[3rem_minmax(0,1fr)_2rem] items-center gap-2 text-sm">
                  <span className={(GROUP_YEARS as readonly number[]).includes(y) ? 'font-bold' : 'text-muted'}>{y}</span>
                  <span className="h-3 rounded-full bg-surface"><span className={`block h-3 rounded-full ${(GROUP_YEARS as readonly number[]).includes(y) ? 'bg-accent' : 'bg-line'}`} style={{ width: `${(n / maxYear) * 100}%` }} /></span>
                  <span className="text-end tabular-nums">{n}</span>
                </li>
              ))}
            </ul>
            <p className="mt-1 text-xs text-muted">{t('groupNote')}</p>
          </div>
          <div>
            <h2 className="font-display font-extrabold">{t('bySource')}</h2>
            <p className="mt-1 flex flex-wrap gap-2 text-sm" data-junior-sources>
              {sources.length ? sources.map(([s, n]) => <span key={s} className="rounded-full bg-surface px-3 py-1"><b>{s === '–' ? t('direct') : s}</b> · {n}</span>) : <span className="text-muted">{t('none')}</span>}
            </p>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-2">
        {tab('open', t('tabOpen'), open.length)}
        {tab('all', t('tabAll'), all.length)}
        {trialEmails.length ? <span className="ms-auto flex flex-wrap items-center gap-2" data-junior-emails><CopyButton value={trialEmails.join(', ')} label={t('copyEmails', { count: trialEmails.length })} wide /></span> : null}
      </div>

      {rows.length === 0 ? <p className="rounded-card border border-dashed border-line p-6 text-center text-muted">{t('empty')}</p> : (
        <ul className="grid gap-3">
          {rows.map((r) => {
            const own = juniorGroup(r.child_birth_year, r.child_gender);
            const wa = r.guardian_phone.replace(/[^\d]/g, '');
            return (
              <li key={r.id} id={`ji-${r.id}`} className="scroll-mt-24 grid gap-3 rounded-card border border-line bg-raised p-4" data-junior-row={r.status}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <b className="font-display text-lg"><bdi>{r.child_first_name}</bdi> · {r.child_birth_year}</b>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${BADGE[r.status]}`}>{t(`st_${r.status}`)}</span>
                  {own ? <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${own === 'ask' ? 'bg-gold text-ink-950' : 'bg-accent/20 text-pitch'}`} data-junior-own-group={own}>{t(`gr_${own}`)}</span> : <span className="rounded-full bg-gold px-2.5 py-0.5 text-xs font-bold text-ink-950" data-junior-other-age>{t('otherAge')}</span>}
                  {r.child_gender ? <span className="text-sm text-muted">{t(`g_${r.child_gender}`)}</span> : null}
                  <span className="ms-auto text-sm text-muted">{fmt.date.format(new Date(r.created_at))}{r.source ? ` · ${r.source}` : ''}</span>
                </div>
                <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
                  <div><dt className="text-xs text-muted">{t('guardian')}</dt><dd className="font-semibold"><bdi>{r.guardian_name}</bdi></dd></div>
                  <div className="min-w-0"><dt className="text-xs text-muted">{t('email')}</dt><dd className="truncate font-semibold"><a href={`mailto:${r.guardian_email}`} className="text-pitch underline" dir="ltr">{r.guardian_email}</a></dd></div>
                  <div><dt className="text-xs text-muted">{t('phone')}</dt><dd className="font-semibold"><a href={`tel:${r.guardian_phone.replace(/\s+/g, '')}`} className="text-pitch underline" dir="ltr">{r.guardian_phone}</a> · <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener" className="text-pitch underline">WhatsApp</a></dd></div>
                  <div><dt className="text-xs text-muted">{t('language')}</dt><dd className="font-semibold">{t(`l_${r.contact_language}`)}</dd></div>
                </dl>
                <p className="flex flex-wrap gap-2 text-sm">
                  {r.wants_trial ? <span className="rounded-full bg-accent/15 px-2.5 py-0.5 font-semibold text-pitch">{t('wantsTrial')}</span> : null}
                  {r.can_help ? <span className="rounded-full bg-gold px-2.5 py-0.5 font-semibold text-ink-950">{t('canHelp')}</span> : null}
                </p>
                {r.message ? <p className="whitespace-pre-line rounded-control bg-surface p-3 text-sm" dir="auto">{r.message}</p> : null}
                <form action={updateJuniorInterest} className="grid gap-2 sm:grid-cols-[12rem_minmax(0,1fr)_auto] sm:items-end">
                  <input type="hidden" name="id" value={r.id} /><input type="hidden" name="back" value={back} />
                  <label className="grid gap-1 text-sm font-semibold">{t('status')}
                    <select name="status" defaultValue={r.status} className={input} data-junior-status>{JUNIOR_STATUSES.map((s) => <option key={s} value={s}>{t(`st_${s}`)}</option>)}</select>
                  </label>
                  <label className="grid gap-1 text-sm font-semibold">{t('notes')}
                    <input name="notes" defaultValue={r.notes ?? ''} maxLength={1000} className={input} data-junior-notes />
                  </label>
                  <button className="min-h-10 rounded-full bg-accent px-5 text-sm font-bold text-on-accent hover:brightness-110" data-junior-save>{t('save')}</button>
                </form>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
