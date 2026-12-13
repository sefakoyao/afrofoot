import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { removeMedia, saveMedia, uploadMedia } from '@/app/actions/media';
import { ResultBanner } from '@/components/ResultBanner';
import { MediaFilesPicker } from '@/components/media/MediaFilesPicker';
import { announceablePlayers } from '@/lib/announce';
import { requireArea } from '@/lib/auth';
import { MEDIA_KINDS, MEDIA_LIMITS, PLAYER_MEDIA_KINDS, mediaItems, mediaUrl, type MediaKind } from '@/lib/media';
import { getSupabase } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> { return { title: (await getTranslations('media'))('title') }; }

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '');
const field = 'min-h-11 w-full min-w-0 rounded-control border border-line bg-raised px-3 font-normal';
const kindChip = 'flex min-h-9 cursor-pointer items-center justify-center rounded-full border-2 border-line px-3 text-xs font-bold peer-checked:border-accent peer-checked:bg-accent/15 peer-focus-visible:ring-2 peer-focus-visible:ring-accent';

/**
 * Admin → Website → Media (migration 0097): the club's pictures for announcements. Upload several at once, mark each for
 * the announcement kinds it can be chosen for (new signing, contract extension, farewell, tryout) and optionally a player
 * (that player's pictures come first on Player announcement), filter by kind, remove.
 */
export default async function MediaPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireArea('admin');
  const [sp, t, ta, supabase] = await Promise.all([searchParams, getTranslations('media'), getTranslations('announce'), getSupabase()]);
  if (!supabase) return null;
  const [{ items, ready }, players] = await Promise.all([mediaItems(supabase), announceablePlayers(supabase)]);
  const show = (MEDIA_KINDS as readonly string[]).includes(one(sp.show)) ? (one(sp.show) as MediaKind) : one(sp.show) === 'none' ? 'none' : '';
  const shown = items.filter((m) => (show === 'none' ? m.kinds.length === 0 : !show || m.kinds.includes(show)));
  const playerName = new Map(players.map((p) => [p.id, `${p.first_name} ${p.last_name}`]));
  const kinds = (name: string, checked: (k: MediaKind) => boolean) => (
    <div className="grid grid-cols-2 gap-1.5">
      {MEDIA_KINDS.map((k) => (
        <label key={k} className="relative"><input type="checkbox" name={name} value={k} defaultChecked={checked(k)} className="peer sr-only" /><span className={kindChip}>{ta(`k_${k}`)}</span></label>
      ))}
    </div>
  );
  const playerSelect = (value: string | null) => (
    <select name="player_id" defaultValue={value ?? ''} className={field}>
      <option value="">{t('noPlayer')}</option>
      {players.map((p) => <option key={p.id} value={p.id}>{p.last_name}, {p.first_name}</option>)}
    </select>
  );
  const filter = (key: string, label: string, n: number) => (
    <a key={key} href={key ? `?show=${key}` : '?'} aria-current={show === key ? 'page' : undefined}
      className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border-2 px-3 text-sm font-bold ${show === key ? 'border-accent bg-accent/15' : 'border-line'}`}>{label}<span className="text-xs font-normal text-muted">{n}</span></a>
  );
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <header>
        <h1 className="font-display text-2xl font-extrabold">{t('title')}</h1>
        <p className="mt-1 max-w-3xl text-muted">{t('lead')} <a href="/admin/content/announce" className="font-semibold text-pitch underline">{t('toAnnounce')}</a></p>
      </header>
      <ResultBanner ns="media" result={sp.result} />
      {!ready ? <p role="alert" className="rounded-card bg-gold p-3 text-sm font-semibold text-ink-950" data-media-not-ready>{t('m_notReady')}</p> : null}
      <details open={(ready && items.length === 0) || one(sp.result) === 'm_added' || undefined} className="rounded-card border-2 border-accent bg-raised p-5" data-media-upload>
        <summary className="cursor-pointer font-display text-xl font-extrabold">+ {t('add')}</summary>
        <form action={uploadMedia} className="mt-4 grid gap-4 md:grid-cols-2">
          <input type="hidden" name="show" value={show} />
          <MediaFilesPicker max={MEDIA_LIMITS.files} labels={{ choose: t('choose'), note: t('chooseNote', { n: MEDIA_LIMITS.files }), tooMany: t('tooMany', { n: MEDIA_LIMITS.files }) }} />
          <div className="grid gap-3">
            <fieldset className="grid gap-2"><legend className="text-sm font-semibold">{t('kinds')}</legend>
              {kinds('kinds', (k) => PLAYER_MEDIA_KINDS.includes(k))}
              <span className="text-xs text-muted">{t('kindsHint')}</span></fieldset>
            <label className="grid gap-1 text-sm font-semibold">{t('player')}{playerSelect(null)}<span className="text-xs font-normal text-muted">{t('playerHint')}</span></label>
            <label className="grid gap-1 text-sm font-semibold">{t('caption')}<input name="title" maxLength={MEDIA_LIMITS.title} className={field} placeholder={t('captionHint')} /></label>
            <button className="min-h-11 justify-self-start rounded-full bg-accent px-6 font-display font-bold text-ink-950" data-media-submit>{t('upload')}</button>
          </div>
        </form>
      </details>
      {ready ? (
        <nav className="flex flex-wrap gap-2" aria-label={t('filter')} data-media-filter>
          {filter('', t('all'), items.length)}
          {MEDIA_KINDS.map((k) => filter(k, ta(`k_${k}`), items.filter((m) => m.kinds.includes(k)).length))}
          {filter('none', t('unmarked'), items.filter((m) => m.kinds.length === 0).length)}
        </nav>
      ) : null}
      {ready && shown.length === 0 ? <p className="text-muted">{items.length ? t('emptyFilter') : t('empty')}</p> : null}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4" data-media-list>
        {shown.map((m) => (
          <li key={m.id} className="grid content-start gap-3 rounded-card border border-line bg-raised p-3" data-media-item={m.path}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mediaUrl(m.path)} alt={m.title ?? ''} loading="lazy" className="aspect-[4/5] w-full rounded-control bg-surface object-cover" />
            <p className="text-xs text-muted">{new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'Europe/Helsinki' }).format(new Date(m.created_at))}{m.player_id && playerName.get(m.player_id) ? ` · ${playerName.get(m.player_id)}` : ''}</p>
            <form action={saveMedia} className="grid gap-2">
              <input type="hidden" name="id" value={m.id} /><input type="hidden" name="show" value={show} />
              {kinds('kinds', (k) => m.kinds.includes(k))}
              {playerSelect(m.player_id)}
              <input name="title" maxLength={MEDIA_LIMITS.title} defaultValue={m.title ?? ''} className={field} placeholder={t('captionHint')} aria-label={t('caption')} />
              <button className="min-h-10 justify-self-start rounded-full border-2 border-fg px-4 text-sm font-bold" data-media-save>{t('save')}</button>
            </form>
            <details className="text-sm">
              <summary className="cursor-pointer font-semibold text-danger">{t('remove')}</summary>
              <form action={removeMedia} className="mt-2 grid gap-2">
                <input type="hidden" name="id" value={m.id} /><input type="hidden" name="show" value={show} />
                <p className="text-xs text-muted">{t('removeNote')}</p>
                <button className="min-h-9 justify-self-start rounded-full border border-danger px-3 text-xs font-bold text-danger hover:bg-danger/10" data-media-remove>{t('removeConfirm')}</button>
              </form>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
