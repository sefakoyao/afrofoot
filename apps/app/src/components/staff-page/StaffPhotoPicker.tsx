'use client';

import { useState } from 'react';

/** Picks a photo, shrinks it in the browser to an 800 px square JPEG (small upload, no location data) and shows it. */
async function shrink(file: File): Promise<File> {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height), size = Math.min(800, side);
  const c = document.createElement('canvas'); c.width = size; c.height = size;
  c.getContext('2d')!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, size, size);
  const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('shrink'))), 'image/jpeg', 0.88));
  return new File([blob], 'photo.jpg', { type: 'image/jpeg' });
}

export function StaffPhotoPicker({ current, initials, labels }: { current: string | null; initials: string; labels: { choose: string; change: string; remove: string; note: string } }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [removed, setRemoved] = useState(false);
  const shown = removed ? null : preview ?? current;
  return (
    <div className="flex flex-wrap items-center gap-4" data-staff-photo>
      {shown
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={shown} alt="" className="size-24 rounded-full object-cover shadow" data-staff-photo-img />
        : <span className="flex size-24 items-center justify-center rounded-full bg-fg/10 font-display text-2xl font-black" aria-hidden>{initials}</span>}
      <div className="grid gap-2">
        <label className="inline-flex min-h-11 w-fit cursor-pointer items-center rounded-full border-2 border-fg px-5 font-display font-bold hover:border-accent">
          {shown ? labels.change : labels.choose}
          <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" className="sr-only" data-staff-photo-input
            onChange={async (e) => {
              const f = e.target.files?.[0]; if (!f) return;
              setRemoved(false);
              try { const small = await shrink(f); const dt = new DataTransfer(); dt.items.add(small); e.target.files = dt.files; setPreview(URL.createObjectURL(small)); }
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
