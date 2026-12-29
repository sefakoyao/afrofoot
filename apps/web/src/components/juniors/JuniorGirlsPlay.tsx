'use client';

import { useState, type ReactNode } from 'react';
import { Ball } from '@afrofoot/ui/football';
import { Kid } from './JuniorKids';
import { BallIcon } from './JuniorsArt';
import { BUTTON, PITCH, usePlay } from './JuniorTogether';

/** The moving parts of the girls' page (release 0.175.0), in the style of the juniors page (JuniorTogether). */

/** The hero's three girls: they jump when the page opens, and again when pointed at or tapped. */
export function GirlsPlaying({ className = '' }: { className?: string }) {
  const { ref, n, bump } = usePlay<HTMLDivElement>();
  return (
    <div ref={ref} onPointerEnter={bump} onClick={bump} className={className} data-girls-playing={n}>
      <svg key={n} aria-hidden="true" viewBox="0 0 620 340" direction="ltr" className={`block h-auto w-full overflow-visible ${n ? 'jr-play' : ''}`}>
        <g transform="translate(10 30)"><g className="jr-jump"><Kid name="braids" /></g></g>
        <g transform="translate(230 10)"><g className="jr-jump" style={{ animationDelay: '.15s' }}><Kid name="scarf" /></g></g>
        <g transform="translate(440 60)"><g className="jr-jump" style={{ animationDelay: '.3s' }}><Kid name="pony" /></g></g>
        <ellipse cx="208" cy="329" rx="30" ry="6" fill="#1f7a14" opacity=".35" />
        <g transform="translate(206 300)"><g className="jr-roll"><Ball x={0} y={0} r={27} /></g></g>
      </svg>
    </div>
  );
}

/** A card with a picture that moves once when it comes into view, and again when pointed at or tapped. */
export function LivelyCard({ icon, wide = 'w-28', className = '', children }: { icon: ReactNode; wide?: string; className?: string; children: ReactNode }) {
  const { ref, n, bump } = usePlay<HTMLDivElement>();
  return (
    <div ref={ref} onPointerEnter={bump} className={`flex flex-col items-start ${className}`} data-lively={n}>
      <span key={n} className={`mb-3 block ${wide} ${n ? 'jr-play' : ''}`}>{icon}</span>
      {children}
    </div>
  );
}

/** Two shares as footballs that roll along the pitch. */
export function RollingBars({ bars }: { bars: { label: string; share: number; value: string; gold: boolean }[] }) {
  const { ref, n, bump } = usePlay<HTMLDListElement>();
  return (
    <dl ref={ref} onPointerEnter={bump} data-girls-figures={n}>
      {bars.map((b) => (
        <div key={`${b.label}${n}`} className={`mt-4 ${n ? 'jr-play' : ''}`}>
          <dt className="font-bold">{b.label}</dt>
          <dd className="mt-1.5 h-14 rounded-full bg-[#dff3da]">
            <span className={`jr-grow flex h-full items-center justify-end gap-1.5 overflow-hidden whitespace-nowrap rounded-full pe-1.5 font-display text-xl sm:gap-2.5 sm:text-2xl font-black ${b.gold ? 'bg-gold' : 'bg-accent'}`} style={{ width: `${b.share * 100}%` }}>
              {b.value}<span aria-hidden className="jr-turn block size-10 shrink-0 sm:size-11 [&>svg]:size-full"><BallIcon /></span>
            </span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Two girls play and a third stands behind the sideline; the button brings her in, and everybody jumps. */
export function InviteScene({ invite }: { invite: string }) {
  const [calls, setCalls] = useState(0);
  const inside = calls % 2 === 1;
  const jump = inside ? 'jr-play' : '';
  return (
    <div className={PITCH} data-girls-invite={inside ? 'in' : 'out'}>
      <svg aria-hidden="true" viewBox="0 0 440 290" direction="ltr" className="block h-auto w-full max-w-80 overflow-visible md:max-w-md">
        <path d="M318 6V284" stroke="#fff" strokeWidth="6" opacity=".9" />
        <path d="M0 145H318" stroke="#fff" strokeWidth="4" opacity=".45" />
        <g key={`a${calls}`} className={jump}>
          <g transform="translate(-6 78) scale(.68)"><g className="jr-jump"><Kid name="braids" /></g></g>
          <g transform="translate(98 66) scale(.68)"><g className="jr-jump" style={{ animationDelay: '.2s' }}><Kid name="scarf" /></g></g>
        </g>
        <g className={`jr-side ${inside ? 'jr-side-in' : ''}`}><g key={`b${calls}`} className={jump}><g className="jr-jump"><g transform="scale(.68)"><Kid name="pony" /></g></g></g></g>
        <Ball x={112} y={272} r={16} />
      </svg>
      <button type="button" onClick={() => setCalls(calls + 1)} className={BUTTON} data-invite>{invite}</button>
    </div>
  );
}

const SHIRT = 'M44 6 L10 24 L22 50 L34 45 V108 H106 V45 L118 50 L130 24 L96 6 C 88 22 52 22 44 6 Z';

/** One shirt per girl in the group: the green part is the partner's, the yellow hem the family's. Decorative. */
export function GroupShirts({ girls, family }: { girls: number; family: number }) {
  const { ref, n, bump } = usePlay<HTMLDivElement>();
  return (
    <div ref={ref} aria-hidden="true" onPointerEnter={bump} data-group-shirts={n}>
      <div key={n} className={`grid grid-cols-6 gap-x-2 gap-y-3 ${n ? 'jr-play' : ''}`}>
        {Array.from({ length: girls }, (_, i) => (
          <svg key={i} viewBox="0 0 140 114" className="block w-full overflow-visible">
            <g className="jr-puff" style={{ animationDelay: `${i * 0.07}s` }}>
              <path d={SHIRT} fill="#3daf2c" /><path d={`M34 ${108 - 102 * family}H106V108H34Z`} fill="#edf70f" />
              <path d={SHIRT} fill="none" stroke="#101510" strokeWidth="5" strokeLinejoin="round" />
            </g>
          </svg>
        ))}
      </div>
    </div>
  );
}
