-- 0146 Players per side in an exercise (release 0.161.0): a part of a training plan may also say how many play for our team
-- (a) and against it (b), both or neither. Plans saved before stay valid. Re-runnable.
create or replace function app.valid_plan_parts(p jsonb) returns boolean language sql immutable set search_path = public as $$
  select case when jsonb_typeof(p) is distinct from 'array' then false
    when jsonb_array_length(p) not between 1 and 8 then false
    else (select bool_and(case when jsonb_typeof(x) = 'object' and jsonb_typeof(x -> 'id') = 'string' and jsonb_typeof(x -> 'min') = 'number'
            then (x ->> 'id') ~ '^[a-z][a-z0-9_]{1,39}$' and (x ->> 'min')::numeric between 5 and 90 and (x ->> 'min')::numeric % 5 = 0
              and (x - 'id' - 'min' - 'a' - 'b') = '{}'::jsonb
              and case when x ? 'a' or x ? 'b'
                    then coalesce(x ->> 'a', '') ~ '^([1-9]|1[01])$' and coalesce(x ->> 'b', '') ~ '^([0-9]|1[01])$'
                      and jsonb_typeof(x -> 'a') = 'number' and jsonb_typeof(x -> 'b') = 'number'
                    else true end
            else false end) from jsonb_array_elements(p) x) end $$;
grant execute on function app.valid_plan_parts(jsonb) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.161.0','feature','Choose the number of players in a drill','Training ideas: in the drills you can choose how many play for our team and how many against, for example 4 v 1 or 6 v 3. The picture, the groups and the area follow, and the choice is saved with the plan.','2026-12-27')
on conflict (version) do nothing;
