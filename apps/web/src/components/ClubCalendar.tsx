'use client';

import Image from 'next/image';
import { useState } from 'react';
import { MapArt, VenueArt } from './VenueArt';

export type CalItem = {
  id: string; group: 'game' | 'practice' | 'event'; day: string; dayLabel: string; date: { weekday: string; day: string; month: string }; time: string; badge: string; title: string; sub: string | null;
  venue: string | null; address: string | null; indoor: boolean; photo: string | null; photoAlt: string; directions: string | null; map: string | null; mapTitle: string;
  status: 'on' | 'cancelled' | 'postponed'; statusLabel: string | null; score: string | null; description: string | null;
};
type Labels = { all: string; game: string; practice: string; event: string; none: string; directions: string; add: string; showMap: string; mapNote: string; newTab: string; filter: string };

const Badge = ({ i }: { i: CalItem }) => <span className={`rounded-full px-3 py-0.5 text-xs font-bold ${i.group === 'game' ? 'bg-fg text-white' : i.group === 'practice' ? 'bg-accent/20 text-pitch' : 'bg-gold text-fg'}`}>{i.badge}</span>;

/** The place of the chosen event: photo (or a drawing), map on request, directions and "Add to my calendar". */
function Venue({ i, labels, map, onMap, side }: { i: CalItem; labels: Labels; map: boolean; onMap: () => void; side?: boolean }) {
  const btn = 'inline-flex min-h-11 items-center rounded-full px-5 font-bold';
  return (
    <div data-venue={i.id}>
      {i.venue ? (
        <div className={`relative overflow-hidden bg-line ${side ? 'h-60' : 'h-44'}`}>
          {i.photo ? <Image src={i.photo} alt={i.photoAlt} fill sizes={side ? '420px' : '(min-width: 1024px) 1px, 100vw'} className="object-cover" data-venue-photo /> : <VenueArt indoor={i.indoor} />}
        </div>
      ) : null}
      <div className="p-4 sm:px-5">
        {side ? <p className="mb-2 inline-flex rounded-full bg-gold px-3 py-1 text-sm font-bold text-fg">{i.dayLabel} · <bdi className="ms-1">{i.time}</bdi></p> : null}
        <p className="font-display text-xl font-extrabold"><bdi>{i.venue ?? i.title}</bdi></p>
        {i.address ? <p className="text-muted"><bdi>{i.address}</bdi></p> : null}
        {i.description ? <p className="mt-2 whitespace-pre-line text-sm text-muted">{i.description}</p> : null}
      </div>
      {i.map ? (
        <div className={`relative overflow-hidden bg-line ${side ? 'h-60' : 'h-52'}`}>
          {map ? <iframe src={i.map} title={i.mapTitle} loading="lazy" referrerPolicy="no-referrer" allowFullScreen className="absolute inset-0 size-full border-0" data-venue-map />
            : (
              <>
                <MapArt />
                <div className="absolute inset-0 grid place-content-center justify-items-center gap-2 px-4 text-center">
                  <button type="button" onClick={onMap} className={`${btn} gap-2 bg-fg text-white shadow-lg hover:bg-fg/85`} data-show-map>
                    <svg viewBox="0 0 24 24" className="size-5" aria-hidden fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>{labels.showMap}</button>
                  <p className="rounded-full bg-white/90 px-3 py-0.5 text-xs text-fg">{labels.mapNote}</p>
                </div>
              </>
            )}
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2 p-4 empty:hidden sm:px-5">
        {i.directions ? <a href={i.directions} target="_blank" rel="noopener noreferrer" className={`${btn} bg-accent text-on-accent hover:brightness-110`} data-cal-maps>{labels.directions}<span className="sr-only"> ({labels.newTab})</span></a> : null}
        {i.status === 'on' ? <a href={`/api/calendar/${i.id}`} className={`${btn} border-2 border-fg hover:bg-fg hover:text-white`} data-cal-add>{labels.add}</a> : null}
      </div>
    </div>
  );
}

/**
 * The website's calendar: the events with All / Games / Training / Events filters, and the chosen event's place beside
 * them. On a phone the place opens inside the event, and a second tap closes it.
 */
export function ClubCalendar({ items, labels }: { items: CalItem[]; labels: Labels }) {
  const [show, setShow] = useState<'all' | CalItem['group']>('all');
  const [sel, setSel] = useState<string | null>(items[0]?.id ?? null);
  const [closed, setClosed] = useState(false);
  const [map, setMap] = useState(false);   // asked for once: the map then follows the chosen event
  const list = items.filter((i) => show === 'all' || i.group === show);
  const cur = list.find((i) => i.id === sel) ?? list[0];
  const venue = (i: CalItem, side?: boolean) => <Venue key={i.id} i={i} labels={labels} map={map} onMap={() => setMap(true)} side={side} />;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5" data-club-calendar>
      <div role="group" aria-label={labels.filter} className="flex flex-wrap gap-2">
        {(['all', 'game', 'practice', 'event'] as const).map((k) => (
          <button key={k} type="button" aria-pressed={show === k} onClick={() => { setShow(k); setClosed(false); }} data-filter={k}
            className={`min-h-10 rounded-full border-2 px-4 text-sm font-bold transition active:scale-[.97] ${show === k ? 'border-accent bg-accent text-on-accent' : 'border-line bg-raised hover:border-accent'}`}>
            {labels[k]}
          </button>
        ))}
      </div>
      {!cur ? <p className="rounded-card border border-line bg-raised p-6 text-muted">{labels.none}</p> : (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_420px]">
          <ol className="grid gap-3">
            {list.map((i) => {
              const on = i.id === cur.id, open = on && !closed;
              return (
                <li key={i.id} data-cal-day={i.day} data-cal-item={i.group} data-status={i.status} className={`overflow-hidden rounded-card border-2 bg-raised shadow-sm ${open ? 'border-accent' : on ? 'border-line lg:border-accent' : 'border-line hover:border-accent/60'}`}>
                  <button type="button" aria-expanded={open} aria-current={on || undefined} onClick={() => { if (on) setClosed((c) => !c); else { setSel(i.id); setClosed(false); } }}
                    className="flex w-full items-center gap-3 p-3 text-start sm:gap-4 sm:p-4">
                    <span className={`w-[70px] shrink-0 rounded-2xl py-2 text-center font-display font-black leading-none ${open ? 'bg-accent text-on-accent' : on ? 'bg-fg text-white lg:bg-accent lg:text-on-accent' : 'bg-fg text-white'}`}>
                      <span className="sr-only">{i.dayLabel}, </span>
                      <span aria-hidden="true" className="block text-xs uppercase">{i.date.weekday}</span><span aria-hidden="true" className="my-0.5 block text-3xl">{i.date.day}</span><span aria-hidden="true" className="block text-xs uppercase">{i.date.month}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1"><Badge i={i} /><bdi className="font-bold">{i.time}</bdi>
                        {i.statusLabel ? <span className="rounded-full bg-danger/10 px-2 py-0.5 text-xs font-bold text-danger">{i.statusLabel}</span> : null}</span>
                      <span className={`mt-1 block break-words font-display text-lg font-extrabold leading-snug sm:text-xl ${i.status !== 'on' ? 'line-through' : ''}`}><bdi>{i.title}</bdi>{i.score ? <bdi dir="ltr" className="ms-3 tabular-nums text-pitch">{i.score}</bdi> : null}</span>
                      <span className="block text-sm text-muted">{[i.sub, i.venue].filter(Boolean).join(' · ')}</span>
                    </span>
                    <svg viewBox="0 0 24 24" aria-hidden="true" className={`size-6 shrink-0 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''} text-muted lg:-rotate-90 lg:rtl:rotate-90`} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
                  </button>
                  {open ? <div className="border-t border-line lg:hidden">{venue(i)}</div> : null}
                </li>
              );
            })}
          </ol>
          <aside aria-live="polite" className="sticky top-28 hidden overflow-hidden rounded-card border border-line bg-raised shadow-sm lg:block" data-venue-side>{venue(cur, true)}</aside>
        </div>
      )}
    </div>
  );
}
