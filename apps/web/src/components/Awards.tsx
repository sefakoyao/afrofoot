import { awardPhoto, awardText, type Award } from '@/lib/awards';

type T = (key: string, values?: Record<string, string>) => string;
const KINDS = ['club', 'player', 'team'];
const kindLabel = (t: T, k: string) => (KINDS.includes(k) ? t(`aw_${k}`) : null);
const Year = ({ y, big }: { y: number; big?: boolean }) => (
  <span className={`inline-block rounded-full bg-gold font-display font-black text-ink-950 ${big ? 'px-4 py-1 text-lg' : 'px-3 py-0.5 text-sm'}`}>{y}</span>
);
// eslint-disable-next-line @next/next/no-img-element
const Photo = ({ a, className }: { a: Award; className: string }) => { const src = awardPhoto(a.photo_path); return src ? <img src={src} alt="" loading="lazy" className={className} /> : <div className={`${className} flex items-center justify-center bg-white/5 text-6xl`} aria-hidden>🏆</div>; };

/**
 * The Awards band of the Team page: a dark "trophy cabinet" with the newest featured award large,
 * then the others grouped by year (newest first). Not rendered when there is nothing to show.
 */
export function Awards({ awards, t, locale }: { awards: Award[]; t: T; locale: string }) {
  if (!awards.length) return null;
  const top = awards.find((a) => a.featured);
  const rest = awards.filter((a) => a !== top);
  const years = [...new Set(rest.map((a) => a.year))];
  return (
    <section id="awards" className="scroll-mt-28 bg-ink-950 text-white" data-awards>
      <div className="mx-auto max-w-6xl px-4 py-14">
        <span className="rounded-full bg-accent px-3 py-1 text-xs font-bold text-on-accent">{t('aw_kicker')}</span>
        <h2 className="mt-3 font-display text-3xl font-extrabold md:text-4xl">{t('aw_title')}</h2>
        <p className="mt-2 max-w-2xl text-white/75">{t('aw_lead')}</p>

        {top ? (
          <article className="mt-8 grid overflow-hidden rounded-card bg-white/[0.06] ring-1 ring-white/10 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]" data-award-featured>
            <Photo a={top} className="aspect-[4/5] w-full object-cover md:h-full md:aspect-auto md:max-h-[34rem]" />
            <div className="flex flex-col justify-center gap-3 p-6 md:p-10">
              <p className="flex flex-wrap items-center gap-2"><Year y={top.year} big />
                <span className="text-sm font-bold uppercase tracking-wide text-accent">{t('aw_featured')}</span></p>
              <h3 className="font-display text-3xl font-black md:text-5xl"><bdi>{awardText(top, locale, 'title')}</bdi></h3>
              {top.recipient ? <p className="text-xl font-bold"><bdi>{top.recipient}</bdi></p> : null}
              {top.awarded_by ? <p className="text-white/80">{t('aw_by', { by: top.awarded_by })}</p> : null}
              {awardText(top, locale, 'description') ? <p className="max-w-xl text-white/75" dir="auto">{awardText(top, locale, 'description')}</p> : null}
              {top.photo_credit ? <p className="mt-2 text-xs text-white/50">{t('aw_photo', { name: top.photo_credit })}</p> : null}
            </div>
          </article>
        ) : null}

        {years.map((y) => (
          <div key={y} className="mt-10" data-award-year={y}>
            <div className="flex items-center gap-3"><Year y={y} /><span className="h-px flex-1 bg-white/15" aria-hidden /></div>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {rest.filter((a) => a.year === y).map((a) => (
                <li key={a.id} className="flex flex-col overflow-hidden rounded-card bg-white/[0.06] ring-1 ring-white/10" data-award={a.title}>
                  <Photo a={a} className="aspect-[4/3] w-full object-cover" />
                  <div className="flex flex-1 flex-col gap-1 p-4">
                    {kindLabel(t, a.kind) ? <span className="text-xs font-bold uppercase tracking-wide text-accent">{kindLabel(t, a.kind)}</span> : null}
                    <h3 className="font-display text-lg font-extrabold leading-tight"><bdi>{awardText(a, locale, 'title')}</bdi></h3>
                    {a.recipient ? <p className="font-semibold"><bdi>{a.recipient}</bdi></p> : null}
                    {a.awarded_by ? <p className="text-sm text-white/75">{t('aw_by', { by: a.awarded_by })}</p> : null}
                    {a.photo_credit ? <p className="mt-auto pt-2 text-xs text-white/50">{t('aw_photo', { name: a.photo_credit })}</p> : null}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
