-- 0086 Invoice language: every invoice has a language option.
--  * An other invoice's language (English or Finnish) is chosen on the form (default: the contact's language) and can be
--    changed later: it only decides how the PDF is printed, not what is owed.
--  * create_other_invoice takes p_language (new last argument); the old 8-argument version is dropped.
--  Player invoices need no database change: their PDF is printed in the language picked when downloading it.

-- an invoice changes only its status, payment date, notes and language (and only by an admin)
create or replace function app.guard_other_invoice() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.number, new.reference, new.contact_id, new.customer, new.issued_on, new.due_on, new.total_cents, new.created_by, new.created_at)
     is distinct from (old.number, old.reference, old.contact_id, old.customer, old.issued_on, old.due_on, old.total_cents, old.created_by, old.created_at) then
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

drop function if exists public.create_other_invoice(uuid, date, date, jsonb, uuid, text, text, text);
create or replace function public.create_other_invoice(p_contact uuid, p_issued date, p_due date, p_lines jsonb, p_model uuid default null,
  p_number text default null, p_reference text default null, p_notes text default null, p_language text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare c billing_contacts; v_id uuid := gen_random_uuid(); v_number text := nullif(btrim(coalesce(p_number, '')), ''); v_ref text := nullif(regexp_replace(coalesce(p_reference, ''), '\s', '', 'g'), '');
        v_total bigint := 0; l jsonb; i int := 0; v_n int; v_line_total bigint;
begin
  if not app.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  select * into c from billing_contacts where id = p_contact;
  if c.id is null then raise exception 'contact not found' using errcode = 'P0002'; end if;
  if p_issued is null or p_due is null or p_due < p_issued then raise exception 'dates: the due date is on or after the invoice date' using errcode = '22023'; end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) not between 1 and 20 then raise exception 'lines: 1 to 20' using errcode = '22023'; end if;
  if p_language is not null and p_language not in ('en', 'fi') then raise exception 'language: en or fi' using errcode = '22023'; end if;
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
          coalesce(p_language, c.language), p_issued, p_due, v_total, nullif(btrim(coalesce(p_notes, '')), ''));
  insert into other_invoice_lines select * from _oi_lines;
  return v_id;
end $$;
revoke all on function public.create_other_invoice(uuid, date, date, jsonb, uuid, text, text, text, text) from public, anon;
grant execute on function public.create_other_invoice(uuid, date, date, jsonb, uuid, text, text, text, text) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.92.1','fix','Invoice language for every invoice',
  'Player invoices and other invoices can be printed in Finnish or English: choose the language when creating an other invoice, change it later, or download any invoice PDF in either language. In Finnish PDFs the total line no longer runs into its amount.','2026-12-04')
on conflict (version) do nothing;
