'use client';

import type { ReactNode } from 'react';
import { Ball } from '@afrofoot/ui/football';
import { Kid } from './JuniorKids';
import { usePlay } from './JuniorTogether';
import { SourceLink } from './SourceLink';

/** The moving parts of the girls' page (release 0.175.0), in the style of the juniors page (JuniorTogether). */

/** A text with a picture that moves once when it comes into view, and again when pointed at or tapped. */
export function LivelyPart({ icon, wide = 'w-28', className = '', children }: { icon: ReactNode; wide?: string; className?: string; children: ReactNode }) {
  const { ref, n, bump } = usePlay<HTMLDivElement>();
  return (
    <div ref={ref} onPointerEnter={bump} className={`${className}`} data-lively={n}>
      <span key={n} className={`mb-3 block ${wide} ${n ? 'jr-play' : ''}`}>{icon}</span>
      {children}
    </div>
  );
}

const TEAM = [['braids', 30, 'Hei!'], ['pony', 60, 'Moi!'], ['scarf', 10, 'Salut !'], ['dark', 60, 'مرحبا'], ['blond', 30, 'Hello!']] as const;

/** One team: five girls on the hill who jump and greet in the site's languages. */
export function TeamHello() {
  const { ref, n, bump } = usePlay<HTMLDivElement>();
  return (
    <div ref={ref} onPointerEnter={bump} onClick={bump} data-girls-team={n}>
      <svg key={n} aria-hidden="true" viewBox="-30 -110 1000 460" direction="ltr" className={`block h-auto w-full overflow-visible ${n ? 'jr-play' : ''}`}>
        {TEAM.map(([name, y], i) => <g key={name} transform={`translate(${i * 190} ${y})`}><g className="jr-jump" style={{ animationDelay: `${i * 0.12}s` }}><Kid name={name} /></g></g>)}
        <ellipse cx="547" cy="341" rx="30" ry="6" fill="#1f7a14" opacity=".35" />
        <g transform="translate(545 312)"><g className="jr-roll"><Ball x={0} y={0} r={27} /></g></g>
        {TEAM.map(([name, y, hello], i) => (
          <g key={name} transform={`translate(${i * 190 + 62} ${y - 92}) rotate(${i % 2 ? 3 : -3})`}><g className="jr-hello"><g className="jr-puff" style={{ animationDelay: `${0.3 + i * 0.15}s` }}>
            <path d="M14 0H100a14 14 0 0 1 14 14V38a14 14 0 0 1-14 14H42L28 68V52H14A14 14 0 0 1 0 38V14A14 14 0 0 1 14 0z" fill={i % 2 ? '#edf70f' : '#fff'} stroke="#101510" strokeWidth="4" strokeLinejoin="round" />
            <text x="57" y="35" textAnchor="middle" fontWeight="900" fontSize="25" fill="#101510">{hello}</text>
          </g></g></g>
        ))}
      </svg>
    </div>
  );
}

const SHIRT = 'M44 6 L10 24 L22 50 L34 45 V108 H106 V45 L118 50 L130 24 L96 6 C 88 22 52 22 44 6 Z';

/** One shirt per girl in the group: the green part is the partner's, the yellow hem the family's. Decorative. */
export function GroupShirts({ girls, family }: { girls: number; family: number }) {
  const { ref, n, bump } = usePlay<HTMLDivElement>();
  return (
    <div ref={ref} aria-hidden="true" onPointerEnter={bump} data-group-shirts={n}>
      <div key={n} className={`grid grid-cols-6 gap-x-2 gap-y-3 md:gap-x-4 md:gap-y-5 ${n ? 'jr-play' : ''}`}>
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

const HAND = 'M-10.5 -6V-19.5M-3.5 -6V-22.5M3.5 -6V-22.5M10.5 -6V-19.5M12 4L19 -5', line = { stroke: '#101510', strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
const PICTURE = {
  ball: <svg viewBox="-28 -28 56 56" className="size-[78px] overflow-visible"><g className="jr-kick"><Ball x={0} y={0} r={27} /></g></svg>,
  glove: (
    <svg viewBox="-34 -34 68 68" className="size-[88px] overflow-visible"><g className="jr-wave"><g transform="rotate(-12)">
      <path d={HAND} fill="none" {...line} strokeWidth="10.5" /><rect x="-14" y="-9" width="28" height="24" rx="8" fill="#101510" stroke="#101510" strokeWidth="4" />
      <path d={HAND} fill="none" {...line} stroke="#fff" strokeWidth="6" /><rect x="-14" y="-9" width="28" height="24" rx="8" fill="#fff" />
      <rect x="-7" y="-3" width="14" height="11" rx="4" fill="#3daf2c" /><rect x="-11" y="16" width="22" height="9" rx="3" fill="#edf70f" {...line} strokeWidth="2.5" />
    </g></g></svg>
  ),
  whistle: (
    <svg viewBox="72 22 46 46" className="size-[80px] overflow-visible"><g className="jr-wave"><path d="M80 46h30v9H98a13 13 0 1 1-18-3z" fill="#edf70f" {...line} strokeWidth="2.5" /><circle cx="88" cy="60" r="4.5" fill="#fff" {...line} strokeWidth="2" /></g><path className="jr-puff" d="M92 38l-2-8M101 39l4-7M83 40l-5-6" fill="none" {...line} strokeWidth="2.5" /></svg>
  ),
} as const;

/** A button with a large football picture on its edge, which moves when it comes into view and when pointed at (release 0.178.0). */
export function PictureButton({ href, picture, className = '', children }: { href: string; picture: keyof typeof PICTURE; className?: string; children: ReactNode }) {
  const { ref, n, bump } = usePlay<HTMLDivElement>();
  return (
    <div ref={ref} onPointerEnter={bump} className={`${className} ms-2 max-w-full`} data-picture-button={n}>
      <SourceLink href={href} className={`relative inline-flex min-h-[54px] items-center rounded-full border-[2.5px] border-ink-950 py-2 pe-7 ps-[76px] font-display text-lg font-black leading-tight ${picture === 'ball' ? 'bg-ink-950 text-white hover:bg-pitch' : 'bg-white text-ink-950 hover:bg-[#e0f4db]'}`}>
        <span key={n} aria-hidden="true" className={`pointer-events-none absolute -start-3 top-1/2 -translate-y-1/2 ${n ? 'jr-play' : ''}`}>{PICTURE[picture]}</span>
        {children}
      </SourceLink>
    </div>
  );
}
