'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Image from 'next/image';

/**
 * Home page hero: the team photo behind rotating slides (intro, next match, latest result, tryout call). The text stands under the
 * faces, where the photo fades to dark; on phones and tablets the whole photo is on top and the text below it.
 * All slides share one grid cell, so the hero keeps its height and the page does not move when they change.
 * Slides are rendered on the server and passed in. Autoplay pauses on hover, focus or when the visitor asks;
 * it stays off for people who prefer reduced motion.
 */
export function HeroSlider({ slides, labels, photo }: { photo: { src: string; alt: string }; slides: ReactNode[]; labels: { prev: string; next: string; pause: string; play: string } }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hold, setHold] = useState(false);
  const n = slides.length;

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) setPaused(true);
  }, []);
  useEffect(() => {
    if (paused || hold || n < 2) return;
    const id = window.setTimeout(() => setI((x) => (x + 1) % n), 7000);
    return () => window.clearTimeout(id);
  }, [i, paused, hold, n]);

  return (
    <section className="relative isolate overflow-hidden bg-ink-950 text-white" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}>
      <div className="absolute inset-x-0 top-0 -z-10 aspect-[16/10] lg:inset-0 lg:aspect-auto" data-hero-photo>
        <Image src={photo.src} alt={photo.alt} fill sizes="(min-width: 1024px) 100vw, 112vw" quality={88} priority className="object-cover object-[50%_38%]" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_60%,rgb(11_15_10)_100%)] lg:bg-[linear-gradient(180deg,rgb(5_12_5/.12)_0%,rgb(5_12_5/.05)_36%,rgb(5_12_5/.8)_62%,rgb(5_12_5/.96)_100%)]" aria-hidden />
      </div>
      <div className="mx-auto grid max-w-6xl px-4 pb-24 pt-[60vw] lg:pt-[min(27vw,27rem)]">
        {slides.map((s, k) => <div key={k} className={`col-start-1 row-start-1 min-w-0 lg:self-end ${k === i ? '' : 'invisible'}`} aria-hidden={k !== i}>{s}</div>)}
      </div>
      {n > 1 ? (
        <div className="absolute inset-x-0 bottom-5 mx-auto flex max-w-6xl items-center justify-between px-4">
          <div className="flex gap-2" role="tablist">
            {slides.map((_, k) => (
              <button key={k} type="button" role="tab" aria-selected={k === i} aria-label={String(k + 1)} onClick={() => setI(k)}
                className={`h-2.5 rounded-full transition-all ${k === i ? 'w-8 bg-accent' : 'w-2.5 bg-white/50'}`} />
            ))}
          </div>
          <div className="flex gap-2">
            <button type="button" aria-label={labels.prev} onClick={() => setI((i + n - 1) % n)} className="grid size-9 place-items-center rounded-full bg-white/15 hover:bg-white/30">‹</button>
            <button type="button" aria-label={paused ? labels.play : labels.pause} onClick={() => setPaused((p) => !p)} className="grid size-9 place-items-center rounded-full bg-white/15 hover:bg-white/30">{paused ? '▶' : '❚❚'}</button>
            <button type="button" aria-label={labels.next} onClick={() => setI((i + 1) % n)} className="grid size-9 place-items-center rounded-full bg-white/15 hover:bg-white/30">›</button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
