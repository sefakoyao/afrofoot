import { getLocale, getTranslations } from 'next-intl/server';
import { LOCALE_LABELS, TIME_ZONE, isLocale } from '@afrofoot/i18n';
import { hideRecording, hideTasoStream, saveLiveChannel, saveLivePosts, setMatchStream } from '@/app/actions/federation';
import { webUrl } from '@/lib/env';
import { getSupabase } from '@/lib/supabase/server';

type Game = { external_id: string; kickoff_at: string | null; home_name: string; away_name: string; category: string | null; competition: string | null };

/**
 * Admin or Coach → Palloliitto → Live streams (migration 0104): the club's games from 14 days ago to 5 weeks ahead (the
 * Palloliitto results service, as on the website), each with its Veo link. The game's page on the website shows it.
 */
export async function LiveStreams({ admin = false }: { admin?: boolean }) {
  const [t, rawLocale, supabase] = await Promise.all([getTranslations('fed'), getLocale(), getSupabase()]);
  if (!supabase) return null;
  const from = new Date(Date.now() - 14 * 86400000).toISOString(), to = new Date(Date.now() + 35 * 86400000).toISOString();
  const [{ data: games }, { data: streams, error }, { data: liveRow }, { data: postsRow }, { data: socialRow }, { data: recRows }] = await Promise.all([
    supabase.from('public_league_fixtures').select('external_id, kickoff_at, home_name, away_name, category, competition').or('home_is_club.eq.true,away_is_club.eq.true')
      .gte('kickoff_at', from).lte('kickoff_at', to).order('kickoff_at').limit(40),
    supabase.from('match_streams').select('match_external_id, url'),
    supabase.from('site_settings').select('value').eq('key', 'live').maybeSingle(),
    // "We're LIVE" posts (0105, not public: admins read them) and the platforms switched on for automatic posting (0071)
    admin ? supabase.from('site_settings').select('value').eq('key', 'live_posts').maybeSingle() : Promise.resolve({ data: null }),
    admin ? supabase.from('site_settings').select('value').eq('key', 'social_posting').maybeSingle() : Promise.resolve({ data: null }),
    // the recordings kept on the game pages (0149); none before that migration
    supabase.from('match_recordings').select('youtube_id, hidden, match_external_id, federation_matches!inner(home_name, away_name, kickoff_at)').order('created_at', { ascending: false }).limit(40),
  ]);
  const postsOn = (postsRow?.value as { on?: unknown } | null)?.on === true;
  const platforms = Object.entries((socialRow?.value ?? {}) as Record<string, unknown>).filter(([, v]) => v === true).map(([k]) => k);
  // the club's YouTube channel: during a game its live stream plays on the game page, with no link per game
  const live = (liveRow?.value ?? {}) as { youtube_channel?: string; youtube_label?: string | null };
  const channel = typeof live.youtube_channel === 'string' && /^UC[\w-]{22}$/.test(live.youtube_channel) ? live.youtube_channel : null;
  const tag = isLocale(rawLocale) ? LOCALE_LABELS[rawLocale].intl : 'en-GB';
  const when = new Intl.DateTimeFormat(tag, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: TIME_ZONE });
  const url = new Map(((streams ?? []) as { match_external_id: string; url: string }[]).map((s) => [s.match_external_id, s.url]));
  const list = (games ?? []) as Game[];
  // the stream links teams added in Taso (0150); none before that migration
  const { data: tasoRows } = list.length ? await supabase.from('federation_matches').select('external_id, stream_url, stream_hidden').in('external_id', list.map((g) => g.external_id)).not('stream_url', 'is', null) : { data: [] };
  const taso = new Map(((tasoRows ?? []) as { external_id: string; stream_url: string; stream_hidden: string | null }[]).map((r) => [r.external_id, r]));
  const recs = (recRows ?? []) as unknown as { youtube_id: string; hidden: boolean; match_external_id: string; federation_matches: { home_name: string; away_name: string; kickoff_at: string | null } }[];
  const field = 'min-h-10 w-full min-w-0 rounded-control border border-line bg-raised px-3 text-sm';
  return (
    <section id="live" className="scroll-mt-24 rounded-card border border-line bg-raised p-4 sm:p-6" aria-labelledby="live-h" data-live-streams>
      <h2 id="live-h" className="font-display text-xl font-extrabold">{t('liveTitle')}</h2>
      <p className="mt-1 text-sm text-muted">{t('liveLead')}</p>
      <div className={`mt-4 grid gap-2 rounded-card border-2 p-4 ${channel ? 'border-accent bg-accent/5' : 'border-dashed border-line'}`} data-live-channel={channel ?? ''}>
        <p className="font-display font-extrabold">{t('ytTitle')} {channel ? <span className="ms-1 rounded-full bg-accent px-2 py-0.5 align-middle text-xs font-bold text-on-accent">{t('ytOn')}</span> : null}</p>
        <p className="text-sm text-muted">{channel ? t('ytOnLead') : t('ytLead')}</p>
        {channel ? <a href={`https://www.youtube.com/channel/${channel}`} target="_blank" rel="noopener" className="w-fit text-sm font-semibold text-pitch underline" dir="ltr">{live.youtube_label || channel} ↗</a> : null}
        {admin ? (
          <form action={saveLiveChannel} className="flex flex-wrap items-center gap-2">
            <input name="channel" defaultValue={live.youtube_label || channel || ''} placeholder={t('ytPlaceholder')} dir="ltr" aria-label={t('ytTitle')} className={`${field} flex-1 basis-72`} data-yt-input />
            <button className="min-h-10 rounded-full bg-accent px-4 text-sm font-bold text-on-accent hover:brightness-110" data-yt-save>{t('liveSave')}</button>
          </form>
        ) : null}
        <p className="text-xs text-muted">{t('ytHow')}</p>
      </div>
      {admin && postsRow ? (
        <form action={saveLivePosts} className={`mt-3 grid gap-2 rounded-card border-2 p-4 ${postsOn ? 'border-danger/60 bg-danger/5' : 'border-dashed border-line'}`} data-live-posts={postsOn ? 'on' : 'off'}>
          <label className="flex items-start gap-3">
            <input type="checkbox" name="on" defaultChecked={postsOn} className="mt-1 size-5 shrink-0 accent-accent" data-live-posts-on />
            <span className="grid gap-1">
              <span className="font-display font-extrabold"><span className="me-1 rounded-full bg-danger px-2 py-0.5 align-middle text-xs font-extrabold text-white">● LIVE</span> {t('lpTitle')}</span>
              <span className="text-sm text-muted">{t('lpLead')}</span>
            </span>
          </label>
          <p className="text-sm" data-live-posts-platforms>
            {platforms.length ? t('lpPlatforms', { list: platforms.map((p) => t(`lp_${p}` as 'lp_facebook')).join(', ') }) : <span className="font-semibold text-danger">{t('lpNoPlatforms')}</span>}{' '}
            <a href="/admin/content/social" className="font-semibold text-pitch underline">{t('lpSocial')}</a>
          </p>
          <button className="min-h-10 w-fit rounded-full bg-accent px-4 text-sm font-bold text-on-accent hover:brightness-110" data-live-posts-save>{t('liveSave')}</button>
        </form>
      ) : null}
      <p className="mt-4 text-sm font-semibold">{t('liveOrPerGame')}</p>
      {error ? <p className="mt-3 rounded-control bg-gold p-3 text-sm font-semibold text-ink-950">{t('liveNotReady')}</p>
        : list.length === 0 ? <p className="mt-3 text-muted">{t('liveNone')}</p> : (
          <ul className="mt-4 grid gap-3">
            {list.map((g) => {
              const current = url.get(g.external_id) ?? '';
              const link = taso.get(g.external_id), off = !!link && link.stream_hidden === link.stream_url;
              return (
                <li key={g.external_id} className={`grid gap-2 rounded-card border p-3 ${current ? 'border-accent bg-accent/5' : 'border-line'}`} data-live-game={g.external_id}>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <b className="font-display"><bdi>{g.home_name}</bdi> – <bdi>{g.away_name}</bdi></b>
                    <span className="text-sm text-muted">{g.kickoff_at ? when.format(new Date(g.kickoff_at)) : ''}{g.category ?? g.competition ? ` · ${g.category ?? g.competition}` : ''}</span>
                    {current ? <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-on-accent" data-live-set>{t('liveSet')}</span> : null}
                    <a href={`${webUrl()}/results/${encodeURIComponent(g.external_id)}`} target="_blank" rel="noopener" className="ms-auto text-sm font-semibold text-pitch underline">{t('liveOnSite')} ↗</a>
                  </div>
                  {link ? (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-control bg-surface px-3 py-1 text-sm" data-taso={g.external_id} data-taso-hidden={off || undefined}>
                      <span className={off ? 'text-muted' : 'font-semibold'}>{t('tasoLink')}</span>
                      <a href={link.stream_url} target="_blank" rel="noopener noreferrer" className="min-w-0 max-w-full truncate font-semibold text-pitch underline" dir="ltr">{new URL(link.stream_url).hostname} ↗</a>
                      {off ? <span className="rounded-full bg-line px-2 py-0.5 text-xs font-bold text-muted">{t('recHidden')}</span> : null}
                      <form action={hideTasoStream} className="ms-auto"><input type="hidden" name="game" value={g.external_id} /><input type="hidden" name="hidden" value={off ? '0' : '1'} />
                        <button className={`min-h-9 font-semibold underline ${off ? 'text-pitch' : 'text-danger'}`} data-taso-toggle>{off ? t('recShow') : t('recHide')}</button></form>
                    </div>
                  ) : null}
                  <form action={setMatchStream} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="game" value={g.external_id} />
                    <input name="url" defaultValue={current} placeholder={t('livePlaceholder')} dir="ltr" className={`${field} flex-1 basis-72`} aria-label={t('liveLabel', { game: `${g.home_name} – ${g.away_name}` })} data-live-url />
                    <button className="min-h-10 rounded-full bg-accent px-4 text-sm font-bold text-on-accent hover:brightness-110" data-live-save>{t('liveSave')}</button>
                  </form>
                  {current ? (
                    <form action={setMatchStream}><input type="hidden" name="game" value={g.external_id} /><input type="hidden" name="url" value="" />
                      <button className="text-sm font-semibold text-danger underline" data-live-remove>{t('liveRemove')}</button></form>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      <p className="mt-3 text-xs text-muted">{t('liveHow')}</p>
      <div id="recordings" className="mt-6 scroll-mt-24 border-t border-line pt-4" data-recordings={recs.length}>
        <h3 className="font-display text-lg font-extrabold">{t('recTitle')}</h3>
        <p className="mt-1 text-sm text-muted">{t('recLead')}</p>
        {recs.length === 0 ? <p className="mt-3 text-sm text-muted">{t('recNone')}</p> : (
          <ul className="mt-3 divide-y divide-line">
            {recs.map((r) => (
              <li key={r.youtube_id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm" data-recording={r.youtube_id} data-hidden={r.hidden || undefined}>
                <b className={r.hidden ? 'text-muted' : ''}><bdi>{r.federation_matches.home_name}</bdi> – <bdi>{r.federation_matches.away_name}</bdi></b>
                <span className="text-muted">{r.federation_matches.kickoff_at ? when.format(new Date(r.federation_matches.kickoff_at)) : ''}</span>
                {r.hidden ? <span className="rounded-full bg-line px-2 py-0.5 text-xs font-bold text-muted">{t('recHidden')}</span> : null}
                <span className="ms-auto flex items-center gap-3">
                  <a href={`https://www.youtube.com/watch?v=${r.youtube_id}`} target="_blank" rel="noopener" className="font-semibold text-pitch underline">YouTube ↗</a>
                  <form action={hideRecording}><input type="hidden" name="video" value={r.youtube_id} /><input type="hidden" name="hidden" value={r.hidden ? '0' : '1'} />
                    <button className={`min-h-9 font-semibold underline ${r.hidden ? 'text-pitch' : 'text-danger'}`} data-rec-toggle>{r.hidden ? t('recShow') : t('recHide')}</button></form>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
