-- 0156 Monthly invoices go out earlier (release 0.171.0): made on the 24th of the month before, due on the 10th.
-- An invoice is always due in the month it covers. When the invoice day is later in the month than the due day
-- (24 and 10), it is made in the month before; 0060 moved the due date to the next month instead.
-- Unchanged: an invoice made late is due at least 7 days on, and nothing is invoiced before the contract is signed (0036).

create or replace function app.invoice_days() returns int[] language sql stable security definer set search_path = public as $$
  select coalesce(
    (select array[least(28, greatest(1, coalesce((value ->> 'invoice_day')::int, 24))),
                  least(28, greatest(1, coalesce((value ->> 'due_day')::int, 10)))]
       from site_settings where key = 'billing'),
    array[24, 10])
$$;

create or replace function app.invoice_dates(p_period date) returns table (issue_on date, due_on date) language sql stable security definer set search_path = public as $$
  select case when d[1] > d[2] then (date_trunc('month', p_period) - interval '1 month')::date + (d[1] - 1)
              else date_trunc('month', p_period)::date + (d[1] - 1) end,
         date_trunc('month', p_period)::date + (d[2] - 1)
  from (select app.invoice_days() d) x
$$;

-- Admins: the invoices the next run makes (same rules as app.generate_due_invoices), to look over before they are sent.
create or replace function public.invoices_ready() returns table (membership_id uuid, player_name text, plan_name text, amount_cents int, period_on date, due_on date)
language plpgsql stable security definer set search_path = public as $$
declare b jsonb; v_today date := (now() at time zone 'Europe/Helsinki')::date;
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  select value into b from site_settings where key = 'billing';
  if b is null or coalesce(b ->> 'iban', '') = '' then return; end if;
  return query
    select ms.id, pl.first_name || ' ' || pl.last_name, mp.name::text, mp.amount_cents::int, ms.next_due_on,
           case when v_today <= d.issue_on then d.due_on else greatest(d.due_on, v_today + 7) end
    from memberships ms join membership_plans mp on mp.id = ms.plan_id join players pl on pl.id = ms.player_id, lateral app.invoice_dates(ms.next_due_on) d
    where ms.status = 'active' and ms.auto_renew and ms.next_due_on is not null and d.issue_on <= v_today
      and mp.amount_cents > 0 and mp.period in ('month', 'quarter', 'year', 'season')
      and (ms.ends_on is null or ms.next_due_on <= ms.ends_on)
      and (not coalesce((b ->> 'require_consents')::boolean, true) or cardinality(app.invoice_hold(ms.player_id, ms.next_due_on)) = 0)
    order by pl.first_name, pl.last_name, ms.next_due_on;
end $$;
revoke all on function public.invoices_ready() from public, anon;
grant execute on function public.invoices_ready() to authenticated;

-- the club's days, once: running this file again keeps what an admin has chosen since
update site_settings set value = value || '{"invoice_day": 24, "due_day": 10}'::jsonb
 where key = 'billing' and not exists (select 1 from app_releases where version = '0.171.0');

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.171.0','feature','Invoices sent earlier','Monthly invoices are made on the 24th of the month before and due on the 10th. Finance → Invoices lists who gets an invoice in the next run.','2026-12-29')
on conflict (version) do nothing;
