'use client';

import { useState } from 'react';

/** A team crest from the results service in its own shape (never cropped), or the team's initials when there is none or it fails to load. */
export function Crest({ src, name, className = 'h-20 sm:h-36' }: { src: string | null; name: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const initials = name.replace(/[^\p{L}\p{N} ]/gu, '').split(' ').filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  return (
    <span className={`grid place-items-center ${className}`} data-crest>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src && !failed ? <img src={src} alt="" onError={() => setFailed(true)} className={`w-auto max-w-full object-contain ${className}`} />
        : <span aria-hidden="true" className="grid aspect-square h-4/5 place-items-center rounded-2xl bg-white font-display text-3xl font-black text-fg sm:text-5xl">{initials}</span>}
    </span>
  );
}
