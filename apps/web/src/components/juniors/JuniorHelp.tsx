'use client';

import { useState } from 'react';
import type { Labels } from '@/components/forms/fields';
import { Link } from '@/i18n/routing';
import { HELP_PARAM, HELP_WAYS, type HelpWay } from '@/lib/juniorHelp';
import { Picture } from './JuniorPictures';

const ART = { 1: 'coach', 2: 'help', 3: 'kit', 4: 'gear' } as const;

/**
 * "Get involved" (release 0.123.0, design "Join the team"): four shirts on the pitch, one per job; the tapped one turns
 * yellow and its job is shown below. The button opens the contact page with that job written in the message
 * (lib/juniorHelp). All four jobs are in the page's HTML, only hidden.
 */
export function JuniorHelp({ labels }: { labels: Labels }) {
  const [at, setAt] = useState<HelpWay>(1);
  return (
    <div className="mt-4 overflow-hidden rounded-[36px] bg-white text-ink-950 shadow-[0_6px_0_#d3dccd]" data-juniors-help>
      <div className="relative bg-[#7fd06f]">
        <svg aria-hidden="true" viewBox="0 0 1056 260" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
          <path d="M0 0 H176 V260 H0 Z M352 0 H528 V260 H352 Z M704 0 H880 V260 H704 Z" fill="#8fd983" />
          <path d="M528 0 V260" stroke="#fff" strokeWidth="5" /><circle cx="528" cy="130" r="90" fill="none" stroke="#fff" strokeWidth="5" />
        </svg>
        <div className="relative grid grid-cols-2 gap-3 px-4 pb-5 pt-9 sm:grid-cols-4">
          {HELP_WAYS.map((w) => (
            <button key={w} type="button" aria-pressed={at === w} aria-controls={`help-${w}`} onClick={() => setAt(w)} data-way={w}
              className={`group flex flex-col items-center gap-1.5 px-1 py-2 font-display text-[17px] font-black outline-none transition-transform duration-300 motion-reduce:transition-none ${at === w ? '-translate-y-3' : ''}`}>
              <svg aria-hidden="true" viewBox="0 0 140 114" className="block h-auto w-full max-w-40">
                <path d="M44 6 L10 24 L22 50 L34 45 V108 H106 V45 L118 50 L130 24 L96 6 C 88 22 52 22 44 6 Z" stroke="#ffffff" strokeWidth="5" strokeLinejoin="round" className={`transition-colors motion-reduce:transition-none ${at === w ? 'fill-gold' : 'fill-white'}`} />
                <svg x="38" y="38" width="64" height="48"><Picture name={ART[w]} className="size-full" /></svg>
              </svg>
              <span className="rounded-full bg-white px-3.5 py-1 group-focus-visible:ring-4 group-focus-visible:ring-[#25791a]">{labels[`jr_r${w}`]}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-7 gap-y-4 p-5 sm:p-7">
        <div aria-live="polite" className="min-w-0 flex-[1_1_280px] md:min-h-[88px]">
          {HELP_WAYS.map((w) => (
            <div key={w} id={`help-${w}`} hidden={at !== w} className="jr-pop" data-job={w}>
              <h3 className="font-display text-[28px] font-black leading-tight">{labels[`jr_v${w}`]}</h3>
              <p className="mt-1.5 text-lg">{labels[`jr_v${w}_v`]}</p>
            </div>
          ))}
        </div>
        <Link href={`/contact?${HELP_PARAM}=${at}`} className="inline-flex min-h-12 items-center rounded-full bg-accent px-6 font-display font-black text-ink-950 hover:brightness-110" data-help-send>
          {labels[`jr_c${at}`]}<span aria-hidden className="ms-1.5 inline-block rtl:-scale-x-100">→</span>
        </Link>
      </div>
    </div>
  );
}
