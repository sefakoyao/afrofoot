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
