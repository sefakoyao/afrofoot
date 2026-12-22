'use client';

import { useActionState, useState } from 'react';
import { useTranslations } from 'next-intl';
import { saveWebsitePhoto, type WebsitePhotoState } from '@/app/actions/website-photo';

/** Cuts the chosen picture to the card's 4:5 (centred, the top kept) and shrinks it in the browser: a small upload, no location data. */
async function shrink(file: File): Promise<File> {
  const bmp = await createImageBitmap(file);
  const w = Math.min(bmp.width, bmp.height * 0.8), h = w / 0.8, out = Math.min(960, Math.round(w));
  const c = document.createElement('canvas'); c.width = out; c.height = Math.round(out / 0.8);
  c.getContext('2d')!.drawImage(bmp, (bmp.width - w) / 2, 0, w, h, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('shrink'))), 'image/jpeg', 0.88));
  return new File([blob], 'player.jpg', { type: 'image/jpeg' });
}

/**
 * Admin → Palloliitto players: the picture on the website's player card (migration 0110). Public, so it is separate from
 * the player's private profile photo, and the picture can only be chosen after ticking that the player agreed.
 */
export function WebsitePhotoForm({ player, name, current }: { player: string; name: string; current: string | null }) {
  const t = useTranslations('pp');
  const [state, action, pending] = useActionState<WebsitePhotoState, FormData>(saveWebsitePhoto, { status: 'idle' });
  const [preview, setPreview] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const shown = state.status === 'removed' ? null : state.status === 'error' ? current : preview ?? current;
  return (
    <div className="flex items-start gap-3 rounded-control bg-surface p-3 sm:col-span-2" data-website-photo={name}>
      {shown
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={shown} alt={t('photoAlt', { name })} className="aspect-[4/5] w-16 shrink-0 rounded-control object-cover object-top" loading="lazy" data-website-photo-img />
        : <span aria-hidden className="grid aspect-[4/5] w-16 shrink-0 place-items-center rounded-control bg-line font-display text-xl font-black">{name.split(' ').map((x) => x[0]).slice(0, 2).join('')}</span>}
      <div className="grid min-w-0 gap-2 text-sm">
        <p className="font-semibold">{t('wpTitle')}</p>
        <form action={action} className="grid justify-items-start gap-2">
          <input type="hidden" name="external_id" value={player} />
          <label className="flex items-start gap-2"><input type="checkbox" name="agreed" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-1 size-4 shrink-0 accent-accent" data-website-photo-agreed /><span>{t('wpAgree')}</span></label>
          <label className={`inline-flex min-h-10 items-center rounded-full border-2 px-4 font-bold focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 ${agreed && !pending ? 'cursor-pointer border-fg hover:border-accent' : 'cursor-not-allowed border-line text-muted'}`}>
            {pending ? t('photoSaving') : shown ? t('photoChange') : t('photoAdd')}
            <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={!agreed || pending}
              onChange={async (e) => {
                const el = e.currentTarget, f = el.files?.[0]; if (!f) return;
                try {
                  const small = await shrink(f), dt = new DataTransfer(); dt.items.add(small); el.files = dt.files;
                  setPreview(URL.createObjectURL(small));
                } catch { /* keep the original file; the server checks type and size */ }
                el.form?.requestSubmit();
              }} data-website-photo-file />
          </label>
        </form>
        {shown ? <form action={action}><input type="hidden" name="external_id" value={player} /><input type="hidden" name="op" value="remove" />
          <button disabled={pending} className="font-semibold text-danger underline underline-offset-2" data-website-photo-remove>{t('photoRemove')}</button></form> : <p className="text-xs text-muted">{t('wpNote')}</p>}
        {state.status === 'ok' ? <p role="status" className="font-semibold text-pitch">{t('wpSaved')}</p> : null}
        {state.status === 'removed' ? <p role="status" className="font-semibold text-pitch">{t('wpRemoved')}</p> : null}
        {state.status === 'error' ? <p role="alert" className="font-semibold text-danger">{state.error === 'agree' ? t('wpAgreeFirst') : t(state.error)}</p> : null}
      </div>
    </div>
  );
}
