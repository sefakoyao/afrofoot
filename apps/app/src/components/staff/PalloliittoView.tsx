import { getTranslations } from 'next-intl/server';
import { linkFederationPlayer, setFederationPlayerHidden, setPlayerMarket } from '@/app/actions/federation';
import { ResultBanner } from '@/components/ResultBanner';
import { LiveStreams } from './LiveStreams';
import { WebsitePhotoForm } from './WebsitePhotoForm';
import type { Scope } from '@/lib/staff';
import { mediaUrl as publicUrl } from '@/lib/media';
import { getSupabase } from '@/lib/supabase/server';

type FedPlayer = { external_id: string; display_name: string; shirt_number: number | null; position: string | null; player_id: string | null; hidden: boolean; on_roster: boolean };
type AppPlayer = { id: string; first_name: string; last_name: string; website_hidden: boolean; status: string; market_value_eur?: number | null; market_value_public?: boolean; open_to_offers?: boolean };

/** Letters only, lower case, without accents: "Jäkälä-Ahmed" and "jakala ahmed" compare equal. */
const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).sort().join(' ');

/**
 * Admin → People, coach → Teams & events: Palloliitto players (migration 0041): the players registered with Palloliitto. Admins link each one to
 * the app player (a same-name player is suggested, nothing is linked until saved) and hide or show them on the website;
 * coaches see the list, numbers, goals and who is linked (RLS: coach_read; only admins write).
 */
export async function PalloliittoView({ sp, scope }: { sp: Record<string, string | string[] | undefined>; scope: Scope }) {
  const admin = scope.area === 'admin';
  const [t, supabase] = await Promise.all([getTranslations('fed'), getSupabase()]);
  const [{ data: fed }, { data: app }, { data: stats }] = supabase ? await Promise.all([
    supabase.from('federation_players').select('external_id, display_name, shirt_number, position, player_id, hidden, on_roster').order('on_roster', { ascending: false }).order('shirt_number', { nullsFirst: false }).order('display_name'),
    // with the market value and "Open to offers" (0109) for admins; before that migration without them
    admin
      ? supabase.from('players').select('id, first_name, last_name, website_hidden, status, market_value_eur, market_value_public, open_to_offers').neq('status', 'alumni').order('last_name')
        .then(async (r) => (r.error ? { data: (await supabase.from('players').select('id, first_name, last_name, website_hidden, status').neq('status', 'alumni').order('last_name')).data as AppPlayer[] | null } : { data: r.data as AppPlayer[] | null }))
      : supabase.from('players').select('id, first_name, last_name, website_hidden, status').neq('status', 'alumni').order('last_name'),
    supabase.from('federation_player_stats').select('player_external_id, goals, appearances'),
  ]) : [{ data: [] }, { data: [] }, { data: [] }];
  // the website pictures (0110), read on their own: before that migration the page works without them
  const pics = admin && supabase ? await supabase.from('federation_players').select('external_id, website_photo') : null;
  const picture = pics && !pics.error ? new Map((pics.data as { external_id: string; website_photo: string | null }[]).map((r) => [r.external_id, r.website_photo])) : null;
  const fedPlayers = (fed ?? []) as FedPlayer[];
  const appPlayers = (app ?? []) as AppPlayer[];
  const byId = new Map(appPlayers.map((p) => [p.id, p]));
  const linkedIds = new Set(fedPlayers.map((f) => f.player_id).filter(Boolean));
  const byName = new Map(appPlayers.map((p) => [norm(`${p.first_name} ${p.last_name}`), p]));
  // all-time league and cup totals per Palloliitto player (friendlies are never stored), as the website's top scorers
  const latest = new Map<string, { goals: number; appearances: number }>();
  for (const s of (stats ?? []) as { player_external_id: string; goals: number; appearances: number }[]) {
    const cur = latest.get(s.player_external_id) ?? { goals: 0, appearances: 0 };
    latest.set(s.player_external_id, { goals: cur.goals + s.goals, appearances: cur.appearances + s.appearances });
  }
  const linked = fedPlayers.filter((f) => f.player_id).length;
  // shown on the website: on the current roster, not hidden by the club, and not removed by the player (view public_squad)
  const isShown = (f: FedPlayer) => f.on_roster && !f.hidden && !(f.player_id && byId.get(f.player_id)?.website_hidden);
  const shown = fedPlayers.filter(isShown).length;
  const select = 'min-h-10 w-full rounded-control border border-line bg-raised px-2 text-sm';
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <header>
        <h1 className="font-display text-2xl font-extrabold">{t('linkTitle')}</h1>
        <p className="mt-1 text-muted">{admin ? t('linkLead') : t('coachLead')}</p>
      </header>
      <ResultBanner ns="fed" result={sp.result} />
      <LiveStreams admin={admin} />
      {fedPlayers.length === 0 ? <p className="rounded-card border border-line bg-raised p-6 text-muted">{t('empty')}</p> : (
        <section className="rounded-card border border-line bg-raised p-4 sm:p-6" data-fed-players>
          <p className="mb-3 text-sm font-semibold" data-link-counts>{t('counts', { total: fedPlayers.length, linked, shown })}</p>
          <ul className="divide-y divide-line">
            {fedPlayers.map((f) => {
              const current = f.player_id ? byId.get(f.player_id) : undefined;
              const guess = !f.player_id ? byName.get(norm(f.display_name)) : undefined;
              const suggestion = guess && !linkedIds.has(guess.id) ? guess : undefined;
              const st = latest.get(f.external_id);
              return (
                <li key={f.external_id} className={`grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] sm:items-center ${sp.player === f.external_id ? 'rounded-control bg-accent/10 px-2' : ''} ${f.on_roster ? '' : 'opacity-60'}`} data-fed-player={f.display_name}>
                  <div>
                    <p className="font-semibold"><bdi>{f.display_name}</bdi>{f.shirt_number !== null ? <span className="ms-2 text-muted" dir="ltr">#{f.shirt_number}</span> : null}</p>
                    <p className="text-xs text-muted">{[f.position, st ? t('statsShort', { goals: st.goals, games: st.appearances }) : null].filter(Boolean).join(' · ')}
                      {isShown(f) ? <span className="ms-2 rounded-full bg-accent/20 px-2 py-0.5 font-bold text-pitch" data-shown>{t('onWebsite')}</span>
                        : <span className="ms-2 rounded-full bg-line px-2 py-0.5 font-bold" data-not-shown>{[!f.on_roster ? t('offRoster') : null, f.hidden ? t('hiddenByAdmin') : null, f.on_roster && !f.hidden ? t('removedSelf') : null].filter(Boolean).join(' · ')}</span>}</p>
                    {/* former players too: they can still appear among the all-time top scorers (migration 0043) */}
                    {admin ? <form action={setFederationPlayerHidden} className="mt-1">
                      <input type="hidden" name="external_id" value={f.external_id} /><input type="hidden" name="hidden" value={f.hidden ? 'false' : 'true'} />
                      <button className="text-xs font-semibold text-pitch underline underline-offset-2" data-hide-toggle>{f.hidden ? t('show') : t('hide')}</button>
                    </form> : null}
                  </div>
                  {!admin ? (
                    <p className="text-sm" data-linked={!!f.player_id}>{f.player_id ? <><span className="text-muted">{t('linkedTo')}</span> <bdi className="font-semibold">{current ? `${current.first_name} ${current.last_name}` : t('linkedOther')}</bdi></> : <span className="text-muted">{t('notLinked')}</span>}</p>
                  ) : <form action={linkFederationPlayer} className="flex gap-2">
                    <input type="hidden" name="external_id" value={f.external_id} />
                    <label className="sr-only" htmlFor={`link-${f.external_id}`}>{t('colApp')}</label>
                    <select id={`link-${f.external_id}`} name="player_id" defaultValue={f.player_id ?? suggestion?.id ?? ''} className={select}>
                      <option value="">{t('notLinked')}</option>
                      {appPlayers.map((p) => (
                        <option key={p.id} value={p.id} disabled={linkedIds.has(p.id) && p.id !== f.player_id}>
                          {p.first_name} {p.last_name}{suggestion?.id === p.id ? ` (${t('suggested')})` : ''}
                        </option>
                      ))}
                    </select>
                    <button className="min-h-10 shrink-0 rounded-full bg-accent px-4 text-sm font-bold text-on-accent hover:brightness-110" data-link-save>{t('save')}</button>
                  </form>}
                  {/* the picture on the website's player card (0110) */}
                  {picture && f.on_roster ? <WebsitePhotoForm player={f.external_id} name={f.display_name} current={picture.get(f.external_id) ? publicUrl(picture.get(f.external_id)!) : null} /> : null}
                  {/* the market value and "Open to offers" (0109), for a player linked to the club's records */}
                  {admin && current && 'market_value_eur' in current ? (
                    <form action={setPlayerMarket} id={`fp-${f.external_id}`} className="grid scroll-mt-24 gap-2 rounded-control bg-surface p-3 sm:col-span-2 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_auto] sm:items-center" data-market-form={f.display_name}>
                      <input type="hidden" name="external_id" value={f.external_id} /><input type="hidden" name="player_id" value={current.id} />
                      <label className="grid gap-1 text-xs font-semibold">{t('mValue')}
                        <input name="value" inputMode="numeric" defaultValue={current.market_value_eur ?? ''} placeholder="15000" maxLength={12} className={select} data-market-value /></label>
                      <div className="grid gap-1 text-sm">
                        <label className="flex items-start gap-2"><input type="checkbox" name="public" defaultChecked={!!current.market_value_public} className="mt-1 size-4 accent-accent" data-market-public /><span>{t('mPublic')}</span></label>
                        <label className="flex items-start gap-2"><input type="checkbox" name="open" defaultChecked={!!current.open_to_offers} className="mt-1 size-4 accent-accent" data-market-open /><span>{t('mOpen')}</span></label>
                      </div>
                      <button className="min-h-10 rounded-full border-2 border-fg px-4 text-sm font-bold hover:border-accent" data-market-save>{t('save')}</button>
                    </form>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
