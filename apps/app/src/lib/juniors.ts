/** Statuses of a junior interest entry (table junior_interest, migration 0107). */
export const JUNIOR_STATUSES = ['new', 'contacted', 'registered', 'declined'] as const;
export type JuniorStatus = (typeof JUNIOR_STATUSES)[number];
/** The birth years of the junior groups (Myllypuro, from April 2027). */
export const GROUP_YEARS = [2018, 2019, 2020, 2021] as const;
/** The three groups (0.147.0): 2020–2021 girls and boys together, 2018–2019 girls and boys apart; `ask`: 2018–2019 without an answer, so ask the family. */
export const JUNIOR_GROUPS = ['mixed', 'girls', 'boys', 'ask'] as const;
export type JuniorGroup = (typeof JUNIOR_GROUPS)[number];
export function juniorGroup(year: number, gender: 'girl' | 'boy' | null): JuniorGroup | null {
  if (!(GROUP_YEARS as readonly number[]).includes(year)) return null;
  if (year >= 2020) return 'mixed';
  return gender === 'girl' ? 'girls' : gender === 'boy' ? 'boys' : 'ask';
}
