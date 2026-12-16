import { getTranslations } from 'next-intl/server';
import type { PlayerPass } from '@/lib/pass';
import { CopyId } from './CopyId';
import { PassPhotoEditor } from './PassPhotoEditor';
import { passFrame } from '@/lib/pass';
import { getSupabase } from '@/lib/supabase/server';

/**
 * The player pass on a page (migration 0100): the card (/api/pass, drawn on the server), the player's FA ID as text to
 * copy, and a button to save the card to the phone. `player` is set for an admin looking at someone else's pass.
 */
export async function PassSection({ pass, player, admin = false }: { pass: PlayerPass; player?: string; admin?: boolean }) {
  const t = await getTranslations('pass');
  // the FA ID in the address too, so a browser never shows a card with an older number
  const src = `/api/pass?${new URLSearchParams({ ...(player ? { player } : {}), v: pass.faId ?? '-' })}`;
  const name = `${pass.firstName} ${pass.lastName}`;
  // 0103: adjust the photo on the pass (the player their own, an admin any): the saved framing and the photo's address
  const supabase = pass.photoPath ? await getSupabase() : null;
  const [{ data: fr }, signed] = supabase ? await Promise.all([
    supabase.from('players').select('photo_zoom, photo_x, photo_y, photo_opacity, photo_vivid, photo_tone').eq('id', pass.playerId).maybeSingle().then((r) => (r.error ? { data: null } : r)),
    supabase.storage.from('player-photos').createSignedUrl(pass.photoPath!, 3600),
  ]) : [{ data: null }, null];
  const photoUrl = signed?.data?.signedUrl ?? null;
  const row = (fr ?? null) as Record<string, unknown> | null;
  const frame = passFrame({ get: (k) => row?.[`photo_${k}`] ?? null });
  const ed = Object.fromEntries((['title', 'lead', 'zoom', 'opacity', 'vivid', 'tone', 'natural', 'green', 'mono', 'drag', 'auto', 'save', 'saved', 'reset', 'error', 'preview'] as const).map((k) => [k, t(`ed_${k}` as 'ed_title')])) as Parameters<typeof PassPhotoEditor>[0]['labels'];
  return (
    <section className="grid gap-5 overflow-hidden rounded-card border border-line bg-raised p-5 sm:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] sm:items-center sm:p-6" aria-labelledby="pass-h" data-player-pass={pass.faId ?? 'none'}>
      <a href={src} target="_blank" rel="noopener" className="mx-auto block w-full max-w-[17rem] overflow-hidden rounded-[1.4rem] shadow-[0_18px_40px_-12px_rgba(0,0,0,.55)] ring-1 ring-black/10 transition hover:-translate-y-0.5">
        {/* eslint-disable-next-line @next/next/no-img-element -- a drawn PNG from our own route */}
        <img src={src} alt={t('imgAlt', { name })} width={1000} height={1600} className="block h-auto w-full bg-ink-950" loading="lazy" />
      </a>
      <div className="grid content-center gap-3">
        <div>
          <h2 id="pass-h" className="font-display text-2xl font-extrabold">{admin ? t('adminTitle', { name }) : t('title')}</h2>
          <p className="mt-1 text-muted">{admin ? t('adminLead') : t('lead')}</p>
        </div>
        <div className="rounded-card bg-surface p-4" data-fa-id={pass.faId ?? ''}>
          <p className="text-xs font-black uppercase tracking-widest text-muted">{t('idLabel')}</p>
          {pass.faId ? (
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <b className="font-display text-3xl font-black tabular-nums tracking-wider" dir="ltr">{pass.faId}</b>
              <CopyId id={pass.faId} label={t('copy')} done={t('copied')} />
            </div>
          ) : <p className="mt-1 text-sm font-semibold">{admin ? t('idMissingAdmin') : t('idMissing')}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`${src}&download=1`} download className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 font-display font-bold text-on-accent hover:brightness-110" data-pass-download>
            <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14" /></svg>{t('download')}</a>
          <a href={src} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center rounded-full border border-line px-5 font-bold hover:border-fg">{t('openFull')}</a>
        </div>
        {!admin ? (pass.photoPath ? <p className="text-xs text-muted">{t('photoHint')}</p>
          : <a href="#photo" className="w-fit rounded-control bg-gold px-3 py-2 text-sm font-bold text-ink-950" data-pass-add-photo>{t('addPhoto')}</a>) : null}
      </div>
      {row && photoUrl ? (
        <details className="rounded-card border border-line p-4 sm:col-span-2" data-pass-adjust>
          <summary className="cursor-pointer font-display font-extrabold">{t('ed_open')}</summary>
          <div className="mt-4"><PassPhotoEditor player={player} photoUrl={photoUrl} initial={frame} labels={ed} /></div>
        </details>
      ) : null}
    </section>
  );
}
