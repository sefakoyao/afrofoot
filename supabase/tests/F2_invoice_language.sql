-- 0086 Invoice language: chosen at creation, changeable afterwards; the rest of an invoice stays fixed.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('ff500000-0000-0000-0000-000000000001', 'il-admin@example.test', '{"first_name":"Il","last_name":"Admin"}');
update profiles set role = 'club_admin', status = 'active' where id = 'ff500000-0000-0000-0000-000000000001';
select t.login('ff500000-0000-0000-0000-000000000001');
insert into billing_contacts (id, kind, name, language) values ('ff510000-0000-0000-0000-000000000001', 'business', 'Lang Oy', 'en');
create temp table il (id uuid) on commit drop;
grant all on il to authenticated;
insert into il select create_other_invoice('ff510000-0000-0000-0000-000000000001', '2032-01-05', '2032-01-08', '[{"description":"Line A","quantity":1,"unit_price_cents":100}]', p_language => 'fi');
select t.check('the language chosen on the form is used, not the contact''s', (select language from other_invoices where id = (select id from il)) = 'fi');
insert into il select create_other_invoice('ff510000-0000-0000-0000-000000000001', '2032-01-05', '2032-01-08', '[{"description":"Line B","quantity":1,"unit_price_cents":100}]');
select t.check('without a choice the contact''s language is used', (select count(*) from other_invoices where id in (select id from il) and language = 'en') = 1);
select t.check('only en or fi', t.raises($$select create_other_invoice('ff510000-0000-0000-0000-000000000001', '2032-01-05', '2032-01-08', '[{"description":"Line C","quantity":1,"unit_price_cents":100}]', p_language => 'sv')$$));
update other_invoices set language = 'en' where id in (select id from il) and language = 'fi';
select t.check('the language can be changed afterwards', (select count(*) from other_invoices where id in (select id from il) and language = 'en') = 2);
select t.check('other fields stay fixed', t.raises($$update other_invoices set total_cents = 1 where id in (select id from il)$$));
select t.check('the language check still holds', t.raises($$update other_invoices set language = 'sv' where id in (select id from il)$$));
rollback;
