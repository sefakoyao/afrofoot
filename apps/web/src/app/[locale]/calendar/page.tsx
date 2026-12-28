import type { Metadata } from 'next';
import { staticPageMeta } from '@/lib/seo';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { LOCALE_LABELS, type Locale } from '@afrofoot/i18n';
import { ClubCalendar, type CalItem } from '@/components/ClubCalendar';
import { Section } from '@/components/Page';
import { getPublicClient } from '@/lib/supabase';
import { Link } from '@/i18n/routing';
import { openEvents } from '@/lib/openEvents';
import { directionsTo, isGame, mapEmbed, titleOf, venuePhoto, type ScheduleRow } from '@/lib/schedule';

// Rebuilt at most once a minute: training, games and events created in the member app appear here without a deploy.
export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return staticPageMeta((await params).locale, '/calendar', 'cal_h', 'seo_cal');
}

/** Club calendar (view public_schedule, migration 0034): public teams' games, training and events, from today on. */
export default async function CalendarPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, te] = await Promise.all([getTranslations('site'), getTranslations('events')]);
  const intl = LOCALE_LABELS[(locale in LOCALE_LABELS ? locale : 'en') as Locale].intl;
  const tz = 'Europe/Helsinki';
  const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: tz });
  const dayLabel = new Intl.DateTimeFormat(intl, { weekday: 'long', day: 'numeric', month: 'long', timeZone: tz });
  const hm = new Intl.DateTimeFormat(intl, { hour: '2-digit', minute: '2-digit', timeZone: tz });
  const part = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(intl, { ...o, timeZone: tz });
  const wd = part({ weekday: 'short' }), dn = part({ day: 'numeric' }), mo = part({ month: 'short' });
  const db = getPublicClient();
  const since = new Date(); since.setHours(since.getHours() - 3);
  // Cancelled trainings, games and club events are left out; postponed ones stay, marked, until they get a new date.
  const { data } = db ? await db.from('public_schedule').select('*').gte('ends_at', since.toISOString()).neq('status', 'cancelled').order('starts_at').limit(200) : { data: [] };
  const items: CalItem[] = ((data ?? []) as ScheduleRow[]).map((r) => {
    const group = r.event_type === 'friendly' ? 'game' : r.event_type;
    const multiDay = dayKey.format(new Date(r.starts_at)) !== dayKey.format(new Date(r.ends_at));
    const status = r.status === 'cancelled' ? 'cancelled' : r.status === 'postponed' ? 'postponed' : 'on';
    const start = new Date(r.starts_at);
    return {
      id: r.id, group, day: dayKey.format(new Date(r.starts_at)), dayLabel: dayLabel.format(start),
      date: { weekday: wd.format(start), day: dn.format(start), month: mo.format(start).replace(/\.$/, '') },
      time: multiDay ? `${hm.format(new Date(r.starts_at))} – ${dayLabel.format(new Date(r.ends_at))}` : `${hm.format(new Date(r.starts_at))}–${hm.format(new Date(r.ends_at))}`,
      badge: r.event_type === 'event' ? te(`kind_${r.kind ?? 'other'}` as 'kind_other') : t(`ev_${r.event_type}`),
      title: titleOf(r),
      sub: isGame(r) ? r.division : r.team_name ?? te('wholeClub'),
      venue: r.venue, address: [r.venue_address, r.city].filter(Boolean).join(', ') || null, indoor: ['hall', 'gym'].includes(r.venue_kind ?? '') || (!r.venue_kind && /hall/i.test(r.venue ?? '')),
      photo: venuePhoto(r.venue_photo), photoAlt: t('cal_photoAlt', { place: r.venue ?? '' }), directions: directionsTo(r), map: mapEmbed(r, locale), mapTitle: t('cal_mapTitle', { place: r.venue ?? '' }),
      status, statusLabel: status === 'cancelled' ? t('cal_cancelled') : status === 'postponed' ? t('cal_postponed') : null,
      score: r.status === 'played' && r.goals_for !== null ? `${r.goals_for}–${r.goals_against ?? 0}` : null,
      description: r.event_type === 'event' ? r.description : null,
    };
  });
  // events open for sign-up (0099): a tryout date goes to the application form, other events to their own page
  const open = await openEvents(intl);
  return (
    <>
      {/* green, like the match pages, and low, so the next event is in sight */}
      <section className="relative overflow-hidden border-b-[7px] border-gold bg-accent text-on-accent" data-cal-hero>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/lion-watermark.webp" alt="" width={1200} height={1190} className="absolute -end-32 -top-24 h-auto w-[340px] max-w-none opacity-[.12] brightness-0 sm:-end-6 sm:-top-44 sm:w-[520px]" />
        <div className="relative mx-auto max-w-6xl px-4 py-7 sm:py-9">
          <h1 className="font-display text-4xl font-black sm:text-5xl">{t('cal_h')}</h1>
          <p className="mt-2 max-w-xl text-base sm:text-lg rtl:mt-5">{t('cal_lead')}</p>
        </div>
      </section>
      {open.length ? (
        <Section>
          <h2 className="font-display text-2xl font-extrabold text-pitch">{t('es_open_h')}</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-open-events>
            {open.map((e) => (
              <li key={e.id} className="grid content-between gap-3 rounded-card border border-line bg-raised p-4" data-open-event={e.kind}>
                <div>
                  <span className="rounded-full bg-gold px-2.5 py-0.5 text-xs font-bold text-black">{te(`kind_${e.kind}` as 'kind_other')}</span>
                  <h3 className="mt-2 font-display text-lg font-extrabold">{e.title}</h3>
                  <p className="text-sm text-muted">{e.when}</p>
                  {e.place ? <p className="text-sm text-muted">{e.place}</p> : null}
                  {e.left !== null ? <p className="mt-1 text-xs font-bold">{t('es_left', { n: e.left })}</p> : null}
                </div>
                <Link href={e.kind === 'tryout' ? `/join?tryout=${e.id}#tryout` : `/calendar/${e.id}`}
                  className="inline-flex min-h-11 w-fit items-center rounded-full bg-accent px-5 font-bold text-on-accent hover:brightness-110">{e.kind === 'tryout' ? t('es_apply') : t('es_signup')}</Link>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
      <Section>
        <ClubCalendar items={items} labels={{ all: t('cal_all'), game: t('cal_games'), practice: t('cal_training'), event: t('cal_events'), none: t('cal_none'), directions: t('cal_directions'), add: t('cal_add'), showMap: t('cal_showMap'), mapNote: t('cal_mapNote'), newTab: t('cal_newTab'), filter: t('cal_filter') }} />
      </Section>
    </>
  );
}
