-- 0098 Who played each club game, from the Palloliitto results service (release 0.110.0).
-- The sync already reads each played club game in detail (getMatch, migration 0047). It now also keeps the club's own
-- line-up of that game: which of our players took part, whether they started and whether they were the goalkeeper.
-- That gives a goalkeeper's clean sheets (games they started in goal without conceding) for the Player announcement poster.
-- Kept: only those three facts, for the club's players. Not kept: other teams' line-ups, names, birth years.

create table if not exists federation_match_lineups (
  match_external_id text not null references federation_matches(external_id) on delete cascade,
  player_external_id text not null check (player_external_id ~ '^[0-9]{1,20}$'),
  team_external_id text not null check (team_external_id ~ '^[0-9]{1,20}$'),
  started boolean not null default false,
  goalkeeper boolean not null default false,
  synced_at timestamptz not null default now(),
  primary key (match_external_id, player_external_id)
);
create index if not exists federation_match_lineups_player on federation_match_lineups (player_external_id);

alter table federation_match_lineups enable row level security;
drop policy if exists admin_all on federation_match_lineups;
create policy admin_all on federation_match_lineups for all to authenticated using (app.is_admin()) with check (app.is_admin());
drop policy if exists coach_read on federation_match_lineups;
create policy coach_read on federation_match_lineups for select to authenticated using (app.is_coach());
revoke all on federation_match_lineups from anon;

-- Read every played game again once, so the line-ups of games synced before this release are filled in
-- (the sync reads at most 40 games per run, missing ones first).
update federation_matches set details_synced_at = null
where details_synced_at is not null
  and not exists (select 1 from federation_match_lineups l where l.match_external_id = federation_matches.external_id);

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.110.0','feature','Stats on the contract extension poster',
  'The contract extension poster can show the player''s games, goals and assists, or a goalkeeper''s games and clean sheets, for the last season or the whole time at the club. The figures come from the Palloliitto results service (or the club''s own match records for players not linked to it).','2026-12-13')
on conflict (version) do nothing;
