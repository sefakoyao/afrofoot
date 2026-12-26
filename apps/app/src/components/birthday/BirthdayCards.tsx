import { getTranslations } from 'next-intl/server';
import { deleteGreeting } from '@/app/actions/birthday';
import { NavIcon } from '@/components/NavIcon';
import { isolate } from '@/lib/format';
import { getSupabase } from '@/lib/supabase/server';
import { GreetForm } from './GreetForm';

type Greeting = { id: string; by: string; me: boolean; text: string; can_delete: boolean };
type Card = { player_id: string; first_name: string; name: string; on_date: string; mine: boolean; open: boolean; my_text: string | null; greetings: Greeting[] };

/**
 * Birthday cards on the home pages (0134): today's birthdays in the member's own teams, with everyone's greetings and a
 * short form; the birthday player sees their own card for a week. Shows nothing on other days. Never the age.
 */
export async function BirthdayCards() {
  const db = await getSupabase();
  if (!db) return null;
  const { data, error } = await db.rpc('birthday_cards_now');
  if (error) { console.error('[birthday] cards not read', { code: error.code }); return null; }
  const cards = (data ?? []) as Card[];
  if (!cards.length) return null;
  const t = await getTranslations('bday');
  return (
    <>
      {cards.map((c) => (
        <section key={c.player_id} aria-labelledby={`bd-${c.player_id}`} className="overflow-hidden rounded-card border border-line bg-raised" data-birthday={c.mine ? 'mine' : 'team'}>
          <header className="flex items-center gap-3 bg-gold p-4 text-ink-950">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-ink-950 text-gold"><NavIcon name="cake" className="size-6" /></span>
            <div className="min-w-0">
              <h2 id={`bd-${c.player_id}`} className="font-display text-xl font-extrabold leading-tight">{c.mine ? t('mineTitle', { name: isolate(c.first_name) }) : t('title', { name: isolate(c.name) })}</h2>
              <p className="text-sm font-semibold">{c.mine ? t('mineLead') : t('lead')}</p>
            </div>
          </header>
          <div className="grid gap-4 p-4">
            {c.greetings.length ? (
              <ul className="grid gap-2 sm:grid-cols-2" aria-label={t('greetings')}>
                {c.greetings.map((g) => (
                  <li key={g.id} className="grid content-start gap-1 rounded-control bg-surface p-3" data-greeting={g.me ? 'me' : ''}>
                    <p className="break-words" dir="auto">{g.text}</p>
                    <div className="flex items-center justify-between gap-2 text-sm text-muted"><bdi className="font-semibold">{g.me ? t('you') : g.by}</bdi>
                      {g.can_delete ? <form action={deleteGreeting}><input type="hidden" name="id" value={g.id} /><button aria-label={t('deleteOf', { name: g.by })} className="min-h-9 px-2 text-sm font-semibold underline underline-offset-2 hover:text-danger" data-greeting-delete>{t('delete')}</button></form> : null}</div>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">{c.mine ? t('mineNone') : t('none')}</p>}
            {c.open ? <GreetForm key={c.my_text ?? ''} player={c.player_id} mine={c.my_text} texts={{
              field: c.my_text ? t('change') : t('write', { name: isolate(c.first_name) }), button: c.my_text ? t('save') : t('send'), sending: t('sending'), placeholder: t('placeholder'), whoReads: t('whoReads'),
              e_empty: t('e_empty'), e_long: t('e_long'), e_closed: t('e_closed'), e_failed: t('e_failed') }} /> : null}
          </div>
        </section>
      ))}
    </>
  );
}
