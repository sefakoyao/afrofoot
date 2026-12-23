-- 0116 Coaches and admins who said they are coming are told when it is cancelled (release 0.143.0).
-- Admins now answer for any event on the Events page (coach_replies, 0072, policy admin_all), also for whole-club events
-- and teams they are not on the staff of. The function is as in 0115 with those people added. Safe to run more than once.
create or replace function app.tell_cancelled() returns trigger language plpgsql security definer set search_path = public as $$
declare
  v jsonb := to_jsonb(new);
  v_ts uuid := (v ->> 'team_season_id')::uuid;
  v_start timestamptz := coalesce(v ->> 'starts_at', v ->> 'kickoff_at')::timestamptz;
  v_label text := coalesce(v ->> 'title', v ->> 'opponent');
  v_kind text := case when new.status::text = 'cancelled' then 'event_cancelled' else 'event_restored' end;
  v_app text := coalesce(app.email_setting('app_url'), 'https://app.afrofoot.club');
  v_site text := coalesce(app.email_setting('site_url'), 'https://www.afrofoot.club') || '/calendar';
  v_place text; v_game text; r record;
begin
  if v_start <= now() then return new; end if;
  select concat_ws(', ', l.name, l.address, l.city) into v_place from locations l where l.id = (v ->> 'location_id')::uuid;

  if v_kind = 'event_restored' then
    -- not sent yet: nobody needs to know
    delete from email_outbox where kind = 'event_cancelled' and ref_id = new.id and status = 'queued';
  end if;

  for r in
    with people as (
      -- the team: players and coaches
      select p.id as profile_id, p.email::text as email, p.first_name, p.locale, v_app || '/me' as link, 1 as rank
        from team_players tp join players pl on pl.id = tp.player_id join profiles p on p.id = pl.profile_id
       where tp.team_season_id = v_ts and tp.left_on is null and p.status = 'active'
      union all
      select p.id, p.email::text, p.first_name, p.locale, v_app || '/coach', 2
        from team_staff t join staff_members s on s.id = t.staff_id and s.active join profiles p on p.id = s.profile_id
       where t.team_season_id = v_ts and p.status = 'active'
      union all
      -- 0116: coaches and admins who said they are coming, also when they are not on this team's staff
      select p.id, p.email::text, p.first_name, p.locale, v_app || case when p.role::text in ('super_admin', 'club_admin') then '/admin/events' else '/coach' end, 2
        from coach_replies c join profiles p on p.id = c.profile_id
       where c.event_id = new.id and c.availability <> 'no' and p.status = 'active'
      union all
      -- guests of a training or game
      select null, coalesce(q.email, n.email)::text, coalesce(q.first_name, n.first_name), coalesce(q.locale, n.locale), v_site, 3
        from event_guests g left join tryout_requests q on q.id = g.tryout_id left join player_enrolments n on n.id = g.enrolment_id
       where new.id in (g.session_id, g.match_id) and g.availability <> 'no' and not g.auto  -- 0115: the tryout itself tells its applicants
      union all
      -- an event's sign-ups and tryout applicants
      select p.id, coalesce(s.email, p.email)::text, coalesce(p.first_name, s.first_name), coalesce(p.locale, s.locale),
             case when p.id is null then v_site else v_app || '/me' end, 3
        from event_signups s left join profiles p on p.id = s.profile_id
       where tg_table_name = 'club_events' and s.event_id = new.id and s.answer = 'yes'
      union all
      select null, q.email::text, q.first_name, q.locale, v_site, 3
        from tryout_requests q where tg_table_name = 'club_events' and q.event_id = new.id and q.status not in ('declined', 'archived')
      union all
      -- a whole-club event without sign-ups
      select p.id, p.email::text, p.first_name, p.locale, v_app || '/me', 4
        from profiles p
       where tg_table_name = 'club_events' and v_ts is null and v ->> 'kind' <> 'tryout' and not (v ->> 'signup_open')::boolean
         and not exists (select 1 from event_signups s where s.event_id = new.id) and p.status = 'active'
    ), told as (
      select lower(o.to_email::text) as email from email_outbox o
       where o.kind = 'event_cancelled' and o.ref_id = new.id and o.status in ('sent', 'delivered')
    )
    select distinct on (lower(x.email)) x.* from people x
     where x.email is not null and x.profile_id is distinct from auth.uid()
       and (v_kind = 'event_cancelled' or lower(x.email) in (select email from told))
     order by lower(x.email), x.rank
  loop
    v_game := null;
    if tg_table_name = 'matches' then
      select app.fill(t.subject, jsonb_build_object('opponent', v_label)) into v_game from email_templates t
       where t.kind = 'label_game' and t.locale = case when r.locale in ('en', 'fi', 'fr', 'ar') then r.locale else 'en' end;
    end if;
    perform app.queue_email(v_kind, r.email, r.locale, jsonb_build_object(
      'name', coalesce(nullif(btrim(r.first_name), ''), ''), 'event', coalesce(v_game, v_label),
      'when', to_char(v_start at time zone 'Europe/Helsinki', 'DD.MM.YYYY HH24:MI'), 'place', coalesce(v_place, '')), new.id, r.profile_id, r.link);
  end loop;

  -- each email goes out once per event (unique kind, ref_id, address): the finished round makes room for a next one
  update email_outbox set ref_id = gen_random_uuid()
   where kind = case v_kind when 'event_restored' then 'event_cancelled' else 'event_restored' end and ref_id = new.id;
  return new;
exception when others then
  raise warning 'cancel emails for % failed: %', new.id, sqlerrm;
  return new;
end $$;
revoke all on function app.tell_cancelled() from public, anon, authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.143.0','feature','Answer for yourself on the Events page',
  'Admins and coaches say I''m in, Maybe or Can''t on every upcoming event, and admins can add coaches and staff as attendees. Whole-club events and tryouts are included.','2026-12-24')
on conflict (version) do nothing;
