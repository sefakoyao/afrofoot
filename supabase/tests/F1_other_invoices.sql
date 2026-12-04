-- 0085 Other invoices: contacts, models and invoices for admins only; numbering, references, and no changes once made.
begin;
create or replace function t.service() returns void language plpgsql as $$ begin execute 'reset role'; perform set_config('request.jwt.claim.sub', '', true); end $$;
insert into auth.users (id, email, raw_user_meta_data) values
 ('ff400000-0000-0000-0000-000000000001', 'oi-admin@example.test', '{"first_name":"Oi","last_name":"Admin"}'),
 ('ff400000-0000-0000-0000-000000000002', 'oi-coach@example.test', '{"first_name":"Oi","last_name":"Coach"}');
update profiles set role = 'club_admin', status = 'active' where id = 'ff400000-0000-0000-0000-000000000001';
update profiles set role = 'coach', status = 'active' where id = 'ff400000-0000-0000-0000-000000000002';

select t.login('ff400000-0000-0000-0000-000000000002');
select t.check('a coach cannot add contacts', t.raises($$insert into billing_contacts (name) values ('Coach Co')$$));
select t.check('a coach cannot make invoices', t.raises($$select create_other_invoice(gen_random_uuid(), current_date, current_date + 3, '[{"description":"x","quantity":1,"unit_price_cents":100}]')$$));

select t.login('ff400000-0000-0000-0000-000000000001');
select t.check('an admin adds a business contact', t.rows($$insert into billing_contacts (id, kind, name, contact_person, street, postal_code, city, business_id, vat_id, language) values
  ('ff410000-0000-0000-0000-000000000001', 'business', 'Test Intergalactic Oy', 'Ale Test', 'Testikatu 11 B', '00500', 'Helsinki', '2784357-7', 'FI27843577', 'fi')$$) = 1);
select t.check('a wrong business ID is refused', t.raises($$insert into billing_contacts (name, business_id) values ('Bad Oy', '123')$$));
select t.check('a phone without country code is refused', t.raises($$insert into billing_contacts (name, kind, phone) values ('Ann Person', 'individual', '0401234567')$$));
select t.check('an admin saves a model', t.rows($$insert into invoice_models (id, name, description, note, amount_cents, vat_percent, terms_days) values
  ('ff420000-0000-0000-0000-000000000001', 'Sponsorship Package', 'Sponsorship Package - 2027', 'Validity 1.1.2027 – 31.12.2027', 250000, 0, 3)$$) = 1);

-- the first invoice of a month: YYYYMM-1, reference from the date + counter + check digit
create temp table oi (id uuid); grant all on oi to public;
insert into oi select create_other_invoice('ff410000-0000-0000-0000-000000000001', '2031-12-03', '2031-12-06',
  '[{"description":"Sponsorship Package - 2032","note":"Validity 1.1.2032 – 31.12.2032","quantity":1,"unit_price_cents":250000,"vat_percent":0}]', 'ff420000-0000-0000-0000-000000000001');
select t.check('the first invoice of December 2031 is 203112-1', (select number from other_invoices where id = (select id from oi)) = '203112-1');
select t.check('…its reference: date + counter + check digit (20311203013)', (select reference from other_invoices where id = (select id from oi)) = '20311203013');
select t.check('…the same rule gives the Montel invoice''s reference for 3.12.2026', app.finnish_reference(2026120301) = '20261203011');
select t.check('…total €2,500, unpaid, Finnish (the contact''s language)', (select total_cents = 250000 and status = 'unpaid' and language = 'fi' from other_invoices where id = (select id from oi)));
select t.check('…the customer''s details are kept with it', (select customer ->> 'name' = 'Test Intergalactic Oy' and customer ->> 'vat_id' = 'FI27843577' from other_invoices where id = (select id from oi)));
select t.check('…with its line and validity note', (select note from other_invoice_lines where invoice_id = (select id from oi)) = 'Validity 1.1.2032 – 31.12.2032');
select create_other_invoice('ff410000-0000-0000-0000-000000000001', '2031-12-03', '2031-12-10', '[{"description":"Event tickets","quantity":3,"unit_price_cents":1000,"vat_percent":10}]');
select t.check('the second one that month is 203112-2', exists (select 1 from other_invoices where number = '203112-2'));
select t.check('…its total includes VAT (3 × €10 + 10 %)', (select total_cents from other_invoices where number = '203112-2') = 3300);
select create_other_invoice('ff410000-0000-0000-0000-000000000001', '2031-11-03', '2031-11-06', '[{"description":"Old one","quantity":1,"unit_price_cents":500}]', null, '203111-9', '20311103016');
select t.check('an invoice made before is registered with its own number and reference', exists (select 1 from other_invoices where number = '203111-9' and reference = '20311103016'));
select t.check('…an invalid reference is refused', t.raises($$select create_other_invoice('ff410000-0000-0000-0000-000000000001', '2031-11-03', '2031-11-06', '[{"description":"Bad ref","quantity":1,"unit_price_cents":500}]', null, '203111-10', '20311103012')$$));
select t.check('…a number already used is refused', t.raises($$select create_other_invoice('ff410000-0000-0000-0000-000000000001', '2031-11-03', '2031-11-06', '[{"description":"Dup","quantity":1,"unit_price_cents":500}]', null, '203112-1', '20311103020')$$));
select t.check('a due date before the invoice date is refused', t.raises($$select create_other_invoice('ff410000-0000-0000-0000-000000000001', '2031-12-03', '2031-12-01', '[{"description":"x","quantity":1,"unit_price_cents":100}]')$$));
select t.check('an invoice''s amount cannot be changed', t.raises($$update other_invoices set total_cents = 1 where id = (select id from oi)$$));
select t.check('…nor its lines (no direct writes)', t.raises($$update other_invoice_lines set unit_price_cents = 1 where invoice_id = (select id from oi)$$) or (select unit_price_cents from other_invoice_lines where invoice_id = (select id from oi)) = 250000);
select t.check('marked paid', t.rows($$update other_invoices set status = 'paid' where id = (select id from oi)$$) = 1);
select t.check('…the payment date is set', (select paid_on is not null from other_invoices where id = (select id from oi)));
select t.check('…and back to unpaid', t.rows($$update other_invoices set status = 'unpaid' where id = (select id from oi)$$) = 1);
select t.check('…the payment date is cleared', (select paid_on is null from other_invoices where id = (select id from oi)));
select t.check('cancelled', t.rows($$update other_invoices set status = 'cancelled' where id = (select id from oi)$$) = 1);
select t.check('…a cancelled invoice cannot be paid', t.raises($$update other_invoices set status = 'paid' where id = (select id from oi)$$));
select t.check('a contact with invoices cannot be deleted (archive it instead)', t.raises($$delete from billing_contacts where id = 'ff410000-0000-0000-0000-000000000001'$$));

select t.login('ff400000-0000-0000-0000-000000000002');
select t.check('a coach sees no contacts, models or invoices', (select count(*) from billing_contacts) + (select count(*) from invoice_models) + (select count(*) from other_invoices) = 0);
rollback;
