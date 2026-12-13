-- 0097 Media library (Admin → Website → Media): the club's pictures for announcements, each marked for the announcement
--  kinds it can be chosen for (new signing, contract extension, farewell, tryout) and optionally linked to a player
--  (that player's pictures come first). The files live in public-media: media/<uuid>.<ext> for pictures uploaded on the
--  Media page; the matchday poster's earlier uploads (posters/player, posters/bg) are listed here too.
--  Admins only (RLS); every change is in the audit trail.

create table if not exists media_items (
  id uuid primary key default gen_random_uuid(),
  path text not null unique check (path ~ '^(media/[0-9a-f-]{36}|posters/(player|bg)/[\w-]{1,80})\.(jpg|jpeg|png)$'),
  title text check (title is null or char_length(title) between 1 and 80),
  kinds text[] not null default '{}' check (kinds <@ array['welcome', 'extension', 'farewell', 'tryout']::text[]),
  player_id uuid references players(id) on delete set null,
  created_by uuid default auth.uid() references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists media_items_kinds on media_items using gin (kinds);
create index if not exists media_items_player on media_items (player_id) where player_id is not null;

alter table media_items enable row level security;
drop policy if exists admin_all on media_items;
create policy admin_all on media_items for all to authenticated using (app.is_admin()) with check (app.is_admin());

drop trigger if exists touch on media_items;
create trigger touch before update on media_items for each row execute function app.touch_row();
drop trigger if exists audit on media_items;
create trigger audit after insert or update or delete on media_items for each row execute function app.audit();

-- the pictures uploaded before: player photos for the player announcements, background photos for the tryout
do $$ begin
  if to_regclass('storage.objects') is not null then
    insert into media_items (path, kinds, created_by, created_at)
    select o.name,
           case when o.name like 'posters/player/%' then array['welcome', 'extension', 'farewell', 'tryout'] else array['tryout'] end,
           null, coalesce(o.created_at, now())
    from storage.objects o
    where o.bucket_id = 'public-media' and o.name ~ '^posters/(player|bg)/[\w-]{1,80}\.(jpg|jpeg|png)$'
    on conflict (path) do nothing;
  end if;
end $$;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.107.0','feature','Media library',
  'Admin → Website → Media keeps the club''s pictures for announcements. Mark each picture for new signings, contract extensions, farewells or tryouts (and optionally a player); the Player announcement page offers the pictures of the chosen kind.','2026-12-13')
on conflict (version) do nothing;
