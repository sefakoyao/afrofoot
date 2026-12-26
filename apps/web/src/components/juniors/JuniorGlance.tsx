'use client';

import { useState, type ReactNode } from 'react';
import type { Labels } from '@/components/forms/fields';
import { Picture, Scene, type SceneName, WeekScene } from './JuniorPictures';

const FACTS = ['age', 'where', 'when', 'fee', 'lang'] as const;
type Fact = (typeof FACTS)[number];

function Choices({ label, options, value, onPick }: { label: string | undefined; options: readonly (readonly [string, string | undefined])[]; value: string; onPick: (v: string) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onPick(v)} data-choice={v}
          className={`min-h-12 rounded-full border-2 px-4 font-display font-extrabold text-ink-950 transition-transform hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#25791a] motion-reduce:transition-none ${value === v ? 'border-[#25791a] bg-gold' : 'border-[#c3cdbd] bg-white'}`}>{text}</button>
      ))}
    </div>
  );
}
const Answer = ({ children }: { children: ReactNode }) => (
  <p aria-live="polite" className="rounded-2xl bg-[#e0f4db] px-4 py-3 text-[17px] font-bold" data-glance-answer>{children}</p>
);

/**
 * "The group at a glance" (release 0.123.0, design "Tap a picture"): five pictures to tap, and a big scene that changes.
 * Parents can tap their child's birth year, winter or summer, and the first or second child for the planned fee. Every fact is in the
 * page's HTML, only hidden, so search engines and page search find it. `ages`: the groups and the answer for each birth year;
 * the three groups (release 0.147.0: ages 6–7 mixed, girls 8–9, boys 8–9) are always visible and the ones for the child's year turn yellow.
 */
export function JuniorGlance({ labels, ages, days }: { labels: Labels; ages: { year: string; groups: string[]; text: string }[]; days: string[] }) {
  const [tab, setTab] = useState<Fact>('age');
  const [year, setYear] = useState('');
  const [season, setSeason] = useState('winter');
  const [fee, setFee] = useState('1');
  const own = ages.find((a) => a.year === year)?.groups ?? [];
  const scene: Record<Fact, ReactNode> = {
    age: <Scene name="age" />,
    where: <Scene key={season} name={season as SceneName} />,
    when: <><WeekScene days={days} /><p className="mt-2 text-center text-sm font-bold">{labels.jr_gl_week}</p></>,
    fee: <Scene name="fee" />,
    lang: <Scene name="lang" />,
  };
  const more: Partial<Record<Fact, ReactNode>> = {
    age: <>
      <ul className="grid grid-cols-2 gap-3" data-junior-groups>
        {['jr_grp1', 'jr_grp2', 'jr_grp3'].map((k) => (
          <li key={k} data-junior-group={k} data-picked={own.includes(k) || undefined}
            className={`rounded-2xl border-[3px] px-3 py-3 leading-snug first:col-span-2 ${own.includes(k) ? 'border-[#25791a] bg-gold' : 'border-[#dfe5da] bg-[#f3faf0]'}`}>
            <b className="block font-display text-xl font-black">{labels[k]}</b>
            <span className="block font-bold">{labels[`${k}_b`]}</span>
            <span className="mt-1 block text-sm">{labels[`${k}_v`]}</span>
          </li>
        ))}
      </ul>
      <p className="font-extrabold">{labels.jr_gl_born}</p>
      <Choices label={labels.jr_gl_born} options={ages.map((a) => [a.year, a.year] as const)} value={year} onPick={setYear} />
      <Answer>{ages.find((a) => a.year === year)?.text ?? labels.jr_gl_tapY}</Answer>
    </>,
    where: <>
      <Choices label={labels.jr_f_where} options={[['winter', labels.jr_gl_winter], ['summer', labels.jr_gl_summer]]} value={season} onPick={setSeason} />
      <Answer>{season === 'winter' ? labels.jr_gl_hall : labels.jr_gl_turf}</Answer>
    </>,
    fee: <>
      <p className="font-extrabold">{labels.jr_gl_feeQ}</p>
      <Choices label={labels.jr_gl_feeQ} options={[['1', labels.jr_gl_child1], ['2', labels.jr_gl_child2]]} value={fee} onPick={setFee} />
      <Answer>{fee === '1' ? labels.jr_gl_fee1 : labels.jr_gl_fee2}</Answer>
      <p className="font-bold" data-glance-kit>{labels.jr_kitFee}</p>
    </>,
  };
  return (
    <div data-juniors-facts>
      <div className="mt-5 flex flex-wrap gap-3">
        {FACTS.map((k) => (
          <button key={k} type="button" aria-pressed={tab === k} aria-controls={`fact-${k}`} onClick={() => setTab(k)} data-fact={k}
            className={`flex min-w-0 flex-[1_1_138px] flex-col items-center gap-2 rounded-[26px] border-[3px] px-2 pb-3 pt-3.5 text-center font-display font-extrabold leading-tight text-ink-950 transition-transform hover:-translate-y-1 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#25791a] motion-reduce:transition-none ${tab === k ? 'border-[#25791a] bg-gold' : 'border-[#dfe5da] bg-white'}`}>
            <Picture name={k} className="h-16 w-[84px]" /><span>{labels[`jr_f_${k}`]}</span>
          </button>
        ))}
      </div>
      <div className="mt-4 rounded-[36px] bg-white p-4 text-ink-950 shadow-[0_6px_0_#d3dccd] sm:p-5">
        {FACTS.map((k) => (
          <div key={k} id={`fact-${k}`} hidden={tab !== k} data-fact-panel={k}>
            <div className="jr-pop grid items-center gap-5 md:min-h-[300px] md:grid-cols-2 md:gap-7">
              <div>{scene[k]}</div>
              <div className="grid content-center gap-3.5">
                <h3 className="font-display text-3xl font-black leading-tight">{labels[`jr_f_${k}`]}</h3>
                <p className="text-lg">{labels[`jr_f_${k}_v`]}</p>
                {more[k]}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
