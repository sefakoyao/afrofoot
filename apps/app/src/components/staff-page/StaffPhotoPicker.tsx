'use client';

import { useState } from 'react';

/**
 * Picks a photo, shrinks it in the browser to a JPEG (small upload, no location data) and shows it.
 * crop: a centred square of `max` px (portraits); otherwise the whole photo, longest side at most `max` px (trophies).
 * png: keeps transparency (logos).
 */
async function shrink(file: File, crop: boolean, max: number, png: boolean): Promise<File> {
  const bmp = await createImageBitmap(file);
  const c = document.createElement('canvas');
  if (crop) {
    const side = Math.min(bmp.width, bmp.height), size = Math.min(max, side);
    c.width = size; c.height = size;
    c.getContext('2d')!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, size, size);
  } else {
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  }
  const type = png ? 'image/png' : 'image/jpeg';
  const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('shrink'))), type, 0.88));
  return new File([blob], png ? 'logo.png' : 'photo.jpg', { type });
}

export function StaffPhotoPicker({ current, initials, labels, crop = true, max = 800, png = false }: { current: string | null; initials: string; labels: { choose: string; change: string; remove: string; note: string }; crop?: boolean; max?: number; png?: boolean }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [removed, setRemoved] = useState(false);
  const shown = removed ? null : preview ?? current;
  return (
    <div className="flex flex-wrap items-center gap-4" data-staff-photo>
      {shown
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={shown} alt="" className={crop ? 'size-24 rounded-full object-cover shadow' : png ? 'h-20 w-auto max-w-64 rounded-card border border-line bg-white object-contain p-2' : 'h-32 w-auto max-w-56 rounded-card object-contain shadow'} data-staff-photo-img />
        : <span className="flex size-24 items-center justify-center rounded-full bg-fg/10 font-display text-2xl font-black" aria-hidden>{initials}</span>}
      <div className="grid gap-2">
        <label className="inline-flex min-h-11 w-fit cursor-pointer items-center rounded-full border-2 border-fg px-5 font-display font-bold hover:border-accent">
          {shown ? labels.change : labels.choose}
          <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" className="sr-only" data-staff-photo-input
            onChange={async (e) => {
              const f = e.target.files?.[0]; if (!f) return;
              setRemoved(false);
              try { const small = await shrink(f, crop, max, png); const dt = new DataTransfer(); dt.items.add(small); e.target.files = dt.files; setPreview(URL.createObjectURL(small)); }
              catch { setPreview(URL.createObjectURL(f)); }
            }} />
        </label>
        {current ? (
          <label className="inline-flex items-center gap-2 text-sm font-semibold text-danger">
            <input type="checkbox" name="remove_photo" className="size-4" onChange={(e) => setRemoved(e.target.checked)} />{labels.remove}</label>
        ) : null}
        <p className="text-xs text-muted">{labels.note}</p>
      </div>
    </div>
  );
}
