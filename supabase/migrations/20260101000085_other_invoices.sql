-- 0085 Other invoices: sponsors, partners and other customers (Admin → Finance → Other invoices). Release 0.92.0.
-- Player invoices (payments) are unchanged. This adds:
--  * billing_contacts: businesses, associations and individuals the club invoices (address, business and VAT ids, contact
--    person, email, phone, language of their invoices).
--  * invoice_models: saved invoices to reuse, e.g. "Sponsorship Package" with its validity line, amount and VAT.
--  * other_invoices (+ other_invoice_lines): each with its own number (YYYYMM-n, per month) and Finnish reference number
--    (issue date + counter + check digit, e.g. 20261203011), the customer's details as they were when it was made, and a
--    status (unpaid → paid or cancelled; paid can be undone). Once made, an invoice's customer, lines, dates and amounts do
--    not change: a mistake is cancelled and invoiced again.
-- Admins only (two-step sign-in), audited. Created through public.create_other_invoice, which can also take an existing
-- number and reference (to register an invoice made before). Safe to run more than once.

create table if not exists billing_contacts (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'business' check (kind in ('business', 'association', 'individual')),
  name text not null check (char_length(btrim(name)) between 2 and 160),
  contact_person text check (char_length(contact_person) <= 120),
  street text check (char_length(street) <= 160),
  postal_code text check (char_length(postal_code) <= 20),
  city text check (char_length(city) <= 80),
  country text not null default 'FI' check (country ~ '^[A-Z]{2}$'),
  business_id text check (business_id ~ '^[0-9]{7}-[0-9]$'),
  vat_id text check (vat_id ~ '^[A-Z]{2}[0-9A-Z]{2,13}$'),
  email citext check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 200),
  phone text check (phone ~ '^\+[0-9][0-9 ()-]{5,19}$'),
  language text not null default 'en' check (language in ('en', 'fi')),
  notes text check (char_length(notes) <= 1000),
  archived_at timestamptz,
  created_by uuid references profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists invoice_models (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  description text not null check (char_length(btrim(description)) between 2 and 200),
  note text check (char_length(note) <= 200),                          -- second line, e.g. "Validity 1.1.2027 – 31.12.2027"
  unit text not null default 'pcs' check (char_length(unit) between 1 and 20),
  amount_cents int not null check (amount_cents between 1 and 10000000),
  vat_percent numeric(4, 2) not null default 0 check (vat_percent between 0 and 50),
  terms_days int not null default 14 check (terms_days between 0 and 120),
  archived_at timestamptz,
  created_by uuid references profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists other_invoices (
  id uuid primary key default gen_random_uuid(),
  number text not null unique check (char_length(number) between 1 and 40),
  reference text not null unique check (reference ~ '^[0-9]{4,20}$'),
  contact_id uuid not null references billing_contacts(id) on delete restrict,
  model_id uuid references invoice_models(id) on delete set null,
  customer jsonb not null check (jsonb_typeof(customer) = 'object'),      -- the contact's details when the invoice was made
  language text not null default 'en' check (language in ('en', 'fi')),
  issued_on date not null,
  due_on date not null check (due_on >= issued_on),
  total_cents int not null check (total_cents between 1 and 100000000),
  status text not null default 'unpaid' check (status in ('unpaid', 'paid', 'cancelled')),
  paid_on date,
  notes text check (char_length(notes) <= 1000),
  created_by uuid references profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'paid') = (paid_on is not null))
);
create index if not exists other_invoices_issued on other_invoices (issued_on desc);
create index if not exists other_invoices_contact on other_invoices (contact_id);

create table if not exists other_invoice_lines (
  invoice_id uuid not null references other_invoices(id) on delete cascade,
  position smallint not null check (position between 1 and 20),
  description text not null check (char_length(btrim(description)) between 2 and 200),
  note text check (char_length(note) <= 200),
  quantity numeric(9, 2) not null check (quantity > 0 and quantity <= 100000),
  unit text not null default 'pcs' check (char_length(unit) between 1 and 20),
  unit_price_cents int not null check (unit_price_cents between 1 and 10000000),
  vat_percent numeric(4, 2) not null default 0 check (vat_percent between 0 and 50),
  primary key (invoice_id, position)
);

-- admins only; the invoices and their lines are written by the functions below
alter table billing_contacts enable row level security;
alter table invoice_models enable row level security;
alter table other_invoices enable row level security;
alter table other_invoice_lines enable row level security;
revoke all on billing_contacts, invoice_models, other_invoices, other_invoice_lines from anon;
drop policy if exists admin_all on billing_contacts;
create policy admin_all on billing_contacts for all to authenticated using (app.is_admin()) with check (app.is_admin());
drop policy if exists admin_all on invoice_models;
create policy admin_all on invoice_models for all to authenticated using (app.is_admin()) with check (app.is_admin());
drop policy if exists admin_read on other_invoices;
create policy admin_read on other_invoices for select to authenticated using (app.is_admin());
drop policy if exists admin_status on other_invoices;
create policy admin_status on other_invoices for update to authenticated using (app.is_admin()) with check (app.is_admin());
drop policy if exists admin_read on other_invoice_lines;
create policy admin_read on other_invoice_lines for select to authenticated using (app.is_admin());

-- an invoice changes only its status, payment date and notes (and only by an admin)
create or replace function app.guard_other_invoice() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.number, new.reference, new.contact_id, new.customer, new.language, new.issued_on, new.due_on, new.total_cents, new.created_by, new.created_at)
     is distinct from (old.number, old.reference, old.contact_id, old.customer, old.language, old.issued_on, old.due_on, old.total_cents, old.created_by, old.created_at) then
    raise exception 'An invoice cannot be changed once made: cancel it and make a new one' using errcode = 'check_violation';
  end if;
  if new.status is distinct from old.status and not (
       (old.status = 'unpaid' and new.status in ('paid', 'cancelled')) or (old.status = 'paid' and new.status = 'unpaid')) then
    raise exception 'Invoice cannot go from % to %', old.status, new.status using errcode = 'check_violation';
  end if;
  if new.status <> 'paid' then new.paid_on := null; elsif new.paid_on is null then new.paid_on := (now() at time zone 'Europe/Helsinki')::date; end if;
  new.updated_at := now();
  return new;
end $$;
revoke all on function app.guard_other_invoice() from public, anon, authenticated;
drop trigger if exists guard on other_invoices;
create trigger guard before update on other_invoices for each row execute function app.guard_other_invoice();

create or replace function app.touch_row() returns trigger language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists touch on billing_contacts;
create trigger touch before update on billing_contacts for each row execute function app.touch_row();
drop trigger if exists touch on invoice_models;
create trigger touch before update on invoice_models for each row execute function app.touch_row();

drop trigger if exists audit on billing_contacts;
create trigger audit after insert or update or delete on billing_contacts for each row execute function app.audit('redact');
drop trigger if exists audit on invoice_models;
create trigger audit after insert or update or delete on invoice_models for each row execute function app.audit();
drop trigger if exists audit on other_invoices;
create trigger audit after insert or update or delete on other_invoices for each row execute function app.audit('redact');

/*
 * Make an invoice for a contact (admins only):
 *  p_lines: [{description, note?, quantity, unit?, unit_price_cents, vat_percent?}], 1–20 lines
 *  p_number / p_reference: leave empty for the next ones; give both to register an invoice made before (the reference
 *  must be a valid Finnish reference number).
 * Returns the invoice id.
 */
create or replace function public.create_other_invoice(p_contact uuid, p_issued date, p_due date, p_lines jsonb, p_model uuid default null,
  p_number text default null, p_reference text default null, p_notes text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare c billing_contacts; v_id uuid := gen_random_uuid(); v_number text := nullif(btrim(coalesce(p_number, '')), ''); v_ref text := nullif(regexp_replace(coalesce(p_reference, ''), '\s', '', 'g'), '');
        v_total bigint := 0; l jsonb; i int := 0; v_n int; v_line_total bigint;
begin
  if not app.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  select * into c from billing_contacts where id = p_contact;
  if c.id is null then raise exception 'contact not found' using errcode = 'P0002'; end if;
  if p_issued is null or p_due is null or p_due < p_issued then raise exception 'dates: the due date is on or after the invoice date' using errcode = '22023'; end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) not between 1 and 20 then raise exception 'lines: 1 to 20' using errcode = '22023'; end if;
  if (v_number is null) <> (v_ref is null) then raise exception 'number and reference: give both or neither' using errcode = '22023'; end if;
  if v_ref is not null and app.finnish_reference(left(v_ref, -1)::bigint) <> v_ref then raise exception 'reference: not a valid Finnish reference number' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext('other_invoices_numbering'));
  if v_number is null then
    select count(*) + 1 into v_n from other_invoices where number like to_char(p_issued, 'YYYYMM') || '-%';
    loop
      v_number := to_char(p_issued, 'YYYYMM') || '-' || v_n;
      exit when not exists (select 1 from other_invoices where number = v_number);
      v_n := v_n + 1;
    end loop;
    select count(*) + 1 into v_n from other_invoices where issued_on = p_issued;
    loop
      v_ref := app.finnish_reference((to_char(p_issued, 'YYYYMMDD') || lpad(v_n::text, 2, '0'))::bigint);
      exit when not exists (select 1 from other_invoices where reference = v_ref);
      v_n := v_n + 1;
    end loop;
  end if;
  -- the lines first (to know the total), then the invoice
  create temp table if not exists _oi_lines (like other_invoice_lines including defaults) on commit drop;
  delete from _oi_lines where true;  -- "where true": Supabase's safeupdate refuses a DELETE without WHERE
  for l in select * from jsonb_array_elements(p_lines) loop
    i := i + 1;
    insert into _oi_lines (invoice_id, position, description, note, quantity, unit, unit_price_cents, vat_percent)
    values (v_id, i, btrim(l ->> 'description'), nullif(btrim(coalesce(l ->> 'note', '')), ''), (l ->> 'quantity')::numeric, coalesce(nullif(btrim(l ->> 'unit'), ''), 'pcs'),
            (l ->> 'unit_price_cents')::int, coalesce((l ->> 'vat_percent')::numeric, 0));
  end loop;
  select sum(round(quantity * unit_price_cents) + round(round(quantity * unit_price_cents) * vat_percent / 100)) into v_total from _oi_lines;
  insert into other_invoices (id, number, reference, contact_id, model_id, customer, language, issued_on, due_on, total_cents, notes)
  values (v_id, v_number, v_ref, c.id, p_model,
          jsonb_strip_nulls(jsonb_build_object('kind', c.kind, 'name', c.name, 'contact_person', c.contact_person, 'street', c.street, 'postal_code', c.postal_code,
            'city', c.city, 'country', c.country, 'business_id', c.business_id, 'vat_id', c.vat_id, 'email', c.email)),
          c.language, p_issued, p_due, v_total, nullif(btrim(coalesce(p_notes, '')), ''));
  insert into other_invoice_lines select * from _oi_lines;
  return v_id;
end $$;
revoke all on function public.create_other_invoice(uuid, date, date, jsonb, uuid, text, text, text) from public, anon;
grant execute on function public.create_other_invoice(uuid, date, date, jsonb, uuid, text, text, text) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.92.0','feature','Other invoices: sponsors, partners and other customers',
  'Admin → Finance → Other invoices: keep contacts (businesses, associations, individuals), save invoice models (e.g. Sponsorship Package) and make invoices from them, each with its own number, reference number and PDF in English or Finnish; mark them paid or cancel them. Player invoices are unchanged.','2026-12-04')
on conflict (version) do nothing;
