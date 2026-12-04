import type React from 'react';

/** Line icons for the home page tiles (24x24, stroke follows the text colour). */
const base = { width: 28, height: 28, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;

/** Membership: a member card with a check badge. */
export const IconMembership = () => (
  <svg {...base}><rect x="3" y="5" width="18" height="14" rx="3" /><circle cx="9" cy="11" r="2" /><path d="M6 16c.6-1.6 1.8-2.3 3-2.3s2.4.7 3 2.3" /><path d="M15 10h3M15 13h2" /></svg>
);
/** Become a partner: a handshake. */
export const IconPartner = () => (
  <svg {...base}><path d="M2 11l4-4 4 1.5 3-1.5 4 2 5-1" /><path d="M2 11l5.5 5.5a2 2 0 0 0 2.8 0l.7-.7" /><path d="M10 13l2.5 2.5a1.8 1.8 0 0 0 2.6 0l.4-.4a1.8 1.8 0 0 0 0-2.6L13 10" /><path d="M22 10l-4.5 5.5" /></svg>
);
/** Training: a calendar. */
export const IconTraining = () => (
  <svg {...base}><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M8 3v4M16 3v4M3 10h18" /><path d="M8 14h3M13 14h3M8 17.5h3" /></svg>
);

/** Team page pills (20 px, in a round chip): a player kicking a ball; women with a ponytail; juniors smaller, bigger ball. */
const small = { ...base, width: 20, height: 20, strokeWidth: 2.2 } as const;
const dot = { fill: 'currentColor', stroke: 'none' } as const;
const Kicker = () => (
  <><circle cx="13" cy="4" r="2.4" {...dot} /><path d="M12.5 8 10.5 13.5 7 20" /><path d="M10.5 13.5 15 16l-.5 4" /><path d="M6.5 11 10 8.5h4l2.5 2.5" /><circle cx="19.5" cy="19.5" r="2.5" {...dot} /></>
);
export const IconTeamMen = () => <svg {...small}><Kicker /></svg>;
export const IconTeamWomen = () => <svg {...small}><Kicker /><path d="M15 3.2c2.2-.3 3.3 1.2 2.6 3.6" /></svg>;
export const IconTeamJuniors = () => (
  <svg {...small}><circle cx="9" cy="7" r="2.2" {...dot} /><path d="M8.8 10.5 7.5 15 5 20" /><path d="M7.5 15l3.5 2" /><path d="M5 13l3-2h2.5l1.5 1.5" /><circle cx="17" cy="17.5" r="4" {...dot} /></svg>
);

/** Card headings (22 px, in a round chip): standings podium, results scoreboard, season scorers football, all-time trophy. */
const head = { ...base, width: 22, height: 22, strokeWidth: 2.1 } as const;
export const IconStandings = () => (
  <svg {...head}><path d="M3 20h18" /><rect x="9" y="5" width="6" height="15" rx="1" /><rect x="3" y="11" width="6" height="9" rx="1" /><rect x="15" y="14" width="6" height="6" rx="1" /><path d="M12 8.5v3" /></svg>
);
export const IconResults = () => (
  <svg {...head}><rect x="2.5" y="6" width="19" height="13" rx="2.5" /><path d="M8 3.5V6M16 3.5V6" /><rect x="5.5" y="9.5" width="3.5" height="6" rx="1" /><rect x="15" y="9.5" width="3.5" height="6" rx="1" /><circle cx="12" cy="10.8" r=".7" {...dot} /><circle cx="12" cy="14.2" r=".7" {...dot} /></svg>
);
export const IconBall = () => (
  <svg {...head}><circle cx="12" cy="12" r="9" /><path d="M12 8.2l3.6 2.6-1.4 4.2H9.8l-1.4-4.2z" {...dot} /><path d="M12 8.2V3.2M15.6 10.8l4.7-1.6M14.2 15l2.9 4M9.8 15l-2.9 4M8.4 10.8 3.7 9.2" /></svg>
);
export const IconTrophy = () => (
  <svg {...head}><path d="M7.5 4h9v5a4.5 4.5 0 0 1-9 0z" /><path d="M7.5 6H4.5a3 3 0 0 0 3.2 4M16.5 6h3a3 3 0 0 1-3.2 4" /><path d="M12 13.5V17M9.5 17h5v3.5h-5z" /></svg>
);
export const IconStar = () => (
  <svg {...head}><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" /></svg>
);
export const IconForm = () => (
  <svg {...head}><path d="M3 13h3.5l2.5-6 4 11 2.5-6.5 1.5 1.5H21" /></svg>
);

/** The small chip in the corner of a key-number card. */
export const StatIcon = ({ children, tone }: { children: React.ReactNode; tone: 'light' | 'dark' | 'fill' }) => (
  <span aria-hidden="true" data-card-icon
    className={`grid size-9 shrink-0 place-items-center rounded-full ${tone === 'light' ? 'bg-accent/15 text-pitch' : tone === 'dark' ? 'bg-white/10 text-accent' : 'bg-black/10'}`}>{children}</span>
);

/** Main menu links (22 px, in a rounded chip). */
export const IconNews = () => (
  <svg {...head}><path d="M4 5h13v14H6a2 2 0 0 1-2-2z" /><path d="M17 9h3v8a2 2 0 0 1-2 2" /><path d="M7.5 9h6M7.5 12.5h6M7.5 16h3.5" /></svg>
);
export const IconPeople = () => (
  <svg {...head}><circle cx="9" cy="8" r="3" /><path d="M3.5 19c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5" /><circle cx="17" cy="9" r="2.3" /><path d="M16 14.6c2.2-.2 4 1.1 4.6 3.6" /></svg>
);
export const IconMail = () => (
  <svg {...head}><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M3.5 7l8.5 6 8.5-6" /></svg>
);
export const IconJoin = () => (
  <svg {...head}><circle cx="10" cy="8" r="3.2" /><path d="M3.5 19.5c.9-3.3 3.3-5 6.5-5 1.4 0 2.6.3 3.6 1" /><path d="M18 13v6M15 16h6" /></svg>
);
export const IconInvoice = () => (
  <svg {...head}><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 11.5h6" /><path d="M9 15h3" /></svg>
);
