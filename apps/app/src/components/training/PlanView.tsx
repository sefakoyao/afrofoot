'use client';

import { useRef, useState } from 'react';
import { drillById, type Part, type Sides } from '@/lib/drills';
import { DrillView, type DrillText, type Ui } from './DrillView';
import { PartList } from './PartList';

/** A saved plan on the training's page: for use at the pitch. */
export function PlanView({ parts, players, texts, ui }: { parts: readonly Part[]; players: number; texts: Record<string, DrillText>; ui: Ui }) {
  const [open, setOpen] = useState<number | null>(null);
  // more or fewer players turned up: changed here for now, the saved plan stays as it is
  const [sides, setSides] = useState<Record<number, Sides | null>>({});
  const box = useRef<HTMLDivElement>(null);
  const part = open === null ? null : parts[open]!;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start">
      <PartList parts={parts} texts={texts} ui={ui} open={open} onOpen={(i) => { setOpen(i); requestAnimationFrame(() => box.current?.scrollIntoView({ block: 'nearest' })); }} />
      <div ref={box} className="scroll-mt-20">
        {part ? <><h3 className="mb-1 font-display text-lg font-extrabold">{texts[part.id]!.title}</h3><DrillView drill={drillById(part.id)!} sides={sides[open!] === undefined ? part : sides[open!] ?? undefined} onSides={(v) => setSides((s) => ({ ...s, [open!]: v }))} text={texts[part.id]!} ui={ui} players={players} nav={{ at: open!, titles: parts.map((p) => texts[p.id]!.title!), go: setOpen }} /></>
          : <p className="text-sm text-muted">{ui.tapPart}</p>}
      </div>
    </div>
  );
}
