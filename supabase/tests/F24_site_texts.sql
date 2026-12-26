-- 0108 Page texts: publishers edit the website's texts; everyone reads them; plain text only; every change in the history.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('f2400000-0000-0000-0000-000000000001', 'tx-admin@example.test', '{"first_name":"Tx","last_name":"Admin"}'),
 ('f2400000-0000-0000-0000-000000000002', 'tx-editor@example.test', '{"first_name":"Tx","last_name":"Editor"}'),
 ('f2400000-0000-0000-0000-000000000003', 'tx-player@example.test', '{"first_name":"Tx","last_name":"Player"}');
update profiles set role = 'club_admin', status = 'active' where id = 'f2400000-0000-0000-0000-000000000001';
update profiles set role = 'player', status = 'active' where id in ('f2400000-0000-0000-0000-000000000002', 'f2400000-0000-0000-0000-000000000003');
insert into content_editors (profile_id) values ('f2400000-0000-0000-0000-000000000002');
insert into junior_interest (child_first_name, child_birth_year, guardian_name, guardian_email, guardian_phone, privacy_accepted) values ('Tx', 2019, 'Tx Parent', 'tx-parent@example.test', '+358401234567', true);

select t.login('f2400000-0000-0000-0000-000000000001');
select t.check('an admin changes a text', t.rows($$insert into site_texts (locale, key, value) values ('fi', 'site.jr_h', 'Jalkapalloa 6–9-vuotiaille Myllypurossa')$$) = 1);
select t.check('…stamped with who and when', (select updated_by = 'f2400000-0000-0000-0000-000000000001' and updated_at > now() - interval '1 minute' from site_texts where locale = 'fi' and key = 'site.jr_h'));
select t.check('…and edits it again', t.rows($$update site_texts set value = 'Jalkapalloa 6–9-vuotiaille tytöille ja pojille' where locale = 'fi' and key = 'site.jr_h'$$) = 1);
select t.check('a text of the privacy page', t.rows($$insert into site_texts (locale, key, value) values ('en', 'privacyPolicy.contact', 'Questions? Write to us.')$$) = 1);
select t.check('the half-time text keeps its <s> tag', t.rows($$insert into site_texts (locale, key, value) values ('en', 'site.md_ht', 'Half-time <s>{score}</s>')$$) = 1);
select t.check('no other markup', t.raises($$insert into site_texts (locale, key, value) values ('en', 'site.lead', 'Hi <script>alert(1)</script>')$$));
select t.check('…not even a link', t.raises($$insert into site_texts (locale, key, value) values ('en', 'site.lead', '<a href="https://evil.example">Click</a>')$$));
select t.check('no empty text', t.raises($$insert into site_texts (locale, key, value) values ('en', 'site.lead', '   ')$$));
select t.check('only the four languages', t.raises($$insert into site_texts (locale, key, value) values ('de', 'site.lead', 'Hallo')$$));
select t.check('only the website''s namespaces', t.raises($$insert into site_texts (locale, key, value) values ('en', 'admin.title', 'Hacked')$$));
select t.check('a key is letters, digits and dots', t.raises($$insert into site_texts (locale, key, value) values ('en', 'site.x;drop', 'X')$$));
select t.check('one text per language and key', t.raises($$insert into site_texts (locale, key, value) values ('fi', 'site.jr_h', 'Toinen')$$));
select t.login('f2400000-0000-0000-0000-000000000002');
select t.check('a communications person (content editor) may edit too', t.rows($$insert into site_texts (locale, key, value) values ('ar', 'site.jr_h', 'كرة القدم للبنات والأولاد')$$) = 1);
select t.check('…read the history (0128: Page texts for the communications people)', (select count(*) from site_text_history where key = 'site.jr_h') >= 3);
select t.check('…and reset a text to its original', t.rows($$delete from site_texts where locale = 'ar' and key = 'site.jr_h'$$) = 1);
select t.check('…but sees no profile except their own', (select array_agg(id) from profiles) = array['f2400000-0000-0000-0000-000000000002'::uuid]);
select t.check('…no junior family', (select count(*) from junior_interest) = 0);
select t.check('…no payment', (select count(*) from payments) = 0);
select t.check('…no contract', (select count(*) from player_contracts) = 0);
select t.check('…no contact message', (select count(*) from contact_messages) = 0);
select t.login('f2400000-0000-0000-0000-000000000003');
select t.check('a player cannot', t.raises($$insert into site_texts (locale, key, value) values ('en', 'site.lead', 'Mine')$$));
select t.check('…nor change one', t.rows($$update site_texts set value = 'Mine' where key = 'site.jr_h'$$) = 0);
select t.check('…nor read the history', (select count(*) from site_text_history) = 0);
select t.anon();
select t.check('visitors read the texts (the website)', (select value from site_texts where locale = 'fi' and key = 'site.jr_h') = 'Jalkapalloa 6–9-vuotiaille tytöille ja pojille');
select t.check('visitors cannot write', t.raises($$insert into site_texts (locale, key, value) values ('en', 'site.lead', 'Anon')$$));
select t.check('visitors cannot read the history', t.raises($$select count(*) from site_text_history$$));

select t.login('f2400000-0000-0000-0000-000000000001');
delete from site_texts where locale = 'en' and key = 'privacyPolicy.contact';
select t.check('the history has each change, before and after', (select array_agg(coalesce(old_value, '∅') || ' → ' || coalesce(new_value, '∅') order by id) from site_text_history where locale = 'fi' and key = 'site.jr_h')
  = array['∅ → Jalkapalloa 6–9-vuotiaille Myllypurossa', 'Jalkapalloa 6–9-vuotiaille Myllypurossa → Jalkapalloa 6–9-vuotiaille tytöille ja pojille']);
select t.check('…and a reset to the default', exists (select 1 from site_text_history where key = 'privacyPolicy.contact' and old_value = 'Questions? Write to us.' and new_value is null and changed_by = 'f2400000-0000-0000-0000-000000000001'));
select t.check('nobody writes the history by hand', t.raises($$insert into site_text_history (locale, key, new_value) values ('en', 'site.lead', 'fake')$$));
select t.check('…or rewrites it', t.raises($$update site_text_history set new_value = 'fake'$$));
select t.admin();
select t.check('changes are in the audit trail', (select count(*) from audit_log where table_name = 'site_texts') >= 6);
rollback;
