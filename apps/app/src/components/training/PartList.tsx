'use client';

import { drillById, type Part } from '@/lib/drills';
import type { DrillText, Ui } from './DrillView';

/** The parts of a training in order, with their minutes; tap one to open it. */
export function PartList({ parts, texts, ui, open, onOpen }: { parts: readonly Part[]; texts: Record<string, DrillText>; ui: Ui; open: number | null; onOpen: (i: number) => void }) {
  return (
    <ol className="grid gap-2">
      {parts.map((p, i) => (
        <li key={`${i}-${p.id}`}>
          <button type="button" onClick={() => onOpen(i)} aria-pressed={open === i} data-part={p.id}
            className={`flex w-full items-center gap-3 rounded-xl border-2 p-2.5 text-start ${open === i ? 'border-accent bg-accent/10' : 'border-line bg-raised hover:border-fg'}`}>
            <span className="grid w-12 shrink-0 place-items-center rounded-lg bg-gold py-1.5 font-display text-lg font-black leading-none text-ink-950">{p.min}<span className="text-[.65rem] font-bold">{ui.minShort}</span></span>
            <span className="min-w-0"><span className="block text-xs font-semibold text-muted">{ui[`k_${drillById(p.id)!.kind}`]}</span><span className="block font-bold leading-snug">{texts[p.id]!.title}</span></span>
          </button>
        </li>))}
    </ol>
  );
}
