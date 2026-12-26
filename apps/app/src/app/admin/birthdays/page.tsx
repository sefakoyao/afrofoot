import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { sendBirthdayWish, setBirthdayGuardian } from '@/app/actions/birthday';
import { BirthdayCards } from '@/components/birthday/BirthdayCards';
import { ResultBanner } from '@/components/ResultBanner';
import { messageTexts } from '@/lib/applicants';
import { requireArea } from '@/lib/auth';
import { birthdayDay, loadBirthdays } from '@/lib/birthdays';
import { dateFormats, isolate } from '@/lib/format';
import { getSupabase } from '@/lib/supabase/server';
import { helsinkiToday } from '@/lib/time';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('bday'))('adminTitle') };
}

/** Admin → People → Birthdays (0134): message today's birthday player, and see who is next. */
export default async function BirthdaysPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireArea('admin');
  const sp = await searchParams;
  const [t, fmt, db] = await Promise.all([getTranslations('bday'), dateFormats(), getSupabase()]);
  const rows = db ? await loadBirthdays(db, 90) : null;
  const today = helsinkiToday();
  const day = await birthdayDay();
  const now = (rows ?? []).filter((r) => r.on_date <= today), next = (rows ?? []).filter((r) => r.on_date > today);
  const texts = new Map(await Promise.all(now.map(async (r) => {
    const m = await messageTexts(r.locale);
    return [r.player_id, { subject: m('birthday_s').replace('{name}', r.first_name), body: m('birthday_b').replace('{name}', r.first_name) }] as const;
  })));
  const field = 'w-full min-w-0 rounded-control border border-line bg-raised px-3 py-2 font-normal';
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <header>
        <h1 className="font-display text-3xl font-extrabold">{t('adminTitle')}</h1>
        <p className="mt-1 max-w-3xl text-muted">{t('adminLead')}</p>
      </header>
      <ResultBanner ns="bday" result={sp.result} />
      {rows === null ? <p className="rounded-card bg-gold p-4 font-semibold text-ink-950">{t('b_error')}</p> : null}

      <section className="grid gap-3" aria-labelledby="now-h">
        <h2 id="now-h" className="font-display text-xl font-extrabold">{t('nowTitle')}</h2>
        {now.length ? now.map((r) => {
          const text = texts.get(r.player_id)!;
          const digits = (r.phone ?? '').replace(/[^\d]/g, '');
          return (
            <article key={r.player_id} id={`b-${r.player_id}`} className="grid scroll-mt-4 gap-3 rounded-card border border-line bg-raised p-4" data-bday-now={r.wished_at ? 'sent' : 'open'}>
              <p className="flex flex-wrap items-center gap-2 font-display text-lg font-extrabold">{isolate(r.name)}<span className="rounded-full bg-gold px-2.5 py-0.5 font-sans text-xs font-bold text-ink-950">{r.on_date === today ? t('today') : day(r.on_date)}</span></p>
              {r.wished_at ? <p className="text-sm font-semibold text-pitch">{t('sentOn', { date: fmt.dateTime.format(new Date(r.wished_at)) })}</p> : r.email ? (
                <form action={sendBirthdayWish} className="grid gap-3" data-wish>
                  <input type="hidden" name="player" value={r.player_id} />
                  <label className="grid gap-1 text-sm font-semibold">{t('subject')}<input name="subject" required maxLength={200} defaultValue={text.subject} dir="auto" className={field} /></label>
                  <label className="grid gap-1 text-sm font-semibold">{t('message')}<textarea name="body" required maxLength={2000} rows={6} defaultValue={text.body} dir="auto" className={field} /></label>
                  <button className="min-h-11 justify-self-start rounded-full bg-accent px-6 font-display font-bold text-on-accent hover:brightness-110" data-wish-send>{t('sendEmail')}</button>
                </form>
              ) : <p className="text-sm text-muted">{t('noEmail')}</p>}
              <div className="flex flex-wrap items-center gap-3">
                {digits.length >= 7 ? <a href={`https://wa.me/${digits}?text=${encodeURIComponent(text.body)}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-full bg-[#25D366] px-5 text-sm font-bold text-black hover:brightness-105" data-wish-whatsapp>WhatsApp</a> : null}
                <CardState r={r} t={t} />
              </div>
            </article>
          );
        }) : <p className="rounded-card border border-line bg-raised p-4 text-muted">{t('nowNone')}</p>}
      </section>
      <BirthdayCards />

      <section className="grid gap-3" aria-labelledby="next-h">
        <h2 id="next-h" className="font-display text-xl font-extrabold">{t('nextTitle')}</h2>
        {next.length ? (
          <ul className="divide-y divide-line rounded-card border border-line bg-raised">
            {next.map((r) => (
              <li key={r.player_id} id={`b-${r.player_id}`} className="flex scroll-mt-4 flex-wrap items-center gap-x-4 gap-y-2 p-3" data-bday-next={r.on_date}>
                <span className="w-28 shrink-0 font-bold">{day(r.on_date)}</span><span className="min-w-0 flex-1 font-semibold">{isolate(r.name)}</span><CardState r={r} t={t} />
              </li>
            ))}
          </ul>
        ) : <p className="rounded-card border border-line bg-raised p-4 text-muted">{t('nextNone')}</p>}
        <p className="text-sm text-muted">{t('missing')} <a href="/admin/members?f=dob" className="font-semibold text-pitch underline underline-offset-2">{t('missingLink')}</a></p>
      </section>
    </div>
  );
}

/** Is the team's card on? For an under-18 the admin notes the guardian's yes here. */
function CardState({ r, t }: { r: { player_id: string; minor: boolean; card: 'on' | 'off' | 'guardian' }; t: Awaited<ReturnType<typeof getTranslations<'bday'>>> }) {
  return (
    <span className="flex flex-wrap items-center gap-2" data-card={r.card}>
      <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${r.card === 'on' ? 'bg-accent/20 text-pitch' : r.card === 'off' ? 'bg-line text-fg' : 'bg-gold text-ink-950'}`}>{t(`card_${r.card}`)}</span>
      {r.minor && r.card !== 'off' ? (
        <form action={setBirthdayGuardian}><input type="hidden" name="player" value={r.player_id} /><input type="hidden" name="agreed" value={r.card === 'guardian' ? 'on' : 'off'} />
          <button className="min-h-9 text-sm font-semibold text-pitch underline underline-offset-2" data-guardian>{r.card === 'guardian' ? t('guardianYes') : t('guardianNo')}</button></form>
      ) : null}
    </span>
  );
}
