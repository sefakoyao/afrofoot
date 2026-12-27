'use client';

import { useEffect, useState } from 'react';
import { canDownload, download, removeDownload, renewDownloads, useDownloads, useOnline, type Download } from '@/lib/downloads';
import { fill, type DrillText, type Ui } from './DrillView';
import { PlanView } from './PlanView';

const Arrow = ({ done }: { done?: boolean }) => <svg viewBox="0 0 16 16" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={done ? 'M2.5 8.5L6 12L13.5 4' : 'M8 2V10M4.5 7L8 10.5L11.5 7M2.5 13.5H13.5'} /></svg>;

/** Saves a training or one exercise to this device (lib/downloads). Shows when exactly this version is already there. */
export function DownloadButton({ item, label, ui, className = '' }: { item: Download; label?: string; ui: Ui; className?: string }) {
  const list = useDownloads(), online = useOnline();
  const [state, setState] = useState<'' | 'busy' | 'fail'>(''), [able, setAble] = useState(false);
  useEffect(() => setAble(canDownload()), []);
  if (!able) return null;
  const there = list.find((x) => x.key === item.key), same = !!there && there.players === item.players && JSON.stringify(there.parts) === JSON.stringify(item.parts);
  const start = async () => {
    if (same || state === 'busy') return;
    setState('busy');
    try { await download(item); setState(''); } catch (e) { console.error('[downloads] not saved', e); setState('fail'); }
  };
  return (
    <button type="button" data-download={item.key} data-state={same ? 'done' : state || 'none'} aria-disabled={same || state === 'busy' || !online} onClick={() => { if (online) void start(); }}
      className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border-2 px-4 text-sm font-bold ${same ? 'border-accent bg-accent/10' : state === 'fail' ? 'border-danger text-danger' : 'border-line hover:border-fg'} ${!online && !same ? 'opacity-40' : ''} ${className}`}>
      <Arrow done={same} /><span aria-live="polite">{same ? ui.dlDone : state === 'busy' ? ui.dlBusy : state === 'fail' ? ui.dlFail : label ?? ui.dl}</span></button>
  );
}

/** Training ideas: the way to the downloads, or how to get some. Also renews the saved copy while there is a connection. */
export function DownloadsLink({ ui }: { ui: Ui }) {
  const n = useDownloads().length;
  useEffect(() => { void renewDownloads(); }, []);
  // a full page load on purpose: it is the page that also opens without internet
  return n ? <a href="/downloads" data-downloads-link className="inline-flex min-h-11 items-center gap-2 justify-self-start rounded-full border-2 border-fg px-4 text-sm font-bold hover:bg-fg hover:text-raised"><Arrow />{ui.dlTitle} ({n})</a>
    : <p className="flex items-start gap-2 text-sm text-muted"><span className="mt-0.5"><Arrow /></span>{ui.dlHint}</p>;
}

/** /downloads: everything on this device, playable without internet. */
export function DownloadsPage({ texts, ui, back }: { texts: Record<string, DrillText>; ui: Ui; back: string }) {
  const all = useDownloads(), online = useOnline();
  const [ready, setReady] = useState(false), [picked, setPicked] = useState<string | null>(null);
  useEffect(() => { setReady(true); void renewDownloads(); }, []);
  if (!ready) return null;
  // single exercises are shown together, so Next in the full view goes through all of them
  const alone = all.filter((x) => x.key.startsWith('x:')), trainings = all.filter((x) => !x.key.startsWith('x:'));
  const groups = [...trainings, ...(alone.length ? [{ key: 'x', title: ui.dlSingles!, players: Math.max(...alone.map((x) => x.players)), parts: alone.flatMap((x) => x.parts) }] : [])];
  const open = groups.find((x) => x.key === picked) ?? (groups.length === 1 ? groups[0] : undefined);
  const card = 'rounded-card border border-line bg-raised p-4 sm:p-5';
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4" data-downloads={all.length}>
      {!online ? <p role="status" className="rounded-xl bg-gold p-3.5 font-bold text-ink-950" data-offline>{ui.dlOffline}</p> : <a href={back} className="justify-self-start text-sm font-semibold text-pitch underline underline-offset-2">{ui.dlBack}</a>}
      {!groups.length ? <p className={`${card} text-muted`}>{ui.dlEmpty}</p> : null}
      {groups.length > 1 ? (
        <ul className="grid gap-2 sm:grid-cols-2">
          {groups.map((x) => (
            <li key={x.key}><button type="button" data-open={x.key} aria-pressed={open?.key === x.key} onClick={() => setPicked(x.key)}
              className={`grid h-full w-full content-start rounded-card border-2 p-3.5 text-start font-bold leading-snug ${open?.key === x.key ? 'border-accent bg-accent/10' : 'border-line bg-raised hover:border-fg'}`}>
              {x.title}<span className="text-sm font-semibold text-muted">{fill(ui.dlCount, { n: x.parts.length })}{x.key === 'x' ? '' : ` · ${fill(ui.min, { n: x.parts.reduce((a, p) => a + p.min, 0) })}`}</span></button></li>))}
        </ul>) : null}
      {open ? (
        <section className={`${card} grid grid-cols-[minmax(0,1fr)] gap-4`} aria-labelledby="dl-h">
          <h2 id="dl-h" className="font-display text-lg font-extrabold">{open.title}</h2>
          <PlanView key={open.key} parts={open.parts} players={open.players} texts={texts} ui={ui} />
          <div className="flex flex-wrap gap-x-5">
            {(open.key === 'x' ? alone : [open as Download]).map((x) => <button key={x.key} type="button" data-remove-download={x.key} onClick={() => removeDownload(x.key)} className="min-h-11 text-sm font-semibold text-danger underline underline-offset-2">{ui.dlRemove}{open.key === 'x' ? `: ${texts[x.parts[0]!.id]!.title}` : ''}</button>)}
          </div>
        </section>) : null}
      <p className="text-sm text-muted">{ui.dlAbout}</p>
    </div>
  );
}
