-- 0107 Junior interest: visitors only add a new entry; admins see and handle them; one open entry per child.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('f2300000-0000-0000-0000-000000000001', 'ji-admin@example.test', '{"first_name":"Ji","last_name":"Admin"}'),
 ('f2300000-0000-0000-0000-000000000002', 'ji-player@example.test', '{"first_name":"Ji","last_name":"Player"}'),
 ('f2300000-0000-0000-0000-000000000003', 'ji-coach@example.test', '{"first_name":"Ji","last_name":"Coach"}');
update profiles set role = 'club_admin', status = 'active' where id = 'f2300000-0000-0000-0000-000000000001';
update profiles set role = 'player', status = 'active' where id = 'f2300000-0000-0000-0000-000000000002';
update profiles set role = 'coach', status = 'active' where id = 'f2300000-0000-0000-0000-000000000003';

select t.anon();
select t.check('a parent registers interest', t.rows($$insert into junior_interest (child_first_name, child_birth_year, child_gender, guardian_name, guardian_email, guardian_phone, contact_language, privacy_accepted, source, locale)
  values ('Aisha', 2019, 'girl', 'Fatima Ali', 'fatima@example.test', '+358 40 123 4567', 'ar', true, 'facebook', 'ar')$$) = 1);
select t.check('…a second child of the same family', t.rows($$insert into junior_interest (child_first_name, child_birth_year, guardian_name, guardian_email, guardian_phone, privacy_accepted)
  values ('Omar', 2021, 'Fatima Ali', 'fatima@example.test', '+358401234567', true)$$) = 1);
select t.check('the same child twice is refused (the website answers like a success)', t.raises($$insert into junior_interest (child_first_name, child_birth_year, guardian_name, guardian_email, guardian_phone, privacy_accepted)
  values ('aisha ', 2019, 'Fatima Ali', 'FATIMA@example.test', '+358401234567', true)$$));
select t.check('the phone needs the country code', t.raises($$insert into junior_interest (child_first_name, child_birth_year, guardian_name, guardian_email, guardian_phone, privacy_accepted)
  values ('Leo', 2020, 'Pia Virtanen', 'pia@example.test', '040 123 4567', true)$$));
select t.check('the privacy notice must be accepted', t.raises($$insert into junior_interest (child_first_name, child_birth_year, guardian_name, guardian_email, guardian_phone, privacy_accepted)
  values ('Leo', 2020, 'Pia Virtanen', 'pia@example.test', '+358401234567', false)$$));
select t.check('a birth year outside the window is refused', t.raises($$insert into junior_interest (child_first_name, child_birth_year, guardian_name, guardian_email, guardian_phone, privacy_accepted)
  values ('Leo', 2008, 'Pia Virtanen', 'pia@example.test', '+358401234567', true)$$));
select t.check('a bad email is refused', t.raises($$insert into junior_interest (child_first_name, child_birth_year, guardian_name, guardian_email, guardian_phone, privacy_accepted)
  values ('Leo', 2020, 'Pia Virtanen', 'pia-at-example', '+358401234567', true)$$));
select t.check('only a plain campaign source is kept', t.raises($$insert into junior_interest (child_first_name, child_birth_year, guardian_name, guardian_email, guardian_phone, privacy_accepted, source)
  values ('Leo', 2020, 'Pia Virtanen', 'pia@example.test', '+358401234567', true, '<script>')$$));
select t.check('a visitor cannot set the status', t.raises($$insert into junior_interest (child_first_name, child_birth_year, guardian_name, guardian_email, guardian_phone, privacy_accepted, status)
  values ('Leo', 2020, 'Pia Virtanen', 'pia@example.test', '+358401234567', true, 'registered')$$));
select t.check('…nor write notes', t.raises($$insert into junior_interest (child_first_name, child_birth_year, guardian_name, guardian_email, guardian_phone, privacy_accepted, notes)
  values ('Leo', 2020, 'Pia Virtanen', 'pia@example.test', '+358401234567', true, 'vip')$$));
select t.check('one robot answer sends once', t.rows($$insert into junior_interest (child_first_name, child_birth_year, guardian_name, guardian_email, guardian_phone, privacy_accepted, robot_nonce)
  values ('Leo', 2020, 'Pia Virtanen', 'pia@example.test', '+358401234567', true, 'nonce-12345678')$$) = 1
  and t.raises($$insert into junior_interest (child_first_name, child_birth_year, guardian_name, guardian_email, guardian_phone, privacy_accepted, robot_nonce)
  values ('Mia', 2020, 'Pia Virtanen', 'pia@example.test', '+358401234567', true, 'nonce-12345678')$$));
select t.check('visitors cannot read the list', t.raises($$select count(*) from junior_interest$$));

select t.login('f2300000-0000-0000-0000-000000000002');
select t.check('players see nothing', (select count(*) from junior_interest) = 0);
select t.login('f2300000-0000-0000-0000-000000000003');
select t.check('coaches see nothing', (select count(*) from junior_interest) = 0);
select t.check('…and cannot change an entry', t.rows($$update junior_interest set status = 'declined'$$) = 0);

select t.login('f2300000-0000-0000-0000-000000000001');
select t.check('admins see the families', (select count(*) from junior_interest where guardian_email = 'fatima@example.test') = 2);
select t.check('an admin marks one contacted, with a note', t.rows($$update junior_interest set status = 'contacted', notes = 'Called, comes to the trial', reviewed_by = auth.uid() where child_first_name = 'Aisha'$$) = 1);
select t.check('an unknown status is refused', t.raises($$update junior_interest set status = 'maybe' where child_first_name = 'Aisha'$$));
select t.check('once registered, the child can register interest again later', t.rows($$update junior_interest set status = 'registered' where child_first_name = 'Aisha'$$) = 1);

select t.admin();
select t.check('the club gets an email alert with the child''s first name and birth year and the list''s link', exists (select 1 from email_outbox where kind = 'request_alert' and body_text like '%junior interest%' and body_text like '%Aisha (2019)%' and body_text like '%/admin/juniors%'));
select t.check('…without the family''s contact details', not exists (select 1 from email_outbox where kind = 'request_alert' and (body_text like '%fatima@example.test%' or body_text like '%123 4567%')));
select t.check('changes are in the audit trail', (select count(*) from audit_log where table_name = 'junior_interest') >= 5);
select t.check('…with personal data left out', not exists (select 1 from audit_log where table_name = 'junior_interest' and coalesce(new_data, old_data)::text like '%fatima@example.test%'));
rollback;
