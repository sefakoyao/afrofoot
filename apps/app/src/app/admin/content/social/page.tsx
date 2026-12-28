import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { LOCALE_LABELS, TIME_ZONE, isLocale } from '@afrofoot/i18n';
import { cancelPost, markPosted, postNow, removePost, retryPost, saveSocialSettings } from '@/app/actions/social';
import { REMOVABLE_BY_APP } from '@/lib/social/publish';
import { CopyButton } from '@/components/CopyButton';
import { ResultBanner } from '@/components/ResultBanner';
import { requireArea } from '@/lib/auth';
import { checkLinkedIn, linkedinConfig } from '@/lib/social/linkedin';
import { checkConnection } from '@/lib/social/meta';
import { checkX } from '@/lib/social/x';
import { getSupabase } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> { return { title: (await getTranslations('social'))('title') }; }

type Platform = 'facebook' | 'instagram' | 'linkedin' | 'x' | 'tiktok';
type Post = { id: string; platform: Platform; caption: string; status: string; post_at: string | null; posted_at: string | null; external_url: string | null; error: string | null; news_posts: { title: string } | null;
  /** 0105: a "We're LIVE" post of a game */ match_external_id?: string | null; federation_matches?: { home_name: string; away_name: string } | null;
  /** 0102: a post taken down again */ external_id?: string | null; removed_at?: string | null; removed_how?: string | null; profiles?: { first_name: string; last_name: string } | null };
const PF: Record<Platform, string> = { facebook: 'bg-[#1877F2] text-white', instagram: 'bg-gradient-to-r from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white', linkedin: 'bg-[#0A66C2] text-white', x: 'bg-ink-950 text-white', tiktok: 'bg-ink-950 text-white' };
const CHIP: Record<string, string> = { posted: 'bg-accent/15 text-pitch', failed: 'bg-danger/10 text-danger', posting: 'bg-gold text-ink-950', waiting: 'bg-line/60', scheduled: 'bg-line/60', cancelled: 'bg-line/60 text-muted', removed: 'bg-ink-950 text-white' };

/**
 * Admin → Website → Social media (content assistant step 2, migration 0071): the Facebook Page and Instagram account the
 * server key reaches, automatic posting on / off per platform, whether the 10-minute job is set up, and every queued post
 * with its outcome (posted with a link, failed with the reason, waiting) and Post now / Retry / Cancel.
 */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireArea('admin');
  const sp = await searchParams;
  const [t, locale, supabase, conn, li, xa] = await Promise.all([getTranslations('social'), getLocale(), getSupabase(), checkConnection(), checkLinkedIn(), checkX()]);
  const [settings, job, posts] = supabase ? await Promise.all([
    supabase.from('site_settings').select('value').eq('key', 'social_posting').maybeSingle(),
    supabase.rpc('social_job_status'),
    // with who removed a post (0102); before that migration, without
    // and with the game of a "We're LIVE" post (0105)
    supabase.from('social_posts').select('id, platform, caption, status, post_at, posted_at, external_url, external_id, error, removed_at, removed_how, match_external_id, news_posts(title), federation_matches(home_name, away_name), profiles:removed_by(first_name, last_name)').order('post_at', { ascending: false, nullsFirst: false }).limit(60)
      .then((r) => (r.error ? supabase.from('social_posts').select('id, platform, caption, status, post_at, posted_at, external_url, external_id, error, removed_at, removed_how, news_posts(title), profiles:removed_by(first_name, last_name)').order('post_at', { ascending: false, nullsFirst: false }).limit(60) : r))
      .then((r) => (r.error ? supabase.from('social_posts').select('id, platform, caption, status, post_at, posted_at, external_url, error, news_posts(title)').order('post_at', { ascending: false, nullsFirst: false }).limit(60) : r)),
  ]) : [null, null, null];
  const on = (settings?.data?.value ?? {}) as Record<string, boolean>;
  const j = ((job?.data ?? []) as { secret_set: boolean; http_ready: boolean; scheduled: boolean }[])[0];
  const jobReady = !!j && j.secret_set && j.http_ready && j.scheduled;
  const rows = (posts?.data ?? []) as unknown as Post[];
  const tag = isLocale(locale) ? LOCALE_LABELS[locale].intl : 'en-GB';
  const when = (iso: string | null) => (iso ? new Intl.DateTimeFormat(tag, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: TIME_ZONE }).format(new Date(iso)) : '');
  const reason = (e?: string) => (!e ? '' : e.startsWith('missing:') ? t('missing', { names: e.slice(8) }) : e === 'noInstagram' ? t('noInstagram') : t('refusedBy', { reason: e }));
  const btn = 'inline-flex min-h-10 items-center rounded-full border border-line bg-raised px-4 text-sm font-bold hover:border-accent';
  const dot = (ok: boolean) => <span className={`size-2.5 shrink-0 rounded-full ${ok ? 'bg-accent' : 'bg-danger'}`} aria-hidden />;

  // LinkedIn keys expire after 60 days: warn two weeks before the date set in LINKEDIN_TOKEN_EXPIRES
  const liExp = linkedinConfig().expires;
  const liDays = liExp && /^\d{4}-\d{2}-\d{2}$/.test(liExp) ? Math.floor((Date.parse(`${liExp}T23:59:59Z`) - Date.now()) / 86_400_000) : null;
  const connected = (who: React.ReactNode) => <p className="flex items-center gap-2 font-semibold">{dot(true)}<span>{t('connectedTo')} {who}</span></p>;
  const notConnected = (e?: string) => <p className="flex items-start gap-2">{dot(false)}<span>{reason(e)}</span></p>;
  const card = (p: Platform, status: React.ReactNode, toggle: boolean) => (
    <li className="grid content-start gap-3 rounded-card border border-line bg-raised p-4" data-connection={p}>
      <span className={`w-fit rounded-full px-3 py-0.5 text-xs font-bold ${PF[p]}`}>{t(`pf_${p}`)}</span>
      <div className="text-sm">{status}</div>
      {toggle ? (
        <label className="flex items-center gap-2 font-semibold">
          <input type="checkbox" name={p} defaultChecked={on[p] === true} className="size-5 accent-accent" data-auto={p} />{t('auto')}
        </label>
      ) : null}
    </li>
  );

  return (
    <div className="grid gap-5">
      <header className="rounded-card border border-line bg-raised p-5">
        <h1 className="font-display text-3xl font-extrabold">{t('title')}</h1>
        <p className="mt-1 text-muted">{t('lead')}</p>
      </header>
      <ResultBanner ns="social" result={sp.result} />

      <form action={saveSocialSettings} className="grid gap-3 rounded-card border border-line bg-raised p-5" aria-labelledby="conn-h">
        <h2 id="conn-h" className="font-display text-xl font-extrabold">{t('connections')}</h2>
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {card('facebook', conn.facebook.ok
            ? connected(conn.facebook.link ? <a href={conn.facebook.link} target="_blank" rel="noreferrer" className="text-pitch underline">{conn.facebook.name}</a> : conn.facebook.name)
            : notConnected(conn.facebook.error), conn.facebook.ok)}
          {card('instagram', conn.instagram.ok ? connected(`@${conn.instagram.username}`) : notConnected(conn.instagram.error), conn.instagram.ok)}
          {card('linkedin', li.ok ? (
            <>
              {connected(li.name)}
              {liDays !== null && liDays <= 14 ? <p className="mt-2 rounded-card bg-gold p-2 text-sm font-semibold text-ink-950" data-linkedin-expiry>{liDays < 0 ? t('linkedinExpired') : t('linkedinExpires', { days: liDays })}</p> : null}
            </>
          ) : notConnected(li.error), li.ok)}
          {card('x', xa.ok ? connected(`@${xa.username}`) : notConnected(xa.error), xa.ok)}
          {card('tiktok', <p className="text-muted" data-tiktok-manual>{t('tiktokManual')}</p>, false)}
        </ul>
        <p className={`flex items-start gap-2 text-sm ${jobReady ? '' : 'text-danger'}`} data-job={jobReady ? 'ready' : 'missing'}>{dot(jobReady)}<span>{jobReady ? t('jobReady') : t('jobMissing')}</span></p>
        <p className="text-xs text-muted">{t('setupHint')}</p>
        {conn.facebook.ok || conn.instagram.ok || li.ok || xa.ok ? <button className="w-fit rounded-full bg-accent px-5 py-2.5 font-bold text-on-accent">{t('save')}</button> : null}
      </form>

      <section className="grid gap-3" aria-labelledby="posts-h">
        <h2 id="posts-h" className="font-display text-xl font-extrabold">{t('posts')}</h2>
        {rows.length === 0 ? <p className="rounded-card border border-line bg-raised p-4 text-muted">{t('none')}</p> : (
          <ul className="grid gap-3">
            {rows.map((p) => {
              const open = ['waiting', 'scheduled', 'failed'].includes(p.status);
              const canPost = open && p.platform !== 'tiktok';
              return (
                <li key={p.id} className="grid gap-2 rounded-card border border-line bg-raised p-4" data-social-post={p.id} data-status={p.status} data-platform={p.platform}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${PF[p.platform]}`}>{t(`pf_${p.platform}`)}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${CHIP[p.status] ?? ''}`}>{p.status === 'waiting' && p.platform === 'tiktok' ? t('st_byHand') : p.status === 'waiting' && !on[p.platform] ? t('st_waitingConnection') : t(`st_${p.status}` as 'st_posted')}</span>
                    <span className="text-sm text-muted">{p.status === 'posted' ? when(p.posted_at) : when(p.post_at)}</span>
                  </div>
                  {p.match_external_id ? (
                    <p className="flex flex-wrap items-center gap-2 font-bold" data-live-post={p.match_external_id}>
                      <span className="rounded-full bg-danger px-2 py-0.5 text-xs font-extrabold text-white">● {t('liveTag')}</span>
                      {p.federation_matches ? <span><bdi>{p.federation_matches.home_name}</bdi> – <bdi>{p.federation_matches.away_name}</bdi></span> : null}
                    </p>
                  ) : <p className="font-bold">{p.news_posts?.title}</p>}
                  {p.match_external_id && ['waiting', 'scheduled'].includes(p.status) ? <p className="text-xs text-muted">{t('liveWhen')}</p> : null}
                  <p className="line-clamp-3 whitespace-pre-line text-sm text-muted" dir="auto">{p.caption}</p>
                  {open && p.platform === 'tiktok' ? (
                    // 0081: TikTok by hand until it is connected: the tall picture, the caption, TikTok, then mark as posted
                    <div className="grid gap-3 rounded-card border-2 border-ink-950 bg-surface p-3 sm:grid-cols-[8rem_minmax(0,1fr)]" data-tiktok-helper>
                      <a href={`/api/social/image/${p.id}?tall=1`} target="_blank" rel="noopener" className="block">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`/api/social/image/${p.id}?tall=1`} alt="" loading="lazy" className="aspect-[9/16] w-32 rounded-control border border-line object-cover" />
                      </a>
                      <div className="grid content-start gap-2 text-sm">
                        <p className="font-semibold">{t('tkHow')}</p>
                        <ol className="grid list-decimal gap-1 ps-5 text-muted"><li>{t('tk1')}</li><li>{t('tk2')}</li><li>{t('tk3')}</li><li>{t('tk4')}</li></ol>
                        <div className="flex flex-wrap gap-2">
                          <a href={`/api/social/image/${p.id}?tall=1&download=1`} className={btn} data-tiktok-download>{t('tkDownload')}</a>
                          <CopyButton value={p.caption} label={t('tkCaption')} />
                          <a href="https://www.tiktok.com/tiktokstudio/upload" target="_blank" rel="noopener" className={btn} data-tiktok-open>{t('tkOpen')} ↗</a>
                        </div>
                        <form action={markPosted} className="flex flex-wrap items-end gap-2" data-tiktok-mark>
                          <input type="hidden" name="id" value={p.id} />
                          <label className="grid min-w-0 flex-1 basis-56 gap-1 font-semibold">{t('tkLink')}
                            <input name="url" type="url" inputMode="url" dir="ltr" maxLength={500} placeholder="https://www.tiktok.com/@afrofootclub/…" className="min-h-10 w-full rounded-control border border-line bg-raised px-3 font-normal" /></label>
                          <button className="min-h-10 rounded-full bg-accent px-4 font-bold text-on-accent hover:brightness-110" data-tiktok-posted>{t('tkMark')}</button>
                        </form>
                      </div>
                    </div>
                  ) : null}
                  {p.status === 'removed' ? (
                    <p className="text-sm text-muted" data-removed-note>{t(p.removed_how === 'platform' ? 'removedByApp' : 'removedByHand', { when: when(p.removed_at ?? null), who: p.profiles ? `${p.profiles.first_name} ${p.profiles.last_name}`.trim() : '–' })}</p>
                  ) : null}
                  {p.status === 'cancelled' && p.match_external_id && p.error ? <p className="text-sm text-muted" data-error>{t('liveNotPosted')}</p> : null}
                  {p.status === 'failed' && p.error ? <p className="rounded-card bg-danger/10 p-2 text-sm text-danger" data-error>{t('why', { reason: p.error })}</p> : null}
                  <div className="flex flex-wrap gap-2">
                    {p.match_external_id && !['cancelled', 'removed'].includes(p.status) ? (
                      <><a href={`/api/social/image/${p.id}`} target="_blank" rel="noopener" className={btn} data-live-picture>{t('livePicture')} ↗</a>
                        <a href={`/api/social/image/${p.id}?tall=1&download=1`} className={btn} data-live-story>{t('liveStory')}</a></>
                    ) : null}
                    {p.external_url && p.status !== 'removed' ? <a href={p.external_url} target="_blank" rel="noreferrer" className={btn} data-view>{t('view')}</a> : null}
                    {canPost ? <form action={postNow}><input type="hidden" name="id" value={p.id} /><button className={btn} data-post-now>{t('postNow')}</button></form> : null}
                    {p.status === 'failed' ? <form action={retryPost}><input type="hidden" name="id" value={p.id} /><button className={btn} data-retry>{t('retry')}</button></form> : null}
                    {open ? <form action={cancelPost}><input type="hidden" name="id" value={p.id} /><button className={`${btn} text-danger`} data-cancel>{t('cancel')}</button></form> : null}
                  </div>
                  {p.status === 'posted' ? (() => {
                    // 0102: take a post down again (wrong information): the app deletes it where the platform allows, else the admin does in the app
                    const viaApp = (REMOVABLE_BY_APP as readonly string[]).includes(p.platform) && !!p.external_id;
                    return (
                      <details className="group rounded-card border border-danger/30 open:bg-danger/5" data-remove-post>
                        <summary className="flex min-h-10 cursor-pointer list-none items-center px-3 text-sm font-bold text-danger [&::-webkit-details-marker]:hidden">{t('removeOpen')}</summary>
                        <form action={removePost} className="grid gap-3 px-3 pb-3 text-sm">
                          <input type="hidden" name="id" value={p.id} />
                          <p>{viaApp ? t('removeViaApp', { platform: t(`pf_${p.platform}`) }) : t('removeByHand', { platform: t(`pf_${p.platform}`) })}</p>
                          {!viaApp ? (
                            <>
                              {p.external_url ? <a href={p.external_url} target="_blank" rel="noreferrer" className={`${btn} w-fit`} data-remove-open>{t('removeOpenPost', { platform: t(`pf_${p.platform}`) })} ↗</a> : null}
                              <label className="flex items-start gap-2"><input type="checkbox" name="by_hand" required className="mt-0.5 size-5 accent-accent" data-remove-confirm /><span className="font-semibold">{t('removeConfirm', { platform: t(`pf_${p.platform}`) })}</span></label>
                            </>
                          ) : (
                            <label className="flex items-start gap-2 text-xs text-muted"><input type="checkbox" name="by_hand" className="mt-0.5 size-4 accent-accent" data-remove-anyway /><span>{t('removeAnyway')}</span></label>
                          )}
                          <label className="flex items-start gap-2"><input type="checkbox" name="unpublish" className="mt-0.5 size-5 accent-accent" data-remove-unpublish /><span><span className="font-semibold">{t('removeUnpublish')}</span><span className="block text-xs text-muted">{t('removeUnpublishHint')}</span></span></label>
                          <button className="min-h-10 w-fit rounded-full bg-danger px-5 font-bold text-white hover:brightness-110" data-remove-do>{viaApp ? t('removeDo', { platform: t(`pf_${p.platform}`) }) : t('removeMark')}</button>
                        </form>
                      </details>
                    );
                  })() : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
