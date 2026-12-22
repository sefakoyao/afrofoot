'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { Link } from '@/i18n/routing';

/**
 * "Meet the squad" (team page): one card per player, four in a row at most, one on a phone (release 0.124.0). The shirt number stands on
 * the player's picture (the club shirt while there is none), with games and goals from Palloliitto and assists from the
 * club's own game records (0109) below. Pointing at a card, tapping it or pressing Enter opens more statistics (0110).
 * The market value shows only when an admin made it public. Texts and numbers are formatted on the server.
 */
export interface SquadPlayer {
  id: string; display_name: string; position: string | null; jersey_number: number | null; /** public address */ photo: string | null;
  games?: number | null; goals?: number | null; assists?: number | null;
  /** e.g. "2026 season" */ season?: string | null;
  /** e.g. "Value €25K"; only when public */ value?: string | null; open?: boolean;
  /** the opened card's rows, and the button's label with the player's name */ more: { key: string; label: string; value: string }[]; moreLabel: string;
}

const FILTERS = [['all', 'sq_all'], ['goalkeeper', 'position_gk'], ['defender', 'position_df'], ['midfielder', 'position_mf'], ['forward', 'position_fw']] as const;
const POS_KEY: Record<string, string> = { goalkeeper: 'position_gk', defender: 'position_df', midfielder: 'position_mf', forward: 'position_fw' };

export function Squad({ players, labels }: { players: SquadPlayer[]; labels: Record<string, string> }) {
  const [pos, setPos] = useState<string>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const shown = players.filter((p) => pos === 'all' || p.position === pos);
  // only the positions the squad has
  const filters = FILTERS.filter(([v]) => v === 'all' || players.some((p) => p.position === v));
  return (
    <>
      {filters.length > 2 ? (
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={labels.sq_filter}>
          {filters.map(([v, k]) => (
            <button key={v} type="button" aria-pressed={pos === v} onClick={() => setPos(v)}
              className={`min-h-10 rounded-full border-2 px-4 font-semibold ${pos === v ? 'border-accent bg-accent text-on-accent' : 'border-line hover:border-accent'}`}>{labels[k]}</button>
          ))}
        </div>
      ) : null}
      {players.some((p) => p.more.length) ? <p className="mt-3 text-sm text-muted">{labels.sq_hint}</p> : null}
      <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 md:gap-5 lg:grid-cols-4" data-squad-cards>
        {shown.map((p) => <PlayerCard key={p.id} p={p} labels={labels} open={openId === p.id} setOpen={(on) => setOpenId(on ? p.id : null)} />)}
      </ul>
    </>
  );
}

function PlayerCard({ p, labels, open, setOpen }: { p: SquadPlayer; labels: Record<string, string>; open: boolean; setOpen: (on: boolean) => void }) {
  const pointer = useRef('');   // what pressed last: a mouse already opened the card by pointing at it
  const words = p.display_name.trim().split(/\s+/);
  const first = words.length > 1 ? words.slice(0, -1).join(' ') : '';
  const last = words[words.length - 1] ?? p.display_name;
  const canOpen = p.more.length > 0, on = open && canOpen;
  const stat = (v: number | null | undefined, k: string) => <div className="min-w-0 flex-1"><b className="block font-display text-2xl font-black leading-none tabular-nums">{v ?? '–'}</b><span className="text-xs text-white/85">{labels[k]}</span></div>;
  return (
    <li className="relative isolate flex min-h-[500px] flex-col justify-end overflow-hidden rounded-3xl bg-[#2f9223] pt-24 text-white shadow-sm sm:min-h-[430px] lg:min-h-[470px]" data-player-card={p.display_name} data-open={on || undefined}
      onPointerEnter={(e) => { if (canOpen && e.pointerType === 'mouse') setOpen(true); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setOpen(false); }}>
      <div className={`absolute inset-x-0 top-0 -z-10 h-[72%] origin-bottom transition-transform duration-500 motion-reduce:transition-none ${on ? 'scale-105 motion-reduce:scale-100' : ''}`}>
        {p.photo ? <Image src={p.photo} alt="" fill sizes="(min-width: 1152px) 280px, (min-width: 768px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover object-top" data-player-photo />
          : <Shirt text={p.jersey_number != null ? String(p.jersey_number) : words.map((w) => w[0]).slice(0, 2).join('').toUpperCase()} />}
      </div>
      {p.jersey_number != null ? <p className="absolute start-4 top-3 font-display text-6xl font-black leading-none text-gold [-webkit-text-stroke:7px_#0b0b0b] [paint-order:stroke_fill] md:text-7xl" data-player-number><span className="sr-only">#</span><span dir="ltr">{p.jersey_number}</span></p> : null}
      <div className="border-t-[5px] border-gold bg-[#0b3a07] px-4 py-3.5">
        {p.open ? <p className="mb-1.5"><span className="inline-block rounded-md bg-white px-2 py-0.5 text-xs font-black text-ink-950" data-open-to-offers>{labels.sq_open}</span></p> : null}
        {p.position && POS_KEY[p.position] ? <p className="text-xs font-bold text-gold">{labels[POS_KEY[p.position]!]}</p> : null}
        {first ? <p className="mt-0.5 font-semibold leading-tight"><bdi>{first}</bdi></p> : null}
        <p className="font-display text-2xl font-black leading-tight [overflow-wrap:anywhere]"><bdi>{last}</bdi></p>
        <div className="mt-3 flex gap-1.5" data-player-stats>{stat(p.games, 'sq_games')}{stat(p.goals, 'sq_goals')}{p.assists != null ? stat(p.assists, 'sq_assists') : null}</div>
        {p.value ? <p className="mt-2.5"><span className="inline-block rounded-full bg-white px-3 py-1 text-sm font-black text-ink-950" data-market-value>{p.value}</span></p> : null}
        {canOpen ? (
          <div id={`more-${p.id}`} className={`grid transition-[grid-template-rows,visibility] duration-300 motion-reduce:transition-none ${on ? 'visible grid-rows-[1fr]' : 'invisible grid-rows-[0fr]'}`} data-player-more>
            <div className="min-h-0 overflow-hidden">
              <dl className="mt-3 text-sm">
                {p.more.map((r) => <div key={r.key} className="flex justify-between gap-2 border-t border-white/25 py-1" data-more={r.key}><dt className="text-white/85">{r.label}</dt><dd className="font-bold tabular-nums">{r.value}</dd></div>)}
              </dl>
              {p.season ? <p className="mt-1 text-xs text-white/85">{p.season}</p> : null}
            </div>
          </div>
        ) : p.season ? <p className="mt-1.5 text-xs text-white/85">{p.season}</p> : null}
        {p.open ? <Link href="/contact" className="relative z-20 mt-2 inline-block text-sm font-bold text-gold underline underline-offset-2" data-contact-player>{labels.sq_contact}</Link> : null}
      </div>
      {canOpen ? (
        <button type="button" aria-expanded={on} aria-controls={`more-${p.id}`} aria-label={p.moreLabel} className="absolute inset-0 z-10 rounded-3xl focus-visible:outline focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-white" data-player-open
          onPointerDown={(e) => { pointer.current = e.pointerType; }} onKeyDown={(e) => { pointer.current = ''; if (e.key === 'Escape') setOpen(false); }}
          onClick={() => { if (pointer.current !== 'mouse') setOpen(!on); }} />
      ) : null}
    </li>
  );
}

/** The club shirt with the player's number (or initials), while there is no picture. */
function Shirt({ text }: { text: string }) {
  return (
    <svg aria-hidden="true" direction="ltr" viewBox="0 0 250 300" className="size-full" data-player-shirt>
      <g transform="translate(25 72) scale(.8)">
        <path d="M85 12 L20 48 L42 100 L64 90 L64 224 L186 224 L186 90 L208 100 L230 48 L165 12 C 150 40 100 40 85 12 Z" fill="#3DAF2C" stroke="#0b0b0b" strokeWidth="5" strokeLinejoin="round" />
        <path d="M85 12 C 100 40 150 40 165 12" fill="none" stroke="#EDF70F" strokeWidth="9" />
        <text x="125" y="170" fontSize="84" fontWeight="900" textAnchor="middle" fill="#0b0b0b" className="font-display">{text}</text>
      </g>
    </svg>
  );
}
