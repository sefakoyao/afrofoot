import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { archivePlayer, deletePlayerRecord, restorePlayer } from '@/app/actions/player-records';
import { ResultBanner } from '@/components/ResultBanner';
import { FaIdForm } from '@/components/pass/FaIdForm';
import { requireArea } from '@/lib/auth';
import { personName } from '@/lib/contract-reach';
import { getSupabase } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> { return { title: (await getTranslations('precs'))('title') }; }

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '');
type Row = { id: string; first_name: string; last_name: string; status: string; profile_id: string | null; /** the FA ID from TASO (0101) */ fa_id?: string | null; profiles: { email: string | null; phone: string | null; status: string } | null;
  team_players: { left_on: string | null; team_seasons: { teams: { name: string } | null; seasons: { is_current: boolean } | null } | null }[] };

/**
 * Admin → People → Player records (migration 0084): every player record, with or without an app account. Duplicates
 * (the same name twice) are flagged. Archive takes a record off every current team list (history kept); delete removes a
 * record without an account and without history; records with an account are merged or deleted under Merge accounts.
 */
export default async function PlayerRecordsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireArea('admin');
  const [sp, t, tp, supabase] = await Promise.all([searchParams, getTranslations('precs'), getTranslations('pass'), getSupabase()]);
  const faLabels = { label: tp('chip'), save: tp('faSave'), placeholder: tp('faPlaceholder') };
  if (!supabase) return null;
  const q = one(sp.q).trim().toLowerCase();
  const view = ['dupes', 'archived', 'noaccount'].includes(one(sp.view)) ? one(sp.view) : 'all';
  const [{ data }, del] = await Promise.all([
    supabase.from('players').select('id, first_name, last_name, status, profile_id, fa_id, profiles(email, phone, status), team_players(left_on, team_seasons(teams(name), seasons(is_current)))').order('last_name').order('first_name').limit(3000),
    supabase.rpc('deletable_players'),
  ]);
  const ready = !del.error;
  const deletable = new Set((del.data as string[] | null) ?? []);
  const all = (data ?? []) as unknown as Row[];
  const count = new Map<string, number>();
  for (const r of all) { const k = personName(r.first_name, r.last_name); if (k) count.set(k, (count.get(k) ?? 0) + 1); }
  const teamsOf = (r: Row) => r.team_players.filter((x) => !x.left_on && x.team_seasons?.seasons?.is_current).map((x) => x.team_seasons?.teams?.name).filter(Boolean) as string[];
  const isDupe = (r: Row) => (count.get(personName(r.first_name, r.last_name)) ?? 0) > 1;
  // merging joins two app accounts: offered only when another same-name record has an account too
  const withAccount = new Map<string, number>();
  for (const r of all) if (r.profile_id) { const k = personName(r.first_name, r.last_name); withAccount.set(k, (withAccount.get(k) ?? 0) + 1); }
  const canMerge = (r: Row) => !!r.profile_id && (withAccount.get(personName(r.first_name, r.last_name)) ?? 0) > 1;
  const archived = (r: Row) => r.status === 'inactive' || r.status === 'alumni';
  const rows = all.filter((r) => (!q || `${r.first_name} ${r.last_name} ${r.profiles?.email ?? ''}`.toLowerCase().includes(q))
    && (view === 'all' ? !archived(r) : view === 'archived' ? archived(r) : view === 'dupes' ? isDupe(r) : !r.profile_id && !archived(r)));
  const back = `/admin/members/players?${new URLSearchParams({ ...(q ? { q } : {}), ...(view !== 'all' ? { view } : {}) })}`;
  const tab = (v: string, label: string, n: number) => (
    <a key={v} href={`/admin/members/players?${new URLSearchParams({ ...(q ? { q } : {}), ...(v !== 'all' ? { view: v } : {}) })}`} aria-current={view === v ? 'page' : undefined} data-view={v}
      className={`inline-flex min-h-10 items-center gap-2 rounded-full border-2 px-4 text-sm font-semibold ${view === v ? 'border-accent bg-accent text-on-accent' : 'border-line hover:border-accent'}`}>{label}<span className="rounded-full bg-ink-950 px-1.5 text-xs text-white">{n}</span></a>
  );
  const btn = 'min-h-9 rounded-full border-2 px-3 text-sm font-bold';

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <header>
        <p className="text-sm"><Link href="/admin/members" className="font-semibold text-pitch underline underline-offset-2">← {t('back')}</Link></p>
        <h1 className="mt-1 font-display text-2xl font-extrabold">{t('title')}</h1>
        <p className="mt-1 max-w-3xl text-muted">{t('lead')}</p>
      </header>
      <ResultBanner ns="precs" result={sp.result} />
      {!ready ? <p role="alert" className="rounded-card bg-gold p-3 text-sm font-semibold text-ink-950" data-precs-not-ready>{t('pr_notReady')}</p> : null}
      <form method="get" className="flex flex-wrap items-center gap-2" data-precs-filters>
        {view !== 'all' ? <input type="hidden" name="view" value={view} /> : null}
        <input name="q" defaultValue={q} placeholder={t('search')} className="min-h-10 min-w-0 flex-1 basis-56 rounded-control border border-line bg-raised px-3" />
        <button className={`${btn} border-fg`}>{t('searchBtn')}</button>
      </form>
      <nav className="flex flex-wrap gap-2" aria-label={t('views')}>
        {tab('all', t('v_all'), all.filter((r) => !archived(r)).length)}
        {tab('dupes', t('v_dupes'), all.filter(isDupe).length)}
        {tab('noaccount', t('v_noaccount'), all.filter((r) => !r.profile_id && !archived(r)).length)}
        {tab('archived', t('v_archived'), all.filter(archived).length)}
      </nav>
      {rows.length ? (
        <ul className="grid gap-2" data-precs-list>
          {rows.map((r) => {
            const teams = teamsOf(r);
            return (
              <li key={r.id} className={`grid gap-2 rounded-card border bg-raised p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center ${isDupe(r) ? 'border-gold' : 'border-line'}`} data-precs-row={r.id}>
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2">
                    <bdi className="font-display font-extrabold">{r.first_name} {r.last_name}</bdi>
                    {isDupe(r) ? <span className="rounded-full bg-gold px-2 py-0.5 text-xs font-bold text-ink-950" data-precs-dupe>{t('dupe')}</span> : null}
                    {archived(r) ? <span className="rounded-full bg-line px-2 py-0.5 text-xs font-bold" data-precs-archived>{t('archived')}</span> : null}
                    {r.fa_id ? <span className="rounded-full bg-fg/10 px-2 py-0.5 text-xs font-bold" data-precs-fa={r.fa_id}>{tp('chip')} <span dir="ltr" className="tabular-nums">{r.fa_id}</span></span> : null}
                  </p>
                  <p className="text-sm text-muted">
                    {r.profiles ? <span dir="ltr">{r.profiles.email ?? r.profiles.phone ?? t('account')}</span> : <span data-precs-noaccount>{t('noAccount')}</span>}
                    {' · '}{teams.length ? teams.join(', ') : t('noTeam')}
                  </p>
                  {!archived(r) ? <div className="mt-2"><FaIdForm id={r.id} value={r.fa_id ?? null} back={`${back}${back.includes('?') ? '&' : '?'}row=${r.id}`} labels={faLabels} compact /></div> : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/admin/members/players/${r.id}`} className={`${btn} inline-flex items-center border-accent text-pitch`} data-precs-pass>{tp('open')}</Link>
                  {archived(r) ? (
                    <form action={restorePlayer}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="back" value={back} /><button className={`${btn} border-fg`} data-precs-restore>{t('restore')}</button></form>
                  ) : (
                    <form action={archivePlayer}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="back" value={back} /><button className={`${btn} border-fg`} data-precs-archive>{t('archive')}</button></form>
                  )}
                  {deletable.has(r.id) ? (
                    <details className="relative">
                      <summary className={`${btn} inline-flex cursor-pointer list-none items-center border-danger text-danger`} data-precs-delete-open>{t('delete')}</summary>
                      <form action={deletePlayerRecord} className="absolute end-0 z-10 mt-2 grid w-72 gap-2 rounded-card border border-danger/40 bg-raised p-3 shadow-lg" data-precs-delete>
                        <input type="hidden" name="id" value={r.id} /><input type="hidden" name="back" value={back} />
                        <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirm" required className="mt-0.5 size-4 accent-accent" />{t('deleteConfirm')}</label>
                        <button className={`${btn} border-danger bg-danger text-white`} data-precs-delete-do>{t('deleteDo')}</button>
                      </form>
                    </details>
                  ) : canMerge(r) ? (
                    <a href="/admin/members/merge" className="text-sm font-semibold text-pitch underline underline-offset-2" data-precs-merge>{t('mergeLink')}</a>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : <p className="rounded-card border border-line bg-raised p-5 text-muted">{t('empty')}</p>}
      <p className="text-xs text-muted">{t('rules')}</p>
    </div>
  );
}
