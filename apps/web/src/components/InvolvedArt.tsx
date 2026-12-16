/**
 * Line drawings behind the home page's "Get involved" cards: a tactics board (training), a numbered shirt (membership)
 * and a goal with a ball (partner). Thin white strokes at low opacity, with one green accent each, so the cards stay
 * black and the text stays readable (the green parts are faded too). Decorative only (aria-hidden); mirrored in Arabic by the caller.
 */
const S = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

/** Half a pitch with the box, players (O and X), a run and a pass. */
export function ArtTactics({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 240" className={className} aria-hidden="true" {...S} strokeWidth={2}>
      <rect x="8" y="8" width="304" height="224" rx="6" />
      <path d="M160 8v224" />
      <circle cx="160" cy="120" r="34" />
      <circle cx="160" cy="120" r="2.5" fill="currentColor" />
      <path d="M312 64h-52v112h52M312 94h-22v52h22" />
      <path d="M260 104a20 20 0 0 1 0 32" />
      {/* players: circles for us, crosses for them */}
      {[[70, 70], [70, 170], [118, 120], [205, 60]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="9" />)}
      {[[230, 150], [250, 95]].map(([x, y]) => <path key={`${x}${y}`} d={`M${x! - 7} ${y! - 7}l14 14M${x! + 7} ${y! - 7}l-14 14`} />)}
      {/* the run and the pass, in club green */}
      <path d="M118 120c30-40 60-55 87-60" className="text-accent" stroke="currentColor" strokeDasharray="6 7" strokeWidth={2.5} opacity={0.55} />
      <path d="M205 60l-11-1m11 1-6 9" className="text-accent" stroke="currentColor" strokeWidth={2.5} opacity={0.55} />
      <path d="M70 170c40 10 90 5 140-20" strokeDasharray="2 8" />
    </svg>
  );
}

/** A club shirt with a number on the back. */
export function ArtShirt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 240" className={className} aria-hidden="true" {...S} strokeWidth={2.2}>
      <path d="M86 26l-50 22-26 58 34 14 14-26v124h124V94l14 26 34-14-26-58-50-22c-4 16-18 26-34 26s-30-10-34-26z" />
      <path d="M86 26c4 16 18 26 34 26s30-10 34-26" />
      <path d="M58 94v-6m124 6v-6" />
      {/* the stripes of the club kit and a number */}
      <path d="M58 140h124M58 160h124" strokeDasharray="1 9" />
      <text x="120" y="206" textAnchor="middle" fontSize="54" fontWeight="900" fill="currentColor" stroke="none" fontFamily="inherit" className="text-accent" opacity={0.4}>10</text>
    </svg>
  );
}

/** A goal with its net and a ball on its way in. */
export function ArtGoal({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 240" className={className} aria-hidden="true" {...S} strokeWidth={2}>
      <path d="M30 196V58h260v138" strokeWidth={3} />
      <path d="M30 58l26-26h208l26 26M56 32v150M264 32v150" />
      {/* the net */}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <path key={`v${i}`} d={`M${82 + i * 26} 32v150`} strokeWidth={1} opacity={0.6} />)}
      {[0, 1, 2, 3, 4].map((i) => <path key={`h${i}`} d={`M56 ${62 + i * 30}h208`} strokeWidth={1} opacity={0.6} />)}
      <path d="M10 214h300" />
      {/* the ball and its path, the path in club green */}
      <circle cx="214" cy="120" r="22" />
      <path d="M214 98l9 12-4 13h-10l-4-13zM223 110l12 4M219 123l6 13M209 123l-6 13M205 110l-12 4" strokeWidth={1.6} />
      <path d="M40 226c40-20 100-60 150-96" className="text-accent" stroke="currentColor" strokeDasharray="6 7" strokeWidth={2.5} opacity={0.55} />
    </svg>
  );
}
