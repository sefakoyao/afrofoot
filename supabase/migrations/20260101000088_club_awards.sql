-- 0088 Club awards: the Awards section of the website's Team page (/team#awards).
--  Awards the club received (e.g. FADA Awards 2023, Sports Achievement) and the club's own season awards
--  (e.g. 2025 Golden Boot), each with a photo. Edited by admins in Admin → Website → Awards; the website reads
--  public_awards. English in the columns, Finnish/French in translations (as news and staff, 0010).

create table if not exists club_awards (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'club' check (kind in ('club', 'player', 'team')),   -- to the club / a player / a team
  title text not null check (char_length(title) between 2 and 120),
  awarded_by text check (awarded_by is null or char_length(awarded_by) between 2 and 120),
  recipient text check (recipient is null or char_length(recipient) between 2 and 120),
  description text check (description is null or char_length(description) <= 600),
  year int not null check (year between 1990 and 2100),
  photo_path text check (photo_path is null or photo_path ~ '^awards/[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'),
  photo_credit text check (photo_credit is null or char_length(photo_credit) between 2 and 80),
  featured boolean not null default false,       -- shown large at the top of the Awards page
  is_public boolean not null default true,
  sort_order int not null default 100 check (sort_order between 0 and 999),
  translations jsonb not null default '{}'::jsonb check (app.valid_translations(translations)),
  created_by uuid default auth.uid() references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists club_awards_year on club_awards (year desc, sort_order);

alter table club_awards enable row level security;
drop policy if exists admin_all on club_awards;
create policy admin_all on club_awards for all to authenticated using (app.is_admin()) with check (app.is_admin());

drop trigger if exists touch on club_awards;
create trigger touch before update on club_awards for each row execute function app.touch_row();
drop trigger if exists audit on club_awards;
create trigger audit after insert or update or delete on club_awards for each row execute function app.audit();

-- the website's view: public awards only
create or replace view public_awards as
select id, kind, title, awarded_by, recipient, description, year, photo_path, photo_credit, featured, sort_order, translations
from club_awards where is_public;
grant select on public_awards to anon, authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.94.0','feature','Awards on the website',
  'The Team page has an Awards section with the club''s trophies and season awards, with photos. Admins add and edit awards in Admin → Website → Awards.','2026-12-04')
on conflict (version) do nothing;
