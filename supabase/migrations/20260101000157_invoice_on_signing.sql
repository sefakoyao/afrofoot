-- 0157 Players are invoiced as soon as they sign (release 0.172.0). Until now an admin had to put every player on a plan first.
--  * One plan is marked "for new players" (membership_plans.for_new_players; at first the EUR 20 monthly fee).
--  * When a player signs their contract they are put on that plan from the month the contract starts (never earlier than
--    this month, nor January 2027), and what is due is invoiced at once instead of in the nightly run. The Code of Conduct
--    rule (0036) still holds: agreeing to it later invoices at that moment.
--  * Not put on a plan automatically: under 18 (other fees), free of fees at that time, or already on a plan this season or
--    still invoiced from an earlier one (also when an admin stopped the invoices).
--  * players_without_plan() / add_to_plan(): Finance > Invoices puts everybody who signed before this on a plan in one go.

alter table membership_plans add column if not exists for_new_players boolean not null default false;
create unique index if not exists membership_plans_one_for_new on membership_plans (for_new_players) where for_new_players;
update membership_plans set for_new_players = true
 where id = (select id from membership_plans where active and period = 'month' and amount_cents = 2000 order by created_at, name limit 1)
   and not exists (select 1 from app_releases where version = '0.172.0') and not exists (select 1 from membership_plans where for_new_players);

-- the generator of 0060 for everybody (p_player null) or one player
create or replace function app.generate_due_invoices(p_today date, p_player uuid) returns int
language plpgsql security definer set search_path = public as $$
declare
  b jsonb; req boolean; m record; months int; per int; i int; v_pay uuid; n int := 0; v_due date;
begin
  select value into b from site_settings where key = 'billing';
  if b is null or coalesce(b->>'iban', '') = '' then
    raise notice 'Billing details (IBAN) are missing: no invoices issued.';
    return 0;
  end if;
  req := coalesce((b->>'require_consents')::boolean, true);
  for m in
    select ms.id, ms.player_id, ms.next_due_on, ms.ends_on, mp.amount_cents, mp.currency, mp.period, d.issue_on, d.due_on
    from memberships ms join membership_plans mp on mp.id = ms.plan_id, lateral app.invoice_dates(ms.next_due_on) d
    where ms.status = 'active' and ms.auto_renew and ms.next_due_on is not null and d.issue_on <= p_today
      and (p_player is null or ms.player_id = p_player)
      and mp.amount_cents > 0 and mp.period in ('month', 'quarter', 'year', 'season')
      and (ms.ends_on is null or ms.next_due_on <= ms.ends_on)
      and (not req or cardinality(app.invoice_hold(ms.player_id, ms.next_due_on)) = 0)   -- 0036: contract signed, Code of Conduct agreed
    order by ms.next_due_on
    for update of ms skip locked
  loop
    months := case m.period when 'month' then 1 when 'quarter' then 3 when 'year' then 12 end;  -- null for a season
    -- on time: dated the invoice day, due the due day; late (e.g. signed after the invoice day): today, due 7 days on at least
    v_due := case when p_today <= m.issue_on then m.due_on else greatest(m.due_on, p_today + 7) end;
    insert into payments (player_id, membership_id, amount_cents, currency, method, status, due_on, invoice_sent_at, notes)
    values (m.player_id, m.id, m.amount_cents, m.currency, 'invoice', 'pending', v_due,
            case when p_today <= m.issue_on then (m.issue_on + time '08:00') at time zone 'Europe/Helsinki' else now() end, 'automatic invoice')
    returning id into v_pay;
    if months is null then
      insert into payment_lines (payment_id, position, description, line_date, unit_price_cents) values (v_pay, 1, 'Membership fees', m.next_due_on, m.amount_cents);
    else
      per := m.amount_cents / months;   -- whole cents; the last line takes the remainder so the lines add up exactly
      for i in 0 .. months - 1 loop
        insert into payment_lines (payment_id, position, description, line_date, unit_price_cents)
        values (v_pay, i + 1, 'Membership fees', (m.next_due_on + make_interval(months => i))::date,
                case when i = months - 1 then m.amount_cents - per * (months - 1) else per end);
      end loop;
    end if;
    update memberships set next_due_on = case when months is null then null else (m.next_due_on + make_interval(months => months))::date end
    where id = m.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function app.generate_due_invoices(date, uuid) from public, anon, authenticated;
create or replace function app.generate_due_invoices(p_today date default (now() at time zone 'Europe/Helsinki')::date) returns int
language sql security definer set search_path = public as $$ select app.generate_due_invoices(p_today, null::uuid) $$;
revoke all on function app.generate_due_invoices(date) from public, anon, authenticated;

-- Already on a plan: this season (whatever its state), or still invoiced automatically from another season.
create or replace function app.has_plan(p_player uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from memberships m join seasons s on s.id = m.season_id
                 where m.player_id = p_player and (s.is_current or (m.status = 'active' and m.auto_renew and m.next_due_on is not null)))
$$;
revoke all on function app.has_plan(uuid) from public, anon, authenticated;

-- The month the signed contract of a player starts; null without one that is running or coming.
create or replace function app.signed_from(p_player uuid) returns date language sql stable security definer set search_path = public as $$
  select date_trunc('month', min(k.starts_on))::date from player_contracts k
   where k.player_id = p_player and k.status in ('player_signed', 'active') and k.ends_on >= app.today()
$$;
revoke all on function app.signed_from(uuid) from public, anon, authenticated;

-- Puts a player on a plan of the current season, invoiced from p_month or the contract's month if later. False when nothing was added.
create or replace function app.put_on_plan(p_player uuid, p_plan uuid, p_month date) returns boolean language plpgsql security definer set search_path = public as $$
declare v_season uuid; v_from date := app.signed_from(p_player); n int;
begin
  if v_from is null or app.has_plan(p_player) then return false; end if;
  select id into v_season from seasons where is_current limit 1;
  if v_season is null or not exists (select 1 from membership_plans where id = p_plan and active and amount_cents > 0 and period in ('month', 'quarter', 'year', 'season')) then return false; end if;
  v_from := greatest(v_from, date_trunc('month', p_month)::date);
  insert into memberships (player_id, plan_id, season_id, status, starts_on, auto_renew, next_due_on)
  values (p_player, p_plan, v_season, 'active', v_from, true, v_from) on conflict (player_id, season_id) do nothing;
  get diagnostics n = row_count;
  return n > 0;
end $$;
revoke all on function app.put_on_plan(uuid, uuid, date) from public, anon, authenticated;

-- After a signature or the Code of Conduct. A problem here never stops the player from signing: the nightly run tries again.
create or replace function app.invoice_signed_player(p_player uuid) returns void language plpgsql security definer set search_path = public as $$
declare v_plan uuid; v_from date;
begin
  if p_player is null or app.signed_from(p_player) is null then return; end if;
  v_from := greatest(app.signed_from(p_player), date_trunc('month', app.today())::date, date '2027-01-01');
  select id into v_plan from membership_plans where for_new_players and active;
  if v_plan is not null and not exists (select 1 from players p where p.id = p_player
      and (coalesce(app.under_18(p.date_of_birth), false) or p.status = 'alumni' or p.fee_exempt_until >= v_from)) then
    perform app.put_on_plan(p_player, v_plan, v_from);
  end if;
  perform app.generate_due_invoices(app.today(), p_player);
exception when others then raise warning 'invoice after signing: %', sqlerrm;
end $$;
revoke all on function app.invoice_signed_player(uuid) from public, anon, authenticated;

create or replace function app.on_contract_signed() returns trigger language plpgsql security definer set search_path = public as $$
begin perform app.invoice_signed_player(new.player_id); return null; end $$;
revoke all on function app.on_contract_signed() from public, anon, authenticated;
drop trigger if exists invoice_on_signing on player_contracts;
create trigger invoice_on_signing after update of status on player_contracts for each row
  when (old.status is distinct from new.status and new.status = 'player_signed') execute function app.on_contract_signed();

create or replace function app.on_conduct_agreed() returns trigger language plpgsql security definer set search_path = public as $$
begin perform app.invoice_signed_player((select id from players where profile_id = new.profile_id limit 1)); return null; end $$;
revoke all on function app.on_conduct_agreed() from public, anon, authenticated;
drop trigger if exists invoice_on_conduct on conduct_consents;
create trigger invoice_on_conduct after insert on conduct_consents for each row execute function app.on_conduct_agreed();

-- Admins: players with a signed contract who are not on a plan. last_due: their latest invoice (not cancelled), to avoid charging twice.
create or replace function public.players_without_plan() returns table (player_id uuid, player_name text, contract_from date, under_18 boolean, free_until date, last_due date)
language plpgsql stable security definer set search_path = public as $$
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return query
    select p.id, p.first_name || ' ' || p.last_name, app.signed_from(p.id), coalesce(app.under_18(p.date_of_birth), false),
           case when p.fee_exempt_until >= app.today() then p.fee_exempt_until end,
           (select max(x.due_on) from payments x where x.player_id = p.id and x.status::text in ('pending', 'failed', 'paid'))
    from players p where p.status <> 'alumni' and app.signed_from(p.id) is not null and not app.has_plan(p.id)
    order by p.first_name, p.last_name;
end $$;
revoke all on function public.players_without_plan() from public, anon;
grant execute on function public.players_without_plan() to authenticated;

-- Admins: put these players on a plan, invoiced from p_month (or their contract's month if later). Returns how many were added.
create or replace function public.add_to_plan(p_players uuid[], p_plan uuid, p_month date) returns int
language plpgsql security definer set search_path = public as $$
declare v uuid; n int := 0; v_first date := date_trunc('month', p_month)::date;
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if coalesce(cardinality(p_players), 0) not between 1 and 500 then raise exception 'choose players' using errcode = '22023'; end if;
  if v_first is null or v_first < app.today() - 366 or v_first > app.today() + 731 then raise exception 'month within the last year or the next two' using errcode = '22023'; end if;
  if not exists (select 1 from membership_plans where id = p_plan and active and amount_cents > 0 and period in ('month', 'quarter', 'year', 'season')) then raise exception 'choose a plan' using errcode = '22023'; end if;
  foreach v in array p_players loop
    if app.put_on_plan(v, p_plan, v_first) then n := n + 1; end if;
  end loop;
  return n;
end $$;
revoke all on function public.add_to_plan(uuid[], uuid, date) from public, anon;
grant execute on function public.add_to_plan(uuid[], uuid, date) to authenticated;

-- Admins: the plan new players are put on when they sign; null: none (they wait in the list).
create or replace function public.set_new_player_plan(p_plan uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_plan is not null and not exists (select 1 from membership_plans where id = p_plan and active and amount_cents > 0 and period in ('month', 'quarter', 'year', 'season')) then
    raise exception 'choose an active plan with a price' using errcode = '22023'; end if;
  update membership_plans set for_new_players = false where for_new_players and id is distinct from p_plan;
  update membership_plans set for_new_players = true where id = p_plan and not for_new_players;
end $$;
revoke all on function public.set_new_player_plan(uuid) from public, anon;
grant execute on function public.set_new_player_plan(uuid) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.172.0','feature','Invoice as soon as a player signs','A player who signs their contract is put on the monthly plan and invoiced at once. Finance → Invoices lists signed players who are not on a plan, to add them all in one go.','2026-12-29')
on conflict (version) do nothing;
