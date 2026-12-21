'use client';

import { useState } from 'react';
import type { Labels } from '@/components/forms/fields';
import { Link } from '@/i18n/routing';
import { HELP_PARAM, HELP_WAYS, helpMessage, type HelpWay } from '@/lib/juniorHelp';
import { Picture } from './JuniorPictures';

const ART = { 1: ['coach', 'bg-gold'], 2: ['help', 'bg-[#8fd983]'], 3: ['kit', 'bg-gold'], 4: ['gear', 'bg-[#8fd983]'] } as const;

/**
 * "Get involved" (release 0.123.0, design "Pick and tell us"): tap what suits you and the message to the club writes
 * itself. The button opens the contact page with the same message filled in (lib/juniorHelp).
 */
export function JuniorHelp({ labels, intl }: { labels: Labels; intl: string }) {
  const [picked, setPicked] = useState<HelpWay[]>([]);
  const ways = HELP_WAYS.filter((w) => picked.includes(w));
  const toggle = (w: HelpWay) => setPicked((p) => (p.includes(w) ? p.filter((v) => v !== w) : [...p, w]));
  return (
    <>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" data-juniors-help>
        {HELP_WAYS.map((w) => {
          const on = picked.includes(w);
          return (
            <button key={w} type="button" aria-pressed={on} onClick={() => toggle(w)} data-way={w}
              className={`relative flex flex-col gap-3 rounded-[30px] border-4 p-3.5 pb-5 text-start text-ink-950 shadow-[0_6px_0_#d3dccd] transition-transform hover:-translate-y-1 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#25791a] motion-reduce:transition-none ${on ? 'border-accent bg-[#fbfdd0]' : 'border-white bg-white'}`}>
              <span className={`grid h-32 w-full place-items-center rounded-[20px] ${ART[w][1]}`}><Picture name={ART[w][0]} className="h-24 w-32" /></span>
              <b className="px-1.5 font-display text-xl font-black leading-tight">{labels[`jr_v${w}`]}</b>
              <span className="px-1.5">{labels[`jr_v${w}_v`]}</span>
              <span aria-hidden className={`absolute end-5 top-5 grid size-9 place-items-center rounded-full border-[3px] border-[#25791a] text-lg font-black leading-none transition-transform motion-reduce:transition-none ${on ? 'scale-110 bg-accent' : 'bg-white'}`}>{on ? '✓' : '+'}</span>
            </button>
          );
        })}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-[28px] bg-[#e0f4db] px-5 py-4 text-ink-950">
        <div aria-live="polite" className="min-w-0 flex-[1_1_280px]">
          <b className="font-display text-lg">{labels.jr_hm_h}</b>
          <p className="text-[17px]" data-help-message>{ways.length ? helpMessage(labels, ways, intl) : labels.jr_hm_tap}</p>
        </div>
        <Link href={ways.length ? `/contact?${HELP_PARAM}=${ways.join(',')}` : '/contact'} className="inline-flex min-h-12 items-center rounded-full bg-accent px-6 font-display font-black text-ink-950 hover:brightness-110" data-help-send>
          {ways.length ? labels.jr_hm_send : labels.jr_helpCta}<span aria-hidden className="ms-1.5 inline-block rtl:-scale-x-100">→</span>
        </Link>
      </div>
    </>
  );
}
