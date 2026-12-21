/** Statuses of a junior interest entry (table junior_interest, migration 0107). */
export const JUNIOR_STATUSES = ['new', 'contacted', 'registered', 'declined'] as const;
export type JuniorStatus = (typeof JUNIOR_STATUSES)[number];
/** The birth years of the first junior group (Myllypuro, from April 2027). */
export const GROUP_YEARS = [2018, 2019, 2020, 2021] as const;
