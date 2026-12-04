import { awardPhoto, awardText, type Award } from '@/lib/awards';

type T = (key: string, values?: Record<string, string | number>) => string;

/**
 * The Awards section of the Team page: a photo gallery on white. The newest featured award (else the newest one) is the
 * large tile; the others follow in a grid, newest year first. Year on a gold badge. Not rendered when there are none.
 */
export function Awards({ awards, t, locale }: { awards: Award[]; t: T; locale: string }) {
  if (!awards.length) return null;
  const big = awards.find((a) => a.featured) ?? awards[0]!;
  const list = [big, ...awards.filter((a) => a !== big)];
  const credits = [...new Set(awards.map((a) => a.photo_credit).filter(Boolean))] as string[];
  const oneCredit = credits.length === 1 && awards.every((a) => a.photo_credit === credits[0]) ? credits[0] : null;
  return (
    <section id="awards" className="mx-auto max-w-6xl scroll-mt-28 px-4 py-10" data-awards>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-display text-3xl font-extrabold">{t('aw_title')}</h2>
        {oneCredit ? <p className="text-sm text-muted">{t('aw_photos', { name: oneCredit })}</p> : null}
      </div>
      <ul className="mt-5 grid auto-rows-[11rem] grid-cols-2 gap-3 sm:auto-rows-[13rem] md:grid-cols-4 md:gap-4">
        {list.map((a) => {
          const large = a === big, src = awardPhoto(a.photo_path);
          return (
            <li key={a.id} className={`relative overflow-hidden rounded-card bg-ink-950 ${large ? 'col-span-2 row-span-2' : ''}`} data-award={a.title} data-award-featured={large || undefined}>
              {src
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={src} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
                : <span className="absolute inset-0 grid place-items-center text-6xl" aria-hidden>🏆</span>}
              <span className="absolute start-3 top-3 rounded-full bg-gold px-3 py-0.5 font-display text-sm font-black text-ink-950">{a.year}</span>
              <div className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent text-white ${large ? 'px-5 pb-5 pt-16 md:px-6' : 'px-3 pb-3 pt-10'}`}>
                <h3 className={`font-display font-extrabold leading-tight ${large ? 'text-2xl md:text-4xl md:font-black' : 'text-sm sm:text-base'}`}><bdi>{awardText(a, locale, 'title')}</bdi></h3>
                {a.recipient ? <p className={`font-semibold ${large ? 'mt-1 text-lg' : 'text-xs sm:text-sm'}`}><bdi>{a.recipient}</bdi></p> : null}
                {large && a.awarded_by ? <p className="mt-0.5 text-white/80">{t('aw_by', { by: a.awarded_by })}</p> : null}
                {large && awardText(a, locale, 'description') ? <p className="mt-1 hidden max-w-xl text-sm text-white/75 md:block" dir="auto">{awardText(a, locale, 'description')}</p> : null}
                {!oneCredit && a.photo_credit ? <p className="mt-1 text-[11px] text-white/60">{t('aw_photo', { name: a.photo_credit })}</p> : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
