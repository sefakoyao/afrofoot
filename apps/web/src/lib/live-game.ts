export type LiveCandidate = { external_id: string; kickoff_at: string | null; kind?: string | null };
const MIN = 60_000, HOUR = 60 * MIN;

/**
 * The game /live opens. last: the latest game that has kicked off; next: the nearest one to come; recorded: the game of
 * the latest recording. In this order: a game that is on (until 2 h 10 min after kick-off, 40 min more in a cup: extra time and penalties), one within 3 hours, one that
 * kicked off within 12 hours (to watch it again the same evening), the next one, the latest recording, the latest game.
 */
export function pickLiveGame(now: number, last: LiveCandidate | null, next: LiveCandidate | null, recorded: string | null): string | null {
  const since = last?.kickoff_at ? now - Date.parse(last.kickoff_at) : Infinity;
  const until = next?.kickoff_at ? Date.parse(next.kickoff_at) - now : Infinity;
  if (last && since <= (last.kind === 'cup' ? 170 : 130) * MIN) return last.external_id;
  if (next && until <= 3 * HOUR) return next.external_id;
  if (last && since <= 12 * HOUR) return last.external_id;
  return next?.external_id ?? recorded ?? last?.external_id ?? null;
}
