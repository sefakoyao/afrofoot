-- 0104 Veo live streams on the website's game pages (release 0.117.0). An admin or a coach pastes the Veo link of a club
-- game (Admin or Coach → Palloliitto → Live streams); the game's page on the website (/results/<id>, from the Palloliitto
-- results service) shows the stream: the Veo player when the link is Veo's embed link, else a "Watch live on Veo" button.
--  * match_streams: one link per Palloliitto game (federation_matches.external_id), only Veo addresses (https, veo.co).
--  * RLS: admins all; coaches add, change and remove (any club game: the results service has no team owner). Audited.
--  * public_match_streams (owner rights, read by the website): the game id and the link only, for club games of the
--    competitions shown on the website.
-- Safe to run more than once.

create table if not exists match_streams (
  match_external_id text primary key references federation_matches(external_id) on delete cascade,
  url text not null check (char_length(url) <= 500 and url ~ '^https://([a-z0-9-]+\.)*veo\.co/[^\s"''<>]*$'),
  added_by uuid default auth.uid() references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table match_streams enable row level security;
revoke all on match_streams from anon;
drop policy if exists admin_all on match_streams;
create policy admin_all on match_streams for all to authenticated using (app.is_admin()) with check (app.is_admin());
drop policy if exists coach_all on match_streams;
create policy coach_all on match_streams for all to authenticated using (app.is_coach()) with check (app.is_coach());
drop trigger if exists touch on match_streams;
create trigger touch before update on match_streams for each row execute function app.touch_updated_at();
drop trigger if exists audit on match_streams;
create trigger audit after insert or update or delete on match_streams for each row execute function app.audit();

-- the website: the stream of a club game whose competition is shown publicly
create or replace view public_match_streams as
select s.match_external_id, s.url, s.updated_at
from match_streams s
join federation_matches m on m.external_id = s.match_external_id
join federation_competitions c on c.external_id = m.competition_external_id and c.show_publicly
where exists (select 1 from federation_teams t where t.is_club and t.external_id in (m.home_external_id, m.away_external_id));
grant select on public_match_streams to anon, authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.117.0','feature','Veo live streams on the website',
  'Admin or Coach → Palloliitto → Live streams: paste the Veo link of a club game. The game''s page on the website shows the stream (the Veo player with an embed link, otherwise a button to watch it on Veo), marked LIVE around kick-off.','2026-12-16')
on conflict (version) do nothing;
