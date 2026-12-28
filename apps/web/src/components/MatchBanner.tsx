import type { ReactNode } from 'react';
import { Ball } from '@afrofoot/ui/football';
import { Crest } from './Crest';

export type Scorer = { name: string; minutes: (number | null)[] };
type Side = { name: string; logo: string | null; club: boolean; scorers: Scorer[] };

/** The site's drawn football as an icon (no emoji). */
export function BallIcon({ className = 'size-5' }: { className?: string }) {
  return <svg viewBox="-21 -21 42 42" className={`shrink-0 ${className}`} aria-hidden="true"><Ball x={0} y={0} r={20} /></svg>;
}

// the two halves meet on a slant; the yellow line below runs through the same two points
const HALF = { left: 'polygon(0 0, 53% 0, 47% 100%, 0 100%)', right: 'polygon(53% 0, 100% 0, 100% 100%, 47% 100%)' };

function Team({ s, at }: { s: Side; at: 'home' | 'away' }) {
  return (
    <div className={`grid min-w-0 justify-items-center text-center ${s.club ? 'text-on-accent' : 'text-white'}`} data-banner-team={at} data-club={s.club || undefined}>
      <Crest src={s.club ? '/afc-logo.png' : s.logo} name={s.name} />
      <bdi className="mt-2 max-w-full break-words font-display text-lg font-black leading-tight sm:mt-3 sm:text-3xl">{s.name}</bdi>
    </div>
  );
}

function Goals({ s, at, label }: { s: Side; at: 'home' | 'away'; label: string }) {
  const home = at === 'home';
  return (
    <ul className={`grid min-w-0 content-start gap-1.5 text-sm font-bold sm:text-base ${s.club ? 'text-on-accent' : 'text-white'} ${home ? 'pe-5 sm:pe-16' : 'ps-3 sm:ps-12'}`} data-banner-goals={at}>
      {s.scorers.map((x, i) => (
        <li key={i} className={`flex items-start gap-1.5 sm:gap-2 ${home ? 'flex-row-reverse text-right' : ''}`}>
          <BallIcon className="mt-px size-[18px] sm:size-5" /><span className="sr-only">{label}: </span>
          <span className="min-w-0 break-words"><bdi>{x.name}</bdi> <span className="tabular-nums">{x.minutes.filter((m) => m !== null).map((m) => `${m}'`).join(', ')}</span></span>
        </li>
      ))}
    </ul>
  );
}

/**
 * The top of a game's page: the two teams face to face like on the LIVE posts, the club's side green, the other black,
 * a yellow line between them. Home is always on the left, like the score. No score yet: `middle` is the kick-off time.
 */
export function MatchBanner({ id, league, when, home, away, middle, isScore, below, chip, goalLabel }: {
  id: string; league: string; when: string | null; home: Side; away: Side; middle: string; isScore: boolean; below: ReactNode; chip: ReactNode; goalLabel: string;
}) {
  const top = (s: Side) => (s.club ? 'text-on-accent' : 'text-white');
  return (
    <div dir="ltr" className="relative isolate mt-4 overflow-hidden rounded-card bg-fg shadow-sm" data-game={id}>
      {([['left', home], ['right', away]] as const).map(([k, s]) => (s.club ? (
        <div key={k} aria-hidden="true" className="absolute inset-0 -z-10 bg-accent" style={{ clipPath: HALF[k] }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/lion-watermark.webp" alt="" width={1200} height={1190} className={`absolute top-0 h-auto w-[85%] max-w-none opacity-[.12] brightness-0 sm:w-1/2 ${k === 'left' ? '-left-[22%] sm:-left-[4%]' : '-right-[22%] sm:-right-[4%]'}`} />
        </div>
      ) : null))}
      <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 -z-10 size-full text-gold">
        <line x1="53" y1="0" x2="47" y2="100" stroke="currentColor" vectorEffect="non-scaling-stroke" className="[stroke-width:7] sm:[stroke-width:10]" />
      </svg>
      <div className="grid grid-cols-2 gap-10 px-4 pt-4 text-[13px] font-bold leading-snug sm:px-7 sm:pt-5 sm:text-base">
        <p className={top(home)}><bdi>{league}</bdi></p>
        {when ? <p className={`text-right ${top(away)}`}><bdi>{when}</bdi></p> : null}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-1.5 px-2 pt-5 sm:gap-6 sm:px-8 sm:pt-6">
        <Team s={home} at="home" />
        <div className="mt-2 rounded-3xl bg-white px-3 py-2.5 text-center text-fg shadow-lg sm:px-8 sm:py-4">
          <p className={`whitespace-nowrap font-display font-black leading-none tracking-tight tabular-nums ${isScore ? 'text-[2.6rem] sm:text-8xl' : 'text-3xl sm:text-6xl'}`} data-game-score>{middle}</p>
          {below ? <div className="mt-1.5 text-xs font-bold text-muted sm:mt-2 sm:text-base">{below}</div> : null}
        </div>
        <Team s={away} at="away" />
      </div>
      <div className="mt-3 text-center">{chip}</div>
      <div className="grid grid-cols-2 px-3 pb-6 pt-4 sm:px-16 sm:pb-8">
        <Goals s={home} at="home" label={goalLabel} />
        <Goals s={away} at="away" label={goalLabel} />
      </div>
    </div>
  );
}
