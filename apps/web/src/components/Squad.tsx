'use client';

import { useState } from 'react';
import { Link } from '@/i18n/routing';

/**
 * "Meet the squad" (team page): one card per player in the club's poster style (release 0.121.0). Games and goals from
 * Palloliitto, assists from the club's own game records (migration 0109), the market value only when an admin made it
 * public, and "Open to offers" with a link to contact the club. Texts and the value are formatted on the server.
 */
export interface SquadPlayer {
  id: string; display_name: string; position: string | null; jersey_number: number | null; nationality: string | null;
  games?: number | null; goals?: number | null; assists?: number | null;
  /** e.g. "2026 season" */ season?: string | null;
  /** e.g. "Value €25K"; only when public */ value?: string | null; open?: boolean;
}

const FILTERS = [['all', 'sq_all'], ['goalkeeper', 'position_gk'], ['defender', 'position_df'], ['midfielder', 'position_mf'], ['forward', 'position_fw']] as const;
const POS_KEY: Record<string, string> = { goalkeeper: 'position_gk', defender: 'position_df', midfielder: 'position_mf', forward: 'position_fw' };

export function Squad({ players, labels }: { players: SquadPlayer[]; labels: Record<string, string> }) {
  const [pos, setPos] = useState<string>('all');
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
      <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(min(100%,210px),1fr))] gap-3" data-squad-cards>
        {shown.map((p) => {
          const words = p.display_name.trim().split(/\s+/);
          const first = words.length > 1 ? words.slice(0, -1).join(' ') : '';
          const last = words[words.length - 1] ?? p.display_name;
          const initials = words.map((w) => w[0]).slice(0, 2).join('').toUpperCase();
          const stat = (v: number | null | undefined, k: string) => <div><b className="block font-display text-2xl font-black leading-none tabular-nums">{v ?? '–'}</b><span className="text-xs text-white/75">{labels[k]}</span></div>;
          return (
            <li key={p.id} className="relative isolate grid min-h-72 content-between overflow-hidden rounded-[22px] bg-ink-950 p-4 text-white shadow-sm"
              style={{ backgroundImage: 'radial-gradient(circle at 80% 0%, #2f9223 0, #123f0d 45%, #0b0b0b 85%)' }} data-player-card={p.display_name}>
              {p.jersey_number != null ? <span aria-hidden className="pointer-events-none absolute -end-1 -top-5 -z-10 font-display text-[120px] font-black leading-none text-gold/15" dir="ltr">{p.jersey_number}</span> : null}
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {p.position && POS_KEY[p.position] ? <span className="rounded-md bg-gold px-2 py-0.5 text-xs font-black uppercase tracking-wide text-ink-950">{labels[POS_KEY[p.position]!]}</span> : null}
                  {p.open ? <span className="rounded-md bg-white px-2 py-0.5 text-xs font-black text-ink-950" data-open-to-offers>{labels.sq_open}</span> : null}
                </div>
                <div aria-hidden className="mt-3.5 grid size-20 place-items-center rounded-full border-[3px] border-accent bg-white/10 font-display text-2xl font-black">{initials}</div>
                {first ? <p className="mt-2.5 text-sm font-extrabold uppercase text-gold"><bdi>{first}</bdi></p> : null}
                <p className={`${first ? '' : 'mt-2.5 '}font-display text-2xl font-black uppercase leading-none`}><bdi>{last}</bdi></p>
                {p.jersey_number != null ? <p className="sr-only">#{p.jersey_number}</p> : null}
              </div>
              <div>
                <div className="mt-3 flex items-end gap-4 border-t border-white/15 pt-2.5" data-player-stats>
                  {stat(p.games, 'sq_games')}{stat(p.goals, 'sq_goals')}{p.assists != null ? stat(p.assists, 'sq_assists') : null}
                </div>
                {p.value ? <p className="mt-2.5"><span className="inline-block rounded-full bg-white px-3 py-1 text-sm font-black text-ink-950" data-market-value>{p.value}</span></p> : null}
                {p.season ? <p className="mt-1.5 text-xs text-white/60">{p.season}</p> : null}
                {p.open ? <Link href="/contact" className="mt-2 inline-block text-sm font-bold text-gold underline underline-offset-2" data-contact-player>{labels.sq_contact}</Link> : null}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
