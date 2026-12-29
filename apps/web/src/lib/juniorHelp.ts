/**
 * Juniors page → Get involved (release 0.123.0): the job the visitor picked travels to the contact page as
 * a number (?juniors=1; several work too), and the message is written there from the club's own texts. Nothing else is read from the
 * address, so a link cannot put someone else's words in the message.
 */
export const HELP_WAYS = [1, 2, 3, 4] as const;
/** From the girls' page (release 0.173.0): a partner, and a woman who wants to invite girls or coach. */
export const GIRLS_WAYS = { partner: 5, women: 6 } as const;
export const HELP_PARAM = 'juniors';
export type HelpWay = (typeof HELP_WAYS)[number];
const ALL_WAYS = [...HELP_WAYS, ...Object.values(GIRLS_WAYS)] as const;
type AnyWay = (typeof ALL_WAYS)[number];

export const helpWays = (raw: string | null): AnyWay[] => ALL_WAYS.filter((w) => (raw ?? '').split(',').includes(String(w)));

/** "Hi! I would like to coach the children and help at sessions." */
export function helpMessage(labels: Record<string, string>, ways: readonly AnyWay[], intl: string): string {
  if (!ways.length) return '';
  const list = new Intl.ListFormat(intl, { type: 'conjunction' }).format(ways.map((w) => labels[`jr_w${w}`] ?? ''));
  return `${labels.jr_hm_hi} ${list}.`;
}
