-- 0137 Training plans (release 0.155.0). A coach picks a theme and saves the parts of a training (which exercise, how many
-- minutes) to one session. The exercises themselves (drawings and texts) live in the app: apps/app/src/lib/drills.ts and the
-- i18n namespace "drills"; here only their ids. Coaches of the team read and write; players do not see it. Re-runnable.

create or replace function app.valid_plan_parts(p jsonb) returns boolean language sql immutable set search_path = public as $$
  select case when jsonb_typeof(p) is distinct from 'array' then false
    when jsonb_array_length(p) not between 1 and 8 then false
    else (select bool_and(case when jsonb_typeof(x) = 'object' and jsonb_typeof(x -> 'id') = 'string' and jsonb_typeof(x -> 'min') = 'number'
            then (x ->> 'id') ~ '^[a-z][a-z0-9_]{1,39}$' and (x ->> 'min')::numeric between 5 and 90 and (x ->> 'min')::numeric % 5 = 0
              and (x - 'id' - 'min') = '{}'::jsonb
            else false end) from jsonb_array_elements(p) x) end $$;
grant execute on function app.valid_plan_parts(jsonb) to authenticated;

create table if not exists training_plans (
  session_id uuid primary key references training_sessions(id) on delete cascade,
  theme text not null check (theme ~ '^[a-z]{2,20}$'),
  players int not null check (players between 6 and 30),
  parts jsonb not null check (app.valid_plan_parts(parts)),
  updated_at timestamptz not null default now()
);
alter table training_plans enable row level security;
revoke all on training_plans from anon, authenticated;
grant select, insert, update, delete on training_plans to authenticated;
drop policy if exists training_plans_coach on training_plans;
create policy training_plans_coach on training_plans for all to authenticated
  using (exists (select 1 from training_sessions s where s.id = session_id and (app.coaches_ts(s.team_season_id) or app.is_admin())))
  with check (exists (select 1 from training_sessions s where s.id = session_id and (app.coaches_ts(s.team_season_id) or app.is_admin())));

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.154.1','content','Shorter Info for parents','The line under the heading Info for parents is gone, on the junior page and on the page for parents.','2026-12-26'),
 ('0.155.0','feature','Training ideas for coaches','Coach area → Training ideas: choose a theme such as high pressing, keeping the ball, scoring or free kicks and get a full training with moving pictures, fitted to the number of players and the length. Change the parts and save the plan to an upcoming training.','2026-12-26')
on conflict (version) do nothing;
