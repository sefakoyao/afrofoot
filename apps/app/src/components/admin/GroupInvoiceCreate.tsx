'use client';

import { useState } from 'react';
import { createGroupInvoices } from '@/app/actions/invoices';

type P = { playerId: string; name: string; teams: string[] };

/**
 * Invoice a group, step 2: the players of the preview, each ticked; untick one (e.g. a test player) to leave them out.
 * The count and total follow the ticks. The server checks the list again and invoices only the ticked players.
 */
export function GroupInvoiceCreate({ players, description, amount, due, cents, intl, labels }: {
  players: P[]; description: string; amount: string; due: string; cents: number; intl: string;
  labels: { confirm: string; note: string; create: string; left: string; all: string; none: string; head: string; total: string };
}) {
  const [on, setOn] = useState<Set<string>>(() => new Set(players.map((p) => p.playerId)));
  const n = on.size;
  const eur = (c: number) => new Intl.NumberFormat(intl, { style: 'currency', currency: 'EUR' }).format(c / 100);
  const fill = (s: string) => s.replaceAll('{count}', String(n)).replaceAll('{total}', eur(cents * n)).replaceAll('{left}', String(players.length - n));
  const toggle = (id: string) => setOn((s) => { const x = new Set(s); if (x.has(id)) x.delete(id); else x.add(id); return x; });
  return (
    <form action={createGroupInvoices} className="grid gap-3" data-group-create>
      <input type="hidden" name="description" value={description} /><input type="hidden" name="amount" value={amount} /><input type="hidden" name="due_on" value={due} />
      <input type="hidden" name="back" value={`/admin/invoices/group?${new URLSearchParams({ description, amount, due_on: due, preview: '1' })}#preview`} />
      {players.map((p) => <input key={p.playerId} type="hidden" name="listed" value={p.playerId} />)}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h3 className="font-display text-xl font-extrabold" data-group-head>{fill(labels.head)}</h3>
        <p className="rounded-card bg-surface px-4 py-2 text-end"><span className="block text-xs text-muted">{labels.total}</span><b className="font-display text-2xl" data-group-total>{eur(cents * n)}</b></p>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <button type="button" onClick={() => setOn(new Set(players.map((p) => p.playerId)))} className="font-semibold text-pitch underline underline-offset-2">{labels.all}</button>
        <button type="button" onClick={() => setOn(new Set())} className="font-semibold text-pitch underline underline-offset-2">{labels.none}</button>
        {players.length - n ? <span className="rounded-full bg-gold px-2 py-0.5 text-xs font-bold text-ink-950" data-group-left-out>{fill(labels.left)}</span> : null}
      </div>
      <ol className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3" data-group-included>
        {players.map((p, i) => (
          <li key={p.playerId}>
            <label className={`flex cursor-pointer items-baseline gap-2 rounded-control px-3 py-2 text-sm ${on.has(p.playerId) ? 'bg-surface' : 'bg-surface/40 text-muted line-through'}`} data-group-player={p.playerId}>
              <input type="checkbox" name="player" value={p.playerId} checked={on.has(p.playerId)} onChange={() => toggle(p.playerId)} className="size-4 shrink-0 self-center accent-accent" data-group-tick={p.playerId} />
              <span className="w-6 shrink-0 text-end text-xs text-muted tabular-nums">{i + 1}</span>
              <bdi className="font-semibold">{p.name}</bdi><span className="truncate text-xs text-muted">{p.teams.join(', ')}</span>
            </label>
          </li>
        ))}
      </ol>
      <div className="grid gap-3 border-t border-line pt-4">
        <label className="flex items-start gap-3 text-sm font-semibold"><input type="checkbox" name="confirm" required className="mt-0.5 size-5 accent-accent" data-group-confirm />{fill(labels.confirm)}</label>
        <p className="text-xs text-muted">{labels.note}</p>
        <button disabled={!n} className="min-h-11 justify-self-start rounded-full bg-accent px-6 font-display font-bold text-on-accent hover:brightness-110 disabled:opacity-50" data-group-submit>{fill(labels.create)}</button>
      </div>
    </form>
  );
}
