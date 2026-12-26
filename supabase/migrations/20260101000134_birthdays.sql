-- 0134 Birthdays (release 0.152.0). Re-runnable.
--  * On a player's birthday every admin gets an email in the morning, and teammates, coaches and admins see a card in the
--    app where they can write a short greeting that the whole team reads. The player sees the greetings for a week.
--  * The card shows the name only: never the age or the birth year. A player can turn it off; for an under-18 it stays off
--    until an admin has noted that a parent or guardian agrees.
--  * Greetings are deleted after 400 days (app.queue_birthdays, daily).

create table if not exists birthday_cards (
  player_id uuid primary key references players(id) on delete cascade,
  hidden boolean not null default false,
  guardian_agreed_at timestamptz,
  guardian_agreed_by uuid references profiles(id) on delete set null
);
create table if not exists birthday_greetings (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references players(id) on delete cascade,
  on_date date not null,
  author_id uuid not null references profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 280),
  created_at timestamptz not null default clock_timestamp(),
  unique (player_id, on_date, author_id)
);
create index if not exists birthday_greetings_author on birthday_greetings (author_id);
-- read and written only through the functions below
alter table birthday_cards enable row level security;
alter table birthday_greetings enable row level security;
revoke all on birthday_cards, birthday_greetings from anon, authenticated;
drop trigger if exists audit on birthday_cards;
create trigger audit after insert or update or delete on birthday_cards for each row execute function app.audit('redact');
drop trigger if exists audit on birthday_greetings;
create trigger audit after insert or update or delete on birthday_greetings for each row execute function app.audit('redact');

create or replace function app.today() returns date language sql stable as $$ select (now() at time zone 'Europe/Helsinki')::date $$;
-- the birthday in a given year; 29 February is kept on the 28th when the year has no 29th
create or replace function app.birthday_in(p_born date, p_year int) returns date language sql immutable as $$
  select (make_date(extract(year from p_born)::int, 1, 1) + make_interval(years => p_year - extract(year from p_born)::int)
          + make_interval(months => extract(month from p_born)::int - 1))::date
         + least(extract(day from p_born)::int, extract(day from (make_date(p_year, extract(month from p_born)::int, 1) + interval '1 month - 1 day'))::int) - 1
$$;
-- the first birthday on or after a day
create or replace function app.next_birthday(p_born date, p_from date) returns date language sql immutable as $$
  select case when app.birthday_in(p_born, extract(year from p_from)::int) >= p_from then app.birthday_in(p_born, extract(year from p_from)::int)
              else app.birthday_in(p_born, extract(year from p_from)::int + 1) end
$$;

-- own helper: app.is_minor (0068, contracts of under-18s) is not installed in every database
create or replace function app.under_18(p_born date) returns boolean language sql stable as $$ select p_born > (app.today() - interval '18 years')::date $$;

-- players of the club now: on a team of the current season, or with an active account and not a former player
create or replace function app.is_club_player(p_player uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from team_players tp join team_seasons ts on ts.id = tp.team_season_id join seasons s on s.id = ts.season_id
                 where tp.player_id = p_player and tp.left_on is null and s.is_current)
      or exists (select 1 from players pl join profiles pr on pr.id = pl.profile_id
                 where pl.id = p_player and pr.status = 'active' and pr.role in ('player', 'player_coach') and pl.status not in ('inactive', 'alumni'))
$$;
create or replace function app.birthday_card_on(p_player uuid) returns boolean language sql stable security definer set search_path = public as $$
  select pl.date_of_birth is not null and not coalesce(c.hidden, false) and (not app.under_18(pl.date_of_birth) or c.guardian_agreed_at is not null)
  from players pl left join birthday_cards c on c.player_id = pl.id where pl.id = p_player
$$;
-- the same team this season, as a player or on its staff; admins see every card
create or replace function app.sees_birthday(p_player uuid) returns boolean language sql stable security definer set search_path = public as $$
  select app.is_active() and (p_player = app.my_player_id() or app.is_admin() or exists (
    select 1 from team_players tp join team_seasons ts on ts.id = tp.team_season_id join seasons s on s.id = ts.season_id
    where tp.player_id = p_player and tp.left_on is null and s.is_current and (
      exists (select 1 from team_players me where me.team_season_id = tp.team_season_id and me.player_id = app.my_player_id() and me.left_on is null)
      or exists (select 1 from team_staff st join staff_members sm on sm.id = st.staff_id where st.team_season_id = tp.team_season_id and sm.profile_id = auth.uid()))))
$$;
revoke all on function app.is_club_player(uuid), app.birthday_card_on(uuid), app.sees_birthday(uuid) from public;

-- the cards to show the signed-in person: birthdays today, and their own for a week
create or replace function public.birthday_cards_now() returns table (player_id uuid, first_name text, name text, on_date date, mine boolean, open boolean, my_text text, greetings jsonb)
language sql stable security definer set search_path = public as $$
  with me as (select app.my_player_id() as id, app.is_active() as ok, app.today() as today),
  b as (
    select pl.id, pl.first_name, pl.last_name, pl.id is not distinct from me.id as mine,
           app.next_birthday(pl.date_of_birth, case when pl.id is not distinct from me.id then me.today - 6 else me.today end) as d, me.today
    from players pl, me where me.ok and pl.date_of_birth is not null)
  select b.id, b.first_name, btrim(b.first_name || ' ' || b.last_name), b.d, b.mine, b.d = b.today and not b.mine,
    (select g.body from birthday_greetings g where g.player_id = b.id and g.on_date = b.d and g.author_id = auth.uid()),
    (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'by', coalesce(nullif(btrim(p.first_name || ' ' || p.last_name), ''), '–'), 'me', g.author_id = auth.uid(), 'text', g.body,
        'can_delete', g.author_id = auth.uid() or b.mine or app.is_admin()) order by g.created_at, g.id), '[]'::jsonb)
     from birthday_greetings g join profiles p on p.id = g.author_id where g.player_id = b.id and g.on_date = b.d)
  from b where b.d <= b.today and app.is_club_player(b.id) and app.birthday_card_on(b.id) and app.sees_birthday(b.id)
  order by b.mine desc, 3
$$;
revoke all on function public.birthday_cards_now() from public, anon;
grant execute on function public.birthday_cards_now() to authenticated;

-- one greeting per person and birthday, on the day itself; writing again replaces it
create or replace function public.greet_birthday(p_player uuid, p_body text) returns void language plpgsql security definer set search_path = public as $$
declare v_body text := btrim(regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g'));
begin
  if not exists (select 1 from birthday_cards_now() c where c.player_id = p_player and c.open) then raise exception 'no birthday card open' using errcode = '42501'; end if;
  if char_length(v_body) not between 1 and 280 then raise exception 'greeting: 1–280 characters' using errcode = '22023'; end if;
  insert into birthday_greetings (player_id, on_date, author_id, body) values (p_player, app.today(), auth.uid(), v_body)
  on conflict (player_id, on_date, author_id) do update set body = excluded.body;
end $$;
revoke all on function public.greet_birthday(uuid, text) from public, anon;
grant execute on function public.greet_birthday(uuid, text) to authenticated;

-- the writer, the birthday player and admins
create or replace function public.delete_birthday_greeting(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  delete from birthday_greetings g where g.id = p_id and app.is_active() and (g.author_id = auth.uid() or g.player_id = app.my_player_id() or app.is_admin());
  if not found then raise exception 'greeting not found' using errcode = 'P0002'; end if;
end $$;
revoke all on function public.delete_birthday_greeting(uuid) from public, anon;
grant execute on function public.delete_birthday_greeting(uuid) to authenticated;

-- the player's own switch (My profile); 'guardian': under 18 and nobody has noted the guardian's yes
create or replace function public.my_birthday_card() returns text language sql stable security definer set search_path = public as $$
  select case when pl.date_of_birth is null then null when c.hidden then 'off' when app.birthday_card_on(pl.id) then 'on' else 'guardian' end
  from players pl left join birthday_cards c on c.player_id = pl.id where pl.id = app.my_player_id() and app.is_active()
$$;
revoke all on function public.my_birthday_card() from public, anon;
grant execute on function public.my_birthday_card() to authenticated;
create or replace function public.set_my_birthday_card(p_on boolean) returns void language plpgsql security definer set search_path = public as $$
declare v uuid := app.my_player_id();
begin
  if v is null or not app.is_active() then raise exception 'no player record' using errcode = '42501'; end if;
  insert into birthday_cards (player_id, hidden) values (v, not p_on) on conflict (player_id) do update set hidden = excluded.hidden;
end $$;
revoke all on function public.set_my_birthday_card(boolean) from public, anon;
grant execute on function public.set_my_birthday_card(boolean) to authenticated;
create or replace function public.set_birthday_guardian(p_player uuid, p_agreed boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not app.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  insert into birthday_cards (player_id, guardian_agreed_at, guardian_agreed_by) values (p_player, case when p_agreed then now() end, case when p_agreed then auth.uid() end)
  on conflict (player_id) do update set guardian_agreed_at = excluded.guardian_agreed_at, guardian_agreed_by = excluded.guardian_agreed_by;
end $$;
revoke all on function public.set_birthday_guardian(uuid, boolean) from public, anon;
grant execute on function public.set_birthday_guardian(uuid, boolean) to authenticated;

create or replace function app.birthday_ref(p_player uuid, p_on date) returns uuid language sql immutable as $$ select md5(p_player::text || ':' || extract(year from p_on)::text)::uuid $$;

-- Admin → People → Birthdays: from three days ago (a late message is better than none) to p_days ahead
create or replace function public.birthdays_admin(p_days int default 60) returns table (player_id uuid, first_name text, name text, on_date date, minor boolean, card text, email text, phone text, locale text, wished_at timestamptz, greetings int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not app.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  return query
  select pl.id, pl.first_name, btrim(pl.first_name || ' ' || pl.last_name), n.d, app.under_18(pl.date_of_birth),
    case when c.hidden then 'off' when app.birthday_card_on(pl.id) then 'on' else 'guardian' end,
    pr.email::text, coalesce(pr.phone, pp.phone), coalesce(pr.locale, 'en'),
    (select o.created_at from email_outbox o where o.kind = 'birthday_wish' and o.ref_id = app.birthday_ref(pl.id, n.d) limit 1),
    (select count(*)::int from birthday_greetings g where g.player_id = pl.id and g.on_date = n.d)
  from players pl cross join lateral (select app.next_birthday(pl.date_of_birth, app.today() - 3) as d) n
  left join profiles pr on pr.id = pl.profile_id left join player_private pp on pp.player_id = pl.id left join birthday_cards c on c.player_id = pl.id
  where pl.date_of_birth is not null and n.d <= app.today() + least(greatest(coalesce(p_days, 60), 0), 366) and app.is_club_player(pl.id)
  order by n.d, 3;
end $$;
revoke all on function public.birthdays_admin(int) from public, anon;
grant execute on function public.birthdays_admin(int) to authenticated;

do $outer$ begin
  alter table email_templates drop constraint if exists email_templates_kind_check;
  alter table email_templates add constraint email_templates_kind_check check (kind in ('reminder_3d', 'reminder_last', 'reminder_now', 'approved', 'request_alert', 'label_game', 'duplicate_alert', 'invoice_new', 'invoice_due_3d', 'invoice_due_today', 'invoice_overdue', 'pitch_alert', 'event_signup', 'event_reminder', 'event_cancelled', 'event_restored', 'birthday_alert'));
  alter table email_outbox drop constraint if exists email_outbox_kind_check;
  alter table email_outbox add constraint email_outbox_kind_check check (kind in ('reminder_3d', 'reminder_last', 'reminder_now', 'approved', 'request_alert', 'duplicate_alert', 'applicant', 'invoice_new', 'invoice_due_3d', 'invoice_due_today', 'invoice_overdue', 'pitch_alert', 'event_signup', 'event_reminder', 'event_cancelled', 'event_restored', 'birthday_alert', 'birthday_wish'));
end $outer$;
insert into email_templates (kind, locale, subject, body, cta) values
 ('birthday_alert', 'en', 'Birthday today: {player}', E'Hi {name},\n\nIt is {player}''s birthday today. You can send a short message from the app.', 'Send a message'),
 ('birthday_alert', 'fi', 'Syntymäpäivä tänään: {player}', E'Hei {name},\n\n{player} täyttää tänään vuosia. Voit lähettää lyhyen viestin sovelluksesta.', 'Lähetä viesti'),
 ('birthday_alert', 'fr', 'Anniversaire aujourd’hui : {player}', E'Bonjour {name},\n\nC’est l’anniversaire de {player} aujourd’hui. Tu peux envoyer un petit message depuis l’application.', 'Envoyer un message'),
 ('birthday_alert', 'ar', 'عيد ميلاد اليوم: {player}', E'مرحبًا {name}،\n\nاليوم عيد ميلاد {player}. يمكنك إرسال رسالة قصيرة من التطبيق.', 'إرسال رسالة')
on conflict (kind, locale) do nothing;

-- 0133's helper, now with the kind and the reference (each email at most once per kind, reference and address)
drop function if exists app.queue_plain_email(text, text, text, text);
create or replace function app.queue_plain_email(p_to text, p_locale text, p_subject text, p_body text, p_kind text default 'applicant', p_ref uuid default gen_random_uuid()) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if to_regclass('public.email_outbox') is null or to_regproc('app.html_escape') is null then
    raise exception 'email: the club''s email sending (migration 0048) is not installed' using errcode = '0A000';
  end if;
  if char_length(btrim(coalesce(p_subject, ''))) not between 1 and 200 or char_length(btrim(coalesce(p_body, ''))) not between 1 and 4000 then
    raise exception 'subject 1–200, body 1–4000 characters' using errcode = '22023';
  end if;
  insert into email_outbox (kind, ref_id, profile_id, to_email, locale, subject, body_text, body_html)
  values (p_kind, p_ref, null, p_to, p_locale, btrim(p_subject), btrim(p_body) || E'\n\n– Afro Foot Club',
    '<div dir="' || case when p_locale = 'ar' then 'rtl' else 'ltr' end || '" style="font-family:Figtree,Arial,sans-serif;font-size:15px;line-height:1.55;color:#101510;max-width:560px">'
    || '<div style="height:6px;background:linear-gradient(90deg,#3DAF2C,#EDF70F);border-radius:3px;margin-bottom:18px"></div>'
    || replace(app.html_escape(btrim(p_body)), E'\n', '<br>')
    || '<p style="color:#5D675F;font-size:13px">Afro Foot Club ry · www.afrofoot.club</p></div>')
  on conflict (kind, ref_id, to_email) do nothing;
  return found;
end $$;
revoke all on function app.queue_plain_email(text, text, text, text, text, uuid) from public;

-- the club's own message to the player, once per birthday, from the day itself to three days after
create or replace function public.send_birthday_wish(p_player uuid, p_subject text, p_body text) returns void language plpgsql security definer set search_path = public as $$
declare b record;
begin
  if not app.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  select * into b from birthdays_admin(0) x where x.player_id = p_player;
  if b.player_id is null then raise exception 'no birthday now' using errcode = 'P0002'; end if;
  if b.email is null then raise exception 'no email address' using errcode = '22023'; end if;
  if not app.queue_plain_email(b.email, b.locale, p_subject, p_body, 'birthday_wish', app.birthday_ref(b.player_id, b.on_date)) then
    raise exception 'already sent' using errcode = '23505';
  end if;
end $$;
revoke all on function public.send_birthday_wish(uuid, text, text) from public, anon;
grant execute on function public.send_birthday_wish(uuid, text, text) to authenticated;

create or replace function app.queue_birthdays() returns int language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in select pl.id, btrim(pl.first_name || ' ' || pl.last_name) as player, a.email, a.locale, a.first_name
    from players pl join profiles a on a.role in ('super_admin', 'club_admin') and a.status = 'active' and a.email is not null and a.id is distinct from pl.profile_id
    where pl.date_of_birth is not null and app.next_birthday(pl.date_of_birth, app.today()) = app.today() and app.is_club_player(pl.id) loop
    if app.queue_email('birthday_alert', r.email::text, r.locale, jsonb_build_object('name', r.first_name, 'player', r.player), app.birthday_ref(r.id, app.today()), null,
         coalesce(app.email_setting('app_url'), 'https://app.afrofoot.club') || '/admin/birthdays') then n := n + 1; end if;
  end loop;
  delete from birthday_greetings where on_date < app.today() - 400;
  return n;
end $$;
revoke all on function app.queue_birthdays() from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('afrofoot-birthdays', '11 5 * * *', 'select app.queue_birthdays();');   -- 07:11 / 08:11 Helsinki
  end if;
exception when others then raise notice 'Could not schedule the birthday job (%).', sqlerrm;
end $$;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.152.0','feature','Birthdays','Admins get an email on the morning of a player''s birthday and can send a message from Admin → People → Birthdays. Teammates and coaches see a birthday card in the app and can write a short greeting that everyone in the team reads. The age is never shown; players can turn their card off, and for under-18s a guardian must agree first.','2026-12-26')
on conflict (version) do nothing;
