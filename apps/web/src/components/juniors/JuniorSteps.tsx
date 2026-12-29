'use client';

import { useState } from 'react';
import type { Labels } from '@/components/forms/fields';
import { PassPitch } from './JuniorPictures';
import { BallIcon } from './JuniorsArt';

/** Where the four numbers stand on the pitch, in % from the start side and the top (same way as drawn in PassPitch). */
const SPOTS = [[16, 72], [38, 42], [60, 68], [76, 36]] as const;

/**
 * "How it starts" (release 0.123.0, design "Follow the ball"): the ball is passed from step 1 to step 4 towards the goal.
 * With `open` it stands on the page without a card, the text beside the pitch (the girls' page, release 0.176.0).
 * All four steps are in the page's HTML; only the one with the ball is shown.
 */
export function JuniorSteps({ labels, open }: { labels: Labels; open?: boolean }) {
  const [at, setAt] = useState(0);
  const [x, y] = SPOTS[at] ?? SPOTS[0];
  return (
    <div className={open ? 'mt-5 grid gap-4 text-ink-950 md:grid-cols-[1.5fr_1fr] md:items-center md:gap-10' : 'mt-4 overflow-hidden rounded-[34px] bg-white text-ink-950 shadow-[0_6px_0_#d3dccd]'} data-juniors-steps>
      <div className={`relative ${open ? 'overflow-hidden rounded-[34px]' : ''}`}>
        <PassPitch />
        {SPOTS.map(([sx, sy], i) => (
          <button key={i} type="button" aria-pressed={at === i} onClick={() => setAt(i)} data-step={i + 1}
            style={{ insetInlineStart: `${sx}%`, top: `${sy}%` }}
            className="group absolute -ms-10 -mt-[26px] flex w-20 flex-col items-center gap-1 font-display font-black outline-none">
            <span className={`grid size-[52px] place-items-center rounded-full border-4 border-white text-xl transition-transform group-focus-visible:ring-4 group-focus-visible:ring-[#25791a] motion-reduce:transition-none ${i <= at ? 'bg-gold' : 'bg-white'} ${i === at ? 'scale-110' : ''}`}>{i + 1}</span>
            <span className="whitespace-nowrap rounded-full bg-white px-2 text-sm font-extrabold">{labels[`jr_step${i + 1}_s`]}</span>
          </button>
        ))}
        <span aria-hidden className="pointer-events-none absolute -ms-[18px] -mt-[62px] size-9 transition-all duration-700 motion-reduce:transition-none [&>svg]:size-full"
          style={{ insetInlineStart: `${x}%`, top: `${y}%` }}>
          <BallIcon />
        </span>
      </div>
      <div className={`grid gap-4 ${open ? '' : 'p-5'}`}>
        <div aria-live="polite" className="min-h-[84px]">
          {SPOTS.map((_, i) => (
            <div key={i} hidden={at !== i} className="jr-pop"><b className="block font-display text-2xl font-black leading-tight">{labels[`jr_step${i + 1}`]}</b><span className="mt-1 block text-[17px]">{labels[`jr_step${i + 1}_v`]}</span></div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => setAt((n) => (n + 1) % SPOTS.length)} className="min-h-12 rounded-full bg-accent px-6 font-display font-black text-ink-950 hover:brightness-110 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#25791a]" data-pass>{at < SPOTS.length - 1 ? labels.jr_st_pass : labels.jr_st_back}</button>
          <span dir="ltr" className="font-bold text-[#4a5245]">{at + 1} / {SPOTS.length}</span>
        </div>
      </div>
    </div>
  );
}
