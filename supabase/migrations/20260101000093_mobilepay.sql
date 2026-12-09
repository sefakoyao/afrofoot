-- 0093 MobilePay (Vipps MobilePay ePayment API) and finding an invoice on the public payment page.
-- * online_payments: one row per MobilePay attempt for an invoice (payments row). Written only by the server with the
--   service role through the functions below; admins read them (Admin → Invoices → MobilePay).
-- * lookup_invoice: anyone (also a player whose sign-in is blocked for overdue fees) finds an open invoice by its
--   invoice number or reference number. It returns what is needed to pay, never a name.
-- * settle_online_payment: once MobilePay has captured the money, records it like an admin's "payment received"
--   (payment_receipts, migration 0056), so the invoice is paid automatically.

create table if not exists online_payments (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references payments(id) on delete restrict,
  provider text not null default 'mobilepay' check (provider in ('mobilepay')),
  reference text not null unique check (reference ~ '^[A-Za-z0-9-]{8,50}$'),
  amount_cents int not null check (amount_cents between 1 and 10000000),
  state text not null default 'created' check (state in ('created', 'authorized', 'captured', 'aborted', 'expired', 'cancelled', 'failed', 'refund_needed')),
  captured_cents int not null default 0 check (captured_cents between 0 and amount_cents),
  psp_reference text check (psp_reference is null or char_length(psp_reference) between 1 and 100),
  receipt_id uuid references payment_receipts(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists online_payments_payment_idx on online_payments (payment_id, created_at desc);
alter table online_payments enable row level security;
revoke all on online_payments from anon, authenticated;
grant select on online_payments to authenticated;
drop policy if exists admin_read on online_payments;
create policy admin_read on online_payments for select to authenticated using (app.is_admin());
drop trigger if exists audit on online_payments;
create trigger audit after insert or update or delete on online_payments for each row execute function app.audit();
drop trigger if exists touch_updated_at on online_payments;
create trigger touch_updated_at before update on online_payments for each row execute function app.touch_updated_at();

-- the webhook log of 0013 also takes MobilePay events (it already does) - nothing to change there.

-- Finds an invoice by its invoice number (2026-00012) or reference number (spaces ignored). Open, paid or nothing.
create or replace function public.lookup_invoice(p_code text)
returns table (payment_id uuid, invoice_number text, reference text, open_cents int, due_on date, is_paid boolean, overdue boolean)
language plpgsql stable security definer set search_path = public as $$
declare v text := upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g'));
begin
  if char_length(v) not between 3 and 30 then return; end if;
  return query
    select p.id, p.invoice_number, p.reference,
           case when p.status in ('pending', 'failed') then p.amount_cents - p.paid_cents else 0 end,
           p.due_on, p.status = 'paid',
           p.status in ('pending', 'failed') and p.due_on < (now() at time zone 'Europe/Helsinki')::date
      from payments p
     where p.status in ('pending', 'failed', 'paid')
       and (p.invoice_number = v or (v ~ '^[0-9]+$' and p.reference = ltrim(v, '0')) or (v ~ '^[0-9]+$' and p.reference = v))
     order by p.created_at desc
     limit 1;
end $$;
revoke all on function public.lookup_invoice(text) from public;
grant execute on function public.lookup_invoice(text) to anon, authenticated;

-- Starts an attempt for what is still owed on an open invoice. Server only (service role).
create or replace function public.begin_online_payment(p_payment uuid, p_reference text)
returns int language plpgsql security definer set search_path = public as $$
declare p payments; v_left int;
begin
  select * into p from payments where id = p_payment for update;
  if p.id is null then raise exception 'unknown payment' using errcode = '22023'; end if;
  if p.status not in ('pending', 'failed') then raise exception 'already paid' using errcode = 'check_violation'; end if;
  v_left := p.amount_cents - p.paid_cents;
  if v_left < 1 then raise exception 'nothing owed' using errcode = 'check_violation'; end if;
  insert into online_payments (payment_id, reference, amount_cents) values (p.id, p_reference, v_left);
  return v_left;
end $$;
revoke all on function public.begin_online_payment(uuid, text) from public, anon, authenticated;
grant execute on function public.begin_online_payment(uuid, text) to service_role;

-- Keeps the state MobilePay reports (not yet captured). A captured or refund-needed attempt is never changed back.
create or replace function public.mark_online_payment(p_reference text, p_state text, p_psp text default null)
returns text language plpgsql security definer set search_path = public as $$
declare o online_payments;
begin
  if p_state not in ('created', 'authorized', 'aborted', 'expired', 'cancelled', 'failed') then raise exception 'state' using errcode = '22023'; end if;
  select * into o from online_payments where reference = p_reference for update;
  if o.id is null then raise exception 'unknown reference' using errcode = '22023'; end if;
  if o.state in ('captured', 'refund_needed') then return o.state; end if;
  update online_payments set state = p_state, psp_reference = coalesce(nullif(p_psp, ''), psp_reference) where id = o.id;
  return p_state;
end $$;
revoke all on function public.mark_online_payment(text, text, text) from public, anon, authenticated;
grant execute on function public.mark_online_payment(text, text, text) to service_role;

-- Records money MobilePay captured. Idempotent per attempt. If the invoice was paid meanwhile (bank transfer), or more
-- was captured than is still owed, the attempt is marked refund_needed for an admin to refund in the MobilePay portal.
create or replace function public.settle_online_payment(p_reference text, p_captured int, p_psp text default null)
returns text language plpgsql security definer set search_path = public as $$
declare o online_payments; p payments; v_left int; v_amount int; v_receipt uuid; v_today date := (now() at time zone 'Europe/Helsinki')::date;
begin
  select * into o from online_payments where reference = p_reference for update;
  if o.id is null then raise exception 'unknown reference' using errcode = '22023'; end if;
  if o.state in ('captured', 'refund_needed') then return o.state; end if;
  if p_captured is null or p_captured < 1 or p_captured > o.amount_cents then raise exception 'captured amount' using errcode = '22023'; end if;
  select * into p from payments where id = o.payment_id for update;
  v_left := case when p.status in ('pending', 'failed') then p.amount_cents - p.paid_cents else 0 end;
  v_amount := least(p_captured, v_left);
  if v_amount > 0 then
    insert into payment_receipts (payment_id, amount_cents, paid_on, note)
      values (p.id, v_amount, v_today, left('MobilePay ' || o.reference, 200)) returning id into v_receipt;
    if v_amount = v_left then
      update payments set paid_cents = amount_cents, status = 'paid', paid_at = now(), provider = 'mobilepay', provider_ref = o.reference
       where id = p.id;
    else
      update payments set paid_cents = paid_cents + v_amount where id = p.id;
    end if;
  end if;
  update online_payments set state = case when p_captured > v_amount then 'refund_needed' else 'captured' end,
         captured_cents = p_captured, receipt_id = v_receipt, psp_reference = coalesce(nullif(p_psp, ''), psp_reference)
   where id = o.id;
  return case when p_captured > v_amount then 'refund_needed' else 'captured' end;
end $$;
revoke all on function public.settle_online_payment(text, int, text) from public, anon, authenticated;
grant execute on function public.settle_online_payment(text, int, text) to service_role;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.102.0','feature','Pay with MobilePay; find an invoice by its number',
  'The payment page finds an invoice by its invoice or reference number and shows the amount, the reference and the bank barcode. Invoices can be paid with MobilePay, there and on My membership; the invoice is then marked paid automatically.','2026-12-09')
on conflict (version) do nothing;
