-- 0092 Receipts for expenses. Uses the t.* helpers of 10_rls.sql.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('f9000000-0000-0000-0000-000000000001', 'rc-admin@example.test', '{"first_name":"Rc","last_name":"Admin"}'),
 ('f9000000-0000-0000-0000-000000000002', 'rc-player@example.test', '{"first_name":"Rc","last_name":"Player"}'),
 ('f9000000-0000-0000-0000-000000000003', 'rc-coach@example.test', '{"first_name":"Rc","last_name":"Coach"}');
update profiles set role = 'club_admin', status = 'active' where id = 'f9000000-0000-0000-0000-000000000001';
update profiles set role = 'player', status = 'active' where id = 'f9000000-0000-0000-0000-000000000002';
update profiles set role = 'coach', status = 'active' where id = 'f9000000-0000-0000-0000-000000000003';
insert into seasons (id, name, starts_on, ends_on, is_current) values ('f9200000-0000-0000-0000-000000000001', 'Rc season', current_date - 30, current_date + 300, false);

select t.login('f9000000-0000-0000-0000-000000000001');
select t.check('an admin saves an expense with its receipt', t.rows($$insert into expenses (season_id, category, amount_cents, incurred_on, description, vendor, vat_cents, receipt_path, receipt_name, receipt_type, read_from_receipt)
  values ('f9200000-0000-0000-0000-000000000001', 'administration', 3000, current_date, 'Board change notification', 'Finnish Patent and Registration Office (PRH)', 0,
          'receipts/0b7c1d2e-3f40-4a5b-8c6d-7e8f90a1b2c3.pdf', 'Board-change-Receipt-prh.pdf', 'application/pdf', true)$$) = 1);
select t.check('the new category is allowed in the budget', t.rows($$insert into season_budgets (season_id, category, amount_cents) values ('f9200000-0000-0000-0000-000000000001', 'administration', 20000)$$) = 1);
select t.check('VAT cannot exceed the amount', t.raises($$insert into expenses (season_id, category, amount_cents, vat_cents) values ('f9200000-0000-0000-0000-000000000001', 'other', 1000, 1001)$$));
select t.check('negative VAT is refused', t.raises($$insert into expenses (season_id, category, amount_cents, vat_cents) values ('f9200000-0000-0000-0000-000000000001', 'other', 1000, -1)$$));
select t.check('a receipt path outside receipts/ is refused', t.raises($$insert into expenses (season_id, category, amount_cents, receipt_path, receipt_type) values ('f9200000-0000-0000-0000-000000000001', 'other', 1000, 'contracts/0b7c1d2e-3f40-4a5b-8c6d-7e8f90a1b2c3.pdf', 'application/pdf')$$));
select t.check('a path trying to climb folders is refused', t.raises($$insert into expenses (season_id, category, amount_cents, receipt_path, receipt_type) values ('f9200000-0000-0000-0000-000000000001', 'other', 1000, 'receipts/../x.pdf', 'application/pdf')$$));
select t.check('a receipt without its file type is refused', t.raises($$insert into expenses (season_id, category, amount_cents, receipt_path) values ('f9200000-0000-0000-0000-000000000001', 'other', 1000, 'receipts/1b7c1d2e-3f40-4a5b-8c6d-7e8f90a1b2c3.pdf')$$));
select t.check('an unknown file type is refused', t.raises($$insert into expenses (season_id, category, amount_cents, receipt_path, receipt_type) values ('f9200000-0000-0000-0000-000000000001', 'other', 1000, 'receipts/1b7c1d2e-3f40-4a5b-8c6d-7e8f90a1b2c3.pdf', 'text/html')$$));
select t.check('the same receipt cannot be booked twice', t.raises($$insert into expenses (season_id, category, amount_cents, receipt_path, receipt_type) values ('f9200000-0000-0000-0000-000000000001', 'other', 3000, 'receipts/0b7c1d2e-3f40-4a5b-8c6d-7e8f90a1b2c3.pdf', 'application/pdf')$$));
select t.check('an over-long vendor is refused', t.raises($$insert into expenses (season_id, category, amount_cents, vendor) values ('f9200000-0000-0000-0000-000000000001', 'other', 1000, repeat('x', 121))$$));
select t.check('an unknown category is still refused', t.raises($$insert into expenses (season_id, category, amount_cents) values ('f9200000-0000-0000-0000-000000000001', 'travel', 1000)$$));

select t.login('f9000000-0000-0000-0000-000000000002');
select t.check('a player sees no expenses or receipts', (select count(*) from expenses where season_id = 'f9200000-0000-0000-0000-000000000001') = 0);
select t.check('a player cannot add an expense', t.raises($$insert into expenses (season_id, category, amount_cents) values ('f9200000-0000-0000-0000-000000000001', 'other', 1000)$$));
select t.login('f9000000-0000-0000-0000-000000000003');
select t.check('a coach sees no expenses or receipts', (select count(*) from expenses where season_id = 'f9200000-0000-0000-0000-000000000001') = 0);
select t.anon();
select t.check('anon cannot read expenses', t.raises($$select count(*) from expenses$$));
select t.admin();
select t.check('the change is in the audit trail', exists (select 1 from audit_log where table_name = 'expenses' and (new_data ->> 'receipt_name') = 'Board-change-Receipt-prh.pdf'));
rollback;
