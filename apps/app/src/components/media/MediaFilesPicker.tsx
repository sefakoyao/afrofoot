'use client';

import { useState } from 'react';

/**
 * Shrinks a picture in the browser for a small upload (eight fit in one request): longest side ≤ 1600 px, JPEG, or PNG
 * when it really has transparency (a cut-out player).
 */
export async function shrink(file: File): Promise<File> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext('2d')!;
  g.drawImage(bmp, 0, 0, c.width, c.height);
  let png = false;
  if (file.type === 'image/png') { const px = g.getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < px.length; i += 4) if (px[i]! < 250) { png = true; break; } }
  const type = png ? 'image/png' : 'image/jpeg';
  const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('shrink'))), type, 0.86));
  return new File([blob], png ? 'picture.png' : 'picture.jpg', { type });
}

/** Several pictures at once (at most `max`), shrunk before upload, with small previews. */
export function MediaFilesPicker({ max, labels }: { max: number; labels: { choose: string; note: string; tooMany: string } }) {
  const [previews, setPreviews] = useState<string[]>([]);
  const [warn, setWarn] = useState(false);
  return (
    <div className="grid gap-2" data-media-files>
      <label className="inline-flex min-h-11 w-fit cursor-pointer items-center rounded-full border-2 border-fg px-5 font-display font-bold hover:border-accent">
        {labels.choose}
        <input type="file" name="files" multiple accept="image/jpeg,image/png,image/webp" required className="sr-only" data-media-input
          onChange={async (e) => {
            const input = e.target;
            const all = Array.from(input.files ?? []);
            setWarn(all.length > max);
            const picked = all.slice(0, max);
            const dt = new DataTransfer();
            for (const f of picked) { try { dt.items.add(await shrink(f)); } catch { dt.items.add(f); } }
            input.files = dt.files;
            setPreviews(Array.from(dt.files).map((f) => URL.createObjectURL(f)));
          }} />
      </label>
      {previews.length ? (
        <div className="flex flex-wrap gap-2" data-media-previews>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {previews.map((src) => <img key={src} src={src} alt="" className="h-20 w-16 rounded-control object-cover" />)}
        </div>
      ) : null}
      {warn ? <p role="alert" className="text-sm font-semibold text-danger">{labels.tooMany}</p> : null}
      <p className="text-xs text-muted">{labels.note}</p>
    </div>
  );
}
