-- 0092 Receipts for expenses (release 0.101.0).
-- Admin → Finance → Expenses: upload a receipt (PDF or photo); the app reads the date, vendor, amount, VAT and a short English
-- description, the admin checks them and saves the expense with the receipt attached. Receipts are stored in the private,
-- admins-only bucket private-docs (migration 0009) under receipts/<uuid>.<ext>; only the path and file details are kept here.
-- New cost category "administration" (registry and bank fees, insurance, memberships of federations…), for the budget too.
-- Safe to run more than once.

alter table expenses
  add column if not exists vendor text,
  add column if not exists vat_cents int,
  add column if not exists receipt_name text,
  add column if not exists receipt_type text,
  add column if not exists read_from_receipt boolean not null default false;

alter table expenses drop constraint if exists expenses_vendor_len;
alter table expenses add constraint expenses_vendor_len check (vendor is null or char_length(vendor) between 1 and 120);
alter table expenses drop constraint if exists expenses_vat_range;
alter table expenses add constraint expenses_vat_range check (vat_cents is null or (vat_cents >= 0 and vat_cents <= amount_cents));
alter table expenses drop constraint if exists expenses_receipt_path_format;
alter table expenses add constraint expenses_receipt_path_format check (receipt_path is null or receipt_path ~ '^receipts/[0-9a-f-]{36}\.(pdf|jpg|png|webp)$');
alter table expenses drop constraint if exists expenses_receipt_name_len;
alter table expenses add constraint expenses_receipt_name_len check (receipt_name is null or char_length(receipt_name) between 1 and 160);
alter table expenses drop constraint if exists expenses_receipt_type_check;
alter table expenses add constraint expenses_receipt_type_check check (receipt_type is null or receipt_type in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp'));
alter table expenses drop constraint if exists expenses_receipt_complete;
alter table expenses add constraint expenses_receipt_complete check ((receipt_path is null) = (receipt_type is null));
create unique index if not exists expenses_receipt_path_key on expenses (receipt_path) where receipt_path is not null;

-- the new category, for expenses and the season budget
alter table expenses drop constraint if exists expenses_category_check;
alter table expenses add constraint expenses_category_check check (category in ('team_fees', 'field_booking', 'kits', 'league_fees', 'licences', 'administration', 'other'));
alter table season_budgets drop constraint if exists season_budgets_category_check;
alter table season_budgets add constraint season_budgets_category_check check (category in ('team_fees', 'field_booking', 'kits', 'league_fees', 'licences', 'administration', 'other'));

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.101.0','feature','Receipts for expenses',
  'Admin → Finance → Expenses: upload a receipt (PDF or photo) and the app reads the date, vendor, amount, VAT and an English description; check them and save. The receipt is kept with the expense (admins only) and the amount counts in the Finance overview. New cost category: Administration.','2026-12-09')
on conflict (version) do nothing;
