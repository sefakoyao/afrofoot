'use client';

import { useState, type ReactNode } from 'react';

/**
 * The home page's league table, first shown short (the leader and the rows around the club, data-far rows hidden);
 * the button shows every team. Without JavaScript the short table stays, and the Team page has the full one.
 */
export function ShortTable({ children, more, less }: { children: ReactNode; more: string; less: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div data-short-table={open ? 'open' : 'short'} className={open ? '[&_tr[data-gap]]:hidden' : '[&_tr[data-far]]:hidden'}>
      {children}
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="mx-5 mb-4 mt-1 font-display font-bold text-pitch hover:underline" data-table-toggle>
        {open ? less : more} <span aria-hidden>{open ? '↑' : '↓'}</span>
      </button>
    </div>
  );
}
