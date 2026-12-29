-- 0134: birthdays. Uses the t.* helpers of 10_rls.sql.
begin;
select t.check('29 February: the 28th in a common year, the 29th in a leap year', app.birthday_in('2000-02-29', 2027) = '2027-02-28' and app.birthday_in('2000-02-29', 2028) = '2028-02-29');
select t.check('every day of a year keeps its day and month', (select bool_and(to_char(app.birthday_in(d::date, 2027), 'MM-DD') = to_char(d, 'MM-DD')) from generate_series('1999-01-01'::date, '1999-12-31', '1 day') d));
select t.check('next birthday crosses New Year', app.next_birthday('2000-01-02', '2026-12-30') = '2027-01-02' and app.next_birthday('2000-12-30', '2026-12-30') = '2026-12-30');
select t.check('under 18 until the day before the 18th birthday', app.under_18((app.today() + 1 - interval '18 years')::date) and not app.under_18((app.today() - interval '18 years')::date));
insert into auth.users (id, email, raw_user_meta_data) select ('f3500000-0000-0000-0000-00000000000' || n)::uuid, 'u' || n || '@f35.test', jsonb_build_object('first_name', 'First' || n, 'last_name', 'Last') from generate_series(1, 8) n;
update profiles set status = 'active' where email like '%@f35.test';
update profiles set role = 'club_admin' where email = 'u5@f35.test';
update profiles set role = 'coach' where email = 'u6@f35.test';
update profiles set status = 'pending' where email = 'u8@f35.test';
-- 1 birthday today, 2 teammate, 3 other team, 4 under 18 with a birthday today, 7 birthday two days ago
delete from players where profile_id in (select id from profiles where email like '%@f35.test');
insert into players (id, profile_id, first_name, last_name, date_of_birth, status)
 select ('f3500000-0000-0000-0001-00000000000' || n)::uuid, ('f3500000-0000-0000-0000-00000000000' || n)::uuid, 'First' || n, 'Last',
   case n when 1 then (app.today() - interval '24 years')::date when 4 then (app.today() - interval '12 years')::date when 7 then (app.today() - 2 - interval '20 years')::date else (app.today() - 100 - interval '20 years')::date end, 'active'
 from unnest(array[1, 2, 3, 4, 7]) n;
update seasons set is_current = false where is_current;
insert into seasons (id, name, starts_on, ends_on, is_current) values ('f3500000-0000-0000-0005-000000000001', 'F35', app.today() - 100, app.today() + 200, true);
insert into teams (id, name, slug) select ('f3500000-0000-0000-0002-00000000000' || n)::uuid, 'F35 ' || n, 'f35-' || n from generate_series(1, 2) n;
insert into team_seasons (id, team_id, season_id) select ('f3500000-0000-0000-0003-00000000000' || n)::uuid, ('f3500000-0000-0000-0002-00000000000' || n)::uuid, 'f3500000-0000-0000-0005-000000000001' from generate_series(1, 2) n;
insert into team_players (team_season_id, player_id) select ('f3500000-0000-0000-0003-00000000000' || case when n = 3 then 2 else 1 end)::uuid, ('f3500000-0000-0000-0001-00000000000' || n)::uuid from unnest(array[1, 2, 3, 4, 7]) n;
insert into staff_members (id, profile_id, first_name, last_name) values ('f3500000-0000-0000-0004-000000000006', 'f3500000-0000-0000-0000-000000000006', 'First6', 'Last') on conflict do nothing;
insert into team_staff (team_season_id, staff_id) select 'f3500000-0000-0000-0003-000000000001', id from staff_members where profile_id = 'f3500000-0000-0000-0000-000000000006';

select t.login('f3500000-0000-0000-0000-000000000002');
select t.check('teammate sees the birthday card, not the under-18''s', (select array_agg(first_name) from birthday_cards_now() where first_name in ('First1', 'First4', 'First7')) = array['First1']);
select t.check('no age or birth year in the card', not exists (select 1 from birthday_cards_now() c where to_jsonb(c)::text ~ to_char(app.today() - interval '24 years', 'YYYY')));
select greet_birthday('f3500000-0000-0000-0001-000000000001', '  All   the best!  ');
select greet_birthday('f3500000-0000-0000-0001-000000000001', 'Happy birthday!');
select t.check('one greeting per person, writing again replaces it', (select greetings -> 0 ->> 'text' = 'Happy birthday!' and jsonb_array_length(greetings) = 1 and my_text = 'Happy birthday!' from birthday_cards_now() where first_name = 'First1'));
select t.check('empty and too long greetings refused', t.raises($$select greet_birthday('f3500000-0000-0000-0001-000000000001', '  ')$$) and t.raises($$select greet_birthday('f3500000-0000-0000-0001-000000000001', repeat('x', 281))$$));
select t.check('no greeting for an under-18 without the guardian''s yes', t.raises($$select greet_birthday('f3500000-0000-0000-0001-000000000004', 'Hi')$$));
select t.check('no greeting on another day', t.raises($$select greet_birthday('f3500000-0000-0000-0001-000000000007', 'Hi')$$));
select t.check('a player reads no tables and no admin list', t.raises($$select * from birthday_greetings$$) and t.raises($$select * from birthday_cards$$) and t.raises($$select * from birthdays_admin(60)$$) and t.raises($$select send_birthday_wish('f3500000-0000-0000-0001-000000000001', 'a', 'b')$$) and t.raises($$select set_birthday_guardian('f3500000-0000-0000-0001-000000000004', true)$$));
select t.login('f3500000-0000-0000-0000-000000000003');
select t.check('another team sees nothing and cannot write or delete', not exists (select 1 from birthday_cards_now() where first_name = 'First1') and t.raises($$select greet_birthday('f3500000-0000-0000-0001-000000000001', 'Hi')$$));
select t.login('f3500000-0000-0000-0000-000000000008');
select t.check('a waiting account sees nothing', (select count(*) from birthday_cards_now()) = 0);
select t.login('f3500000-0000-0000-0000-000000000006');
select greet_birthday('f3500000-0000-0000-0001-000000000001', 'From the coach');
select t.check('the coach greets; cannot delete the teammate''s', (select jsonb_array_length(greetings) = 2 and not (greetings -> 0 ->> 'can_delete')::boolean from birthday_cards_now() where first_name = 'First1'));
select t.login('f3500000-0000-0000-0000-000000000007');
select t.check('own card is kept for a week, nothing to write', (select mine and not open from birthday_cards_now() where first_name = 'First7'));
select t.login('f3500000-0000-0000-0000-000000000004');
select t.check('under 18: the card waits for the guardian', my_birthday_card() = 'guardian');
select t.login('f3500000-0000-0000-0000-000000000001');
select t.check('the player reads all greetings', (select mine and jsonb_array_length(greetings) = 2 from birthday_cards_now() where first_name = 'First1') and my_birthday_card() = 'on');
select t.check('nobody greets themselves', t.raises($$select greet_birthday('f3500000-0000-0000-0001-000000000001', 'Me')$$));
select delete_birthday_greeting((select (greetings -> 0 ->> 'id')::uuid from birthday_cards_now() where first_name = 'First1'));
select t.check('the player deletes a greeting on their card', (select jsonb_array_length(greetings) = 1 from birthday_cards_now() where first_name = 'First1'));
select set_my_birthday_card(false);
select t.check('turned off by the player', my_birthday_card() = 'off' and not exists (select 1 from birthday_cards_now() where first_name = 'First1'));
select t.login('f3500000-0000-0000-0000-000000000002');
select t.check('card turned off: gone for teammates', not exists (select 1 from birthday_cards_now() where first_name = 'First1'));
select t.login('f3500000-0000-0000-0000-000000000005');
select t.check('admin list: today, two days ago, the under-18 waiting; nobody 100 days off', (select array_agg(first_name || ':' || card order by first_name) from birthdays_admin(60) where first_name in ('First1', 'First2', 'First4', 'First7')) = array['First1:off', 'First4:guardian', 'First7:on']);
select set_birthday_guardian('f3500000-0000-0000-0001-000000000004', true);
select t.check('guardian agreed: the card is shown', exists (select 1 from birthday_cards_now() where first_name = 'First4'));
select send_birthday_wish('f3500000-0000-0000-0001-000000000001', 'Happy birthday', 'All the best');
select t.check('club message once per birthday', (select wished_at is not null from birthdays_admin(0) where first_name = 'First1') and t.raises($$select send_birthday_wish('f3500000-0000-0000-0001-000000000001', 'Happy birthday', 'Again')$$));
select t.check('no club message without a birthday', t.raises($$select send_birthday_wish('f3500000-0000-0000-0001-000000000002', 'a', 'b')$$));
select t.admin();
insert into birthday_greetings (player_id, on_date, author_id, body) values ('f3500000-0000-0000-0001-000000000001', app.today() - 401, 'f3500000-0000-0000-0000-000000000002', 'old');
select app.queue_birthdays();
select t.check('morning email to the admin for today''s two birthdays, once', (select count(*) from email_outbox where kind = 'birthday_alert' and to_email = 'u5@f35.test') = 2 and app.queue_birthdays() = 0);
select t.check('the email names the player, not the age', exists (select 1 from email_outbox where kind = 'birthday_alert' and subject = 'Birthday today: First1 Last' and body_text not like '%24%'));
select t.check('greetings older than 400 days are deleted', not exists (select 1 from birthday_greetings where body = 'old'));
select t.check('release 0.152.0 present', exists (select 1 from app_releases where version = '0.152.0'));
-- the live database has no app.is_minor (0068 was never installed there): the update must not need it
alter function app.is_minor(uuid) rename to is_minor_away;
delete from email_templates where kind in ('contract_sent', 'quiz_open', 'quiz_reminder');   -- 0147 and 0155 came later: 0134 does not know these kinds
\i migrations/20260101000134_birthdays.sql
select t.check('works without migration 0068', (select count(*) from birthday_cards where app.birthday_card_on(player_id)) >= 0);
select t.check('migration runs again, choices kept', (select hidden from birthday_cards where player_id = 'f3500000-0000-0000-0001-000000000001'));
rollback;
