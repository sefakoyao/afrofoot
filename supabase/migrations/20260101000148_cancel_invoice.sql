-- 0148 Cancel an invoice (release 0.163.0). Admin → Invoices: an unpaid invoice made by mistake (or for a demo account) is
-- cancelled with a reason. It stays on record with its number, but nobody owes it: it is out of the totals, the finances,
-- the reminders, the overdue labels and the sign-in block, which all count open ('pending', 'failed') or paid invoices.
-- An invoice that is paid, or has a payment on it, needs an extra confirmation that the money was never received; the
-- recorded payment is then removed (the audit log keeps it). Never for money that came through MobilePay. It can be
-- opened again, unpaid.
-- The new status is only compared as text in views here: a new enum value cannot be used in the transaction that adds it.
-- Safe to run more than once.
alter type payment_status add value if not exists 'cancelled';
alter table payments add column if not exists cancelled_at timestamptz;
alter table payments add column if not exists cancel_reason text;
alter table payments drop constraint if exists payments_cancel_reason_length;
alter table payments add constraint payments_cancel_reason_length check (cancel_reason is null or char_length(cancel_reason) between 3 and 200);

-- p_stop: also stop the player's automatic invoices. Returns how many memberships were stopped.
-- p_never_paid: the payment recorded on it was a mistake or a test.
create or replace function public.cancel_invoice(p_payment uuid, p_reason text, p_stop boolean default false, p_never_paid boolean default false) returns int
language plpgsql security definer set search_path = public as $$
declare p payments; v_reason text := btrim(coalesce(p_reason, '')); n int := 0;
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if char_length(v_reason) not between 3 and 200 then raise exception 'a reason of 3-200 characters' using errcode = '22023'; end if;
  select * into p from payments where id = p_payment for update;
  if p.id is null then raise exception 'unknown payment' using errcode = '22023'; end if;
  if p.status::text not in ('pending', 'failed', 'paid') then raise exception 'this invoice cannot be cancelled' using errcode = 'check_violation'; end if;
  if p.paid_cents > 0 or p.status = 'paid' then
    if not coalesce(p_never_paid, false) then raise exception 'a payment is recorded on this invoice' using errcode = 'check_violation'; end if;
    if p.provider is not null or exists (select 1 from online_payments o where o.payment_id = p.id and o.state in ('captured', 'refund_needed')) then
      raise exception 'paid through MobilePay' using errcode = 'check_violation';
    end if;
    delete from payment_receipts where payment_id = p.id;
  end if;
  update payments set status = 'cancelled', paid_cents = 0, paid_at = null, cancelled_at = now(), cancel_reason = v_reason, recorded_by = auth.uid(), updated_at = now() where id = p.id;
  -- emails about it that have not gone out yet
  delete from email_outbox where ref_id = p.id and kind like 'invoice%' and status = 'queued';
  if p_stop then
    update memberships set auto_renew = false where player_id = p.player_id and auto_renew;
    get diagnostics n = row_count;
  end if;
  return n;
end $$;
revoke all on function public.cancel_invoice(uuid, text, boolean, boolean) from public, anon;
grant execute on function public.cancel_invoice(uuid, text, boolean, boolean) to authenticated;

create or replace function public.reopen_invoice(p_payment uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  update payments set status = 'pending', cancelled_at = null, cancel_reason = null, recorded_by = auth.uid(), updated_at = now()
   where id = p_payment and status::text = 'cancelled';
  if not found then raise exception 'not a cancelled invoice' using errcode = 'check_violation'; end if;
end $$;
revoke all on function public.reopen_invoice(uuid) from public, anon;
grant execute on function public.reopen_invoice(uuid) to authenticated;

-- a cancelled invoice has nothing due
create or replace view my_payments as
  select p.id, p.amount_cents, p.currency, p.status, p.method, p.due_on, p.paid_at, p.reference, p.invoice_number, p.checkout_url,
         case when p.status = 'paid' then 'paid'
              when p.status in ('pending','failed') and p.due_on is not null and p.due_on < current_date then 'overdue'
              else p.status::text end as display_status,
         (select l.description from payment_lines l where l.payment_id = p.id and l.kind = 'balance' order by l.position limit 1) as title,
         (select s.name from seasons s where s.id = p.season_id) as season_name,
         p.paid_cents, case when p.status::text in ('paid', 'refunded', 'cancelled') then 0 else p.amount_cents - p.paid_cents end as due_cents
  from payments p where p.player_id = app.my_player_id();

-- 0063 again: a cancelled season invoice does not stop a new one for the same months
create or replace function public.create_season_invoices(p_season uuid, p_from date, p_to date, p_monthly_cents int, p_players uuid[],
  p_due date, p_issue date default null, p_description text default 'Membership fees')
returns table (created int, skipped int)
language plpgsql security definer set search_path = public as $$
declare
  v_today date := (now() at time zone 'Europe/Helsinki')::date;
  v_from date := date_trunc('month', p_from)::date; v_to date := date_trunc('month', p_to)::date;
  v_months int; v_desc text := btrim(coalesce(p_description, '')); v_issue date := coalesce(p_issue, (now() at time zone 'Europe/Helsinki')::date);
  v_player uuid; v_pay uuid; i int; n int := 0; s int := 0;
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if not exists (select 1 from seasons where id = p_season) then raise exception 'unknown season' using errcode = '22023'; end if;
  if v_from is null or v_to is null or v_to < v_from then raise exception 'the last month is before the first' using errcode = '22023'; end if;
  v_months := (extract(year from v_to) - extract(year from v_from))::int * 12 + (extract(month from v_to) - extract(month from v_from))::int + 1;
  if v_months > 24 then raise exception 'at most 24 months' using errcode = '22023'; end if;
  if p_monthly_cents is null or p_monthly_cents < 1 or p_monthly_cents > 100000 then raise exception 'monthly fee between EUR 0.01 and 1000' using errcode = '22023'; end if;
  if p_due is null or p_due < v_today - 365 or p_due > v_today + 365 then raise exception 'due date within a year' using errcode = '22023'; end if;
  if v_issue > v_today or v_issue < v_today - 3650 or v_issue > p_due then raise exception 'invoice date: not in the future, not after the due date' using errcode = '22023'; end if;
  if char_length(v_desc) not between 3 and 60 then raise exception 'description 3–60 characters' using errcode = '22023'; end if;
  if p_players is null or cardinality(p_players) not between 1 and 300 then raise exception '1 to 300 players' using errcode = '22023'; end if;

  foreach v_player in array (select array_agg(distinct x) from unnest(p_players) x) loop
    if not exists (select 1 from players where id = v_player) then raise exception 'unknown player' using errcode = '22023'; end if;
    -- already billed for one of these months of this season: skipped
    if exists (select 1 from payments p join payment_lines l on l.payment_id = p.id
               where p.player_id = v_player and p.season_id = p_season and p.notes = 'season invoice' and p.status::text not in ('refunded', 'cancelled')
                 and l.line_date between v_from and v_to) then
      s := s + 1; continue;
    end if;
    insert into payments (player_id, amount_cents, method, status, due_on, invoice_sent_at, notes, season_id, recorded_by)
    values (v_player, p_monthly_cents * v_months, 'invoice', 'pending', p_due,
            case when v_issue = v_today then now() else (v_issue + time '12:00') at time zone 'Europe/Helsinki' end,
            'season invoice', p_season, auth.uid())
    returning id into v_pay;
    for i in 0 .. v_months - 1 loop
      insert into payment_lines (payment_id, position, description, line_date, unit_price_cents, kind)
      values (v_pay, i + 1, v_desc, (v_from + make_interval(months => i))::date, p_monthly_cents, 'fee');
    end loop;
    n := n + 1;
  end loop;
  return query select n, s;
end $$;
revoke all on function public.create_season_invoices(uuid, date, date, int, uuid[], date, date, text) from public, anon;
grant execute on function public.create_season_invoices(uuid, date, date, int, uuid[], date, date, text) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.163.0','feature','Cancel an invoice','Admin → Invoices: an invoice made by mistake can be cancelled with a reason, and opened again. It stays on record with its number, but no longer counts as owed or overdue, and no reminders are sent. The player''s automatic invoices can be stopped at the same time.','2026-12-28')
on conflict (version) do nothing;
