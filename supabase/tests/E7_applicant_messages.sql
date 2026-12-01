-- 0082 Admins email try-out applicants and log WhatsApp chats; the history is admins-only; "lives in Finland".
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('ff100000-0000-0000-0000-000000000001', 'am-admin@example.test', '{"first_name":"Am","last_name":"Admin"}'),
 ('ff100000-0000-0000-0000-000000000002', 'am-coach@example.test', '{"first_name":"Am","last_name":"Coach"}');
update profiles set role = 'club_admin', status = 'active' where id = 'ff100000-0000-0000-0000-000000000001';
update profiles set role = 'coach', status = 'active' where id = 'ff100000-0000-0000-0000-000000000002';
insert into tryout_requests (id, first_name, last_name, date_of_birth, email, phone, position, locale, lives_in_finland) values
 ('ff110000-0000-0000-0000-000000000001', 'Kwabena', 'Tryout', '2000-03-03', 'am-applicant@example.test', '+358401112233', 'forward', 'fr', true);

select t.anon();
select t.check('the website cannot send a request saying "not living in Finland"', t.raises($$insert into tryout_requests (first_name, last_name, date_of_birth, email, phone, position, lives_in_finland) values ('Far', 'Away', '2000-01-01', 'am-far@example.test', '+233201234567', 'forward', false)$$));
select t.check('…"yes" is accepted', not t.raises($$insert into tryout_requests (first_name, last_name, date_of_birth, email, phone, position, lives_in_finland) values ('Near', 'By', '2000-01-01', 'am-near@example.test', '+358401234567', 'forward', true)$$));
select t.check('anonymous cannot email applicants', t.raises($$select email_applicant('ff110000-0000-0000-0000-000000000001', 'Hi', 'Hello')$$));

select t.login('ff100000-0000-0000-0000-000000000002');
select t.check('a coach cannot email applicants', t.raises($$select email_applicant('ff110000-0000-0000-0000-000000000001', 'Hi', 'Hello')$$));
select t.check('a coach cannot log a WhatsApp chat', t.raises($$select log_applicant_whatsapp('ff110000-0000-0000-0000-000000000001', 'Hello')$$));

select t.login('ff100000-0000-0000-0000-000000000001');
select t.check('an empty subject is refused', t.raises($$select email_applicant('ff110000-0000-0000-0000-000000000001', ' ', 'Hello')$$));
select t.check('an unknown template is refused', t.raises($$select email_applicant('ff110000-0000-0000-0000-000000000001', 'Hi', 'Hello', 'spam')$$));
select t.check('an admin emails the applicant', not t.raises($$select email_applicant('ff110000-0000-0000-0000-000000000001', 'Tryout on Saturday', E'Bonjour Kwabena,\n<b>Saturday</b> 10:00 at Myllypuro.', 'invite')$$));
select t.check('…queued in the outbox to the applicant, in their language', (select count(*) from email_outbox where kind = 'applicant' and to_email = 'am-applicant@example.test' and locale = 'fr' and subject = 'Tryout on Saturday') = 1);
select t.check('…the HTML version escapes the text', (select body_html like '%&lt;b&gt;Saturday&lt;/b&gt;%' from email_outbox where kind = 'applicant' and to_email = 'am-applicant@example.test'));
select t.check('…kept in the history with the sender and the outbox email', (select count(*) from applicant_messages where request_id = 'ff110000-0000-0000-0000-000000000001' and channel = 'email' and template = 'invite' and sent_by = 'ff100000-0000-0000-0000-000000000001' and outbox_id is not null) = 1);
select t.check('…a new request is now "in review"', (select status::text from tryout_requests where id = 'ff110000-0000-0000-0000-000000000001') = 'in_review');
select t.check('a second email is sent', not t.raises($$select email_applicant('ff110000-0000-0000-0000-000000000001', 'Directions', 'Take the metro to Myllypuro.')$$));
select t.check('…and kept too', (select count(*) from applicant_messages where request_id = 'ff110000-0000-0000-0000-000000000001') = 2);
select t.check('an admin logs a WhatsApp chat', not t.raises($$select log_applicant_whatsapp('ff110000-0000-0000-0000-000000000001', 'See you Saturday!', 'invite')$$));
select t.check('…kept with the phone number', (select to_address from applicant_messages where channel = 'whatsapp' and request_id = 'ff110000-0000-0000-0000-000000000001') = '+358401112233');
select t.check('an admin reads the history', (select count(*) from applicant_messages where request_id = 'ff110000-0000-0000-0000-000000000001') = 3);
select t.check('the history cannot be written directly', t.raises($$insert into applicant_messages (request_id, channel, to_address, body) values ('ff110000-0000-0000-0000-000000000001', 'whatsapp', '+358', 'x')$$));
select t.check('…nor changed', t.rows($$update applicant_messages set body = 'changed' where request_id = 'ff110000-0000-0000-0000-000000000001'$$) = 0);

select t.login('ff100000-0000-0000-0000-000000000002');
select t.check('a coach does not see the history', (select count(*) from applicant_messages) = 0);
rollback;
