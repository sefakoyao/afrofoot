-- Afro Foot 2.0 database setup, part 3 of 3. Paste into Supabase > SQL Editor and click Run. Run the parts in order, once each.
-- Contains: 20260101000015_locations_events_enrolment.sql, 20260101000016_versions_revisions.sql, 20260101000017_membership_fees.sql, 20260101000018_release_0_11_0.sql, 20260101000019_fees_invoices_sponsor_packages.sql, 20260101000020_release_0_12_1.sql, 20260101000021_insurance_prices.sql, 20260101000022_fee_status_signin_block.sql, 20260101000023_lineup_templates.sql, 20260101000024_phone_country_code.sql, 20260101000025_enrolment_nationality_code.sql, 20260101000026_release_0_15_0.sql, 20260101000027_automatic_invoices.sql, 20260101000028_code_of_conduct.sql, 20260101000029_event_replies.sql, 20260101000030_player_contracts.sql, 20260101000031_match_day.sql, 20260101000032_lineup_board.sql, 20260101000033_social_sign_in.sql, 20260101000034_events_public_schedule.sql, 20260101000035_phone_sign_up.sql, 20260101000036_invoice_after_consents.sql, 20260101000037_automatic_contracts.sql, 20260101000038_amateur_contract.sql, 20260101000039_saved_places.sql, 20260101000040_federation_sync.sql, 20260101000041_squad_consent_stats.sql, 20260101000042_squad_from_palloliitto.sql, 20260101000043_top_scorers.sql, 20260101000044_signin_help.sql, 20260101000045_player_coach.sql, 20260101000046_requests_inbox.sql, 20260101000047_match_details.sql, 20260101000048_email_notifications.sql, 20260101000049_football_quiz.sql, 20260101000050_quiz_more.sql, 20260101000051_signin_log.sql, 20260101000052_contract_signatory.sql, 20260101000053_past_due_lines.sql, 20260101000054_finance.sql, 20260101000055_balance_invoices.sql, 20260101000056_partial_payments.sql, 20260101000057_shirt_numbers.sql, 20260101000058_contact_robot_check.sql, 20260101000059_shirt_set.sql, 20260101000060_invoice_schedule.sql, 20260101000061_opponents.sql, 20260101000062_event_tasks.sql, 20260101000063_season_invoices.sql, 20260101000064_content_assistant.sql, 20260101000065_merge_accounts.sql, 20260101000066_coach_requests.sql, 20260101000067_duplicate_accounts.sql, 20260101000068_minor_contracts.sql, 20260101000069_reply_counts.sql, 20260101000070_coach_permissions.sql, 20260101000071_social_publishing.sql, 20260101000072_coach_replies.sql, 20260101000073_birth_date_self.sql, 20260101000074_publish_posters.sql, 20260101000075_admin_mfa.sql, 20260101000076_squad_planner.sql, 20260101000077_event_guests.sql, 20260101000078_merge_by_name.sql, 20260101000079_shirt_paperwork.sql, 20260101000080_site_previews.sql, 20260101000081_social_manual.sql, 20260101000082_applicant_messages.sql, 20260101000083_invoice_emails.sql, 20260101000084_player_records.sql, 20260101000085_other_invoices.sql, 20260101000086_invoice_language.sql, 20260101000087_staff_page.sql, 20260101000088_club_awards.sql, 20260101000089_sponsors_admin.sql, 20260101000090_season_top_scorer.sql, 20260101000091_event_teammates.sql, 20260101000092_expense_receipts.sql, 20260101000093_mobilepay.sql, 20260101000094_pitch_watch.sql, 20260101000095_merge_keeps_logins.sql, 20260101000096_merge_contracts.sql, 20260101000097_media_library.sql, 20260101000098_match_lineups.sql, 20260101000099_event_signups.sql, 20260101000100_player_pass.sql, 20260101000101_player_fa_id.sql, 20260101000102_remove_social_post.sql, 20260101000103_pass_photo_frame.sql, 20260101000104_match_streams.sql, 20260101000105_live_posts.sql, 20260101000106_rejoin_replies.sql, 20260101000107_junior_interest.sql, 20260101000108_site_texts.sql, 20260101000109_squad_cards.sql, 20260101000110_player_cards.sql, seed.sql


-- ===== 20260101000015_locations_events_enrolment.sql =====
-- 0015 Saved locations with route guide, event types (practice / game / friendly) with division, public player enrolment.

-- ===== Saved locations + route guide =====
alter table locations
  add column kind text not null default 'pitch' check (kind in ('pitch','hall','gym','field','other')),
  add column postal_code text check (char_length(postal_code) <= 12),
  add column latitude numeric(9,6) check (latitude between -90 and 90),
  add column longitude numeric(9,6) check (longitude between -180 and 180),
  add column maps_url text check (maps_url ~ '^https://[^\s]+$' and char_length(maps_url) <= 500),
  add column directions text check (char_length(directions) <= 1500),   -- how to find the pitch from the nearest stop / entrance
  add column parking text check (char_length(parking) <= 500),
  add column transit text check (char_length(transit) <= 500),
  add column active boolean not null default true,
  add column created_by uuid references profiles(id) on delete set null default auth.uid(),
  add constraint locations_coords_pair check ((latitude is null) = (longitude is null));
create unique index locations_unique on locations (lower(name), lower(coalesce(city, '')));
create trigger touch before update on locations for each row execute function app.touch_updated_at();
-- Admins manage every location (admin_all). Coaches can save new ones and fix the ones they added.
create policy coach_insert on locations for insert to authenticated with check (app.role() = 'coach' and created_by = auth.uid());
create policy coach_update on locations for update to authenticated using (app.role() = 'coach' and created_by = auth.uid()) with check (app.role() = 'coach' and created_by = auth.uid());
create trigger audit after insert or update or delete on locations for each row execute function app.audit();

-- ===== Event types =====
create type event_type as enum ('practice','game','friendly');
alter table matches
  add column event_type event_type not null default 'game' check (event_type <> 'practice'),
  add column division text check (char_length(division) between 1 and 80),
  add constraint matches_division_for_games check (event_type = 'friendly' or division is not null);

-- One calendar for coaches, admins and players (RLS of the underlying tables applies).
create view team_schedule with (security_invoker = true) as
select s.id, 'practice'::event_type as event_type, s.team_season_id, s.title, null::text as division, s.starts_at, s.ends_at, s.location_id, s.status::text as status
from training_sessions s
union all
select m.id, m.event_type, m.team_season_id, m.opponent, m.division, m.kickoff_at, m.kickoff_at + interval '2 hours', m.location_id, m.status::text
from matches m;
grant select on team_schedule to authenticated;

-- Public fixtures: venue address and route link are public information for visitors.
create or replace view public_fixtures as
select m.id, t.name as team_name, c.name as competition, m.opponent, m.home_away, m.kickoff_at, m.status, m.goals_for, m.goals_against, l.name as venue, l.city, m.live_state,
       m.event_type, m.division, l.address as venue_address, l.maps_url as venue_maps_url
from matches m join team_seasons ts on ts.id = m.team_season_id and ts.is_public join teams t on t.id = ts.team_id
left join competitions c on c.id = m.competition_id left join locations l on l.id = m.location_id
where m.status in ('scheduled','played');
grant select on public_fixtures to anon, authenticated;

-- ===== Public player enrolment =====
create view public_membership_plans as
select id, name, description, amount_cents, currency, period from membership_plans where active;
grant select on public_membership_plans to anon, authenticated;

create table player_enrolments (
  id uuid primary key default gen_random_uuid(),
  first_name text not null check (char_length(first_name) between 1 and 80),
  last_name  text not null check (char_length(last_name)  between 1 and 80),
  date_of_birth date not null check (date_of_birth between date '1960-01-01' and current_date - 5 * 365),
  email citext not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 200),
  phone text not null check (char_length(phone) between 5 and 40),
  position player_position not null,
  nationality text check (char_length(nationality) <= 80),
  address text check (char_length(address) <= 200),
  city text check (char_length(city) <= 80),
  previous_team text check (char_length(previous_team) <= 120),
  palloliitto_url text check (palloliitto_url ~ '^https://tulospalvelu\.palloliitto\.fi(/[^\s]*)?$' and char_length(palloliitto_url) <= 300),
  guardian_name text check (char_length(guardian_name) <= 120),
  guardian_phone text check (char_length(guardian_phone) <= 40),
  plan_id uuid references membership_plans(id) on delete set null,
  payment_method payment_method check (payment_method in ('mobilepay','bank_transfer','invoice')),
  terms_accepted boolean not null check (terms_accepted),
  privacy_accepted boolean not null check (privacy_accepted),
  photo_consent boolean not null default false,
  public_listing boolean not null default false,
  locale text not null default 'en' check (locale in ('en','fi','fr','ar')),
  status request_status not null default 'new',
  internal_note text check (char_length(internal_note) <= 2000),
  reviewed_by uuid references profiles(id) on delete set null,
  player_id uuid references players(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index enrolment_one_open on player_enrolments (lower(email::text), date_of_birth) where status in ('new','in_review');
create trigger touch before update on player_enrolments for each row execute function app.touch_updated_at();
create function app.check_enrolment() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' and not coalesce(app.is_admin(), false) and (new.status <> 'new' or new.reviewed_by is not null or new.player_id is not null or new.internal_note is not null) then
    raise exception 'Review fields are set by the club' using errcode = '42501'; end if;
  if age(current_date, new.date_of_birth) < interval '18 years' and (coalesce(trim(new.guardian_name), '') = '' or coalesce(trim(new.guardian_phone), '') = '') then
    raise exception 'A parent or guardian name and phone are required for players under 18' using errcode = '23514'; end if;
  return new;
end $$;
create trigger check_enrolment before insert or update on player_enrolments for each row execute function app.check_enrolment();
alter table player_enrolments enable row level security;
create policy admin_all on player_enrolments for all to authenticated using (app.is_admin()) with check (app.is_admin());
create policy enrol_public_insert on player_enrolments for insert to anon, authenticated with check (status = 'new' and reviewed_by is null and player_id is null);
grant insert on player_enrolments to anon;
revoke select, update, delete on player_enrolments from anon;
create trigger audit after insert or update or delete on player_enrolments for each row execute function app.audit('redact');

-- Approval creates the player record (prospect). The server then invites the person by e-mail so they can create their account and profile.
create function public.approve_enrolment(p_id uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare e player_enrolments; pid uuid;
begin
  if not app.is_admin() then raise exception 'Only administrators can approve enrolments' using errcode = '42501'; end if;
  select * into e from player_enrolments where id = p_id for update;
  if e.id is null then raise exception 'Unknown enrolment' using errcode = '22023'; end if;
  if e.status not in ('new','in_review') then raise exception 'This enrolment has already been processed' using errcode = '23514'; end if;
  insert into players (first_name, last_name, date_of_birth, position, status, show_publicly)
    values (e.first_name, e.last_name, e.date_of_birth, e.position, 'prospect', e.public_listing) returning id into pid;
  insert into player_private (player_id, phone, email, address, city, emergency_name, emergency_phone)
    values (pid, e.phone, e.email, e.address, e.city, e.guardian_name, e.guardian_phone);
  update player_enrolments set status = 'accepted', reviewed_by = auth.uid(), player_id = pid where id = p_id;
  return pid;
end $$;
grant execute on function public.approve_enrolment(uuid) to authenticated;


-- ===== 20260101000016_versions_revisions.sql =====
-- 0016 Change tracking for admins: release/version log + content revision history (pages, news) with restore.

-- ===== Release log =====
create table app_releases (
  id uuid primary key default gen_random_uuid(),
  version text not null unique check (version ~ '^[0-9]+\.[0-9]+\.[0-9]+$'),
  kind text not null default 'feature' check (kind in ('feature','fix','design','security','content')),
  title text not null check (char_length(title) between 3 and 140),
  notes text not null default '' check (char_length(notes) <= 4000),
  released_at timestamptz not null default now(),
  released_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table app_releases enable row level security;
create policy releases_admin_read on app_releases for select to authenticated using (app.is_admin());
create policy releases_super_write on app_releases for all to authenticated using (app.is_super()) with check (app.is_super());
grant select on app_releases to authenticated;
grant insert, update, delete on app_releases to authenticated;
create trigger audit after insert or update or delete on app_releases for each row execute function app.audit();

-- latest version number only: safe to show in the public footer
create view public_app_version with (security_invoker = false) as
  select version, released_at from app_releases order by released_at desc, created_at desc limit 1;
grant select on public_app_version to anon, authenticated;

-- ===== Content revisions =====
create table content_revisions (
  id uuid primary key default gen_random_uuid(),
  table_name text not null check (table_name in ('pages','news_posts')),
  record_id uuid not null,
  revision int not null,
  snapshot jsonb not null,
  changed_fields text[] not null default '{}',
  change_note text check (char_length(change_note) <= 300),
  changed_by uuid references profiles(id) on delete set null,
  changed_at timestamptz not null default now(),
  restored_from uuid references content_revisions(id) on delete set null,
  unique (table_name, record_id, revision)
);
create index on content_revisions (table_name, record_id, revision desc);
alter table content_revisions enable row level security;
create policy revisions_admin_read on content_revisions for select to authenticated using (app.is_admin());
grant select on content_revisions to authenticated;   -- no client writes: only the trigger writes

create function app.snapshot_revision() returns trigger language plpgsql security definer set search_path = public as $$
declare o jsonb; n jsonb := to_jsonb(new); rev int; changed text[]; note text := nullif(current_setting('app.change_note', true), '');
        src uuid := nullif(current_setting('app.restored_from', true), '')::uuid;
begin
  if tg_op = 'UPDATE' then
    o := to_jsonb(old);
    if (o - 'updated_at' - 'updated_by') = (n - 'updated_at' - 'updated_by') then return new; end if;
    select coalesce(array_agg(k order by k), '{}') into changed from jsonb_each(n) e(k, v)
      where k not in ('updated_at','updated_by') and o->k is distinct from v;
  else
    changed := array['created'];
  end if;
  select coalesce(max(revision), 0) + 1 into rev from content_revisions where table_name = tg_table_name and record_id = new.id;
  insert into content_revisions (table_name, record_id, revision, snapshot, changed_fields, change_note, changed_by, restored_from)
  values (tg_table_name, new.id, rev, n, changed, note, auth.uid(), src);
  return new;
end $$;
create trigger revisions after insert or update on pages     for each row execute function app.snapshot_revision();
create trigger revisions after insert or update on news_posts for each row execute function app.snapshot_revision();

-- restore: writes the old content back as a NEW revision (history is never rewritten); restored content is set to draft
create function public.restore_revision(p_revision uuid, p_note text default null) returns int
language plpgsql security definer set search_path = public as $$
declare r content_revisions; newrev int;
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  select * into r from content_revisions where id = p_revision;
  if not found then raise exception 'revision not found'; end if;
  perform set_config('app.change_note', coalesce(p_note, 'Restored revision ' || r.revision), true);
  perform set_config('app.restored_from', r.id::text, true);
  if r.table_name = 'pages' then
    update pages set title = r.snapshot->>'title', body_md = r.snapshot->>'body_md', seo_description = r.snapshot->>'seo_description',
      status = 'draft', updated_by = auth.uid() where id = r.record_id;
  else
    update news_posts set title = r.snapshot->>'title', excerpt = r.snapshot->>'excerpt', body_md = r.snapshot->>'body_md',
      cover_path = r.snapshot->>'cover_path', status = 'draft', published_at = null where id = r.record_id;
  end if;
  select max(revision) into newrev from content_revisions where table_name = r.table_name and record_id = r.record_id;
  return newrev;
end $$;
revoke all on function public.restore_revision(uuid, text) from public, anon;
grant execute on function public.restore_revision(uuid, text) to authenticated;

-- ===== Release history so far =====
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.1.0','feature','Database, roles and permissions','Schema, row-level security, audit log, 4 roles.','2026-10-20'),
 ('0.2.0','feature','Languages and design system','English, Finnish, French; tokens and logo colours.','2026-10-24'),
 ('0.3.0','feature','Arabic, lineups and live match events','RTL layout, formations, goals, assists, cards, substitutions.','2026-10-28'),
 ('0.4.0','feature','Tryouts and membership payments','Tryout form, monthly/quarterly/yearly plans, MobilePay, wire, invoice.','2026-11-02'),
 ('0.5.0','feature','Training schedule, ratings, MVP, profiles','Recurring sessions, admin ratings, MVP vote with 24 h publish, photo-required profile.','2026-11-06'),
 ('0.6.0','feature','Locations, event types, enrolment','Saved pitches, route guide, Practice/Game/Friendly with division, enrolment page.','2026-11-10'),
 ('0.7.0','design','Big-club editorial design','Two-tier menu, black hero, news/results modules, values footer.','2026-11-12'),
 ('0.8.0','design','Rounded, simpler design','Nunito typeface, pill buttons, soft cards.','2026-11-13'),
 ('0.9.0','feature','Hero slider with video, version history','Dark hero slider using live club data and a video background; release log and page revision history for admins.','2026-11-13'),
 ('0.9.1','content','Women and Juniors pages, enrolment moved','Enrolment reached from the menu and team pages instead of the front page; Women and Juniors pages marked Upcoming.','2026-11-13');


-- ===== 20260101000017_membership_fees.sql =====
-- 0017 Club membership fees: 20 EUR / month, 60 EUR / quarter, 240 EUR / year. Release 0.10.0.
insert into membership_plans (name, description, amount_cents, currency, period, active) values
  ('Monthly',   'Membership billed every month',    2000,  'EUR', 'month',   true),
  ('Quarterly', 'Membership billed every 3 months', 6000,  'EUR', 'quarter', true),
  ('Yearly',    'Membership billed once a year',    24000, 'EUR', 'year',    true)
on conflict (name) do update set amount_cents = excluded.amount_cents, period = excluded.period, description = excluded.description, active = true;

insert into app_releases (version, kind, title, notes, released_at) values
  ('0.10.0','feature','Enrolment, Membership, Join and Contact pages','Separate public pages with their own menu items; fees 20 / 60 / 240 EUR; enrolment page no longer renders under the front page.', '2026-11-13')
on conflict (version) do nothing;


-- ===== 20260101000018_release_0_11_0.sql =====
-- 0018 Release 0.11.0: Team page; tryout and player enrolment live on the Join page; membership contents updated.
insert into app_releases (version, kind, title, notes, released_at) values
  ('0.11.0','feature','Team page, Join page with enrolment and tryout',
   'Included in membership: training, jersey and training bibs (without personal name), the app. Not included: player license, training ball, other training kits, shoes, socks, warm-up suits, drinking bottle. Tryout form removed from the front page.', '2026-11-13')
on conflict (version) do nothing;


-- ===== 20260101000019_fees_invoices_sponsor_packages.sql =====
-- 0019 Federation fees (license + insurance by age), invoice requests, Paytrail provider, sponsor packages. Release 0.12.0.

-- ===== Paytrail as a payment provider (bank payment). Provider names are config; secrets stay in env. =====
alter table payments       drop constraint payments_provider_check;
alter table payments       add constraint payments_provider_check check (provider in ('mobilepay','paytrail'));
alter table payment_events drop constraint payment_events_provider_check;
alter table payment_events add constraint payment_events_provider_check check (provider in ('mobilepay','paytrail'));

-- ===== Federation fees (not part of the club membership fee) =====
create table federation_fees (
  id uuid primary key default gen_random_uuid(),
  season int not null check (season between 2024 and 2100),
  kind text not null check (kind in ('license','insurance')),
  band text not null check (band ~ '^[a-z0-9_]+$'),             -- e.g. junior_2015_plus, junior_2007_2014, adult, under_12, age_12_69
  label text not null check (char_length(label) between 2 and 120),
  amount_cents int check (amount_cents is null or amount_cents >= 0),  -- null when the price is chosen at purchase
  currency text not null default 'EUR' check (currency = 'EUR'),
  notes text check (char_length(notes) <= 1000),
  verified boolean not null default false,                       -- true once an admin checked it against palloliitto.fi
  source_url text not null default 'https://www.palloliitto.fi/kilpailut/pelipassit-ja-vakuutukset' check (source_url ~ '^https://'),
  sort_order int not null default 100,
  active boolean not null default true,
  translations jsonb not null default '{}'::jsonb check (app.valid_translations(translations)),
  updated_at timestamptz not null default now(),
  unique (season, kind, band)
);
create trigger touch before update on federation_fees for each row execute function app.touch_updated_at();
create trigger audit after insert or update or delete on federation_fees for each row execute function app.audit();
alter table federation_fees enable row level security;
create policy fees_public on federation_fees for select to anon, authenticated using (active);
create policy fees_admin  on federation_fees for all to authenticated using (app.is_admin()) with check (app.is_admin());
grant select on federation_fees to anon;
grant select, insert, update, delete on federation_fees to authenticated;

-- Season 2026 as quoted by clubs from Palloliitto's list; NOT verified against the official page yet (verified = false).
insert into federation_fees (season, kind, band, label, amount_cents, notes, sort_order) values
 (2026,'license','junior_2015_plus','Junior, born 2015 or later',2700,'Indicative. Verify on palloliitto.fi before publishing as final.',10),
 (2026,'license','junior_2007_2014','Junior, born 2007–2014',4300,'Indicative. Verify on palloliitto.fi before publishing as final.',20),
 (2026,'license','adult','Adult',5300,'Indicative. Verify on palloliitto.fi before publishing as final.',30),
 (2026,'insurance','under_12','Under 12',null,'Children under 12 with a player pass are covered by the federation group arrangement (per Palloliitto insurance document 2026). Confirm.',10),
 (2026,'insurance','age_12_69','Age 12 – 69',null,'Federation group insurance: broad cover (care compensation 3 000 EUR, deductible 100–300 EUR) or narrow cover (1 500 EUR, deductible 150 EUR). Optional leisure-time accident cover 40 or 80 EUR. Price is shown when buying the pass; annual prices range 10–695 EUR.',20),
 (2026,'insurance','age_70_plus','Age 70 and over',null,'Not covered by the federation group insurance. Arrange your own cover.',30),
 (2026,'insurance','adult_league','Adults in adult competitive leagues',null,'The adult hobby insurance is not valid in Palloliitto adult competitive leagues.',40);

-- ===== Invoice requests =====
create table invoice_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  plan_id uuid not null references membership_plans(id) on delete restrict,
  full_name text not null check (char_length(full_name) between 2 and 120),
  email citext not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 200),
  phone text check (phone is null or phone ~ '^[+0-9 ()-]{6,25}$'),
  player_name text check (char_length(player_name) <= 120),               -- when a parent pays for a child
  address text not null check (char_length(address) between 3 and 200),
  postal_code text not null check (char_length(postal_code) between 2 and 12),
  city text not null check (char_length(city) between 2 and 80),
  reference_note text check (char_length(reference_note) <= 200),
  locale text not null default 'en' check (locale in ('en','fi','fr','ar')),
  consent boolean not null check (consent),
  status text not null default 'new' check (status in ('new','invoiced','paid','cancelled')),
  invoice_number text,
  handled_by uuid references profiles(id) on delete set null,
  handled_at timestamptz
);
create unique index invoice_requests_one_open on invoice_requests (lower(email::text), plan_id) where status = 'new';
alter table invoice_requests enable row level security;
create policy invreq_insert on invoice_requests for insert to anon, authenticated with check (status = 'new' and handled_by is null and invoice_number is null and handled_at is null);
create policy invreq_admin_read on invoice_requests for select to authenticated using (app.is_admin());
create policy invreq_admin_upd  on invoice_requests for update to authenticated using (app.is_admin()) with check (app.is_admin());
grant insert on invoice_requests to anon, authenticated;
grant select, update on invoice_requests to authenticated;
create trigger audit after insert or update or delete on invoice_requests for each row execute function app.audit('redact');

-- ===== Sponsor packages ("how to sponsor") + sponsor enquiries =====
create table sponsor_packages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  summary text not null check (char_length(summary) between 5 and 400),
  benefits text[] not null default '{}',
  price_note text not null default 'On request' check (char_length(price_note) <= 80),
  sort_order int not null default 100,
  active boolean not null default true,
  translations jsonb not null default '{}'::jsonb check (app.valid_translations(translations)),
  updated_at timestamptz not null default now()
);
create trigger touch before update on sponsor_packages for each row execute function app.touch_updated_at();
create trigger audit after insert or update or delete on sponsor_packages for each row execute function app.audit();
alter table sponsor_packages enable row level security;
create policy pkg_public on sponsor_packages for select to anon, authenticated using (active);
create policy pkg_admin  on sponsor_packages for all to authenticated using (app.is_admin()) with check (app.is_admin());
grant select on sponsor_packages to anon;
grant select, insert, update, delete on sponsor_packages to authenticated;
insert into sponsor_packages (name, summary, benefits, sort_order) values
 ('Main partner','Your brand on the match shirt and across the club.', array['Logo on the match shirt','Logo on website and app','Banner at home games','Social media features'], 10),
 ('Partner','Visible support for the club all season.', array['Logo on website','Banner at home games','Mentions in newsletters'], 20),
 ('Supporter','Help young players and the community.', array['Name on the supporters list','Thank-you post'], 30),
 ('In-kind partner','Kit, equipment, venues or services instead of money.', array['Agreed visibility in return'], 40);

alter table contact_messages add column company text check (char_length(company) <= 120);

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.12.0','feature','Membership details, insurance by age, invoice requests, Sponsors page','Federation license and insurance info by age; Paytrail bank payment; invoice request form; sponsor packages and how to sponsor.','2026-11-13')
on conflict (version) do nothing;


-- ===== 20260101000020_release_0_12_1.sql =====
-- 0020 Release 0.12.1: insurance options shown in full for ages 12-69 on the Membership page (no schema change).
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.12.1','fix','Insurance options shown in full for ages 12–69','Broad cover, narrow cover and optional leisure-time accident cover are now listed for ages 12–19 and 20–69.','2026-11-13')
on conflict (version) do nothing;


-- ===== 20260101000021_insurance_prices.sql =====
-- 0021 Insurance prices by age/status, season 2026. Release 0.12.2.
-- Source: Palloliitto insurance document 2026 (price row V10..V31) and club pages quoting it.
-- The federation's own age table could not be read automatically, so every row stays verified = false until an admin checks it.
update federation_fees set notes = 'Price depends on birth year (see the price rows). Optional leisure-time accident cover 40 or 80 EUR.' where season = 2026 and kind = 'insurance' and band = 'under_12';
insert into federation_fees (season, kind, band, label, amount_cents, notes, sort_order) values
 (2026,'insurance','born_2020_plus','Born 2020 or later',1000,'Seen on a club page quoting Palloliitto (code V22). Verify.',11),
 (2026,'insurance','born_2015','Born 2015',7000,'Seen on a club page quoting Palloliitto (code V21 d, 70 EUR). Verify.',12),
 (2026,'insurance','born_2009_2011','Born 2009 – 2011 (ages 15 – 17)',23000,'Seen on a club page quoting Palloliitto (code V20 b, 230 EUR). Verify.',21),
 (2026,'insurance','adult_amateur_broad','Adult amateur, broad cover',39500,'Inferred from the federation PDF price row (V10). Verify.',31),
 (2026,'insurance','adult_amateur_narrow','Adult amateur, narrow cover',15000,'Inferred from the federation PDF price row (V11). Verify.',32),
 (2026,'insurance','contract_amateur_broad','Contracted amateur, broad cover',69500,'Inferred from the federation PDF price row (V12). Verify.',33),
 (2026,'insurance','contract_amateur_narrow','Contracted amateur, narrow cover',32500,'Inferred from the federation PDF price row (V13). Verify.',34)
on conflict (season, kind, band) do update set amount_cents = excluded.amount_cents, notes = excluded.notes, label = excluded.label;
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.12.2','content','Insurance prices by age','Yearly insurance prices by birth year / status on the Membership page; unverified rows flagged.','2026-11-13')
on conflict (version) do nothing;


-- ===== 20260101000022_fee_status_signin_block.sql =====
-- 0022 Players see what they have paid / owe; players with overdue membership fees cannot sign in. Release 0.13.0.

-- ===== Policy (single row, admin-editable) =====
create table fee_policy (
  id uuid primary key default gen_random_uuid(),
  single boolean not null default true unique check (single),   -- guarantees exactly one row
  enabled boolean not null default true,
  grace_days int not null default 14 check (grace_days between 0 and 120),
  updated_at timestamptz not null default now()
);
insert into fee_policy default values;
create trigger touch before update on fee_policy for each row execute function app.touch_updated_at();
create trigger audit after insert or update or delete on fee_policy for each row execute function app.audit();
alter table fee_policy enable row level security;
create policy fee_policy_admin on fee_policy for all to authenticated using (app.is_admin()) with check (app.is_admin());
grant select, update on fee_policy to authenticated;

-- ===== Admin override per player (players cannot edit these: not in their allowed-columns list) =====
alter table players
  add column fee_exempt_until date,
  add column fee_exempt_reason text check (char_length(fee_exempt_reason) <= 200);

-- ===== Core rule =====
-- A player is blocked when the policy is on, they have no exemption, and any fee is still unpaid more than grace_days after its due date.
create function app.player_blocked(p_user uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select fp.enabled
       and p.role = 'player' and p.status = 'active'
       and not coalesce(pl.fee_exempt_until >= current_date, false)
       and exists (select 1 from payments pay
                    where pay.player_id = pl.id and pay.status in ('pending','failed')
                      and pay.due_on is not null and pay.due_on + fp.grace_days < current_date)
    from fee_policy fp cross join profiles p left join players pl on pl.profile_id = p.id
    where p.id = p_user
  ), false)
$$;
revoke all on function app.player_blocked(uuid) from public, anon, authenticated;

-- Defence in depth for sessions that are already open: blocked players lose member-level reads (they can still read their own payments).
create or replace function app.is_active() returns boolean language sql stable security definer set search_path = public as
$$ select app.role() is not null and not app.player_blocked(auth.uid()) $$;

-- ===== Sign-in block: Supabase Auth "Custom Access Token" hook. Runs on every sign-in and token refresh. =====
create function public.custom_access_token_hook(event jsonb) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if app.player_blocked((event->>'user_id')::uuid) then
    return jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'membership_fees_overdue'));
  end if;
  return event;
end $$;
revoke all on function public.custom_access_token_hook(jsonb) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then
    grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;
    grant usage on schema app to supabase_auth_admin;
    grant execute on function app.player_blocked(uuid) to supabase_auth_admin;
    grant select on fee_policy, profiles, players, payments to supabase_auth_admin;
  end if;
end $$;

-- ===== What a player sees =====
create view my_payments as
  select p.id, p.amount_cents, p.currency, p.status, p.method, p.due_on, p.paid_at, p.reference, p.invoice_number, p.checkout_url,
         case when p.status = 'paid' then 'paid'
              when p.status in ('pending','failed') and p.due_on is not null and p.due_on < current_date then 'overdue'
              else p.status::text end as display_status
  from payments p where p.player_id = app.my_player_id();
grant select on my_payments to authenticated;

create function public.my_payment_summary() returns table (
  team_name text, paid_cents bigint, owed_cents bigint, overdue_cents bigint,
  next_due_on date, sign_in_blocked_from date, exempt_until date, grace_days int, policy_enabled boolean)
language sql stable security definer set search_path = public as $$
  with me as (select app.my_player_id() as id),
  fp as (select * from fee_policy),
  t as (select tm.name from team_players tp join team_seasons ts on ts.id = tp.team_season_id join teams tm on tm.id = ts.team_id, me
         where tp.player_id = me.id and tp.left_on is null order by ts.created_at desc limit 1)
  select (select name from t),
         coalesce(sum(p.amount_cents) filter (where p.status = 'paid'), 0),
         coalesce(sum(p.amount_cents) filter (where p.status in ('pending','failed')), 0),
         coalesce(sum(p.amount_cents) filter (where p.status in ('pending','failed') and p.due_on < current_date), 0),
         min(p.due_on) filter (where p.status in ('pending','failed')),
         min(p.due_on) filter (where p.status in ('pending','failed') and p.due_on is not null) + (select grace_days from fp),
         (select fee_exempt_until from players where id = (select id from me)),
         (select grace_days from fp), (select enabled from fp)
  from payments p where p.player_id = (select id from me)
$$;
revoke all on function public.my_payment_summary() from public, anon;
grant execute on function public.my_payment_summary() to authenticated;

-- ===== Admin tools =====
create function public.fee_overview() returns table (player_id uuid, player_name text, team_name text, owed_cents bigint, oldest_due date, days_overdue int, blocked boolean, exempt_until date)
language plpgsql stable security definer set search_path = public as $$
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return query
  select pl.id, pl.first_name || ' ' || pl.last_name,
         (select tm.name from team_players tp join team_seasons ts on ts.id = tp.team_season_id join teams tm on tm.id = ts.team_id where tp.player_id = pl.id and tp.left_on is null order by ts.created_at desc limit 1),
         sum(p.amount_cents), min(p.due_on), greatest(0, current_date - min(p.due_on))::int,
         coalesce(pl.profile_id is not null and app.player_blocked(pl.profile_id), false), pl.fee_exempt_until
  from players pl join payments p on p.player_id = pl.id and p.status in ('pending','failed')
  group by pl.id order by min(p.due_on) nulls last;
end $$;
revoke all on function public.fee_overview() from public, anon;
grant execute on function public.fee_overview() to authenticated;

create function public.set_fee_exemption(p_player uuid, p_until date, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  update players set fee_exempt_until = p_until, fee_exempt_reason = p_reason where id = p_player;
  if not found then raise exception 'player not found'; end if;
end $$;
revoke all on function public.set_fee_exemption(uuid, date, text) from public, anon;
grant execute on function public.set_fee_exemption(uuid, date, text) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.13.0','feature','Payment status for players, sign-in block for unpaid fees',
  'Players see paid and owed amounts and their team; players with fees overdue beyond the grace period (default 14 days) cannot sign in until paid or exempted by an admin.','2026-11-13')
on conflict (version) do nothing;


-- ===== 20260101000023_lineup_templates.sql =====
-- 0023 Release 0.14.0: saved lineup templates (formation, positions, bench, tactic arrows, private coach notes).
-- Only the team's coaches and admins can see or change them; players and the public never can.
create table lineup_templates (
  id uuid primary key default gen_random_uuid(),
  team_season_id uuid not null references team_seasons(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  formation text not null check (char_length(formation) between 3 and 12),
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 20000),  -- slots, positions, bench, captain, arrows, kit, pitch
  coach_notes text check (char_length(coach_notes) <= 2000),                                                        -- private to coaches
  created_by uuid references profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (team_season_id, name)
);
create index on lineup_templates (team_season_id);
create trigger touch before update on lineup_templates for each row execute function app.touch_updated_at();
create trigger audit after insert or update or delete on lineup_templates for each row execute function app.audit();
alter table lineup_templates enable row level security;
revoke all on lineup_templates from anon;
create policy lt_coach on lineup_templates for all to authenticated
  using (app.is_admin() or app.coaches_ts(team_season_id)) with check (app.is_admin() or app.coaches_ts(team_season_id));

insert into app_releases (version, kind, title, notes, released_at) values
  ('0.14.0','feature','Better lineup builder',
   'Auto-fill, player availability, search and filters, substitutes strip, lineup check, tactic arrows, undo and redo, kit and pitch styles, saved lineups with private coach notes, image download and copy as text.', '2026-11-13')
on conflict (version) do nothing;


-- ===== 20260101000024_phone_country_code.sql =====
-- 0024 Release 0.14.1: phone numbers must include the country code (e.g. +358 40 123 4567).
-- NOT VALID = checked for every new or changed row; old rows are left alone until they are edited (then run VALIDATE CONSTRAINT after cleaning data).
alter table profiles add constraint profiles_phone_e164 check (phone is null or regexp_replace(phone, '[ ()-]', '', 'g') ~ '^\+[1-9][0-9]{6,14}$') not valid;
alter table player_private add constraint player_private_phone_e164 check (phone is null or regexp_replace(phone, '[ ()-]', '', 'g') ~ '^\+[1-9][0-9]{6,14}$') not valid;
alter table player_private add constraint player_private_emergency_phone_e164 check (emergency_phone is null or regexp_replace(emergency_phone, '[ ()-]', '', 'g') ~ '^\+[1-9][0-9]{6,14}$') not valid;
alter table join_requests add constraint join_requests_phone_e164 check (phone is null or regexp_replace(phone, '[ ()-]', '', 'g') ~ '^\+[1-9][0-9]{6,14}$') not valid;
alter table tryout_requests add constraint tryout_requests_phone_e164 check (phone is null or regexp_replace(phone, '[ ()-]', '', 'g') ~ '^\+[1-9][0-9]{6,14}$') not valid;
alter table tryout_requests add constraint tryout_requests_guardian_phone_e164 check (guardian_phone is null or regexp_replace(guardian_phone, '[ ()-]', '', 'g') ~ '^\+[1-9][0-9]{6,14}$') not valid;
alter table player_enrolments add constraint player_enrolments_phone_e164 check (phone is null or regexp_replace(phone, '[ ()-]', '', 'g') ~ '^\+[1-9][0-9]{6,14}$') not valid;
alter table player_enrolments add constraint player_enrolments_guardian_phone_e164 check (guardian_phone is null or regexp_replace(guardian_phone, '[ ()-]', '', 'g') ~ '^\+[1-9][0-9]{6,14}$') not valid;
alter table invoice_requests add constraint invoice_requests_phone_e164 check (phone is null or regexp_replace(phone, '[ ()-]', '', 'g') ~ '^\+[1-9][0-9]{6,14}$') not valid;

insert into app_releases (version, kind, title, notes, released_at) values
  ('0.14.1','feature','Lineup photos and calendar, phone country code',
   'Lineup: grass field with player photos on team-coloured shirts. Profile and forms: selectable birth-date calendar. Phone numbers must start with the country code, for example +358.', '2026-11-13')
on conflict (version) do nothing;


-- ===== 20260101000025_enrolment_nationality_code.sql =====
-- 0025 Release 0.14.2: enrolment nationality is chosen from a country list and stored as a two-letter ISO country code (e.g. FI, GH).
alter table player_enrolments add constraint player_enrolments_nationality_iso check (nationality is null or nationality ~ '^[A-Z]{2}$') not valid;
insert into app_releases (version, kind, title, notes, released_at) values
  ('0.14.2','feature','Join page: collapsible forms, country list, calendar styling',
   'Tryout and enrolment forms open and close; nationality is picked from a country list; the birth-date calendar has a dark, readable header; membership FAQ updated.', '2026-11-13')
on conflict (version) do nothing;


-- ===== 20260101000026_release_0_15_0.sql =====
-- 0026 Release 0.15.0: new typeface (Figtree).
insert into app_releases (version, kind, title, notes, released_at) values
  ('0.15.0','design','New typeface: Figtree','Figtree replaces Nunito for Latin text and headings. Arabic keeps Cairo.', '2026-11-13')
on conflict (version) do nothing;


-- ===== 20260101000027_automatic_invoices.sql =====
-- 0027 Automatic membership invoices: invoice lines, billing details, and a nightly job that issues the invoices that are due.
-- An invoice is a payment with method 'invoice' (invoice number and Finnish reference number come from app.payment_defaults, 0013).

-- ===== Billing details printed on every invoice (filled in by an administrator; public so the website can show them for transfers) =====
insert into site_settings (key, value, is_public) values ('billing', jsonb_build_object(
  'legal_name', '', 'street', '', 'postal_city', '', 'business_id', '',
  'iban', '', 'bic', '', 'bank', '', 'email', '', 'phone', '', 'website', '', 'contact_person', '',
  'payment_terms_days', 14,     -- due date = invoice date + this many days (never before the period starts)
  'lead_days', 14,              -- issue the invoice this many days before the period starts
  'late_interest', '8.00'       -- shown on the invoice, per cent
), true) on conflict (key) do nothing;

-- ===== Invoice lines =====
create table payment_lines (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references payments(id) on delete cascade,
  position int not null default 1 check (position between 1 and 100),
  description text not null check (char_length(description) between 1 and 200),
  line_date date,
  quantity numeric(8,2) not null default 1 check (quantity > 0),
  unit text not null default 'kpl' check (char_length(unit) between 1 and 10),
  unit_price_cents int not null check (unit_price_cents >= 0),
  vat_percent numeric(4,2) not null default 0 check (vat_percent between 0 and 30),
  created_at timestamptz not null default now(),
  unique (payment_id, position)
);
create index on payment_lines (payment_id);
alter table payment_lines enable row level security;
create policy admin_all on payment_lines for all to authenticated using (app.is_admin()) with check (app.is_admin());
-- Players read the lines of their own invoices (same rule as payments_self).
create policy lines_self on payment_lines for select to authenticated
  using (exists (select 1 from payments p where p.id = payment_id and p.player_id = app.my_player_id()));
create trigger audit after insert or update or delete on payment_lines for each row execute function app.audit();
revoke all on payment_lines from anon;

-- ===== Issue the invoices that are due =====
-- A membership is invoiced when it is active, set to renew automatically, has a next invoice date within lead_days, a plan with a
-- price and a regular period, and has not ended. Each invoice covers one plan period with one line per month (one line for a season),
-- then next_due_on moves to the next period, so running this again never invoices the same period twice.
-- Returns the number of invoices issued. Nothing happens while the club's IBAN is not filled in.
create function app.generate_due_invoices(p_today date default (now() at time zone 'Europe/Helsinki')::date) returns int
language plpgsql security definer set search_path = public as $$
declare
  b jsonb; terms int; lead int; m record; months int; per int; i int; v_pay uuid; n int := 0;
begin
  select value into b from site_settings where key = 'billing';
  if b is null or coalesce(b->>'iban', '') = '' then
    raise notice 'Billing details (IBAN) are missing: no invoices issued.';
    return 0;
  end if;
  terms := greatest(0, least(120, coalesce((b->>'payment_terms_days')::int, 14)));
  lead := greatest(0, least(60, coalesce((b->>'lead_days')::int, 14)));
  for m in
    select ms.id, ms.player_id, ms.next_due_on, ms.ends_on, mp.amount_cents, mp.currency, mp.period
    from memberships ms join membership_plans mp on mp.id = ms.plan_id
    where ms.status = 'active' and ms.auto_renew and ms.next_due_on is not null and ms.next_due_on - lead <= p_today
      and mp.amount_cents > 0 and mp.period in ('month', 'quarter', 'year', 'season')
      and (ms.ends_on is null or ms.next_due_on <= ms.ends_on)
    order by ms.next_due_on
    for update of ms skip locked
  loop
    months := case m.period when 'month' then 1 when 'quarter' then 3 when 'year' then 12 end;  -- null for a season
    insert into payments (player_id, membership_id, amount_cents, currency, method, status, due_on, invoice_sent_at, notes)
    values (m.player_id, m.id, m.amount_cents, m.currency, 'invoice', 'pending', greatest(p_today + terms, m.next_due_on), now(), 'automatic invoice')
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
revoke all on function app.generate_due_invoices(date) from public, anon, authenticated;

-- "Run now" for administrators (the nightly job runs the same function).
create function public.run_invoice_generation() returns int language plpgsql security definer set search_path = public as $$
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return app.generate_due_invoices();
end $$;
revoke all on function public.run_invoice_generation() from public, anon;
grant execute on function public.run_invoice_generation() to authenticated;

-- Players see the invoice number with their own payments (my_payments already has it); nothing else changes for them.

-- ===== Nightly schedule (Supabase pg_cron). 04:15 UTC = 06:15 or 07:15 in Helsinki. Skipped where pg_cron is not available. =====
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    begin
      create extension if not exists pg_cron;
      perform cron.schedule('afrofoot-invoices', '15 4 * * *', 'select app.generate_due_invoices()');
    exception when others then
      raise notice 'Could not schedule the invoice job (%). In Supabase: Database > Extensions > enable pg_cron, then run: select cron.schedule(''afrofoot-invoices'', ''15 4 * * *'', ''select app.generate_due_invoices()'');', sqlerrm;
    end;
  else
    raise notice 'pg_cron is not available here: schedule app.generate_due_invoices() another way.';
  end if;
end $$;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.16.0','feature','Automatic membership invoices',
  'Invoices are issued automatically for active memberships set to renew (one line per month, one invoice per plan period), with the club''s bank details, Finnish reference number and bank barcode. Players open them from their page.','2026-11-15')
on conflict (version) do nothing;


-- ===== 20260101000028_code_of_conduct.sql =====
-- 0028 Code of Conduct: versions of the club's code and each member's consent to the current one. Release 0.17.0.
-- A new version (is_current) asks everyone again: consent is recorded per version and never edited (append-only, audited).

create table conduct_versions (
  id uuid primary key default gen_random_uuid(),
  version text not null unique check (version ~ '^[0-9A-Za-z._-]{1,20}$'),
  title text not null check (char_length(title) between 3 and 160),
  published_label text check (char_length(published_label) <= 80),       -- as printed on the document, e.g. "Updated November 2027"
  body text not null check (char_length(body) between 10 and 40000),      -- "## Heading", "- bullet" and paragraphs; shown in the app
  pdf_path text check (pdf_path ~ '^/documents/[a-z0-9._-]+\.pdf$'),     -- the signed original, served by the app
  is_current boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index conduct_versions_one_current on conduct_versions (is_current) where is_current;
alter table conduct_versions enable row level security;
create policy admin_all on conduct_versions for all to authenticated using (app.is_admin()) with check (app.is_admin());
create policy member_read on conduct_versions for select to authenticated using (app.is_active());
create trigger audit after insert or update or delete on conduct_versions for each row execute function app.audit();
revoke all on conduct_versions from anon;

create table conduct_consents (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references conduct_versions(id) on delete restrict,
  profile_id uuid not null references profiles(id) on delete cascade,
  consented_at timestamptz not null default now(),
  unique (version_id, profile_id)
);
create index on conduct_consents (profile_id);
alter table conduct_consents enable row level security;
-- Members agree for themselves, to the current version only, and can read their own consents.
create policy consent_self_insert on conduct_consents for insert to authenticated
  with check (profile_id = auth.uid() and app.is_active() and exists (select 1 from conduct_versions v where v.id = version_id and v.is_current));
create policy consent_self_read on conduct_consents for select to authenticated using (profile_id = auth.uid());
-- Admins see everyone's; coaches see the players of their own teams (to know who still has to agree).
create policy consent_admin_read on conduct_consents for select to authenticated using (app.is_admin());
create policy consent_coach_read on conduct_consents for select to authenticated
  using (exists (select 1 from players pl where pl.profile_id = conduct_consents.profile_id and app.coaches_player(pl.id)));
create trigger audit after insert or update or delete on conduct_consents for each row execute function app.audit();
revoke all on conduct_consents from anon;
revoke update, delete on conduct_consents from authenticated;   -- a consent is never changed or withdrawn silently

-- The club's Code of Ethics as published (PDF "Afro Foot Club Code of Conduct 2027").
insert into conduct_versions (version, title, published_label, pdf_path, is_current, body) values ('2027', 'Code of Ethics', 'Updated November 2027',
 '/documents/afro-foot-club-code-of-ethics-2027.pdf', true, $body$## I. Preamble
Officially registered with the Finnish Patent and Registration Office (PRH) on 24th July, 2020 as "Afro Foot Club ry," domiciled in Helsinki, Finland. The AFRO FOOT Club ry is for sports and recreation. It is a community that operates on the principle of equality, encouraging participation based on trust and respect.
All those involved with the game at every level, whether as a player, spectator, match official, coach, founder, or administrator, have a responsibility, above and beyond compliance with the law, to act according to the highest standards of integrity and ensure that the game's reputation is and remains high.
This Code of Conduct applies to all those involved in football under the auspices of The AFRO FOOT Club.
This is designed to ensure that all team members refrain from actions that could breach, violate, threaten, upset, insult, demean, or discriminate against anyone based on their gender, race, nationality, beliefs, caste, disability, age, religious or political views, sexual orientation, social status, ethnic background, language, marital or civil partnerships, and color.
All club stakeholders share responsibility for fostering a clean, healthy environment. They are tasked with maintaining the premises in a clean, tidy condition to enhance the club's positive image.
## II. Respect
Respect is the AFRO FOOT Club's response to a clear message from throughout the game.
Football's health depends upon high standards of behavior on and off the pitch.
- It is a behavioral code for the AFRO FOOT Club.
- It is about recognizing that the integrity of the game is more important than the match result.
- It is for ALL and plays a key part in uniting the game.
- Respect involves establishing clear guidelines on acceptable and unacceptable conduct within the AFRO FOOT Club and throughout SUOMEN PALLOLIITTO.
- It is about those involved taking responsibility for the consequences of their actions.
- It is about supporting match officials in doing their jobs effectively and efficiently.
- Respect is not a slogan. Football players are collectively responsible for creating a safe, fun, and inclusive environment where the game can take place.
The Respect Codes of Conduct specify expectations for all participants in a game, including players, coaches, match officials, and spectators, to ensure a safe, enjoyable, and inclusive environment. They also list various sanctions for those who break these codes.
Our collective duty is to uphold high standards of conduct during every game, both on and off the field. Please do your part and adhere to the Club's Respect Code of Conduct for Players/Members, Spectators, Coaches, Team Managers, and Club Officials below.
## III. Code of conduct for members/players
As a team member/player, I will:
- Adhere to the laws of the game by promoting its reputation and taking all possible steps to ensure that it is not brought into disrepute.
- Consistently display and promote high standards of behavior and fair play.
- Ensure the game is played and conducted in accordance with the principles of disciplined sporting behavior. Acknowledge that relying solely on match officials to maintain these principles is insufficient.
- Arrive for training and matches in good time to prepare thoroughly and with appropriate kit for the activity.
- Always respect, observe, and acknowledge the match officials' and other disciplinary bodies' decisions, and, should the need arise, respectfully seek the audience's attention.
- Never engage in undue public criticism of the match officials.
- Never engage in bullying, intimidation, or harassment towards any team player.
- I always speak about my teammates, the opponents, and the coach or manager. I shall not commit any doping offenses under the World Anti-Doping Agency (WADA) Code.
- Do not engage in, support, tolerate, or promote offensive, insulting, or abusive language, gestures, anti-social behavior, lewd acts, excessive drinking, prohibited substances, rule violations, rough play, or force any club member to participate in such activities towards any players, match officials, or spectators.
- Cooperate with coaches, managers, match officials, teammates, and opponents, and endeavor never to forget that we all make mistakes.
- Win or lose with dignity. Thank you, and shake hands with the opposing team and the referee at the end of every game.
I understand that if I do not follow this Code of Conduct, any or all of the following actions may be taken by SUOMEN PALLOLIITTO or The AFRO FOOT Club against me: I may be:
- Be required to apologize to teammates, the opposing team, the referee, or the team manager.
- Receive a warning from the coach.
- Receive a written warning from the club committee.
- Be dropped or substituted.
- Be suspended from training.
- Not selected for the upcoming team.
- Be required to serve a suspension.
- Be fined.
- In extreme circumstances, I may be required to leave the club indefinitely.
## IV. Code of conduct for spectators
As a Spectator, I will:
- Remember that children watch and play for FUN; let us set a good example for them and extend the same respect to them as we do to adults.
- I appreciate the effort, good play, and success of both teams.
- Respect the Referee's decisions even when I disagree with them.
- Remain behind the touchline and within the Designated Spectators' Area (where provided).
- Support positively: Let the coach and players do their jobs, and refrain from ridiculing or scolding them for mistakes, or from confusing players by telling them what to do.
- Respect and encourage the players to respect the opponents, coaches, referees, and match officials.
- I endeavor to understand the laws and rules of the game so I can better observe and comment on what I see.
- Never engage in or tolerate profane, offensive, insulting, or abusive language or behavior, or harass physically or verbally any players, managers, coaches, match officials, or other spectators.
I understand that if I do not follow this Code of Conduct, any or all of the following actions may be taken by SUOMEN PALLOLIITTO or The AFRO FOOT Club against me: I may be:
- Issued with a verbal warning from a club or league official.
- Required to meet with the club committee.
- Obligated to leave the match venue by the club.
- Requested by the club not to attend future games.
- I have had my club membership suspended or revoked.
- Required to leave the club.
## V. Code of conduct for coaches, team managers and club officials
As a Coach, Team Manager, and Club Official, I will:
- I will always use my position to set a positive example for the people I am responsible for and always consider their well-being and safety.
- Show respect to others involved in the game, including match officials, opponents' players, coaches, managers, officials, and spectators. Ensure that all activities are appropriate to the age, experience, and ability of those participating.
- Adhere to the laws and spirit of the game by consistently displaying high standards of behavior and by developing an appropriate working relationship with participants based on mutual respect and trust.
- Promote positive aspects of the sport, such as Fair Play and high standards of behavior.
- Respect the match official's decision and encourage participants to do the same. They should take responsibility for their performance and behavior and value overall performance rather than just results.
- Never enter the field of play without the referee's permission, and never exert undue influence over performers to obtain personal benefit or reward.
- Never engage in, condone, tolerate, or promote offensive, insulting, or abusive language, gestures, antisocial behavior, lewd acts, or excessive drinking, the use of prohibited substances, rule violations, or rough play, or force any club member to participate in such activities toward any or all players, match officials, or spectators.
- Be gracious in victory and defeat.
I understand that if I do not follow this Code of Conduct, any or all of the following actions may be taken by SUOMEN PALLOLIITTO or The AFRO FOOT Club against me: I may be:
- Suspended by the club from attending or officiating in any matches.
- Stripped of any decision-making abilities.
- Receive a written warning from the Club Committee.
- Suspended or fined by the SUOMEN PALLOLIITTO.
- In extreme circumstances, they may be required to leave the match venue or be sacked by the club.
## Afro Foot members' playbook
- Stay disciplined on the bench — only designated players handle changes and coaching.
- Take warm-ups seriously from the start.
- Always respect the referee, regardless of the result.
- Win, lose, or draw — we stand together.
- Maintain team image — everyone must behave appropriately at all times.
- Represent Afrofoot with pride on and off the pitch.
I hereby agree to these terms.$body$)
on conflict (version) do nothing;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.17.0','feature','Code of Conduct consent, player calendar and membership tabs',
  'Players read and agree to the club''s Code of Conduct in the app (per version); admins and coaches see who has not agreed. The player page has Calendar and Membership tabs.','2026-11-15')
on conflict (version) do nothing;


-- ===== 20260101000029_event_replies.sql =====
-- 0029 Event replies: players sign in (yes) or out (no) for trainings, matches and friendlies from their calendar.
-- The rows already exist (seeded from the roster, migration 0007) and players may update their own (policies
-- attendance_self_update / mavail_self_update, columns limited by app.restrict_columns). This adds the rules the
-- database did not enforce yet: a player may only answer before the event starts and while it is still scheduled,
-- and the answer time is always set by the database.

create function app.guard_event_reply() returns trigger language plpgsql security definer set search_path = public as $$
declare v_start timestamptz; v_status text; v_self boolean;
begin
  if new.availability is not distinct from old.availability and new.note is not distinct from old.note then
    new.responded_at := old.responded_at; -- the answer time follows the answer and cannot be set on its own
    return new;
  end if;
  new.responded_at := case when new.availability = 'pending' then null else now() end;
  -- Coaches and admins may correct answers at any time (e.g. a player who called in).
  v_self := exists (select 1 from players p where p.id = new.player_id and p.profile_id = auth.uid());
  if not v_self or app.is_admin() or app.role() = 'coach' then return new; end if;
  if tg_table_name = 'session_attendance' then
    select s.starts_at, s.status::text into v_start, v_status from training_sessions s where s.id = new.session_id;
  else
    select m.kickoff_at, m.status::text into v_start, v_status from matches m where m.id = new.match_id;
  end if;
  if v_status is distinct from 'scheduled' or v_start <= now() then
    raise exception 'Replies are closed for this event' using errcode = 'check_violation';
  end if;
  return new;
end $$;

create trigger guard_reply before update on session_attendance for each row execute function app.guard_event_reply();
create trigger guard_reply before update on match_availability for each row execute function app.guard_event_reply();


-- ===== 20260101000030_player_contracts.sql =====
-- 0030 Digital player contracts (1, 2 or 3 years) between the club and a player. Release 0.18.0.
-- Flow: an admin drafts a contract from the template → sends it (text locked, fingerprint stored) → the player signs
-- with their name in the app (or declines) → a club admin countersigns → active. Confidential: only the player and
-- admins can read it, never coaches. Every change is audited.

create type contract_status as enum ('draft', 'sent', 'player_signed', 'active', 'declined', 'cancelled', 'terminated');

-- ===== Template (admins edit it; a new draft starts from it) =====
create table contract_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 2 and 80),
  body text not null check (char_length(body) between 50 and 40000),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index contract_templates_one_default on contract_templates (is_default) where is_default;
alter table contract_templates enable row level security;
create policy admin_all on contract_templates for all to authenticated using (app.is_admin()) with check (app.is_admin());
revoke all on contract_templates from anon;
create trigger audit after insert or update or delete on contract_templates for each row execute function app.audit();
create trigger touch_updated_at before update on contract_templates for each row execute function app.touch_updated_at();

-- ===== Contracts =====
create table player_contracts (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references players(id) on delete restrict,
  team_season_id uuid references team_seasons(id) on delete set null,
  title text not null check (char_length(title) between 3 and 160),
  years smallint not null check (years between 1 and 3),
  starts_on date not null,
  ends_on date not null,
  body text not null check (char_length(body) between 50 and 40000),
  body_sha256 text check (body_sha256 ~ '^[0-9a-f]{64}$'),   -- fingerprint of the text the player was sent and signed
  status contract_status not null default 'draft',
  sent_at timestamptz,
  player_signed_at timestamptz,
  player_signed_name text check (char_length(player_signed_name) between 2 and 160),
  club_signed_at timestamptz,
  club_signed_by uuid references profiles(id) on delete set null,
  club_signed_name text check (char_length(club_signed_name) between 2 and 160),
  declined_at timestamptz,
  decline_reason text check (char_length(decline_reason) <= 500),
  cancelled_at timestamptz,
  terminated_on date,
  termination_reason text check (char_length(termination_reason) <= 500),
  created_by uuid references profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on > starts_on),
  check (ends_on <= starts_on + make_interval(years => years::int)),            -- the term fits the chosen 1, 2 or 3 years
  check (status = 'draft' or (sent_at is not null and body_sha256 is not null)),
  check (status not in ('player_signed', 'active', 'terminated') or (player_signed_at is not null and player_signed_name is not null)),
  check (status not in ('active', 'terminated') or (club_signed_at is not null and club_signed_name is not null)),
  check (status <> 'terminated' or terminated_on is not null)
);
create index on player_contracts (player_id);
create index on player_contracts (status);
alter table player_contracts enable row level security;
create policy admin_all on player_contracts for all to authenticated using (app.is_admin()) with check (app.is_admin());
-- The player reads their own contracts once sent (never drafts). Signing goes through sign_contract / decline_contract.
create policy contract_self_read on player_contracts for select to authenticated using (player_id = app.my_player_id() and status <> 'draft');
revoke all on player_contracts from anon;
create trigger audit after insert or update or delete on player_contracts for each row execute function app.audit();
create trigger touch_updated_at before update on player_contracts for each row execute function app.touch_updated_at();

-- Allowed status changes, the text locked once sent, signatures only by the right person, no overlapping contracts.
create function app.guard_contract() returns trigger language plpgsql security definer set search_path = public as $$
declare v_player_profile uuid;
begin
  if tg_op = 'DELETE' then
    if old.status <> 'draft' then raise exception 'Only drafts can be deleted' using errcode = 'check_violation'; end if;
    return old;
  end if;
  if tg_op = 'INSERT' and new.status <> 'draft' then raise exception 'A contract starts as a draft' using errcode = 'check_violation'; end if;
  if tg_op = 'UPDATE' then
    if old.status <> 'draft' and (new.body, new.player_id, new.starts_on, new.ends_on, new.years, new.title, new.body_sha256, new.sent_at)
        is distinct from (old.body, old.player_id, old.starts_on, old.ends_on, old.years, old.title, old.body_sha256, old.sent_at) then
      raise exception 'A sent contract cannot be changed' using errcode = 'check_violation';
    end if;
    if new.status is distinct from old.status then
      if not ((old.status = 'draft' and new.status in ('sent', 'cancelled'))
           or (old.status = 'sent' and new.status in ('player_signed', 'declined', 'cancelled'))
           or (old.status = 'player_signed' and new.status in ('active', 'cancelled'))
           or (old.status = 'active' and new.status = 'terminated')) then
        raise exception 'Contract cannot go from % to %', old.status, new.status using errcode = 'check_violation';
      end if;
      select profile_id into v_player_profile from players where id = new.player_id;
      if new.status = 'sent' then
        if position('[[' in new.body) > 0 then raise exception 'Fill in every [[…]] blank before sending' using errcode = 'check_violation'; end if;
        new.sent_at := now();
        new.body_sha256 := encode(sha256(convert_to(new.body, 'UTF8')), 'hex');
      elsif new.status in ('player_signed', 'declined') then
        if auth.uid() is distinct from v_player_profile then raise exception 'Only the player can sign or decline' using errcode = '42501'; end if;
        if new.status = 'player_signed' then new.player_signed_at := now(); else new.declined_at := now(); end if;
      elsif new.status = 'active' then
        if not app.is_admin() or auth.uid() is not distinct from v_player_profile then
          raise exception 'A club admin countersigns' using errcode = '42501';
        end if;
        new.club_signed_at := now();
        new.club_signed_by := auth.uid();
        new.club_signed_name := coalesce(nullif(trim((select first_name || ' ' || last_name from profiles where id = auth.uid())), ''), 'Club representative');
      elsif new.status = 'cancelled' then
        new.cancelled_at := now();
      end if;
    end if;
    -- signature fields only change together with the matching status change above
    if new.status = old.status and (new.player_signed_at, new.player_signed_name, new.club_signed_at, new.club_signed_by, new.club_signed_name)
        is distinct from (old.player_signed_at, old.player_signed_name, old.club_signed_at, old.club_signed_by, old.club_signed_name) then
      raise exception 'Signatures cannot be edited' using errcode = 'check_violation';
    end if;
  end if;
  -- one live contract at a time for the same dates
  if new.status in ('sent', 'player_signed', 'active') and exists (
      select 1 from player_contracts c where c.player_id = new.player_id and c.id <> new.id
        and c.status in ('sent', 'player_signed', 'active') and daterange(c.starts_on, c.ends_on, '[]') && daterange(new.starts_on, new.ends_on, '[]')) then
    raise exception 'This player already has a contract for these dates' using errcode = 'unique_violation';
  end if;
  return new;
end $$;
create trigger guard before insert or update or delete on player_contracts for each row execute function app.guard_contract();

-- ===== Player actions (security definer: players have no update right on the table) =====
create function public.sign_contract(p_id uuid, p_name text) returns void language plpgsql security definer set search_path = public as $$
declare c player_contracts; v_expected text; norm text;
begin
  select * into c from player_contracts where id = p_id and player_id = app.my_player_id() and status = 'sent' for update;
  if not found or not app.is_active() then raise exception 'No contract to sign' using errcode = 'no_data_found'; end if;
  if c.ends_on < current_date then raise exception 'This contract has expired' using errcode = 'check_violation'; end if;
  if c.body_sha256 is distinct from encode(sha256(convert_to(c.body, 'UTF8')), 'hex') then raise exception 'Contract text changed' using errcode = 'check_violation'; end if;
  norm := lower(regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g'));
  select lower(regexp_replace(trim(first_name || ' ' || last_name), '\s+', ' ', 'g')) into v_expected from profiles where id = auth.uid();
  if norm = '' or norm is distinct from v_expected then raise exception 'Type your full name as it appears on your account' using errcode = 'check_violation'; end if;
  update player_contracts set status = 'player_signed', player_signed_name = regexp_replace(trim(p_name), '\s+', ' ', 'g') where id = p_id;
end $$;

create function public.decline_contract(p_id uuid, p_reason text) returns void language plpgsql security definer set search_path = public as $$
begin
  if char_length(coalesce(p_reason, '')) > 500 then raise exception 'Reason too long' using errcode = 'check_violation'; end if;
  update player_contracts set status = 'declined', decline_reason = nullif(trim(p_reason), '')
   where id = p_id and player_id = app.my_player_id() and status = 'sent' and app.is_active();
  if not found then raise exception 'No contract to decline' using errcode = 'no_data_found'; end if;
end $$;
revoke all on function public.sign_contract(uuid, text) from public, anon;
revoke all on function public.decline_contract(uuid, text) from public, anon;
grant execute on function public.sign_contract(uuid, text) to authenticated;
grant execute on function public.decline_contract(uuid, text) to authenticated;

-- ===== Default template =====
-- {{…}} is filled in when a draft is created; [[…]] must be completed by the admin before the contract can be sent.
insert into contract_templates (name, is_default, body) values ('Player contract', true, $body$## {{club}} – {{team}}
This player contract is made between {{club}} (the club) and {{player}} (the player) for {{years_text}}, from {{starts}} to {{ends}}.
With this agreement, the club and the player agree on their mutual rights and obligations.
## Season and objectives
[[Describe the team's league and season, e.g. the series the team plays in and the objective for the season.]]
## Obligations of the club
- To provide high-quality and sufficient training facilities.
- To provide high-quality coaching.
- To provide the team and players with the necessary match and training equipment: balls, match kits and training equipment (excluding football boots and shin guards).
- To cover the costs related to playing and training, excluding players' playing licences and club membership fees.
- To treat all players appropriately and equally.
## Fees
The club pays the following fees on behalf of the player:
- [[Fee paid by the club, e.g. playing licence, EUR amount]]
If the player transfers to another club during the contract period, the player or the player's new club reimburses the club for the fees above, unless otherwise agreed between the player and the club. The player may also reimburse these fees during the contract period, in which case they will not be charged again later.
Fees for later seasons of this contract (playing licence, team fee) are agreed separately before each season and amount to at most EUR [[maximum per year]] per year.
## Rights of the club
- To select and field players in the manner it considers best to achieve its objectives.
- To move players between the club's teams at the discretion of the head coach.
- To terminate this agreement if the player fails to fulfil their obligations.
## Obligations of the player
- To participate in training sessions and matches whenever possible.
- To report absences in the agreed manner (in the club app).
- To pay the club membership fee according to their membership plan.
- To obtain insurance, if the player deems it necessary.
- To participate at least once per season in a volunteer event organised by the team, or otherwise pay EUR [[amount]] per year to the team.
- To follow the club's Code of Conduct and behave appropriately at club and team events, and elsewhere when wearing club apparel.
- Upon transferring to another club or retiring, to pay any unpaid fees under this agreement and to return all match and training equipment received from the club.
## Confidentiality
The parties undertake to keep the contents of this agreement confidential.
## Term and signature
This agreement enters into force on {{starts}} and expires on {{ends}}.
This agreement is signed electronically in the Afro Foot Club app: first by the player, then by a club representative.$body$)
on conflict (name) do nothing;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.18.0','feature','Digital player contracts, event sign-in and out, how to pay',
  'Admins draft 1-, 2- or 3-year player contracts from a template; players sign in the app and a club admin countersigns (PDF for both). Players sign in or out of trainings and matches from their calendar until the start; coaches see the replies. The Membership tab shows how to pay each open invoice.','2026-11-15')
on conflict (version) do nothing;


-- ===== 20260101000031_match_day.sql =====
-- 0031 Match day for coaches. Release 0.19.0.
-- 1. Coaches read the contracts of the players in their own teams (sent, signed or ended; never drafts, never the template).
-- 2. Pre-game protocol on each match: meeting time and place, warm-up, strategy briefing (all before kick-off).
-- 3. Game plan: a lineup style (defensive, balanced, midfield domination, high press, counter-attack, wing play) with
--    team instructions, and a short plan for the players. The lineup itself (match_squad, formations) and the live
--    events (match_events with automatic score and statistics) already exist (migration 0012).

-- ===== 1. Contracts for coaches =====
create policy contract_coach_read on player_contracts for select to authenticated
  using (status <> 'draft' and app.coaches_player(player_id));

-- ===== 2 + 3. Protocol and game plan on matches =====
alter table matches
  add column meet_at timestamptz,
  add column meeting_point text check (char_length(meeting_point) <= 120),
  add column warmup_at timestamptz,
  add column briefing_at timestamptz,
  add column tactic_style text check (tactic_style in ('defensive', 'balanced', 'midfield', 'high_press', 'counter', 'wing_play')),
  add column defensive_line text check (defensive_line in ('low', 'mid', 'high')),
  add column pressing text check (pressing in ('low', 'medium', 'high')),
  add column width text check (width in ('narrow', 'balanced', 'wide')),
  add column tempo text check (tempo in ('slow', 'balanced', 'fast')),
  add column game_plan text check (char_length(game_plan) <= 2000),
  -- every protocol step happens on match day before kick-off (at most 6 hours before)
  add constraint matches_protocol_times check (
    (meet_at is null or (meet_at <= kickoff_at and meet_at >= kickoff_at - interval '6 hours')) and
    (warmup_at is null or (warmup_at <= kickoff_at and warmup_at >= kickoff_at - interval '6 hours')) and
    (briefing_at is null or (briefing_at <= kickoff_at and briefing_at >= kickoff_at - interval '6 hours')));

-- Players already read their team's matches (matches_read). The protocol is for them; nothing private is stored here.
comment on column matches.game_plan is 'Shown to the squad once the lineup is published.';

-- ===== Save a whole lineup in one step (runs as the coach: RLS and the squad rules of migration 0012 still apply) =====
-- p_starters: [{"slot": 1..11, "player": uuid}], p_subs: [uuid], p_captain: one of them or null.
create function public.save_lineup(p_match uuid, p_formation text, p_starters jsonb, p_subs jsonb, p_captain uuid)
returns void language plpgsql security invoker set search_path = public as $$
declare slots jsonb; n int;
begin
  if jsonb_typeof(p_starters) <> 'array' or jsonb_typeof(p_subs) <> 'array' then raise exception 'Bad lineup' using errcode = '22023'; end if;
  if jsonb_array_length(p_starters) > 11 or jsonb_array_length(p_subs) > 12 then raise exception 'Too many players' using errcode = '23514'; end if;
  select f.slots into slots from formations f where f.code = p_formation;
  if slots is null then raise exception 'Unknown formation' using errcode = '23503'; end if;
  update matches set formation = p_formation where id = p_match;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Not your match' using errcode = '42501'; end if;
  if (select count(distinct x) from (select e->>'player' x from jsonb_array_elements(p_starters) e union all select s #>> '{}' from jsonb_array_elements(p_subs) s) q)
     <> jsonb_array_length(p_starters) + jsonb_array_length(p_subs) then raise exception 'A player can only be picked once' using errcode = '23514'; end if;
  if (select count(distinct e->>'slot') from jsonb_array_elements(p_starters) e) <> jsonb_array_length(p_starters) then raise exception 'Two players in one position' using errcode = '23514'; end if;
  if p_captain is not null and not (p_captain::text in (select e->>'player' from jsonb_array_elements(p_starters) e union all select s #>> '{}' from jsonb_array_elements(p_subs) s)) then
    raise exception 'The captain must be in the squad' using errcode = '23514'; end if;
  update match_squad set status = 'not_selected', slot = null, captain = false where match_id = p_match;
  insert into match_squad (match_id, player_id, status, slot, position, shirt_number, captain)
  select p_match, (e->>'player')::uuid, 'starter', (e->>'slot')::int,
         (case (select r->>'role' from jsonb_array_elements(slots) r where (r->>'slot')::int = (e->>'slot')::int)
            when 'GK' then 'goalkeeper' when 'DF' then 'defender' when 'MF' then 'midfielder' else 'forward' end)::player_position,
         (select tp.jersey_number from team_players tp join matches m on m.team_season_id = tp.team_season_id where m.id = p_match and tp.player_id = (e->>'player')::uuid and tp.left_on is null),
         coalesce((e->>'player')::uuid = p_captain, false)
    from jsonb_array_elements(p_starters) e
  on conflict (match_id, player_id) do update set status = excluded.status, slot = excluded.slot, position = excluded.position, shirt_number = excluded.shirt_number, captain = excluded.captain;
  insert into match_squad (match_id, player_id, status, position, shirt_number, captain)
  select p_match, (s #>> '{}')::uuid, 'substitute', pl.position,
         (select tp.jersey_number from team_players tp join matches m on m.team_season_id = tp.team_season_id where m.id = p_match and tp.player_id = pl.id and tp.left_on is null),
         coalesce(pl.id = p_captain, false)
    from jsonb_array_elements(p_subs) s join players pl on pl.id = (s #>> '{}')::uuid
  on conflict (match_id, player_id) do update set status = excluded.status, slot = null, position = excluded.position, shirt_number = excluded.shirt_number, captain = excluded.captain;
end $$;
revoke all on function public.save_lineup(uuid, text, jsonb, jsonb, uuid) from public, anon;
grant execute on function public.save_lineup(uuid, text, jsonb, jsonb, uuid) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.19.0','feature','Match day for coaches',
  'Coaches add matches and friendlies, plan the pre-game protocol (meeting, warm-up, briefing, kick-off), choose a lineup style with team instructions, pick the lineup on a pitch using the players'' replies, and run the live scoreboard. Coaches can read their players'' contracts and the Code of Conduct.','2026-11-15')
on conflict (version) do nothing;


-- ===== 20260101000032_lineup_board.sql =====
-- 0032 Lineup board. Release 0.20.0.
-- 1. Formats 5 v 5 to 11 v 11: formations get a size (format) and 18 new shapes for 9, 8, 7 and 5 players.
-- 2. Player photos: players upload their own photo (storage bucket player-photos, own folder, migration 0009);
--    coaches can view the photos of their own players. photo_path must point into the player's own folder.
-- 3. Rotation plan: planned substitutions per match, private to the team's coaches (fair playing time).
-- 4. save_lineup saves the whole board in one step: formation, players, bench, captain, rotation plan, lineup style,
--    team instructions and the plan for the players. Fixes the style not reaching the lineup (it was saved separately
--    and then overwritten by the board's formation).

-- ===== 1. Formats =====
alter table formations drop constraint formations_slots_check;
alter table formations add column format smallint not null default 11;
alter table formations add constraint formations_format check (format in (5, 7, 8, 9, 11) and jsonb_typeof(slots) = 'array' and jsonb_array_length(slots) = format);
insert into formations (code, name, slots, sort_order, format) values
  ('3-3-2','3-3-2','[{"slot":1,"role":"GK","x":50,"y":92},{"slot":2,"role":"DF","x":25.0,"y":72.0},{"slot":3,"role":"DF","x":50.0,"y":72.0},{"slot":4,"role":"DF","x":75.0,"y":72.0},{"slot":5,"role":"MF","x":25.0,"y":44.0},{"slot":6,"role":"MF","x":50.0,"y":44.0},{"slot":7,"role":"MF","x":75.0,"y":44.0},{"slot":8,"role":"FW","x":33.3,"y":16.0},{"slot":9,"role":"FW","x":66.7,"y":16.0}]',200,9),
  ('3-2-3','3-2-3','[{"slot":1,"role":"GK","x":50,"y":92},{"slot":2,"role":"DF","x":25.0,"y":72.0},{"slot":3,"role":"DF","x":50.0,"y":72.0},{"slot":4,"role":"DF","x":75.0,"y":72.0},{"slot":5,"role":"MF","x":33.3,"y":44.0},{"slot":6,"role":"MF","x":66.7,"y":44.0},{"slot":7,"role":"FW","x":25.0,"y":16.0},{"slot":8,"role":"FW","x":50.0,"y":16.0},{"slot":9,"role":"FW","x":75.0,"y":16.0}]',201,9),
  ('2-4-2','2-4-2','[{"slot":1,"role":"GK","x":50,"y":92},{"slot":2,"role":"DF","x":33.3,"y":72.0},{"slot":3,"role":"DF","x":66.7,"y":72.0},{"slot":4,"role":"MF","x":20.0,"y":44.0},{"slot":5,"role":"MF","x":40.0,"y":44.0},{"slot":6,"role":"MF","x":60.0,"y":44.0},{"slot":7,"role":"MF","x":80.0,"y":44.0},{"slot":8,"role":"FW","x":33.3,"y":16.0},{"slot":9,"role":"FW","x":66.7,"y":16.0}]',202,9),
  ('3-4-1','3-4-1','[{"slot":1,"role":"GK","x":50,"y":92},{"slot":2,"role":"DF","x":25.0,"y":72.0},{"slot":3,"role":"DF","x":50.0,"y":72.0},{"slot":4,"role":"DF","x":75.0,"y":72.0},{"slot":5,"role":"MF","x":20.0,"y":44.0},{"slot":6,"role":"MF","x":40.0,"y":44.0},{"slot":7,"role":"MF","x":60.0,"y":44.0},{"slot":8,"role":"MF","x":80.0,"y":44.0},{"slot":9,"role":"FW","x":50.0,"y":16.0}]',203,9),
  ('4-3-1','4-3-1','[{"slot":1,"role":"GK","x":50,"y":92},{"slot":2,"role":"DF","x":20.0,"y":72.0},{"slot":3,"role":"DF","x":40.0,"y":72.0},{"slot":4,"role":"DF","x":60.0,"y":72.0},{"slot":5,"role":"DF","x":80.0,"y":72.0},{"slot":6,"role":"MF","x":25.0,"y":44.0},{"slot":7,"role":"MF","x":50.0,"y":44.0},{"slot":8,"role":"MF","x":75.0,"y":44.0},{"slot":9,"role":"FW","x":50.0,"y":16.0}]',204,9),
  ('3-3-1','3-3-1','[{"slot":1,"role":"GK","x":50,"y":92},{"slot":2,"role":"DF","x":25.0,"y":72.0},{"slot":3,"role":"DF","x":50.0,"y":72.0},{"slot":4,"role":"DF","x":75.0,"y":72.0},{"slot":5,"role":"MF","x":25.0,"y":44.0},{"slot":6,"role":"MF","x":50.0,"y":44.0},{"slot":7,"role":"MF","x":75.0,"y":44.0},{"slot":8,"role":"FW","x":50.0,"y":16.0}]',205,8),
  ('2-3-2','2-3-2','[{"slot":1,"role":"GK","x":50,"y":92},{"slot":2,"role":"DF","x":33.3,"y":72.0},{"slot":3,"role":"DF","x":66.7,"y":72.0},{"slot":4,"role":"MF","x":25.0,"y":44.0},{"slot":5,"role":"MF","x":50.0,"y":44.0},{"slot":6,"role":"MF","x":75.0,"y":44.0},{"slot":7,"role":"FW","x":33.3,"y":16.0},{"slot":8,"role":"FW","x":66.7,"y":16.0}]',206,8),
  ('3-2-2','3-2-2','[{"slot":1,"role":"GK","x":50,"y":92},{"slot":2,"role":"DF","x":25.0,"y":72.0},{"slot":3,"role":"DF","x":50.0,"y":72.0},{"slot":4,"role":"DF","x":75.0,"y":72.0},{"slot":5,"role":"MF","x":33.3,"y":44.0},{"slot":6,"role":"MF","x":66.7,"y":44.0},{"slot":7,"role":"FW","x":33.3,"y":16.0},{"slot":8,"role":"FW","x":66.7,"y":16.0}]',207,8),
  ('4-2-1','4-2-1','[{"slot":1,"role":"GK","x":50,"y":92},{"slot":2,"role":"DF","x":20.0,"y":72.0},{"slot":3,"role":"DF","x":40.0,"y":72.0},{"slot":4,"role":"DF","x":60.0,"y":72.0},{"slot":5,"role":"DF","x":80.0,"y":72.0},{"slot":6,"role":"MF","x":33.3,"y":44.0},{"slot":7,"role":"MF","x":66.7,"y":44.0},{"slot":8,"role":"FW","x":50.0,"y":16.0}]',208,8),
  ('2-4-1','2-4-1','[{"slot":1,"role":"GK","x":50,"y":92},{"slot":2,"role":"DF","x":33.3,"y":72.0},{"slot":3,"role":"DF","x":66.7,"y":72.0},{"slot":4,"role":"MF","x":20.0,"y":44.0},{"slot":5,"role":"MF","x":40.0,"y":44.0},{"slot":6,"role":"MF","x":60.0,"y":44.0},{"slot":7,"role":"MF","x":80.0,"y":44.0},{"slot":8,"role":"FW","x":50.0,"y":16.0}]',209,8),
  ('2-3-1','2-3-1','[{"slot":1,"role":"GK","x":50,"y":92},{"slot":2,"role":"DF","x":33.3,"y":72.0},{"slot":3,"role":"DF","x":66.7,"y":72.0},{"slot":4,"role":"MF","x":25.0,"y":44.0},{"slot":5,"role":"MF","x":50.0,"y":44.0},{"slot":6,"role":"MF","x":75.0,"y":44.0},{"slot":7,"role":"FW","x":50.0,"y":16.0}]',210,7),
  ('3-2-1','3-2-1','[{"slot":1,"role":"GK","x":50,"y":92},{"slot":2,"role":"DF","x":25.0,"y":72.0},{"slot":3,"role":"DF","x":50.0,"y":72.0},{"slot":4,"role":"DF","x":75.0,"y":72.0},{"slot":5,"role":"MF","x":33.3,"y":44.0},{"slot":6,"role":"MF","x":66.7,"y":44.0},{"slot":7,"role":"FW","x":50.0,"y":16.0}]',211,7),
  ('2-2-2','2-2-2','[{"slot":1,"role":"GK","x":50,"y":92},{"slot":2,"role":"DF","x":33.3,"y":72.0},{"slot":3,"role":"DF","x":66.7,"y":72.0},{"slot":4,"role":"MF","x":33.3,"y":44.0},{"slot":5,"role":"MF","x":66.7,"y":44.0},{"slot":6,"role":"FW","x":33.3,"y":16.0},{"slot":7,"role":"FW","x":66.7,"y":16.0}]',212,7),
  ('2-1-2-1','2-1-2-1','[{"slot":1,"role":"GK","x":50,"y":92},{"slot":2,"role":"DF","x":33.3,"y":72.0},{"slot":3,"role":"DF","x":66.7,"y":72.0},{"slot":4,"role":"MF","x":50.0,"y":53.3},{"slot":5,"role":"MF","x":33.3,"y":34.7},{"slot":6,"role":"MF","x":66.7,"y":34.7},{"slot":7,"role":"FW","x":50.0,"y":16.0}]',213,7),
  ('1-2-1','1-2-1','[{"slot":1,"role":"GK","x":50,"y":92},{"slot":2,"role":"DF","x":50.0,"y":72.0},{"slot":3,"role":"MF","x":33.3,"y":44.0},{"slot":4,"role":"MF","x":66.7,"y":44.0},{"slot":5,"role":"FW","x":50.0,"y":16.0}]',214,5),
  ('2-1-1','2-1-1','[{"slot":1,"role":"GK","x":50,"y":92},{"slot":2,"role":"DF","x":33.3,"y":72.0},{"slot":3,"role":"DF","x":66.7,"y":72.0},{"slot":4,"role":"MF","x":50.0,"y":44.0},{"slot":5,"role":"FW","x":50.0,"y":16.0}]',215,5),
  ('2-2','2-2','[{"slot":1,"role":"GK","x":50,"y":92},{"slot":2,"role":"DF","x":33.3,"y":72.0},{"slot":3,"role":"DF","x":66.7,"y":72.0},{"slot":4,"role":"FW","x":33.3,"y":16.0},{"slot":5,"role":"FW","x":66.7,"y":16.0}]',216,5),
  ('1-1-2','1-1-2','[{"slot":1,"role":"GK","x":50,"y":92},{"slot":2,"role":"DF","x":50.0,"y":72.0},{"slot":3,"role":"MF","x":50.0,"y":44.0},{"slot":4,"role":"FW","x":33.3,"y":16.0},{"slot":5,"role":"FW","x":66.7,"y":16.0}]',217,5)
on conflict (code) do nothing;

-- ===== 2. Player photos =====
alter table players add constraint players_photo_path check (photo_path is null or (profile_id is not null and photo_path ~ ('^' || profile_id::text || '/[a-z0-9._-]{1,60}$')));
do $$ begin
  if to_regclass('storage.objects') is not null then
    execute $p$create policy "player-photos coach read" on storage.objects for select to authenticated
      using (bucket_id = 'player-photos' and exists (select 1 from public.players p where p.profile_id::text = (storage.foldername(name))[1] and app.coaches_player(p.id)))$p$;
  end if;
end $$;

-- ===== 3. Rotation plan (coaches only; players never see planned changes) =====
create table match_rotation_plan (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references matches(id) on delete cascade,
  minute int not null check (minute between 1 and 120),
  player_off_id uuid not null references players(id) on delete cascade,
  player_on_id uuid not null references players(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (player_off_id <> player_on_id),
  unique (match_id, player_on_id)                      -- a substitute comes on once
);
create index on match_rotation_plan (match_id);
alter table match_rotation_plan enable row level security;
create policy rotation_coach on match_rotation_plan for all to authenticated
  using (app.is_admin() or exists (select 1 from matches m where m.id = match_id and app.coaches_ts(m.team_season_id)))
  with check (app.is_admin() or exists (select 1 from matches m where m.id = match_id and app.coaches_ts(m.team_season_id)));
revoke all on match_rotation_plan from anon;
create trigger audit after insert or update or delete on match_rotation_plan for each row execute function app.audit();

-- ===== 4. Save the whole board =====
drop function public.save_lineup(uuid, text, jsonb, jsonb, uuid);
-- p_starters: [{"slot", "player"}], p_subs: [uuid], p_rotation: [{"minute", "off", "on"}], p_plan: {"style","line","press","width","tempo","text"}
create function public.save_lineup(p_match uuid, p_formation text, p_starters jsonb, p_subs jsonb, p_captain uuid,
  p_rotation jsonb default '[]'::jsonb, p_plan jsonb default null)
returns void language plpgsql security invoker set search_path = public as $$
declare slots jsonb; n int; r jsonb;
begin
  if jsonb_typeof(p_starters) <> 'array' or jsonb_typeof(p_subs) <> 'array' or jsonb_typeof(p_rotation) <> 'array' then raise exception 'Bad lineup' using errcode = '22023'; end if;
  select f.slots into slots from formations f where f.code = p_formation;
  if slots is null then raise exception 'Unknown formation' using errcode = '23503'; end if;
  if jsonb_array_length(p_starters) > jsonb_array_length(slots) or jsonb_array_length(p_subs) > 12 then raise exception 'Too many players' using errcode = '23514'; end if;
  if exists (select 1 from jsonb_array_elements(p_starters) e where (e->>'slot')::int < 1 or (e->>'slot')::int > jsonb_array_length(slots)) then
    raise exception 'Position not in this formation' using errcode = '23514'; end if;
  update matches set formation = p_formation where id = p_match;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Not your match' using errcode = '42501'; end if;
  if p_plan is not null then
    update matches set tactic_style = nullif(p_plan->>'style', ''), defensive_line = nullif(p_plan->>'line', ''), pressing = nullif(p_plan->>'press', ''),
                       width = nullif(p_plan->>'width', ''), tempo = nullif(p_plan->>'tempo', ''), game_plan = nullif(btrim(p_plan->>'text'), '')
     where id = p_match;
  end if;
  if (select count(distinct x) from (select e->>'player' x from jsonb_array_elements(p_starters) e union all select s #>> '{}' from jsonb_array_elements(p_subs) s) q)
     <> jsonb_array_length(p_starters) + jsonb_array_length(p_subs) then raise exception 'A player can only be picked once' using errcode = '23514'; end if;
  if (select count(distinct e->>'slot') from jsonb_array_elements(p_starters) e) <> jsonb_array_length(p_starters) then raise exception 'Two players in one position' using errcode = '23514'; end if;
  if p_captain is not null and not (p_captain::text in (select e->>'player' from jsonb_array_elements(p_starters) e union all select s #>> '{}' from jsonb_array_elements(p_subs) s)) then
    raise exception 'The captain must be in the squad' using errcode = '23514'; end if;
  update match_squad set status = 'not_selected', slot = null, captain = false where match_id = p_match;
  insert into match_squad (match_id, player_id, status, slot, position, shirt_number, captain)
  select p_match, (e->>'player')::uuid, 'starter', (e->>'slot')::int,
         (case (select x->>'role' from jsonb_array_elements(slots) x where (x->>'slot')::int = (e->>'slot')::int)
            when 'GK' then 'goalkeeper' when 'DF' then 'defender' when 'MF' then 'midfielder' else 'forward' end)::player_position,
         (select tp.jersey_number from team_players tp join matches m on m.team_season_id = tp.team_season_id where m.id = p_match and tp.player_id = (e->>'player')::uuid and tp.left_on is null),
         coalesce((e->>'player')::uuid = p_captain, false)
    from jsonb_array_elements(p_starters) e
  on conflict (match_id, player_id) do update set status = excluded.status, slot = excluded.slot, position = excluded.position, shirt_number = excluded.shirt_number, captain = excluded.captain;
  insert into match_squad (match_id, player_id, status, position, shirt_number, captain)
  select p_match, (s #>> '{}')::uuid, 'substitute', pl.position,
         (select tp.jersey_number from team_players tp join matches m on m.team_season_id = tp.team_season_id where m.id = p_match and tp.player_id = pl.id and tp.left_on is null),
         coalesce(pl.id = p_captain, false)
    from jsonb_array_elements(p_subs) s join players pl on pl.id = (s #>> '{}')::uuid
  on conflict (match_id, player_id) do update set status = excluded.status, slot = null, position = excluded.position, shirt_number = excluded.shirt_number, captain = excluded.captain;
  -- rotation plan: on = a substitute, off = a starter or someone who came on earlier in the plan
  delete from match_rotation_plan where match_id = p_match;
  for r in select x from jsonb_array_elements(p_rotation) x order by (x->>'minute')::int loop
    if not ((r->>'on') in (select s #>> '{}' from jsonb_array_elements(p_subs) s)) then raise exception 'Only a substitute can come on' using errcode = '23514'; end if;
    if not ((r->>'off') in (select e->>'player' from jsonb_array_elements(p_starters) e)
            or exists (select 1 from match_rotation_plan p where p.match_id = p_match and p.player_on_id = (r->>'off')::uuid and p.minute < (r->>'minute')::int)) then
      raise exception 'The player going off is not on the pitch then' using errcode = '23514'; end if;
    if exists (select 1 from match_rotation_plan p where p.match_id = p_match and p.player_off_id = (r->>'off')::uuid) then
      raise exception 'A player goes off once' using errcode = '23514'; end if;
    insert into match_rotation_plan (match_id, minute, player_off_id, player_on_id) values (p_match, (r->>'minute')::int, (r->>'off')::uuid, (r->>'on')::uuid);
  end loop;
end $$;
revoke all on function public.save_lineup(uuid, text, jsonb, jsonb, uuid, jsonb, jsonb) from public, anon;
grant execute on function public.save_lineup(uuid, text, jsonb, jsonb, uuid, jsonb, jsonb) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.20.0','feature','Lineup board',
  'Lineup style drop-down with description beside the pitch; formats 5 v 5 to 11 v 11; drag and drop; player cards with photo, positions, contact, attendance and season minutes; rotation plan with planned minutes; availability summary; PNG, JPG, share and video export. Fixes the lineup style not applying to the formation.','2026-11-15')
on conflict (version) do nothing;


-- ===== 20260101000033_social_sign_in.sql =====
-- 0033 Sign in with Google or Facebook. Release 0.21.0.
-- New accounts still start as pending players (an admin approves them and sets the role); the fee block (0022) applies
-- to every sign-in method. Google and Facebook send the name as full_name / name (Google also given_name, family_name)
-- instead of first_name / last_name, so the profile takes the name from whichever is there.

create or replace function app.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  full_name text := btrim(regexp_replace(coalesce(nullif(m->>'full_name', ''), nullif(m->>'name', ''), ''), '\s+', ' ', 'g'));
  first text := coalesce(nullif(btrim(m->>'first_name'), ''), nullif(btrim(m->>'given_name'), ''),
                         nullif(split_part(full_name, ' ', 1), ''), '');
  last text := coalesce(nullif(btrim(m->>'last_name'), ''), nullif(btrim(m->>'family_name'), ''),
                        nullif(btrim(substr(full_name, length(split_part(full_name, ' ', 1)) + 1)), ''), '');
begin
  insert into profiles (id, email, first_name, last_name) values (new.id, new.email, left(first, 80), left(last, 80));
  return new;
end $$;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.21.0','feature','Sign in with Google or Facebook',
  'Members can sign in with their Google or Facebook account as well as with email and password. New accounts still wait for approval; an existing account with the same email is used.','2026-11-15')
on conflict (version) do nothing;


-- ===== 20260101000034_events_public_schedule.sql =====
-- 0034 Events for the whole calendar, meeting times for training, and one public schedule for the website.
--  * Training sessions get a meeting time and meeting point (like the match protocol) and a "show on the website" switch.
--  * New table club_events: team meetings, social events, tournaments, camps… for one team or the whole club.
--  * team_schedule (the members' calendar) now also lists club events, with meeting time and point.
--  * public_schedule: what the website shows — games and friendlies, training and events of public teams that are
--    marked public. No meeting points, notes about players or attendance: only what a visitor needs to come along.

-- ===== training: meeting time and point, website switch =====
alter table training_sessions
  add column meet_at timestamptz,
  add column meeting_point text check (char_length(meeting_point) <= 120),
  add column public boolean not null default true,
  add constraint training_meet_before_start check (meet_at is null or (meet_at <= starts_at and meet_at >= starts_at - interval '6 hours'));

-- ===== club events =====
create table club_events (
  id uuid primary key default gen_random_uuid(),
  team_season_id uuid references team_seasons(id) on delete cascade,      -- null: the whole club
  kind text not null default 'other' check (kind in ('meeting','social','tournament','camp','other')),
  title text not null check (char_length(btrim(title)) between 2 and 120),
  description text check (char_length(description) <= 2000),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  meet_at timestamptz,
  meeting_point text check (char_length(meeting_point) <= 120),
  location_id uuid references locations(id) on delete set null,
  public boolean not null default true,
  status text not null default 'scheduled' check (status in ('scheduled','cancelled')),
  created_by uuid references profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at and ends_at <= starts_at + interval '14 days'),
  check (meet_at is null or (meet_at <= starts_at and meet_at >= starts_at - interval '6 hours'))
);
create index on club_events (starts_at);
create index on club_events (team_season_id, starts_at);
alter table club_events enable row level security;
create trigger touch before update on club_events for each row execute function app.touch_updated_at();
create trigger audit after insert or update or delete on club_events for each row execute function app.audit();

-- Admins: everything. Coaches: events of the teams they coach (club-wide events are for admins).
-- Reading: club-wide events for every active member; team events for the team's players and coaches.
create policy club_events_admin on club_events for all to authenticated using (app.is_admin()) with check (app.is_admin());
create policy club_events_coach on club_events for all to authenticated
  using (team_season_id is not null and app.coaches_ts(team_season_id))
  with check (team_season_id is not null and app.coaches_ts(team_season_id));
create policy club_events_read on club_events for select to authenticated
  using ((team_season_id is null and app.is_active()) or (team_season_id is not null and (app.in_team_ts(team_season_id) or app.coaches_ts(team_season_id))));

-- ===== members' calendar =====
-- Recreated (the column type of event_type changes to text so it can say 'event'); RLS of the underlying tables applies.
drop view team_schedule;
create view team_schedule with (security_invoker = true) as
select s.id, 'practice'::text as event_type, s.team_season_id, s.title, null::text as division, s.starts_at, s.ends_at, s.location_id, s.status::text as status,
       s.meet_at, s.meeting_point, null::text as kind, null::text as description
from training_sessions s
union all
select m.id, m.event_type::text, m.team_season_id, m.opponent, m.division, m.kickoff_at, m.kickoff_at + interval '2 hours', m.location_id, m.status::text,
       m.meet_at, m.meeting_point, null, null
from matches m
union all
select e.id, 'event', e.team_season_id, e.title, null, e.starts_at, e.ends_at, e.location_id, e.status,
       e.meet_at, e.meeting_point, e.kind, e.description
from club_events e;
grant select on team_schedule to authenticated;

-- ===== website =====
-- Runs with the owner's rights (like the other public_* views) and lists only public teams' public items.
create view public_schedule as
select m.id, m.event_type::text as event_type, null::text as kind, t.name as team_name, m.opponent as title, m.home_away, m.division,
       m.kickoff_at as starts_at, m.kickoff_at + interval '2 hours' as ends_at, m.status::text as status, m.goals_for, m.goals_against,
       l.name as venue, l.address as venue_address, l.city, l.maps_url, null::text as description
from matches m join team_seasons ts on ts.id = m.team_season_id and ts.is_public join teams t on t.id = ts.team_id
left join locations l on l.id = m.location_id
where m.status in ('scheduled','played','cancelled','postponed')
union all
select s.id, 'practice', null, t.name, s.title, null, null, s.starts_at, s.ends_at, s.status::text, null, null,
       l.name, l.address, l.city, l.maps_url, null
from training_sessions s join team_seasons ts on ts.id = s.team_season_id and ts.is_public join teams t on t.id = ts.team_id
left join locations l on l.id = s.location_id
where s.public
union all
select e.id, 'event', e.kind, t.name, e.title, null, null, e.starts_at, e.ends_at, e.status, null, null,
       l.name, l.address, l.city, l.maps_url, e.description
from club_events e left join team_seasons ts on ts.id = e.team_season_id left join teams t on t.id = ts.team_id
left join locations l on l.id = e.location_id
where e.public and (e.team_season_id is null or ts.is_public);
grant select on public_schedule to anon, authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.22.0','feature','Events, meeting times and the calendar on the website',
  'Coaches and admins add training, games and other events (meetings, social events, tournaments, camps) with a meeting time and a place with a Google Maps link. Everything marked public appears on the website calendar automatically.','2026-11-16')
on conflict (version) do nothing;


-- ===== 20260101000035_phone_sign_up.sql =====
-- 0035 Sign-up in the member app, also with a phone number (SMS code). Release 0.23.0.
-- An account made with a phone number has no email address: profiles.email becomes optional, but every profile still
-- has an email or a phone. The profile takes the phone from Supabase Auth (stored there without "+"), with the country code.
-- New accounts are still pending players until an admin approves them; the fee block (0022) applies to every sign-in method.

alter table profiles alter column email drop not null;
alter table profiles add constraint profiles_email_or_phone check (email is not null or phone is not null);

create or replace function app.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  full_name text := btrim(regexp_replace(coalesce(nullif(m->>'full_name', ''), nullif(m->>'name', ''), ''), '\s+', ' ', 'g'));
  first text := coalesce(nullif(btrim(m->>'first_name'), ''), nullif(btrim(m->>'given_name'), ''),
                         nullif(split_part(full_name, ' ', 1), ''), '');
  last text := coalesce(nullif(btrim(m->>'last_name'), ''), nullif(btrim(m->>'family_name'), ''),
                        nullif(btrim(substr(full_name, length(split_part(full_name, ' ', 1)) + 1)), ''), '');
  digits text := nullif(regexp_replace(coalesce(new.phone, ''), '[^0-9]', '', 'g'), '');
begin
  insert into profiles (id, email, phone, first_name, last_name)
  values (new.id, nullif(new.email, ''), case when digits ~ '^[1-9][0-9]{6,14}$' then '+' || digits end, left(first, 80), left(last, 80));
  return new;
end $$;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.23.0','feature','Create an account in the app, also with a phone number',
  'New members can create an account on the sign-in page with their email address or their phone number (a code by text message). A short football check keeps robots out. New accounts wait for approval as before.','2026-11-16')
on conflict (version) do nothing;


-- ===== 20260101000036_invoice_after_consents.sql =====
-- 0036 A player's membership is invoiced only once the player has signed their contract and agreed to the Code of Conduct.
-- Release 0.24.0. A held membership keeps its next invoice date, so the first run after the player completes both steps
-- invoices it: nothing is skipped or lost. The club can switch the rule off in the billing details ("require_consents").
--  * Code of Conduct: consent to the current version by the player's own account (none needed while no version is published).
--  * Contract: a contract the player has signed (player_signed or active; a terminated one until its termination date) that
--    has not ended by that date.

create function app.invoice_hold(p_player uuid, p_on date) returns text[]
language sql stable security definer set search_path = public as $$
  select array_remove(array[
    case when exists (select 1 from conduct_versions v where v.is_current)
          and not exists (select 1 from players pl join conduct_consents c on c.profile_id = pl.profile_id
                          join conduct_versions v on v.id = c.version_id and v.is_current where pl.id = p_player)
         then 'conduct' end,
    case when not exists (select 1 from player_contracts k where k.player_id = p_player and k.status in ('player_signed', 'active', 'terminated')
                          and k.ends_on >= p_on and (k.status <> 'terminated' or k.terminated_on > p_on))
         then 'contract' end
  ], null)
$$;
revoke all on function app.invoice_hold(uuid, date) from public, anon, authenticated;

create or replace function app.generate_due_invoices(p_today date default (now() at time zone 'Europe/Helsinki')::date) returns int
language plpgsql security definer set search_path = public as $$
declare
  b jsonb; terms int; lead int; req boolean; m record; months int; per int; i int; v_pay uuid; n int := 0;
begin
  select value into b from site_settings where key = 'billing';
  if b is null or coalesce(b->>'iban', '') = '' then
    raise notice 'Billing details (IBAN) are missing: no invoices issued.';
    return 0;
  end if;
  terms := greatest(0, least(120, coalesce((b->>'payment_terms_days')::int, 14)));
  lead := greatest(0, least(60, coalesce((b->>'lead_days')::int, 14)));
  req := coalesce((b->>'require_consents')::boolean, true);
  for m in
    select ms.id, ms.player_id, ms.next_due_on, ms.ends_on, mp.amount_cents, mp.currency, mp.period
    from memberships ms join membership_plans mp on mp.id = ms.plan_id
    where ms.status = 'active' and ms.auto_renew and ms.next_due_on is not null and ms.next_due_on - lead <= p_today
      and mp.amount_cents > 0 and mp.period in ('month', 'quarter', 'year', 'season')
      and (ms.ends_on is null or ms.next_due_on <= ms.ends_on)
      and (not req or cardinality(app.invoice_hold(ms.player_id, ms.next_due_on)) = 0)   -- 0036: contract signed, Code of Conduct agreed
    order by ms.next_due_on
    for update of ms skip locked
  loop
    months := case m.period when 'month' then 1 when 'quarter' then 3 when 'year' then 12 end;  -- null for a season
    insert into payments (player_id, membership_id, amount_cents, currency, method, status, due_on, invoice_sent_at, notes)
    values (m.player_id, m.id, m.amount_cents, m.currency, 'invoice', 'pending', greatest(p_today + terms, m.next_due_on), now(), 'automatic invoice')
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
revoke all on function app.generate_due_invoices(date) from public, anon, authenticated;

-- Admins: the memberships that are due (or will be within the lead time) but wait for a signature or the Code of Conduct.
create function public.invoice_holds() returns table (membership_id uuid, player_id uuid, player_name text, next_due_on date, missing text[])
language plpgsql stable security definer set search_path = public as $$
declare b jsonb; lead int;
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  select value into b from site_settings where key = 'billing';
  if not coalesce((b->>'require_consents')::boolean, true) then return; end if;
  lead := greatest(0, least(60, coalesce((b->>'lead_days')::int, 14)));
  return query
    select ms.id, ms.player_id, pl.first_name || ' ' || pl.last_name, ms.next_due_on, app.invoice_hold(ms.player_id, ms.next_due_on)
    from memberships ms join membership_plans mp on mp.id = ms.plan_id join players pl on pl.id = ms.player_id
    where ms.status = 'active' and ms.auto_renew and ms.next_due_on is not null and ms.next_due_on - lead <= (now() at time zone 'Europe/Helsinki')::date
      and mp.amount_cents > 0 and mp.period in ('month', 'quarter', 'year', 'season') and (ms.ends_on is null or ms.next_due_on <= ms.ends_on)
      and cardinality(app.invoice_hold(ms.player_id, ms.next_due_on)) > 0
    order by ms.next_due_on, pl.last_name;
end $$;
revoke all on function public.invoice_holds() from public, anon;
grant execute on function public.invoice_holds() to authenticated;

-- Existing clubs: the rule is on unless switched off in Admin → Invoices → Billing details.
update site_settings set value = value || '{"require_consents": true}'::jsonb where key = 'billing' and not value ? 'require_consents';

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.24.0','feature','Invoices after the contract and Code of Conduct',
  'A player''s membership invoice is issued only once the player has signed their contract and agreed to the Code of Conduct. Admins see who is waiting. The club can switch this off in the billing details.','2026-11-16')
on conflict (version) do nothing;


-- ===== 20260101000037_automatic_contracts.sql =====
-- 0037 Automatic player contracts. Release 0.25.0.
--  * Each team gets a "Season and objectives" text per season (team_seasons.objectives), written once by an admin.
--  * Club-wide contract settings (site_settings 'contracts', admins only): what happens when a player joins a team
--    (create and send the contract / create a draft / nothing), the contract length, and the fee lines of the contract.
--  * The template's [[…]] blanks for those become {{…}} fields filled in automatically, so a contract can be sent
--    without manual editing. A field with no value yet is left as a [[…]] blank, and the contract then waits as a draft.

alter table team_seasons
  add column objectives text check (char_length(objectives) <= 2000);
comment on column team_seasons.objectives is 'Season and objectives of the team (league, series, goals); printed in the player contracts.';

insert into site_settings (key, value, is_public) values ('contracts', jsonb_build_object(
  'auto', 'send',          -- send | draft | off: when a player is added to a team without a contract for the season
  'years', 1,              -- contract length for automatic contracts (1–3)
  'club_fees', '',         -- "The club pays on behalf of the player: …"
  'max_fee_per_year', '',  -- EUR, later seasons
  'volunteer_amount', ''   -- EUR per year instead of a volunteer event
), false) on conflict (key) do nothing;

-- Template: the four blanks become fields (only the exact original blank texts are replaced, so an edited template keeps its own text).
update contract_templates set body =
  replace(replace(replace(replace(body,
    '[[Describe the team''s league and season, e.g. the series the team plays in and the objective for the season.]]', '{{season_objectives}}'),
    '[[Fee paid by the club, e.g. playing licence, EUR amount]]', '{{club_fees}}'),
    '[[maximum per year]]', '{{max_fee_per_year}}'),
    '[[amount]]', '{{volunteer_amount}}');

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.25.0','feature','Automatic player contracts',
  'When a player is approved into a team or added to one, the contract is created from the template with the team, season, objectives and fees filled in, and sent to the player to sign. Admins set the team''s season objectives on the team page and the fee lines once under Contracts.','2026-11-16')
on conflict (version) do nothing;


-- ===== 20260101000038_amateur_contract.sql =====
-- 0038 Amateur player agreement. Release 0.26.0.
-- Afro Foot Club is an amateur club: players are not paid; they contribute to the team's costs with the membership fee and
-- buy their own player licence. In line with the club's mission, the board may exceptionally reduce or waive a player's fee
-- for financial reasons, on a proposal from the coach or team manager.
--  * New default template "Player agreement (amateur)". The previous template is kept (not default) for reference.
--  * Contract settings: the membership fee line and the "included / not included" lists (one item per line) replace the
--    old fee fields of 0037. The licence and insurance prices are linked from the website's Membership page.

update contract_templates set is_default = false where is_default;
insert into contract_templates (name, is_default, body) values ('Player agreement (amateur)', true, $body$## {{club}} – {{team}}
This player agreement is made between {{club}} (the club) and {{player}} (the player) for {{years_text}}, from {{starts}} to {{ends}}.
{{club}} is an amateur football club. Players are not paid. Each player contributes to the team's costs with the membership fee, so that the team can train, play and develop together.
## Season and objectives
{{season_objectives}}
## Membership fee
The player pays the club's membership fee for the season: {{team_fee}}.
The membership fee includes:
{{included_list}}
The membership fee does not include:
{{not_included_list}}
The player buys their own player licence from the Football Association of Finland (Palloliitto) before their first official match, and arranges insurance if they wish. Current licence and insurance prices: {{prices_link}}
Fees for later seasons of this agreement are announced before each season.
## Fee exemption
In line with Afro Foot Club's mission, no player should have to stop playing for financial reasons. In exceptional cases, the club's board may reduce or waive a player's membership fee for a season, based on the player's financial situation. The board decides on a proposal from the player's coach or team manager. A player may ask their coach or team manager to make such a proposal. Exemptions are rare, decided case by case, and kept confidential.
## Obligations of the club
- To organise training sessions and matches with qualified coaching.
- To book the training grounds and register the team in its league.
- To give the player access to the Afro Foot Club app and a personal development plan.
- To provide match kits and training equipment (balls, cones, bibs); football boots and shin guards are the player's own.
- To treat all players appropriately and equally.
## Rights of the club
- To select and field players in the manner it considers best to achieve its objectives.
- To move players between the club's teams at the discretion of the head coach.
- To terminate this agreement if the player fails to fulfil their obligations.
## Obligations of the player
- To participate in training sessions and matches whenever possible.
- To report absences in the agreed manner (in the club app).
- To pay the membership fee on time, or agree a payment plan with the club.
- To hold a valid player licence before playing official matches.
- To arrange insurance, if the player deems it necessary.
- To participate at least once per season in a volunteer event organised by the team.
- To follow the club's Code of Conduct and behave appropriately at club and team events, and elsewhere when wearing club apparel.
- Upon transferring to another club or retiring, to pay any unpaid membership fees and to return all match and training equipment received from the club.
## Confidentiality
The parties undertake to keep the contents of this agreement confidential.
## Term and signature
This agreement enters into force on {{starts}} and expires on {{ends}}.
This agreement is signed electronically in the Afro Foot Club app: first by the player, then by a club representative.$body$)
on conflict (name) do update set is_default = true;

-- Settings: membership fee line and the included / not included lists (newline-separated); kept values are not overwritten.
update site_settings set value = jsonb_build_object(
  'team_fee', '',
  'included', E'League fee per player\nTraining and games\nTraining ground booking\nThe Afro Foot Club app\nPersonal development plan',
  'not_included', E'Player insurance\nPlayer licence'
) || value where key = 'contracts';

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.26.0','feature','Amateur player agreement',
  'The player contract now reflects the amateur club: players are not paid, they contribute with the membership fee and buy their own licence; what the fee includes and excludes is listed; the board may exceptionally waive a fee on a coach''s proposal.','2026-11-16')
on conflict (version) do nothing;


-- ===== 20260101000039_saved_places.sql =====
-- 0039 Saved places page. Release 0.27.0.
-- Coaches and admins manage the club's saved places (pitches, halls, gyms) on their own page: add a place, and edit its
-- name, type, address, map link and the directions players see. Before, a place could only be added inside an event form,
-- and a coach could only fix the places they had added themselves.
--  * Coaches may edit every saved place (the audit trail records who changed what). Admins keep full access (admin_all).
--  * Only admins hide or show a place (active). Nobody changes who added it (created_by), except the database itself when
--    that account is deleted (on delete set null).
--  * A place used by a training, a weekly schedule, a game or an event cannot be deleted: hide it instead, so no event
--    loses its place without anyone noticing.
--  * Length checks for the text fields, mirroring the form (lib/places.ts). Added as NOT VALID: they apply to every new
--    or changed row, and older rows that do not meet them are left as they are.

-- Safe to run more than once. Coaches and player-coaches (role::text: works before the player-coach role, 0045, exists).
drop policy if exists coach_update on locations;
create policy coach_update on locations for update to authenticated
  using (app.role()::text in ('coach', 'player_coach') and app.is_active()) with check (app.role()::text in ('coach', 'player_coach') and app.is_active());

create or replace function app.guard_locations() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    if new.created_by is distinct from old.created_by and new.created_by is not null then
      raise exception 'Who added a place cannot be changed.' using errcode = '42501';
    end if;
    if new.active is distinct from old.active and auth.uid() is not null and not app.is_admin() then
      raise exception 'Only club admins hide or show a place.' using errcode = '42501';
    end if;
    return new;
  end if;
  if exists (select 1 from training_sessions where location_id = old.id)
     or exists (select 1 from training_schedules where location_id = old.id)
     or exists (select 1 from matches where location_id = old.id)
     or exists (select 1 from club_events where location_id = old.id) then
    raise exception 'This place is used by a training, game or event. Hide it instead of deleting it.' using errcode = '23503';
  end if;
  return old;
end $$;
revoke all on function app.guard_locations() from public;

drop trigger if exists guard_locations on locations;
create trigger guard_locations before update or delete on locations for each row execute function app.guard_locations();

alter table locations drop constraint if exists locations_name_len, drop constraint if exists locations_address_len,
  drop constraint if exists locations_city_len, drop constraint if exists locations_notes_len;
alter table locations
  add constraint locations_name_len check (char_length(btrim(name)) between 2 and 120) not valid,
  add constraint locations_address_len check (address is null or char_length(address) <= 200) not valid,
  add constraint locations_city_len check (city is null or char_length(city) <= 80) not valid,
  add constraint locations_notes_len check (notes is null or char_length(notes) <= 500) not valid;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.27.0','feature','Saved places',
  'Coaches and admins have a Places page: add pitches, halls and gyms, and edit their address, map link and directions for players. Admins can hide a place, or delete one that no event uses.','2026-11-17')
on conflict (version) do nothing;


-- ===== 20260101000040_federation_sync.sql =====
-- 0040 League standings and results from the Palloliitto results service (Torneopal). Release 0.28.0.
-- The sync job (apps/web /api/federation-sync, run by Vercel Cron with the service role) fills the federation_* tables of
-- migration 0011; the website reads the two public views. The mappers are tested against real answers
-- (packages/federation/src/map.test.ts). Raw answers are not stored (payload stays empty): they name referees and players.
--  * competitions: one row per group (e.g. etejp26/M4/4), with its season, its kind (league, cup, friendly) and group name.
--    New competitions are public by default; an admin can still hide one (show_publicly = false), and the sync never
--    changes that choice afterwards.
--  * teams: is_club marks Afro Foot Club's own teams (from the settings), so the website can highlight them.
--  * views: the website's standings and results, with season, kind and the club flag; still column-limited.
--  * settings: the club's Palloliitto team (35118195, tulospalvelu.palloliitto.fi/team/35118195) and the sync switched on.

alter table federation_competitions
  add column season int check (season between 2000 and 2100),
  add column kind text not null default 'league' check (kind in ('league', 'cup', 'friendly')),
  add column group_name text check (char_length(group_name) <= 80),
  alter column show_publicly set default true;
alter table federation_teams add column is_club boolean not null default false;
alter table federation_matches
  add constraint federation_matches_status check (status is null or status in ('played', 'fixture', 'cancelled', 'forfeited')) not valid;
create index on federation_matches (home_external_id, kickoff_at);
create index on federation_matches (away_external_id, kickoff_at);

drop view public_standings;
drop view public_league_fixtures;

-- League tables of public competitions. is_club: this row is one of Afro Foot Club's teams.
create view public_standings as
select s.competition_external_id, c.name as competition, c.category, c.group_name, c.season, s.position, s.team_name,
       coalesce(ft.is_club, false) as is_club, s.played, s.won, s.drawn, s.lost, s.goals_for, s.goals_against, s.points, s.synced_at
from federation_standings s
join federation_competitions c on c.external_id = s.competition_external_id and c.show_publicly and c.kind = 'league'
left join federation_teams ft on ft.external_id = s.team_external_id;

-- Games of public competitions (league, cup, friendlies), with which side is the club.
create view public_league_fixtures as
select m.external_id, m.competition_external_id, c.name as competition, c.category, c.kind, c.season, m.kickoff_at,
       m.home_name, m.away_name, m.home_goals, m.away_goals, m.venue, m.status,
       coalesce(h.is_club, false) as home_is_club, coalesce(a.is_club, false) as away_is_club, m.synced_at
from federation_matches m
join federation_competitions c on c.external_id = m.competition_external_id and c.show_publicly
left join federation_teams h on h.external_id = m.home_external_id
left join federation_teams a on a.external_id = m.away_external_id;

grant select on public_standings, public_league_fixtures to anon, authenticated;

-- The club's team on the results service; kept if an admin already configured teams.
update site_settings set value = value || jsonb_build_object('enabled', true, 'team_ids', jsonb_build_array('35118195'))
where key = 'federation' and coalesce(jsonb_array_length(value -> 'team_ids'), 0) = 0;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.28.0','feature','League table and results from Palloliitto',
  'The website shows the league table and the club''s results straight from the Palloliitto results service, updated automatically; last season''s final table stays until the new season starts.','2026-11-17')
on conflict (version) do nothing;


-- ===== 20260101000041_squad_consent_stats.sql =====
-- 0041 Squad on the website: the player's own consent, with goals and games from Palloliitto. Release 0.29.0.
--  * Players switch "Show me on the club website" on or off in the member app (players.show_publicly, which the
--    restrict_columns trigger of 0007 already lets them change). Only they appear in public_players.
--  * The Palloliitto sync stores the club's registered players (id, name, shirt number, position: no birth year,
--    nationality or licence) and their league statistics, admin- and coach-readable only (0011 policies).
--  * An admin links each Palloliitto player to the app player (federation_players.player_id); never automatic.
--    One Palloliitto player per app player.
--  * public_players gains goals and games of the latest public league season, for linked players only.
alter table federation_players add column position text check (char_length(position) <= 40);
create unique index federation_players_one_link on federation_players (player_id) where player_id is not null;
create index on federation_player_stats (player_external_id);

-- Same columns as before (0009), then the statistics: only players who chose to be shown, as before.
create or replace view public_players as
select p.id, (p.first_name || ' ' || p.last_name) as display_name, p.position, p.nationality, p.photo_path, tp.jersey_number, t.name as team_name,
       st.goals, st.appearances, st.season as stats_season
from players p
join team_players tp on tp.player_id = p.id and tp.left_on is null
join team_seasons ts on ts.id = tp.team_season_id and ts.is_public
join seasons s on s.id = ts.season_id and s.is_current
join teams t on t.id = ts.team_id
left join lateral (
  select fs.goals, fs.appearances, c.season
  from federation_players fp
  join federation_player_stats fs on fs.player_external_id = fp.external_id
  join federation_competitions c on c.external_id = fs.competition_external_id and c.kind = 'league' and c.show_publicly
  where fp.player_id = p.id
  order by c.season desc nulls last, fs.appearances desc
  limit 1
) st on true
where p.show_publicly and p.status = 'active';
grant select on public_players to anon, authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.29.0','feature','Squad on the website',
  'Players choose in My profile whether they appear on the club website. Those who do are listed with their shirt number, position and, once an admin links them to Palloliitto, their league goals and games.','2026-11-17')
on conflict (version) do nothing;


-- ===== 20260101000042_squad_from_palloliitto.sql =====
-- 0042 Squad on the website from Palloliitto's public player list. Release 0.30.0.
-- The club decided to show its players as registered with Palloliitto (public there), without asking each player first.
-- Legal basis: the club's legitimate interest in presenting its team (stated in the privacy policy). Safeguards:
--  * Only name, shirt number, position, and league goals and games: never birth year, nationality or licence.
--  * Only the current roster (players removed or inactive at Palloliitto drop off at the next sync).
--  * Opt-out: a player removes themselves in the member app (players.website_hidden, linked players), and an admin can
--    hide anyone (federation_players.hidden), e.g. on request by email. The sync never overwrites either choice.
alter table federation_players
  add column on_roster boolean not null default true,
  add column hidden boolean not null default false;
-- positions as the website filters them (the first sync of 0041 stored the service's own words)
update federation_players set position = case
  when lower(position) ~ 'goal|maalivahti|^mv$' then 'goalkeeper' when lower(position) ~ 'defen|puolustaja' then 'defender'
  when lower(position) ~ 'midfield|keskikent' then 'midfielder' when lower(position) ~ 'forward|hy.kk' then 'forward' else null end
where position is not null;
alter table federation_players add constraint federation_players_position check (position is null or position in ('goalkeeper', 'defender', 'midfielder', 'forward'));

alter table players add column website_hidden boolean not null default false;
comment on column players.website_hidden is 'The player removed themselves from the squad on the club website (opt-out, migration 0042).';
-- players may change this themselves (same list as 0007, plus website_hidden)
drop trigger restrict_cols on players;
create trigger restrict_cols before update on players for each row
  execute function app.restrict_columns('preferred_foot','height_cm','weight_kg','bio','photo_path','show_publicly','website_hidden','updated_at');

-- The website's squad: the club's current Palloliitto roster, minus anyone hidden; latest public league season's statistics.
create view public_squad as
select fp.external_id as id, fp.display_name, fp.shirt_number, fp.position, st.goals, st.appearances, st.season as stats_season
from federation_players fp
join federation_teams ft on ft.external_id = fp.team_external_id and ft.is_club
left join players p on p.id = fp.player_id
left join lateral (
  select fs.goals, fs.appearances, c.season
  from federation_player_stats fs
  join federation_competitions c on c.external_id = fs.competition_external_id and c.kind = 'league' and c.show_publicly
  where fs.player_external_id = fp.external_id
  order by c.season desc nulls last, fs.appearances desc
  limit 1
) st on true
where fp.on_roster and not fp.hidden and not coalesce(p.website_hidden, false);
grant select on public_squad to anon, authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.30.0','feature','Squad from Palloliitto',
  'The website''s squad shows the club''s players as registered with Palloliitto: name, shirt number, position, league goals and games. Players can remove themselves in My profile; admins can hide a player.','2026-11-17')
on conflict (version) do nothing;


-- ===== 20260101000043_top_scorers.sql =====
-- 0043 All-time top scorers on the team page. Release 0.31.0.
-- The sync now also reads the club's goals from every official group it has played on the Palloliitto results service
-- (earlier seasons and cups; never friendlies). Former players are stored off the roster with their name only.
-- The website shows the top three of the club's league and cup goals, with the same safeguards as the squad (0042):
-- a player hidden by the club or who removed themselves in the app is never listed.
-- Fix: games played come from "matches" in the service's answer ("matches_played" is empty); the next sync corrects them.

create view public_top_scorers as
with totals as (
  select fp.display_name, fp.on_roster,
         sum(fs.goals)::int as goals, sum(fs.appearances)::int as appearances,
         min(c.season) as first_season, max(c.season) as last_season
  from federation_players fp
  join federation_teams ft on ft.external_id = fp.team_external_id and ft.is_club
  left join players p on p.id = fp.player_id
  join federation_player_stats fs on fs.player_external_id = fp.external_id
  join federation_competitions c on c.external_id = fs.competition_external_id and c.kind in ('league', 'cup') and c.show_publicly
  where not fp.hidden and not coalesce(p.website_hidden, false)
  group by fp.external_id, fp.display_name, fp.on_roster
)
select (row_number() over (order by goals desc, appearances, display_name))::int as rank,
       display_name, goals, appearances, on_roster as current_player, first_season, last_season,
       (select min(c.season) from federation_competitions c
         join federation_player_stats fs on fs.competition_external_id = c.external_id
         where c.kind in ('league', 'cup') and c.show_publicly) as since_season
from totals
where goals > 0
order by rank
limit 3;
grant select on public_top_scorers to anon, authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.31.0','feature','All-time top scorers',
  'The team page shows the club''s three all-time top scorers in league and cup games, from the Palloliitto results service. Games played per player are now counted correctly.','2026-11-17')
on conflict (version) do nothing;


-- ===== 20260101000044_signin_help.sql =====
-- 0044 Sign-in help for admins. Release 0.32.0.
-- Admin → Sign-in help shows why a member cannot sign in and what fixes it. The app never sees or sets passwords and
-- admins cannot sign in as a member: the member always sets their own password from an email link.
--  * signin_status(profile): account facts from Supabase Auth that admins cannot read directly (email confirmed, last
--    sign-in, sign-in methods, ban), the profile's status, and the fee block of migration 0022. Admins only.
--  * log_signin_help(profile, action): every link an admin sends is written to the audit log.

create function public.signin_status(p_profile uuid) returns table (
  email text, has_account boolean, email_confirmed boolean, last_sign_in_at timestamptz, providers text[], banned_until timestamptz,
  role text, status text, player_id uuid, fee_blocked boolean, owed_cents bigint, oldest_due date, exempt_until date
) language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return query
  select coalesce(u.email, pr.email)::text, u.id is not null, u.email_confirmed_at is not null, u.last_sign_in_at,
         coalesce((select array_agg(distinct i.provider order by i.provider) from auth.identities i where i.user_id = pr.id), '{}')::text[],
         case when u.banned_until > now() then u.banned_until end,
         pr.role::text, pr.status::text, pl.id,
         coalesce(app.player_blocked(pr.id), false),
         (select sum(p.amount_cents) from payments p where p.player_id = pl.id and p.status in ('pending', 'failed'))::bigint,
         (select min(p.due_on) from payments p where p.player_id = pl.id and p.status in ('pending', 'failed')),
         pl.fee_exempt_until
  from profiles pr
  left join auth.users u on u.id = pr.id
  left join players pl on pl.profile_id = pr.id
  where pr.id = p_profile;
end $$;
revoke all on function public.signin_status(uuid) from public, anon;
grant execute on function public.signin_status(uuid) to authenticated;

create function public.log_signin_help(p_profile uuid, p_action text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_action not in ('password_link', 'confirmation_link', 'fee_exemption') then raise exception 'unknown action' using errcode = '22023'; end if;
  if not exists (select 1 from profiles where id = p_profile) then raise exception 'unknown member' using errcode = '22023'; end if;
  insert into audit_log (actor_id, action, table_name, record_id, new_data)
  values (auth.uid(), 'SIGNIN_HELP', 'profiles', p_profile, jsonb_build_object('action', p_action));
end $$;
revoke all on function public.log_signin_help(uuid, text) from public, anon;
grant execute on function public.log_signin_help(uuid, text) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.32.0','feature','Sign-in help for admins',
  'Admin → Sign-in help shows why a member cannot sign in (email not confirmed, waiting for approval, overdue fees, Google or Facebook only) and sends the right email link. Passwords are always set by the member.','2026-11-17')
on conflict (version) do nothing;


-- ===== 20260101000045_player_coach.sql =====
-- 0045 Player-coach: one account that coaches a team and also plays (release 0.33.0).
-- A new role, player_coach, gets everything a coach gets (coach area, team rosters, attendance, lineups, evaluations)
-- and everything a player gets (player area, calendar replies, fees, contracts, the squad). Rules:
--  * As a coach they never act on their OWN player record: app.coaches_player() is false for it, so they cannot
--    evaluate themselves, set their own goals or read their own private data as "their coach".
--  * Their own player record follows the player rules: only the player columns (app.restrict_columns), and their own
--    event replies close when the event starts (app.guard_event_reply).
--  * They pay membership fees like any player, so the overdue-fee sign-in block applies to them too.
-- The enum value is compared as text below, so this file also runs in one transaction (Supabase SQL Editor): a new enum
-- value cannot be used as a literal before it is committed.

alter type user_role add value if not exists 'player_coach';

-- ---------- role helpers ----------
create or replace function app.is_coach() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce(app.role()::text in ('coach', 'player_coach'), false) $$;
create or replace function app.is_playing() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce(app.role()::text in ('player', 'player_coach'), false) $$;
grant execute on function app.is_coach(), app.is_playing() to anon, authenticated;

create or replace function app.coaches_ts(ts uuid) returns boolean language sql stable security definer set search_path = public as
$$ select app.is_coach() and exists (
     select 1 from team_staff t join staff_members s on s.id = t.staff_id
     where s.profile_id = auth.uid() and t.team_season_id = ts) $$;
-- never their own player record: a player-coach is not their own coach
create or replace function app.coaches_player(pid uuid) returns boolean language sql stable security definer set search_path = public as
$$ select app.is_coach() and pid is distinct from app.my_player_id() and exists (
     select 1 from team_players tp join team_staff t on t.team_season_id = tp.team_season_id
     join staff_members s on s.id = t.staff_id
     where tp.player_id = pid and s.profile_id = auth.uid()) $$;
create or replace function app.in_team_ts(ts uuid) returns boolean language sql stable security definer set search_path = public as
$$ select app.is_playing() and exists (
     select 1 from team_players tp where tp.team_season_id = ts and tp.player_id = app.my_player_id()) $$;

-- Coaches may change any column of the rows the policies let them update, except a player-coach on their own player
-- record: there only the player columns (so nobody grants themselves e.g. a fee exemption).
create or replace function app.restrict_columns() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or app.is_admin() then return new; end if;
  if app.is_coach() and not (tg_table_name = 'players' and to_jsonb(new) ->> 'profile_id' = auth.uid()::text) then return new; end if;
  if (to_jsonb(new) - tg_argv) is distinct from (to_jsonb(old) - tg_argv) then
    raise exception 'You may not change these fields' using errcode = '42501';
  end if;
  return new;
end $$;

-- Coaches and admins may correct anyone's reply at any time; one's own reply always follows the player rules.
create or replace function app.guard_event_reply() returns trigger language plpgsql security definer set search_path = public as $$
declare v_start timestamptz; v_status text; v_self boolean;
begin
  if new.availability is not distinct from old.availability and new.note is not distinct from old.note then
    new.responded_at := old.responded_at; -- the answer time follows the answer and cannot be set on its own
    return new;
  end if;
  new.responded_at := case when new.availability = 'pending' then null else now() end;
  v_self := exists (select 1 from players p where p.id = new.player_id and p.profile_id = auth.uid());
  if not v_self or app.is_admin() then return new; end if;
  if tg_table_name = 'session_attendance' then
    select s.starts_at, s.status::text into v_start, v_status from training_sessions s where s.id = new.session_id;
  else
    select m.kickoff_at, m.status::text into v_start, v_status from matches m where m.id = new.match_id;
  end if;
  if v_status is distinct from 'scheduled' or v_start <= now() then
    raise exception 'Replies are closed for this event' using errcode = 'check_violation';
  end if;
  return new;
end $$;

-- A player-coach pays fees like a player: the overdue-fee block (0022) applies to both roles.
create or replace function app.player_blocked(p_user uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select fp.enabled
       and p.role::text in ('player', 'player_coach') and p.status = 'active'
       and not coalesce(pl.fee_exempt_until >= current_date, false)
       and exists (select 1 from payments pay
                    where pay.player_id = pl.id and pay.status in ('pending','failed')
                      and pay.due_on is not null and pay.due_on + fp.grace_days < current_date)
    from fee_policy fp cross join profiles p left join players pl on pl.profile_id = p.id
    where p.id = p_user
  ), false)
$$;
revoke all on function app.player_blocked(uuid) from public, anon, authenticated;

-- Announcements: player-coaches are in both the "players" and the "coaches" audience.
create or replace function public.publish_announcement(p_id uuid) returns int language plpgsql security definer set search_path = public as $$
declare a announcements; n int;
begin
  select * into a from announcements where id = p_id;
  if not found then raise exception 'Announcement not found' using errcode = 'P0002'; end if;
  if not (app.is_admin() or (app.is_coach() and a.audience = 'team' and app.coaches_ts(a.team_season_id))) then
    raise exception 'Not allowed to publish this announcement' using errcode = '42501'; end if;
  if a.published_at is not null then raise exception 'Already published' using errcode = '23505'; end if;
  update announcements set published_at = now() where id = p_id;
  insert into notifications (user_id, kind, title, body, link)
  select p.id, 'announcement', a.title, left(a.body, 200), '/announcements' from profiles p
  where p.status = 'active' and (
    a.audience = 'everyone'
    or (a.audience = 'players' and p.role::text in ('player', 'player_coach'))
    or (a.audience = 'coaches' and p.role::text in ('coach', 'player_coach'))
    or (a.audience = 'team' and (
         exists (select 1 from players pl join team_players tp on tp.player_id = pl.id where pl.profile_id = p.id and tp.team_season_id = a.team_season_id and tp.left_on is null)
      or exists (select 1 from staff_members sm join team_staff ts on ts.staff_id = sm.id where sm.profile_id = p.id and ts.team_season_id = a.team_season_id))));
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.publish_announcement(uuid) from anon;

-- ---------- policies that named the coach or player role ----------
drop policy staff_read_coaches on staff_members;
create policy staff_read_coaches on staff_members for select to authenticated using (app.is_coach());

drop policy eval_coach_modify on evaluations;
create policy eval_coach_modify on evaluations for update to authenticated using (evaluator_id = auth.uid() and app.is_coach()) with check (evaluator_id = auth.uid() and app.coaches_player(player_id));
drop policy eval_coach_delete on evaluations;
create policy eval_coach_delete on evaluations for delete to authenticated using (evaluator_id = auth.uid() and app.is_coach());
drop policy escores_write on evaluation_scores;
create policy escores_write on evaluation_scores for all to authenticated
  using (exists (select 1 from evaluations e where e.id = evaluation_id and e.evaluator_id = auth.uid() and app.is_coach()))
  with check (exists (select 1 from evaluations e where e.id = evaluation_id and e.evaluator_id = auth.uid() and app.is_coach()));

drop policy announcements_read on announcements;
create policy announcements_read on announcements for select to authenticated using (
  app.is_active() and published_at is not null and published_at <= now() and (expires_at is null or expires_at > now()) and (
    audience = 'everyone' or (audience = 'players' and app.is_playing()) or (audience = 'coaches' and app.is_coach())
    or (audience = 'team' and (app.coaches_ts(team_season_id) or app.in_team_ts(team_season_id)))));
drop policy announcements_coach_draft on announcements;
create policy announcements_coach_draft on announcements for all to authenticated
  using (app.is_coach() and created_by = auth.uid() and published_at is null)
  with check (app.is_coach() and created_by = auth.uid() and audience = 'team' and app.coaches_ts(team_season_id) and published_at is null);

drop policy coach_read on federation_players;
create policy coach_read on federation_players for select to authenticated using (app.is_coach());
drop policy coach_read on federation_player_stats;
create policy coach_read on federation_player_stats for select to authenticated using (app.is_coach());

-- Any other policy that still names the role (e.g. the locations policies, whichever version of 0015 / 0039 is
-- installed) is rewritten in place, keeping the rest of its rule as it is.
do $$
declare r record; q text; c text;
begin
  for r in select schemaname, tablename, policyname, qual, with_check from pg_policies
           where coalesce(qual, '') ~ '''(coach|player)''::user_role' or coalesce(with_check, '') ~ '''(coach|player)''::user_role' loop
    q := regexp_replace(regexp_replace(r.qual, 'app\.role\(\) = ''coach''::user_role', 'app.is_coach()', 'g'), 'app\.role\(\) = ''player''::user_role', 'app.is_playing()', 'g');
    c := regexp_replace(regexp_replace(r.with_check, 'app\.role\(\) = ''coach''::user_role', 'app.is_coach()', 'g'), 'app\.role\(\) = ''player''::user_role', 'app.is_playing()', 'g');
    execute format('alter policy %I on %I.%I', r.policyname, r.schemaname, r.tablename)
      || case when q is not null then format(' using (%s)', q) else '' end
      || case when c is not null then format(' with check (%s)', c) else '' end;
  end loop;
end $$;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.33.0','feature','Player-coach role',
  'A coach who also plays: one account with the coach area and the player area. They never act as coach on their own player record, and pay fees like any player.','2026-11-17')
on conflict (version) do nothing;


-- ===== 20260101000046_requests_inbox.sql =====
-- 0046 Requests inbox (Admin → Requests). Release 0.34.0.
-- Admins now handle website messages in the app, so changes to them are audited like the other requests (tryouts,
-- enrolments, invoice requests). "redact": the log keeps which columns changed, never the message or the sender's details.
drop trigger if exists audit on contact_messages;
create trigger audit after insert or update or delete on contact_messages for each row execute function app.audit('redact');

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.34.0','feature','Requests inbox',
  'Admin → Requests lists tryout requests, team enrolments, invoice requests and messages from the website, with a count in the menu, a status and an internal note for each.','2026-11-18')
on conflict (version) do nothing;


-- ===== 20260101000047_match_details.sql =====
-- 0047 Game details from the Palloliitto results service (release 0.35.0).
-- The sync now also reads each played club game in detail (getMatch): half-time score, attendance, and the goals and
-- cards with minute, team and player. The website opens a page per game from the home page's results.
-- Kept: only those facts. Not kept: referees and officials, line-ups, birth years, the raw answer.
-- A club player who removed themselves from the website or was hidden by an admin (migration 0042) appears without a
-- name on the public page; other teams' scorers are shown as the results service publishes them.

alter table federation_matches
  add column ht_home int check (ht_home between 0 and 99),
  add column ht_away int check (ht_away between 0 and 99),
  add column attendance int check (attendance between 0 and 200000),
  add column details_synced_at timestamptz;

create table federation_match_events (
  id uuid primary key default gen_random_uuid(),
  match_external_id text not null references federation_matches(external_id) on delete cascade,
  seq int not null check (seq between 1 and 500),
  kind text not null check (kind in ('goal', 'yellow', 'red')),
  minute int check (minute between 0 and 200),
  team_external_id text not null check (char_length(team_external_id) <= 20),
  player_external_id text check (char_length(player_external_id) <= 20),
  player_name text check (char_length(player_name) <= 120),
  score_home int check (score_home between 0 and 99),
  score_away int check (score_away between 0 and 99),
  synced_at timestamptz not null default now(),
  unique (match_external_id, seq)
);
alter table federation_match_events enable row level security;
create policy admin_all on federation_match_events for all to authenticated using (app.is_admin()) with check (app.is_admin());
create policy coach_read on federation_match_events for select to authenticated using (app.is_coach());
revoke all on federation_match_events from anon;

-- The website's games: the 0040 view plus half-time score, attendance, crests and whether details exist.
create or replace view public_league_fixtures as
select m.external_id, m.competition_external_id, c.name as competition, c.category, c.kind, c.season, m.kickoff_at,
       m.home_name, m.away_name, m.home_goals, m.away_goals, m.venue, m.status,
       coalesce(h.is_club, false) as home_is_club, coalesce(a.is_club, false) as away_is_club, m.synced_at,
       m.ht_home, m.ht_away, m.attendance, h.logo_url as home_logo, a.logo_url as away_logo, m.details_synced_at is not null as has_details
from federation_matches m
join federation_competitions c on c.external_id = m.competition_external_id and c.show_publicly
left join federation_teams h on h.external_id = m.home_external_id
left join federation_teams a on a.external_id = m.away_external_id;
grant select on public_league_fixtures to anon, authenticated;

-- Goals and cards of public games. side: home or away; a club player who opted out or was hidden has no name.
create view public_league_match_events as
select e.match_external_id, e.seq, e.kind, e.minute,
       case when e.team_external_id = m.home_external_id then 'home' else 'away' end as side,
       coalesce(t.is_club, false) as is_club,
       case when t.is_club and (coalesce(fp.hidden, false) or coalesce(p.website_hidden, false)) then null else e.player_name end as player_name,
       e.score_home, e.score_away
from federation_match_events e
join federation_matches m on m.external_id = e.match_external_id
join federation_competitions c on c.external_id = m.competition_external_id and c.show_publicly
left join federation_teams t on t.external_id = e.team_external_id
left join federation_players fp on fp.external_id = e.player_external_id
left join players p on p.id = fp.player_id;
grant select on public_league_match_events to anon, authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.35.0','feature','Game details',
  'Each result on the website opens a page with the half-time score, the goals and cards with minutes and players, the venue and attendance, from the Palloliitto results service.','2026-11-18')
on conflict (version) do nothing;


-- ===== 20260101000048_email_notifications.sql =====
-- 0048 Emails from the club: reply deadlines and reminders, the approval email, request alerts (release 0.36.0).
-- Everything is sent from the database, so no app or website needs an all-access key:
--  * email_outbox: every email to send. Triggers and a daily job add to it; a job every 2 minutes sends it through
--    Resend (pg_net) with the key kept in Supabase Vault (secret "resend_api_key"), then records Resend's answer.
--    Without the key nothing is sent: emails wait (at most 2 days) until the key is added.
--  * Reply deadline (reply_by) on trainings and games, set automatically: trainings the day before at 20:00, games two
--    days before at 20:00 (Helsinki time); coaches can change it. A player's own reply closes at the deadline.
--  * Reminders to players who have not replied: 3 days before the deadline and on the deadline day (morning), once
--    each; never to players without an email address, who switched reminders off, or who are blocked by overdue fees.
--  * The approval email when an account becomes active, in the member's language.
--  * An alert to the club (info@afrofoot.club) for each new website request (tryout, enrolment, invoice, message).
-- Settings (sender, reply-to, alert address, links): site_settings key "email" (not public), editable by admins.

-- ---------- extensions (present on Supabase; skipped where they are not, e.g. a plain Postgres for tests) ----------
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then create extension if not exists pg_net; end if;
exception when others then raise notice 'pg_net not enabled (%): emails stay queued.', sqlerrm;
end $$;

-- ---------- reply deadline ----------
alter table training_sessions add column reply_by timestamptz;
alter table matches add column reply_by timestamptz;
alter table training_sessions add constraint training_reply_by_before_start check (reply_by is null or reply_by <= starts_at) not valid;
alter table matches add constraint match_reply_by_before_kickoff check (reply_by is null or reply_by <= kickoff_at) not valid;

-- The default deadline: N days before the event's day, at 20:00 Helsinki time (never after the start).
create or replace function app.default_reply_by(p_start timestamptz, p_days int) returns timestamptz language sql immutable as $$
  select least(p_start, ((((p_start at time zone 'Europe/Helsinki')::date - p_days)::timestamp + time '20:00') at time zone 'Europe/Helsinki'))
$$;
-- Each table in its own branch: a PL/pgSQL expression may only name columns the row has.
create or replace function app.set_reply_by() returns trigger language plpgsql as $$
declare v_start timestamptz; v_old timestamptz; v_days int;
begin
  if tg_table_name = 'matches' then
    v_start := new.kickoff_at; v_days := 2;
    if tg_op = 'UPDATE' then v_old := old.kickoff_at; end if;
  else
    v_start := new.starts_at; v_days := 1;
    if tg_op = 'UPDATE' then v_old := old.starts_at; end if;
  end if;
  -- set when missing; follow the event when it moves and the deadline was the automatic one or is now after the start
  if new.reply_by is null
     or (tg_op = 'UPDATE' and v_start is distinct from v_old and (old.reply_by is not distinct from app.default_reply_by(v_old, v_days) or new.reply_by > v_start)) then
    new.reply_by := app.default_reply_by(v_start, v_days);
  end if;
  return new;
end $$;
create trigger set_reply_by before insert or update on training_sessions for each row execute function app.set_reply_by();
create trigger set_reply_by before insert or update on matches for each row execute function app.set_reply_by();
update training_sessions set reply_by = app.default_reply_by(starts_at, 1) where reply_by is null;
update matches set reply_by = app.default_reply_by(kickoff_at, 2) where reply_by is null;

-- The player calendar view (0034) with the deadline at the end.
create or replace view team_schedule with (security_invoker = true) as
select s.id, 'practice'::text as event_type, s.team_season_id, s.title, null::text as division, s.starts_at, s.ends_at, s.location_id, s.status::text as status,
       s.meet_at, s.meeting_point, null::text as kind, null::text as description, s.reply_by
from training_sessions s
union all
select m.id, m.event_type::text, m.team_season_id, m.opponent, m.division, m.kickoff_at, m.kickoff_at + interval '2 hours', m.location_id, m.status::text,
       m.meet_at, m.meeting_point, null, null, m.reply_by
from matches m
union all
select e.id, 'event', e.team_season_id, e.title, null, e.starts_at, e.ends_at, e.location_id, e.status,
       e.meet_at, e.meeting_point, e.kind, e.description, null::timestamptz
from club_events e;

-- One's own reply closes at the deadline (0045 closed it at the start); coaches and admins may still correct it.
create or replace function app.guard_event_reply() returns trigger language plpgsql security definer set search_path = public as $$
declare v_close timestamptz; v_status text; v_self boolean;
begin
  if new.availability is not distinct from old.availability and new.note is not distinct from old.note then
    new.responded_at := old.responded_at;
    return new;
  end if;
  new.responded_at := case when new.availability = 'pending' then null else now() end;
  v_self := exists (select 1 from players p where p.id = new.player_id and p.profile_id = auth.uid());
  if not v_self or app.is_admin() then return new; end if;
  if tg_table_name = 'session_attendance' then
    select least(coalesce(s.reply_by, s.starts_at), s.starts_at), s.status::text into v_close, v_status from training_sessions s where s.id = new.session_id;
  else
    select least(coalesce(m.reply_by, m.kickoff_at), m.kickoff_at), m.status::text into v_close, v_status from matches m where m.id = new.match_id;
  end if;
  if v_status is distinct from 'scheduled' or v_close <= now() then
    raise exception 'Replies are closed for this event' using errcode = 'check_violation';
  end if;
  return new;
end $$;

-- ---------- preferences and settings ----------
alter table profiles add column reminder_emails boolean not null default true;
comment on column profiles.reminder_emails is 'The member wants reply reminders by email (My profile). Migration 0048.';
insert into site_settings (key, value, is_public) values ('email', jsonb_build_object(
  'from', 'Afro Foot Club <noreply@afrofoot.club>', 'reply_to', 'info@afrofoot.club', 'alert_to', 'info@afrofoot.club',
  'app_url', 'https://app.afrofoot.club', 'api_url', 'https://api.resend.com/emails'), false)
on conflict (key) do nothing;

-- ---------- templates (subject, text, button) per kind and language ----------
create table email_templates (
  kind text not null check (kind in ('reminder_3d', 'reminder_last', 'approved', 'request_alert', 'label_game')),
  locale text not null check (locale in ('en', 'fi', 'fr', 'ar')),
  subject text not null check (char_length(subject) between 1 and 200),
  body text not null check (char_length(body) <= 4000),
  cta text check (char_length(cta) <= 60),
  primary key (kind, locale)
);
alter table email_templates enable row level security;
create policy admin_all on email_templates for all to authenticated using (app.is_admin()) with check (app.is_admin());
insert into email_templates (kind, locale, subject, body, cta) values
 ('reminder_3d', 'en', 'Are you in? {event}, {when}', E'Hi {name},\n\n{event} is on {when}. Please tell your coach if you are coming: reply by {reply_by}.', 'Reply in the app'),
 ('reminder_3d', 'fi', 'Tuletko? {event}, {when}', E'Hei {name},\n\n{event} on {when}. Kerro valmentajalle, tuletko: vastaa viimeistään {reply_by}.', 'Vastaa sovelluksessa'),
 ('reminder_3d', 'fr', 'Tu viens ? {event}, {when}', E'Bonjour {name},\n\n{event} a lieu le {when}. Dis à ton entraîneur si tu viens : réponds avant le {reply_by}.', 'Répondre dans l’app'),
 ('reminder_3d', 'ar', 'هل ستحضر؟ {event}، {when}', E'مرحبًا {name}،\n\n{event} في {when}. أخبر مدربك إن كنت ستحضر: ردّ قبل {reply_by}.', 'الرد في التطبيق'),
 ('reminder_last', 'en', 'Last day to reply: {event}, {when}', E'Hi {name},\n\nToday is the last day to tell your coach if you are coming to {event} on {when}. Replies close at {reply_by}.', 'Reply now'),
 ('reminder_last', 'fi', 'Viimeinen päivä vastata: {event}, {when}', E'Hei {name},\n\nTänään on viimeinen päivä kertoa, tuletko: {event}, {when}. Vastaukset sulkeutuvat {reply_by}.', 'Vastaa nyt'),
 ('reminder_last', 'fr', 'Dernier jour pour répondre : {event}, {when}', E'Bonjour {name},\n\nAujourd’hui est le dernier jour pour dire si tu viens : {event}, le {when}. Les réponses ferment le {reply_by}.', 'Répondre maintenant'),
 ('reminder_last', 'ar', 'آخر يوم للرد: {event}، {when}', E'مرحبًا {name}،\n\nاليوم آخر يوم لتخبر مدربك إن كنت ستحضر {event} في {when}. تُغلق الردود في {reply_by}.', 'ردّ الآن'),
 ('approved', 'en', 'Welcome to Afro Foot Club: your account is approved', E'Hi {name},\n\nYour account in the Afro Foot Club app is approved. You can now sign in to see your calendar, reply to trainings and games, and find your membership and contract.', 'Sign in'),
 ('approved', 'fi', 'Tervetuloa Afro Foot Clubiin: tilisi on hyväksytty', E'Hei {name},\n\nTilisi Afro Foot Clubin sovelluksessa on hyväksytty. Voit nyt kirjautua: näet kalenterisi, voit vastata harjoituksiin ja otteluihin sekä löydät jäsenyytesi ja sopimuksesi.', 'Kirjaudu'),
 ('approved', 'fr', 'Bienvenue à Afro Foot Club : ton compte est validé', E'Bonjour {name},\n\nTon compte dans l’app Afro Foot Club est validé. Tu peux te connecter pour voir ton calendrier, répondre aux entraînements et aux matchs, et trouver ton adhésion et ton contrat.', 'Se connecter'),
 ('approved', 'ar', 'مرحبًا بك في Afro Foot Club: تمت الموافقة على حسابك', E'مرحبًا {name}،\n\nتمت الموافقة على حسابك في تطبيق Afro Foot Club. يمكنك الآن تسجيل الدخول لرؤية تقويمك والرد على التدريبات والمباريات والاطلاع على عضويتك وعقدك.', 'تسجيل الدخول'),
 ('request_alert', 'en', 'New {kind}: {name}', E'A new {kind} arrived from the website: {name}.\n\nOpen it in Admin → Requests.', 'Open the request'),
 ('label_game', 'en', 'Game vs {opponent}', '', null),
 ('label_game', 'fi', 'Ottelu vs {opponent}', '', null),
 ('label_game', 'fr', 'Match contre {opponent}', '', null),
 ('label_game', 'ar', 'مباراة ضد {opponent}', '', null);

-- ---------- outbox ----------
create table email_outbox (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('reminder_3d', 'reminder_last', 'approved', 'request_alert')),
  ref_id uuid not null,                         -- the event, profile or request it is about
  profile_id uuid references profiles(id) on delete cascade,
  to_email citext not null check (char_length(to_email) <= 200),
  locale text not null default 'en',
  subject text not null, body_text text not null, body_html text not null,
  status text not null default 'queued' check (status in ('queued', 'sent', 'delivered', 'failed', 'expired')),
  request_id bigint, error text check (char_length(error) <= 400),
  created_at timestamptz not null default now(), sent_at timestamptz,
  unique (kind, ref_id, to_email)               -- each email at most once
);
create index on email_outbox (status, created_at);
alter table email_outbox enable row level security;
create policy admin_read on email_outbox for select to authenticated using (app.is_admin());
revoke all on email_outbox from anon;

-- {key} placeholders filled from a json object
create or replace function app.fill(p_text text, p_vars jsonb) returns text language plpgsql immutable as $$
declare k text; v text; r text := coalesce(p_text, '');
begin
  for k, v in select key, value from jsonb_each_text(p_vars) loop r := replace(r, '{' || k || '}', coalesce(v, '')); end loop;
  return r;
end $$;
create or replace function app.html_escape(p text) returns text language sql immutable as
$$ select replace(replace(replace(replace(coalesce(p, ''), '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;') $$;

-- Queues one email from a template (falls back to English); returns false when it was queued before.
create or replace function app.queue_email(p_kind text, p_to text, p_locale text, p_vars jsonb, p_ref uuid, p_profile uuid, p_link text)
returns boolean language plpgsql security definer set search_path = public as $$
declare tpl email_templates; v_locale text := case when p_locale in ('en', 'fi', 'fr', 'ar') then p_locale else 'en' end;
        v_subject text; v_text text; v_html text; n int;
begin
  if p_to is null or p_to !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return false; end if;
  select * into tpl from email_templates where kind = p_kind and locale = v_locale;
  if not found then v_locale := 'en'; select * into tpl from email_templates where kind = p_kind and locale = 'en'; end if;
  if not found then return false; end if;
  v_subject := app.fill(tpl.subject, p_vars);
  v_text := app.fill(tpl.body, p_vars) || case when p_link is not null then E'\n\n' || coalesce(tpl.cta, '') || ': ' || p_link else '' end
            || E'\n\n– Afro Foot Club';
  v_html := '<div dir="' || case when v_locale = 'ar' then 'rtl' else 'ltr' end || '" style="font-family:Figtree,Arial,sans-serif;font-size:15px;line-height:1.55;color:#101510;max-width:560px">'
            || '<div style="height:6px;background:linear-gradient(90deg,#3DAF2C,#EDF70F);border-radius:3px;margin-bottom:18px"></div>'
            || replace(app.html_escape(app.fill(tpl.body, p_vars)), E'\n', '<br>')
            || case when p_link is not null then '<p style="margin:22px 0"><a href="' || app.html_escape(p_link) || '" style="background:#3DAF2C;color:#101510;padding:11px 20px;border-radius:999px;text-decoration:none;font-weight:700">' || app.html_escape(coalesce(tpl.cta, p_link)) || '</a></p>' else '' end
            || '<p style="color:#5D675F;font-size:13px">Afro Foot Club ry</p></div>';
  insert into email_outbox (kind, ref_id, profile_id, to_email, locale, subject, body_text, body_html)
  values (p_kind, p_ref, p_profile, p_to, v_locale, v_subject, v_text, v_html)
  on conflict (kind, ref_id, to_email) do nothing;
  get diagnostics n = row_count;
  return n > 0;
end $$;
revoke all on function app.queue_email(text, text, text, jsonb, uuid, uuid, text) from public, anon, authenticated;

create or replace function app.email_setting(p_key text) returns text language sql stable security definer set search_path = public as
$$ select value ->> p_key from site_settings where key = 'email' $$;

-- ---------- reminders (daily) ----------
-- For trainings and games with a deadline today (last call) or in 3 days, to roster players who have not replied.
create or replace function app.queue_reminders(p_now timestamptz default now()) returns int language plpgsql security definer set search_path = public as $$
declare r record; n int := 0; v_today date := (p_now at time zone 'Europe/Helsinki')::date; v_app text := coalesce(app.email_setting('app_url'), 'https://app.afrofoot.club');
begin
  for r in
    with ev as (
      select s.id, 'practice' as type, s.team_season_id, s.title as label, s.starts_at, s.reply_by from training_sessions s
       where s.status = 'scheduled' and s.reply_by > p_now
      union all
      select m.id, 'game', m.team_season_id, m.opponent, m.kickoff_at, m.reply_by from matches m
       where m.status = 'scheduled' and m.reply_by > p_now
    ), due as (
      select ev.*, case when (ev.reply_by at time zone 'Europe/Helsinki')::date = v_today then 'reminder_last'
                        when (ev.reply_by at time zone 'Europe/Helsinki')::date = v_today + 3 then 'reminder_3d' end as kind
      from ev
    ), pending as (
      select d.*, a.player_id from due d join session_attendance a on a.session_id = d.id and a.availability = 'pending' where d.kind is not null and d.type = 'practice'
      union all
      select d.*, a.player_id from due d join match_availability a on a.match_id = d.id and a.availability = 'pending' where d.kind is not null and d.type = 'game'
    )
    select p.*, pr.id as profile_id, pr.email, pr.first_name, pr.locale
    from pending p
    join players pl on pl.id = p.player_id
    join profiles pr on pr.id = pl.profile_id
    join team_players tp on tp.player_id = p.player_id and tp.team_season_id = p.team_season_id and tp.left_on is null
    where pr.status = 'active' and pr.email is not null and pr.reminder_emails and not app.player_blocked(pr.id)
  loop
    if app.queue_email(r.kind, r.email, r.locale, jsonb_build_object(
         'name', r.first_name,
         'event', case when r.type = 'game' then app.fill((select subject from email_templates where kind = 'label_game' and locale = case when r.locale in ('en','fi','fr','ar') then r.locale else 'en' end), jsonb_build_object('opponent', r.label)) else r.label end,
         'when', to_char(r.starts_at at time zone 'Europe/Helsinki', 'DD.MM.YYYY HH24:MI'),
         'reply_by', to_char(r.reply_by at time zone 'Europe/Helsinki', 'DD.MM.YYYY HH24:MI')),
       r.id, r.profile_id, v_app || '/me?m=' || to_char(r.starts_at at time zone 'Europe/Helsinki', 'YYYY-MM') || '#ev-' || r.id) then
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;
revoke all on function app.queue_reminders(timestamptz) from public, anon, authenticated;

-- ---------- approval email ----------
create or replace function app.email_on_approval() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.status = 'pending' and new.status = 'active' and new.email is not null then
    perform app.queue_email('approved', new.email, new.locale, jsonb_build_object('name', coalesce(nullif(new.first_name, ''), '')), new.id, new.id,
      coalesce(app.email_setting('app_url'), 'https://app.afrofoot.club') || '/login');
  end if;
  return new;
end $$;
create trigger email_on_approval after update of status on profiles for each row execute function app.email_on_approval();

-- ---------- request alerts to the club ----------
create or replace function app.email_on_request() returns trigger language plpgsql security definer set search_path = public as $$
declare v_kind text; v_name text; v_to text := coalesce(app.email_setting('alert_to'), 'info@afrofoot.club');
begin
  v_kind := case tg_table_name when 'tryout_requests' then 'tryout request' when 'player_enrolments' then 'team enrolment'
                               when 'invoice_requests' then 'invoice request' else 'message' end;
  v_name := case tg_table_name when 'invoice_requests' then to_jsonb(new) ->> 'full_name' when 'contact_messages' then to_jsonb(new) ->> 'name'
                 else concat_ws(' ', to_jsonb(new) ->> 'first_name', to_jsonb(new) ->> 'last_name') end;
  if tg_table_name = 'contact_messages' and to_jsonb(new) ->> 'topic' = 'partnership' then v_kind := 'sponsor enquiry'; end if;
  perform app.queue_email('request_alert', v_to, 'en', jsonb_build_object('kind', v_kind, 'name', v_name), new.id, null,
    coalesce(app.email_setting('app_url'), 'https://app.afrofoot.club') || '/admin/requests');
  return new;
end $$;
create trigger email_on_request after insert on tryout_requests for each row execute function app.email_on_request();
create trigger email_on_request after insert on player_enrolments for each row execute function app.email_on_request();
create trigger email_on_request after insert on invoice_requests for each row execute function app.email_on_request();
create trigger email_on_request after insert on contact_messages for each row execute function app.email_on_request();

-- ---------- sending (Resend through pg_net, key from Supabase Vault) ----------
create or replace function app.resend_key() returns text language plpgsql stable security definer set search_path = public as $$
declare k text;
begin
  if to_regclass('vault.decrypted_secrets') is null then return null; end if;
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1' into k using 'resend_api_key';
  return nullif(trim(k), '');
exception when others then return null;
end $$;
revoke all on function app.resend_key() from public, anon, authenticated;

create or replace function app.send_outbox() returns int language plpgsql security definer set search_path = public as $$
declare r email_outbox; k text := app.resend_key(); rid bigint; n int := 0;
begin
  update email_outbox set status = 'expired' where status = 'queued' and created_at < now() - interval '2 days';
  if k is null or to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') is null then return 0; end if;
  for r in select * from email_outbox where status = 'queued' order by created_at limit 50 for update skip locked loop
    execute 'select net.http_post(url := $1, body := $2, headers := $3, timeout_milliseconds := 15000)' into rid
      using coalesce(app.email_setting('api_url'), 'https://api.resend.com/emails'),
            jsonb_build_object('from', coalesce(app.email_setting('from'), 'Afro Foot Club <noreply@afrofoot.club>'), 'to', jsonb_build_array(r.to_email),
              'reply_to', coalesce(app.email_setting('reply_to'), 'info@afrofoot.club'), 'subject', r.subject, 'text', r.body_text, 'html', r.body_html),
            jsonb_build_object('Authorization', 'Bearer ' || k, 'Content-Type', 'application/json');
    update email_outbox set status = 'sent', request_id = rid, sent_at = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function app.send_outbox() from public, anon, authenticated;

-- Resend's answers: 2xx = delivered to Resend, anything else = failed (with the reason, never the key).
create or replace function app.check_outbox() returns int language plpgsql security definer set search_path = public as $$
declare n int := 0;
begin
  if to_regclass('net._http_response') is null then return 0; end if;
  execute $q$
    update email_outbox o set status = case when r.status_code between 200 and 299 then 'delivered' else 'failed' end,
      error = case when r.status_code between 200 and 299 then null else left(coalesce(r.error_msg, r.content, 'HTTP ' || r.status_code), 400) end
    from net._http_response r where r.id = o.request_id and o.status = 'sent' and (r.status_code is not null or r.error_msg is not null) $q$;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function app.check_outbox() from public, anon, authenticated;

-- For Admin → overview: is sending set up, and how did the last 7 days go (never the key itself).
create or replace function public.email_status() returns table (key_set boolean, sender_ready boolean, queued bigint, delivered bigint, failed bigint, last_error text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return query select app.resend_key() is not null, to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') is not null,
    (select count(*) from email_outbox where status in ('queued', 'sent')),
    (select count(*) from email_outbox where status = 'delivered' and created_at > now() - interval '7 days'),
    (select count(*) from email_outbox where status = 'failed' and created_at > now() - interval '7 days'),
    (select o.error from email_outbox o where o.status = 'failed' order by o.created_at desc limit 1);
end $$;
revoke all on function public.email_status() from public, anon;
grant execute on function public.email_status() to authenticated;

-- ---------- schedules (Supabase pg_cron) ----------
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('afrofoot-email-send', '*/2 * * * *', 'select app.send_outbox(); select app.check_outbox();');
    perform cron.schedule('afrofoot-email-reminders', '5 6 * * *', 'select app.queue_reminders();');   -- 08:05 / 09:05 Helsinki
  end if;
exception when others then raise notice 'Could not schedule the email jobs (%). Enable pg_cron under Database > Extensions and run this file again.', sqlerrm;
end $$;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.36.0','feature','Reply deadlines, reminders and club emails',
  'Trainings and games have a reply deadline; players who have not replied get an email reminder 3 days before and on the last day. New members get an email when their account is approved, and the club gets an email for each new website request.','2026-11-18')
on conflict (version) do nothing;


-- ===== 20260101000049_football_quiz.sql =====
-- 0049 Football quiz for players (release 0.37.0).
-- The player area has a 5-question quiz: 3 questions on the Laws of the Game from quiz_questions, and club questions made
-- from live data by quiz_club_facts() (top scorer of the last two seasons from Palloliitto, the highest league played,
-- the founding year). Questions are data, editable by admins, in en/fi/fr/ar (English is the fallback). Answers stay
-- in the player's browser: nothing about scores is stored.
-- The rule questions follow the IFAB Laws of the Game 2025/26; review them when the Laws change (each July).

create table quiz_questions (
  id uuid primary key default gen_random_uuid(),
  topic text not null default 'rules' check (topic in ('rules', 'club', 'football')),
  question jsonb not null check (jsonb_typeof(question) = 'object' and question ? 'en'),
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 6),
  answer int not null,
  explain jsonb check (explain is null or (jsonb_typeof(explain) = 'object' and explain ? 'en')),
  source text check (char_length(source) <= 200),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (answer >= 0 and answer < jsonb_array_length(options))
);
alter table quiz_questions enable row level security;
create policy admin_all on quiz_questions for all to authenticated using (app.is_admin()) with check (app.is_admin());
create policy members_read on quiz_questions for select to authenticated using (active and app.is_active());
revoke all on quiz_questions from anon;
create trigger audit after insert or update or delete on quiz_questions for each row execute function app.audit();

-- o(en, fi, fr, ar): one option or text in four languages
create or replace function pg_temp.o(en text, fi text, fr text, ar text) returns jsonb language sql immutable as
$$ select jsonb_build_object('en', en, 'fi', fi, 'fr', fr, 'ar', ar) $$;

insert into quiz_questions (question, options, answer, explain, source) values
(pg_temp.o('When is a goal scored?', 'Milloin maali on syntynyt?', 'Quand un but est-il marqué ?', 'متى يُحتسب الهدف؟'),
 jsonb_build_array(
   pg_temp.o('When the whole ball has crossed the goal line', 'Kun koko pallo on ylittänyt maaliviivan', 'Quand le ballon a entièrement franchi la ligne de but', 'عندما تعبر الكرة بكاملها خط المرمى'),
   pg_temp.o('When most of the ball is over the line', 'Kun suurin osa pallosta on viivan yli', 'Quand la plus grande partie du ballon a franchi la ligne', 'عندما يتجاوز معظم الكرة الخط'),
   pg_temp.o('When the ball touches the goal line', 'Kun pallo koskettaa maaliviivaa', 'Quand le ballon touche la ligne de but', 'عندما تلمس الكرة خط المرمى'),
   pg_temp.o('When the goalkeeper is behind the line with the ball', 'Kun maalivahti on pallon kanssa viivan takana', 'Quand le gardien est derrière la ligne avec le ballon', 'عندما يكون الحارس خلف الخط ومعه الكرة')), 0,
 pg_temp.o('The whole ball must cross the goal line, between the posts and under the crossbar.', 'Koko pallon on ylitettävä maaliviiva tolppien välistä ja yläriman alta.', 'Le ballon doit franchir entièrement la ligne de but, entre les poteaux et sous la barre.', 'يجب أن تعبر الكرة بكاملها خط المرمى بين القائمين وتحت العارضة.'), 'IFAB Laws of the Game, Law 10'),

(pg_temp.o('Can a player be offside directly from a throw-in?', 'Voiko pelaaja olla paitsiossa suoraan rajaheitosta?', 'Un joueur peut-il être hors-jeu directement sur une rentrée de touche ?', 'هل يمكن أن يكون اللاعب متسللًا مباشرة من رمية تماس؟'),
 jsonb_build_array(
   pg_temp.o('No', 'Ei', 'Non', 'لا'),
   pg_temp.o('Yes, like from any pass', 'Kyllä, kuten mistä tahansa syötöstä', 'Oui, comme sur n’importe quelle passe', 'نعم، مثل أي تمريرة'),
   pg_temp.o('Only in the opponents'' half', 'Vain vastustajan kenttäpuoliskolla', 'Seulement dans la moitié adverse', 'فقط في نصف ملعب الخصم'),
   pg_temp.o('Only if the throw goes forward', 'Vain jos heitto menee eteenpäin', 'Seulement si la touche va vers l’avant', 'فقط إذا كانت الرمية إلى الأمام')), 0,
 pg_temp.o('There is no offside directly from a throw-in, a goal kick or a corner kick.', 'Paitsiota ei ole suoraan rajaheitosta, maalipotkusta eikä kulmapotkusta.', 'Il n’y a pas de hors-jeu directement sur une touche, un coup de pied de but ou un corner.', 'لا تسلل مباشرة من رمية التماس أو ضربة المرمى أو الضربة الركنية.'), 'IFAB Laws of the Game, Law 11'),

(pg_temp.o('The goalkeeper holds the ball in their hands for more than 8 seconds. What happens?', 'Maalivahti pitää palloa käsissään yli 8 sekuntia. Mitä tapahtuu?', 'Le gardien garde le ballon en main plus de 8 secondes. Que se passe-t-il ?', 'يمسك الحارس الكرة بيديه أكثر من 8 ثوانٍ. ماذا يحدث؟'),
 jsonb_build_array(
   pg_temp.o('A corner kick to the other team', 'Kulmapotku vastustajalle', 'Corner pour l’équipe adverse', 'ضربة ركنية للفريق الآخر'),
   pg_temp.o('An indirect free kick to the other team', 'Epäsuora vapaapotku vastustajalle', 'Coup franc indirect pour l’équipe adverse', 'ضربة حرة غير مباشرة للفريق الآخر'),
   pg_temp.o('A penalty kick', 'Rangaistuspotku', 'Penalty', 'ركلة جزاء'),
   pg_temp.o('Nothing, there is no time limit', 'Ei mitään, aikarajaa ei ole', 'Rien, il n’y a pas de limite', 'لا شيء، لا يوجد حد زمني')), 0,
 pg_temp.o('Since the 2025/26 Laws, holding the ball for more than 8 seconds gives the other team a corner kick; the referee counts the last 5 seconds with a raised hand.', 'Vuoden 2025/26 sääntöjen mukaan yli 8 sekunnin pitämisestä vastustaja saa kulmapotkun; tuomari laskee viimeiset 5 sekuntia käsi ylhäällä.', 'Depuis les Lois 2025/26, garder le ballon plus de 8 secondes donne un corner à l’adversaire ; l’arbitre compte les 5 dernières secondes main levée.', 'منذ قوانين 2025/26، الإمساك بالكرة أكثر من 8 ثوانٍ يمنح الخصم ضربة ركنية؛ ويعدّ الحكم الثواني الخمس الأخيرة بيده المرفوعة.'), 'IFAB Laws of the Game 2025/26, Law 12'),

(pg_temp.o('What is the fewest players a team can have for a match to start or go on?', 'Mikä on pienin pelaajamäärä, jolla ottelu voi alkaa tai jatkua?', 'Quel est le nombre minimum de joueurs pour qu’un match commence ou continue ?', 'ما أقل عدد من اللاعبين يمكن أن يبدأ به الفريق المباراة أو يستمر؟'),
 jsonb_build_array(pg_temp.o('7', '7', '7', '7'), pg_temp.o('6', '6', '6', '6'), pg_temp.o('8', '8', '8', '8'), pg_temp.o('9', '9', '9', '9')), 0,
 pg_temp.o('A match may not start or continue if either team has fewer than seven players.', 'Ottelu ei voi alkaa tai jatkua, jos joukkueella on alle seitsemän pelaajaa.', 'Un match ne peut pas commencer ou continuer si une équipe a moins de sept joueurs.', 'لا يمكن أن تبدأ المباراة أو تستمر إذا كان لدى أي فريق أقل من سبعة لاعبين.'), 'IFAB Laws of the Game, Law 3'),

(pg_temp.o('A player gets a second yellow card in the same match. What happens?', 'Pelaaja saa toisen keltaisen kortin samassa ottelussa. Mitä tapahtuu?', 'Un joueur reçoit un deuxième carton jaune dans le même match. Que se passe-t-il ?', 'يحصل لاعب على بطاقة صفراء ثانية في المباراة نفسها. ماذا يحدث؟'),
 jsonb_build_array(
   pg_temp.o('They are sent off (red card)', 'Hänet ajetaan ulos (punainen kortti)', 'Il est exclu (carton rouge)', 'يُطرد (بطاقة حمراء)'),
   pg_temp.o('They must sit out 10 minutes', 'Hänen on oltava 10 minuuttia vaihdossa', 'Il doit sortir 10 minutes', 'يجب أن يجلس 10 دقائق'),
   pg_temp.o('Nothing more, only a warning', 'Ei muuta, vain varoitus', 'Rien de plus, seulement un avertissement', 'لا شيء أكثر، مجرد إنذار'),
   pg_temp.o('The team must substitute them', 'Joukkueen on vaihdettava hänet', 'L’équipe doit le remplacer', 'يجب على الفريق استبداله')), 0,
 pg_temp.o('Two cautions in the same match mean a sending-off, and the team plays with one player less.', 'Kaksi varoitusta samassa ottelussa tarkoittaa ulosajoa, ja joukkue pelaa yhden pelaajan vajaalla.', 'Deux avertissements dans le même match valent une exclusion, et l’équipe joue à un de moins.', 'إنذاران في المباراة نفسها يعنيان الطرد، ويلعب الفريق بلاعب أقل.'), 'IFAB Laws of the Game, Law 12'),

(pg_temp.o('At a penalty kick, where must the goalkeeper be when the ball is kicked?', 'Missä maalivahdin on oltava, kun rangaistuspotku potkaistaan?', 'Lors d’un penalty, où doit être le gardien quand le ballon est frappé ?', 'عند تنفيذ ركلة الجزاء، أين يجب أن يكون الحارس لحظة ركل الكرة؟'),
 jsonb_build_array(
   pg_temp.o('With at least part of one foot on, or in line with, the goal line', 'Ainakin osa toisesta jalasta maaliviivalla tai sen tasalla', 'Au moins une partie d’un pied sur la ligne de but ou à son niveau', 'جزء من قدم واحدة على الأقل على خط المرمى أو بمحاذاته'),
   pg_temp.o('Anywhere in the goal area', 'Missä tahansa maalialueella', 'N’importe où dans la surface de but', 'في أي مكان داخل منطقة المرمى'),
   pg_temp.o('One step in front of the line', 'Askeleen viivan edessä', 'Un pas devant la ligne', 'خطوة واحدة أمام الخط'),
   pg_temp.o('Behind the goal line', 'Maaliviivan takana', 'Derrière la ligne de but', 'خلف خط المرمى')), 0,
 pg_temp.o('The goalkeeper may move along the line but must have at least part of one foot touching, or in line with, the goal line.', 'Maalivahti saa liikkua viivalla, mutta ainakin osan toisesta jalasta on kosketettava maaliviivaa tai oltava sen tasalla.', 'Le gardien peut se déplacer sur la ligne mais doit avoir au moins une partie d’un pied sur la ligne ou à son niveau.', 'يمكن للحارس التحرك على الخط لكن يجب أن يلمس جزء من قدم واحدة على الأقل خط المرمى أو يكون بمحاذاته.'), 'IFAB Laws of the Game, Law 14'),

(pg_temp.o('At a throw-in, what must the thrower do with their feet?', 'Mitä heittäjän on tehtävä jaloillaan rajaheitossa?', 'Sur une rentrée de touche, que doit faire le joueur avec ses pieds ?', 'عند رمية التماس، ماذا يجب أن يفعل الرامي بقدميه؟'),
 jsonb_build_array(
   pg_temp.o('Have part of each foot on the touchline or on the ground outside the field', 'Osan kummastakin jalasta on oltava sivurajalla tai maassa kentän ulkopuolella', 'Avoir une partie de chaque pied sur la ligne de touche ou au sol hors du terrain', 'أن يكون جزء من كل قدم على خط التماس أو على الأرض خارج الملعب'),
   pg_temp.o('Keep one foot in the air', 'Pitää toista jalkaa ilmassa', 'Garder un pied en l’air', 'أن يرفع قدمًا في الهواء'),
   pg_temp.o('Stand inside the field', 'Seistä kentän sisällä', 'Se tenir dans le terrain', 'أن يقف داخل الملعب'),
   pg_temp.o('Anything, feet do not matter', 'Mitä tahansa, jaloilla ei ole väliä', 'Peu importe, les pieds ne comptent pas', 'أي شيء، القدمان لا تهمّان')), 0,
 pg_temp.o('Both feet stay on the ground, with part of each foot on the touchline or outside it, and the ball is thrown with both hands from behind and over the head.', 'Molemmat jalat pysyvät maassa sivurajalla tai sen ulkopuolella, ja pallo heitetään molemmin käsin pään takaa ja yli.', 'Les deux pieds restent au sol, sur la ligne ou à l’extérieur, et le ballon est lancé à deux mains, de derrière et par-dessus la tête.', 'تبقى القدمان على الأرض على خط التماس أو خارجه، وتُرمى الكرة باليدين من خلف الرأس وفوقه.'), 'IFAB Laws of the Game, Law 15'),

(pg_temp.o('At a goal kick, when is the ball in play?', 'Milloin pallo on pelissä maalipotkussa?', 'Sur un coup de pied de but, quand le ballon est-il en jeu ?', 'في ضربة المرمى، متى تكون الكرة في اللعب؟'),
 jsonb_build_array(
   pg_temp.o('When it is kicked and clearly moves', 'Kun siihen potkaistaan ja se selvästi liikkuu', 'Dès qu’il est frappé et bouge nettement', 'عندما تُركل وتتحرك بوضوح'),
   pg_temp.o('Only when it leaves the penalty area', 'Vasta kun se on poistunut rangaistusalueelta', 'Seulement quand il sort de la surface de réparation', 'فقط عندما تخرج من منطقة الجزاء'),
   pg_temp.o('When it crosses the halfway line', 'Kun se ylittää keskiviivan', 'Quand il franchit la ligne médiane', 'عندما تعبر خط المنتصف'),
   pg_temp.o('When a second player touches it', 'Kun toinen pelaaja koskettaa sitä', 'Quand un deuxième joueur le touche', 'عندما يلمسها لاعب ثانٍ')), 0,
 pg_temp.o('The ball no longer has to leave the penalty area: it is in play as soon as it is kicked and clearly moves.', 'Pallon ei enää tarvitse poistua rangaistusalueelta: se on pelissä heti, kun siihen potkaistaan ja se selvästi liikkuu.', 'Le ballon n’a plus besoin de sortir de la surface : il est en jeu dès qu’il est frappé et bouge nettement.', 'لم يعد على الكرة أن تخرج من منطقة الجزاء: تكون في اللعب بمجرد ركلها وتحركها بوضوح.'), 'IFAB Laws of the Game, Law 16'),

(pg_temp.o('The defending team makes a wall of three or more players at a free kick. How close may attackers stand to it?', 'Puolustava joukkue tekee vapaapotkuun vähintään kolmen pelaajan muurin. Kuinka lähellä hyökkääjät saavat olla?', 'L’équipe qui défend forme un mur de trois joueurs ou plus sur un coup franc. À quelle distance les attaquants peuvent-ils se placer ?', 'يشكّل الفريق المدافع حائطًا من ثلاثة لاعبين أو أكثر في ضربة حرة. كم يمكن أن يقترب المهاجمون منه؟'),
 jsonb_build_array(
   pg_temp.o('No closer than 1 metre', 'Vähintään 1 metrin päässä', 'Pas à moins de 1 mètre', 'ليس أقرب من متر واحد'),
   pg_temp.o('Anywhere, even inside the wall', 'Missä tahansa, myös muurissa', 'N’importe où, même dans le mur', 'في أي مكان، حتى داخل الحائط'),
   pg_temp.o('At least 9.15 metres', 'Vähintään 9,15 metrin päässä', 'Au moins 9,15 mètres', '9.15 مترًا على الأقل'),
   pg_temp.o('At least 5 metres', 'Vähintään 5 metrin päässä', 'Au moins 5 mètres', '5 أمتار على الأقل')), 0,
 pg_temp.o('Attackers must stay at least 1 metre from a wall of three or more defenders until the ball is in play.', 'Hyökkääjien on pysyttävä vähintään metrin päässä vähintään kolmen puolustajan muurista, kunnes pallo on pelissä.', 'Les attaquants doivent rester à au moins 1 mètre d’un mur de trois défenseurs ou plus jusqu’à ce que le ballon soit en jeu.', 'يجب أن يبقى المهاجمون على بعد متر واحد على الأقل من حائط من ثلاثة مدافعين أو أكثر حتى تصبح الكرة في اللعب.'), 'IFAB Laws of the Game, Law 13'),

(pg_temp.o('The ball hits the referee and goes straight into the goal. What happens?', 'Pallo osuu tuomariin ja menee suoraan maaliin. Mitä tapahtuu?', 'Le ballon touche l’arbitre et entre directement dans le but. Que se passe-t-il ?', 'تصطدم الكرة بالحكم وتدخل المرمى مباشرة. ماذا يحدث؟'),
 jsonb_build_array(
   pg_temp.o('No goal: the game restarts with a dropped ball', 'Ei maalia: peli jatkuu pudotuspallolla', 'Pas de but : reprise par une balle à terre', 'لا هدف: يُستأنف اللعب بكرة ساقطة'),
   pg_temp.o('The goal counts', 'Maali hyväksytään', 'Le but est accordé', 'يُحتسب الهدف'),
   pg_temp.o('A goal kick', 'Maalipotku', 'Coup de pied de but', 'ضربة مرمى'),
   pg_temp.o('The kick is taken again', 'Potku uusitaan', 'On rejoue l’action', 'تُعاد الركلة')), 0,
 pg_temp.o('If the ball touches a match official and goes into the goal, the game restarts with a dropped ball.', 'Jos pallo koskettaa tuomaria ja menee maaliin, peli jatkuu pudotuspallolla.', 'Si le ballon touche un arbitre et entre dans le but, le jeu reprend par une balle à terre.', 'إذا لمست الكرة أحد الحكام ودخلت المرمى، يُستأنف اللعب بكرة ساقطة.'), 'IFAB Laws of the Game, Law 9'),

(pg_temp.o('An attacker scores right after the ball touched their arm by accident. Does the goal count?', 'Hyökkääjä tekee maalin heti, kun pallo osui vahingossa hänen käteensä. Hyväksytäänkö maali?', 'Un attaquant marque juste après que le ballon a touché son bras par accident. Le but compte-t-il ?', 'يسجّل مهاجم مباشرة بعد أن لمست الكرة ذراعه دون قصد. هل يُحتسب الهدف؟'),
 jsonb_build_array(
   pg_temp.o('No, the goal does not count', 'Ei, maalia ei hyväksytä', 'Non, le but n’est pas accordé', 'لا، لا يُحتسب الهدف'),
   pg_temp.o('Yes, because it was an accident', 'Kyllä, koska se oli vahinko', 'Oui, car c’était accidentel', 'نعم، لأنه كان دون قصد'),
   pg_temp.o('Yes, if the referee did not see it', 'Kyllä, jos tuomari ei nähnyt', 'Oui, si l’arbitre ne l’a pas vu', 'نعم، إذا لم يرَه الحكم'),
   pg_temp.o('Only if it was inside the goal area', 'Vain jos se tapahtui maalialueella', 'Seulement si c’était dans la surface de but', 'فقط إذا حدث داخل منطقة المرمى')), 0,
 pg_temp.o('A goal does not count if the scorer handled the ball, even by accident, immediately before scoring.', 'Maalia ei hyväksytä, jos maalintekijä koski palloa kädellä juuri ennen maalia, vaikka vahingossa.', 'Le but n’est pas accordé si le buteur a touché le ballon de la main, même accidentellement, juste avant de marquer.', 'لا يُحتسب الهدف إذا لمس المسجّل الكرة بيده، ولو دون قصد، مباشرة قبل التسجيل.'), 'IFAB Laws of the Game, Law 12'),

(pg_temp.o('Can a goal be scored directly from a kick-off?', 'Voiko maalin tehdä suoraan aloituspotkusta?', 'Peut-on marquer directement sur le coup d’envoi ?', 'هل يمكن تسجيل هدف مباشرة من ضربة البداية؟'),
 jsonb_build_array(
   pg_temp.o('Yes, against the opponents', 'Kyllä, vastustajan maaliin', 'Oui, contre l’adversaire', 'نعم، في مرمى الخصم'),
   pg_temp.o('No, never', 'Ei koskaan', 'Non, jamais', 'لا، أبدًا'),
   pg_temp.o('Only after the ball touches another player', 'Vasta kun pallo koskettaa toista pelaajaa', 'Seulement après une touche d’un autre joueur', 'فقط بعد أن تلمس الكرة لاعبًا آخر'),
   pg_temp.o('Only in the second half', 'Vain toisella puoliajalla', 'Seulement en deuxième mi-temps', 'فقط في الشوط الثاني')), 0,
 pg_temp.o('A goal may be scored directly against the opponents from the kick-off.', 'Aloituspotkusta voi tehdä maalin suoraan vastustajan maaliin.', 'Un but peut être marqué directement contre l’adversaire sur le coup d’envoi.', 'يمكن تسجيل هدف مباشرة في مرمى الخصم من ضربة البداية.'), 'IFAB Laws of the Game, Law 8');

-- ---------- club questions from live data ----------
-- Finnish men's leagues from the top: used to tell which league played was the highest.
-- Only for active members; names respect the website opt-out and the club's hide (0042).
create or replace function public.quiz_club_facts() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_latest int; v_scorers jsonb; v_leagues jsonb; v_founded int;
        ladder text[] := array['Veikkausliiga', 'Ykkösliiga', 'Ykkönen', 'Kakkonen', 'Kolmonen', 'Nelonen', 'Vitonen', 'Kutonen', 'Seiska'];
begin
  if not app.is_active() then raise exception 'members only' using errcode = '42501'; end if;
  select max(c.season) into v_latest from federation_competitions c join federation_player_stats s on s.competition_external_id = c.external_id
   where c.kind in ('league', 'cup') and c.show_publicly;
  select coalesce(jsonb_agg(jsonb_build_object('name', x.display_name, 'goals', x.goals) order by x.goals desc, x.display_name), '[]') into v_scorers from (
    select fp.display_name, sum(s.goals)::int as goals
    from federation_player_stats s
    join federation_competitions c on c.external_id = s.competition_external_id and c.kind in ('league', 'cup') and c.show_publicly and c.season >= v_latest - 1
    join federation_players fp on fp.external_id = s.player_external_id
    join federation_teams t on t.external_id = fp.team_external_id and t.is_club
    left join players p on p.id = fp.player_id
    where not fp.hidden and not coalesce(p.website_hidden, false)
    group by fp.external_id, fp.display_name having sum(s.goals) > 0
    order by goals desc, fp.display_name limit 6) x;
  select coalesce(jsonb_agg(distinct l.name), '[]') into v_leagues from (
    select n as name from federation_competitions c, unnest(ladder) n
    where c.kind = 'league' and c.category ilike '%' || n || '%') l;
  select (value ->> 'founded')::int into v_founded from site_settings where key = 'club';
  return jsonb_build_object('scorers', v_scorers, 'seasons', case when v_latest is null then null else jsonb_build_array(v_latest - 1, v_latest) end,
    'leagues', v_leagues, 'ladder', to_jsonb(ladder), 'founded', v_founded);
end $$;
revoke all on function public.quiz_club_facts() from public, anon;
grant execute on function public.quiz_club_facts() to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.37.0','feature','Football quiz',
  'Players find a 5-question football quiz in their area: the Laws of the Game, and questions about the club from live data (top scorer of the last two seasons, highest league, founding year).','2026-11-18')
on conflict (version) do nothing;


-- ===== 20260101000050_quiz_more.sql =====
-- 0050 More quiz questions and club facts (release 0.38.0).
-- 21 more Laws of the Game questions (IFAB Laws 2025/26), and quiz_club_facts() gains more live club data for questions:
-- the biggest win of the last two seasons (and other recent opponents), the current league position, the first season in
-- the Palloliitto league results, and the number of Finnish Cup seasons. Admins manage all questions in Admin → Quiz.
-- Lengths of the texts are now checked too (each language).

create or replace function app.quiz_texts_ok(p jsonb, p_max int) returns boolean language sql immutable as
$$ select p is null or (jsonb_typeof(p) = 'object' and not exists (select 1 from jsonb_each_text(p) e where e.key not in ('en', 'fi', 'fr', 'ar') or char_length(e.value) > p_max)) $$;
create or replace function app.quiz_options_ok(p jsonb) returns boolean language sql immutable as
$$ select not exists (select 1 from jsonb_array_elements(p) o where jsonb_typeof(o) <> 'object' or not (o ? 'en') or not app.quiz_texts_ok(o, 150)) $$;
alter table quiz_questions
  add constraint quiz_question_texts check (app.quiz_texts_ok(question, 300) and char_length(question ->> 'en') > 0),
  add constraint quiz_option_texts check (app.quiz_options_ok(options)),
  add constraint quiz_explain_texts check (app.quiz_texts_ok(explain, 600));

create or replace function pg_temp.o(en text, fi text, fr text, ar text) returns jsonb language sql immutable as
$$ select jsonb_build_object('en', en, 'fi', fi, 'fr', fr, 'ar', ar) $$;
create or replace function pg_temp.q(q jsonb, a jsonb, b jsonb, c jsonb, d jsonb, x jsonb, src text) returns void language sql as
$$ insert into quiz_questions (question, options, answer, explain, source) values (q, jsonb_build_array(a, b, c, d), 0, x, src) $$;

select pg_temp.q(pg_temp.o('A throw-in goes straight into the thrower''s own goal. What is the restart?', 'Rajaheitto menee suoraan heittäjän omaan maaliin. Miten peli jatkuu?', 'Une touche entre directement dans le but de l’équipe qui l’effectue. Quelle reprise ?', 'دخلت رمية تماس مباشرة مرمى فريق الرامي. كيف يُستأنف اللعب؟'),
  pg_temp.o('A corner kick to the opponents', 'Kulmapotku vastustajalle', 'Corner pour l’adversaire', 'ضربة ركنية للخصم'),
  pg_temp.o('An own goal', 'Oma maali', 'Un but contre son camp', 'هدف في المرمى الخاص'),
  pg_temp.o('A goal kick', 'Maalipotku', 'Coup de pied de but', 'ضربة مرمى'),
  pg_temp.o('The throw-in is retaken', 'Rajaheitto uusitaan', 'La touche est rejouée', 'تُعاد الرمية'),
  pg_temp.o('A goal cannot be scored directly from a throw-in: if it enters the thrower''s own goal, the opponents get a corner kick.', 'Rajaheitosta ei voi tehdä maalia suoraan: jos pallo menee heittäjän omaan maaliin, vastustaja saa kulmapotkun.', 'On ne peut pas marquer directement sur une touche : si le ballon entre dans le but de l’équipe qui l’effectue, l’adversaire obtient un corner.', 'لا يمكن التسجيل مباشرة من رمية تماس: إذا دخلت الكرة مرمى فريق الرامي يحصل الخصم على ضربة ركنية.'), 'IFAB Laws of the Game, Law 15');

select pg_temp.q(pg_temp.o('A throw-in goes straight into the opponents'' goal. What is the restart?', 'Rajaheitto menee suoraan vastustajan maaliin. Miten peli jatkuu?', 'Une touche entre directement dans le but adverse. Quelle reprise ?', 'دخلت رمية تماس مباشرة مرمى الخصم. كيف يُستأنف اللعب؟'),
  pg_temp.o('A goal kick', 'Maalipotku', 'Coup de pied de but', 'ضربة مرمى'),
  pg_temp.o('A goal', 'Maali', 'Un but', 'هدف'),
  pg_temp.o('A corner kick', 'Kulmapotku', 'Corner', 'ضربة ركنية'),
  pg_temp.o('A dropped ball', 'Pudotuspallo', 'Balle à terre', 'كرة ساقطة'),
  pg_temp.o('A throw-in cannot score directly: if it goes straight into the opponents'' goal, they restart with a goal kick.', 'Rajaheitosta ei voi tehdä maalia suoraan: jos pallo menee suoraan vastustajan maaliin, peli jatkuu maalipotkulla.', 'Une touche ne peut pas marquer directement : si le ballon entre directement dans le but adverse, la reprise est un coup de pied de but.', 'لا يمكن التسجيل مباشرة من رمية تماس: إذا دخلت الكرة مرمى الخصم مباشرة يُستأنف اللعب بضربة مرمى.'), 'IFAB Laws of the Game, Law 15');

select pg_temp.q(pg_temp.o('How far is the penalty mark from the goal line?', 'Kuinka kaukana rangaistuspotkupiste on maaliviivasta?', 'À quelle distance de la ligne de but se trouve le point de penalty ?', 'كم تبعد علامة الجزاء عن خط المرمى؟'),
  pg_temp.o('11 metres', '11 metriä', '11 mètres', '11 مترًا'), pg_temp.o('9.15 metres', '9,15 metriä', '9,15 mètres', '9.15 مترًا'),
  pg_temp.o('12 metres', '12 metriä', '12 mètres', '12 مترًا'), pg_temp.o('16.5 metres', '16,5 metriä', '16,5 mètres', '16.5 مترًا'),
  pg_temp.o('The penalty mark is 11 m (12 yards) from the middle of the goal line.', 'Rangaistuspotkupiste on 11 metrin päässä maaliviivan keskeltä.', 'Le point de penalty est à 11 m du milieu de la ligne de but.', 'علامة الجزاء على بعد 11 مترًا من منتصف خط المرمى.'), 'IFAB Laws of the Game, Law 1');

select pg_temp.q(pg_temp.o('How wide is a full-size goal, between the inside of the posts?', 'Kuinka leveä täysikokoinen maali on tolppien sisäreunojen välillä?', 'Quelle est la largeur d’un but de taille normale, entre l’intérieur des poteaux ?', 'ما عرض المرمى القانوني بين الجانبين الداخليين للقائمين؟'),
  pg_temp.o('7.32 metres', '7,32 metriä', '7,32 mètres', '7.32 أمتار'), pg_temp.o('7 metres', '7 metriä', '7 mètres', '7 أمتار'),
  pg_temp.o('8 metres', '8 metriä', '8 mètres', '8 أمتار'), pg_temp.o('6.5 metres', '6,5 metriä', '6,5 mètres', '6.5 أمتار'),
  pg_temp.o('The goal is 7.32 m wide and the crossbar 2.44 m high (8 yards by 8 feet).', 'Maali on 7,32 m leveä ja ylärima 2,44 m korkealla.', 'Le but mesure 7,32 m de large et la barre est à 2,44 m de haut.', 'عرض المرمى 7.32 م وارتفاع العارضة 2.44 م.'), 'IFAB Laws of the Game, Law 1');

select pg_temp.q(pg_temp.o('At a free kick (with no wall rule involved), how far must opponents be from the ball?', 'Kuinka kaukana vastustajien on oltava pallosta vapaapotkussa?', 'Sur un coup franc, à quelle distance du ballon les adversaires doivent-ils être ?', 'في الضربة الحرة، على أي بعد يجب أن يكون الخصوم من الكرة؟'),
  pg_temp.o('At least 9.15 metres', 'Vähintään 9,15 metriä', 'Au moins 9,15 mètres', '9.15 مترًا على الأقل'), pg_temp.o('At least 5 metres', 'Vähintään 5 metriä', 'Au moins 5 mètres', '5 أمتار على الأقل'),
  pg_temp.o('At least 11 metres', 'Vähintään 11 metriä', 'Au moins 11 mètres', '11 مترًا على الأقل'), pg_temp.o('There is no distance', 'Etäisyyttä ei ole', 'Aucune distance', 'لا توجد مسافة'),
  pg_temp.o('Opponents must be at least 9.15 m (10 yards) from the ball until it is in play, unless they are on their own goal line between the posts.', 'Vastustajien on oltava vähintään 9,15 m päässä, kunnes pallo on pelissä, ellei heitä ole omalla maaliviivalla tolppien välissä.', 'Les adversaires doivent être à au moins 9,15 m jusqu’à ce que le ballon soit en jeu, sauf s’ils sont sur leur ligne de but entre les poteaux.', 'يجب أن يبتعد الخصوم 9.15 مترًا على الأقل حتى تصبح الكرة في اللعب، إلا إذا كانوا على خط مرماهم بين القائمين.'), 'IFAB Laws of the Game, Law 13');

select pg_temp.q(pg_temp.o('An indirect free kick goes straight into the opponents'' goal without touching anyone. What happens?', 'Epäsuora vapaapotku menee suoraan vastustajan maaliin koskematta ketään. Mitä tapahtuu?', 'Un coup franc indirect entre directement dans le but adverse sans toucher personne. Que se passe-t-il ?', 'دخلت ضربة حرة غير مباشرة مرمى الخصم دون أن تلمس أحدًا. ماذا يحدث؟'),
  pg_temp.o('No goal: a goal kick', 'Ei maalia: maalipotku', 'Pas de but : coup de pied de but', 'لا هدف: ضربة مرمى'), pg_temp.o('The goal counts', 'Maali hyväksytään', 'Le but est accordé', 'يُحتسب الهدف'),
  pg_temp.o('A corner kick', 'Kulmapotku', 'Corner', 'ضربة ركنية'), pg_temp.o('The kick is retaken', 'Potku uusitaan', 'Le coup franc est rejoué', 'تُعاد الضربة'),
  pg_temp.o('From an indirect free kick a goal counts only if the ball touched another player first; straight into the opponents'' goal gives a goal kick.', 'Epäsuorasta vapaapotkusta maali hyväksytään vain, jos pallo koski ensin toista pelaajaa; suoraan vastustajan maaliin tarkoittaa maalipotkua.', 'Sur un coup franc indirect, le but compte seulement si le ballon a touché un autre joueur ; directement dans le but adverse, c’est un coup de pied de but.', 'من الضربة الحرة غير المباشرة يُحتسب الهدف فقط إذا لمست الكرة لاعبًا آخر أولًا؛ وإن دخلت مرمى الخصم مباشرة تُحتسب ضربة مرمى.'), 'IFAB Laws of the Game, Law 13');

select pg_temp.q(pg_temp.o('A foul is committed but the fouled team keeps a good attack going. What can the referee do?', 'Tehdään rike, mutta rikotun joukkueen hyökkäys jatkuu hyvänä. Mitä tuomari voi tehdä?', 'Une faute est commise mais l’équipe fautée garde une bonne attaque. Que peut faire l’arbitre ?', 'تُرتكب مخالفة لكن الفريق المتضرر يواصل هجمة جيدة. ماذا يمكن أن يفعل الحكم؟'),
  pg_temp.o('Play advantage and let the game go on', 'Antaa edun ja antaa pelin jatkua', 'Laisser l’avantage et laisser jouer', 'يطبّق قاعدة الأفضلية ويترك اللعب مستمرًا'), pg_temp.o('The referee must always stop play', 'Hänen on aina pysäytettävä peli', 'L’arbitre doit toujours arrêter le jeu', 'يجب أن يوقف اللعب دائمًا'),
  pg_temp.o('Give a penalty kick', 'Tuomita rangaistuspotkun', 'Accorder un penalty', 'يحتسب ركلة جزاء'), pg_temp.o('Restart with a dropped ball', 'Jatkaa pudotuspallolla', 'Reprendre par une balle à terre', 'يستأنف بكرة ساقطة'),
  pg_temp.o('The referee may let play continue when stopping it would not help the team that was fouled (advantage), and can still caution the player afterwards.', 'Tuomari voi antaa pelin jatkua, kun keskeytys ei hyödyttäisi rikottua joukkuetta (etu), ja voi silti varoittaa pelaajaa myöhemmin.', 'L’arbitre peut laisser jouer quand un arrêt ne profiterait pas à l’équipe fautée (avantage) et peut ensuite avertir le joueur.', 'يمكن للحكم ترك اللعب مستمرًا عندما لا يفيد إيقافه الفريق المتضرر (الأفضلية)، ويمكنه إنذار اللاعب لاحقًا.'), 'IFAB Laws of the Game, Law 5');

select pg_temp.q(pg_temp.o('A defender (not the goalkeeper) stops an obvious goal with a deliberate handball. What is the sanction?', 'Puolustaja (ei maalivahti) estää varman maalin tahallisella käsivirheellä. Mikä on rangaistus?', 'Un défenseur (pas le gardien) empêche un but évident par une main volontaire. Quelle sanction ?', 'مدافع (ليس الحارس) يمنع هدفًا محققًا بلمسة يد متعمدة. ما العقوبة؟'),
  pg_temp.o('Sending-off (red card)', 'Ulosajo (punainen kortti)', 'Exclusion (carton rouge)', 'الطرد (بطاقة حمراء)'), pg_temp.o('Caution (yellow card)', 'Varoitus (keltainen kortti)', 'Avertissement (carton jaune)', 'إنذار (بطاقة صفراء)'),
  pg_temp.o('No card, only the free kick', 'Ei korttia, vain vapaapotku', 'Pas de carton, seulement le coup franc', 'لا بطاقة، فقط الضربة الحرة'), pg_temp.o('A 10-minute time-out', '10 minuutin jäähy', 'Une exclusion de 10 minutes', 'إيقاف 10 دقائق'),
  pg_temp.o('Denying the opponents a goal or an obvious goal-scoring opportunity by a deliberate handball is a sending-off offence.', 'Maalin tai selvän maalintekotilanteen estäminen tahallisella käsivirheellä johtaa ulosajoon.', 'Empêcher un but ou une occasion de but manifeste par une main volontaire est passible d’exclusion.', 'منع هدف أو فرصة تسجيل محققة بلمسة يد متعمدة يستوجب الطرد.'), 'IFAB Laws of the Game, Law 12');

select pg_temp.q(pg_temp.o('The penalty taker plays the ball a second time before anyone else touches it. What happens?', 'Rangaistuspotkun laukoja koskettaa palloa toisen kerran ennen muita. Mitä tapahtuu?', 'Le tireur du penalty touche le ballon une deuxième fois avant tout autre joueur. Que se passe-t-il ?', 'يلمس منفذ ركلة الجزاء الكرة مرة ثانية قبل أن يلمسها أحد آخر. ماذا يحدث؟'),
  pg_temp.o('An indirect free kick to the defending team', 'Epäsuora vapaapotku puolustavalle joukkueelle', 'Coup franc indirect pour l’équipe qui défend', 'ضربة حرة غير مباشرة للفريق المدافع'), pg_temp.o('The goal counts if it goes in', 'Maali hyväksytään, jos pallo menee sisään', 'Le but compte s’il entre', 'يُحتسب الهدف إن دخلت الكرة'),
  pg_temp.o('The penalty is retaken', 'Rangaistuspotku uusitaan', 'Le penalty est retiré', 'تُعاد ركلة الجزاء'), pg_temp.o('A corner kick', 'Kulmapotku', 'Corner', 'ضربة ركنية'),
  pg_temp.o('The kicker may not touch the ball again until another player has: the defending team gets an indirect free kick.', 'Potkaisija ei saa koskea palloon uudelleen ennen kuin joku muu on koskenut: puolustava joukkue saa epäsuoran vapaapotkun.', 'Le tireur ne peut pas retoucher le ballon avant un autre joueur : coup franc indirect pour l’équipe qui défend.', 'لا يجوز للمنفذ لمس الكرة مجددًا قبل أن يلمسها لاعب آخر: ضربة حرة غير مباشرة للفريق المدافع.'), 'IFAB Laws of the Game, Law 14');

select pg_temp.q(pg_temp.o('A player leaves the field without the referee''s permission. What does the referee give?', 'Pelaaja poistuu kentältä ilman tuomarin lupaa. Mitä tuomari antaa?', 'Un joueur quitte le terrain sans la permission de l’arbitre. Que donne l’arbitre ?', 'يغادر لاعب الملعب دون إذن الحكم. ماذا يمنح الحكم؟'),
  pg_temp.o('A yellow card', 'Keltaisen kortin', 'Un carton jaune', 'بطاقة صفراء'), pg_temp.o('A red card', 'Punaisen kortin', 'Un carton rouge', 'بطاقة حمراء'),
  pg_temp.o('Nothing', 'Ei mitään', 'Rien', 'لا شيء'), pg_temp.o('A penalty to the other team', 'Rangaistuspotkun vastustajalle', 'Un penalty à l’adversaire', 'ركلة جزاء للفريق الآخر'),
  pg_temp.o('Deliberately leaving the field without the referee''s permission is a cautionable offence.', 'Kentältä poistuminen tarkoituksella ilman tuomarin lupaa on varoitukseen johtava rike.', 'Quitter délibérément le terrain sans la permission de l’arbitre est passible d’un avertissement.', 'مغادرة الملعب عمدًا دون إذن الحكم مخالفة تستوجب الإنذار.'), 'IFAB Laws of the Game, Law 12');

select pg_temp.q(pg_temp.o('A teammate deliberately kicks the ball back to the goalkeeper, who picks it up. What happens?', 'Joukkuetoveri potkaisee pallon tarkoituksella maalivahdille, joka ottaa sen käsiinsä. Mitä tapahtuu?', 'Un coéquipier passe volontairement le ballon au pied à son gardien, qui le prend à la main. Que se passe-t-il ?', 'يمرّر زميل الكرة عمدًا بقدمه إلى الحارس فيمسكها بيديه. ماذا يحدث؟'),
  pg_temp.o('An indirect free kick to the opponents', 'Epäsuora vapaapotku vastustajalle', 'Coup franc indirect pour l’adversaire', 'ضربة حرة غير مباشرة للخصم'), pg_temp.o('A penalty kick', 'Rangaistuspotku', 'Penalty', 'ركلة جزاء'),
  pg_temp.o('Nothing, it is allowed', 'Ei mitään, se on sallittua', 'Rien, c’est permis', 'لا شيء، هذا مسموح'), pg_temp.o('A direct free kick to the opponents', 'Suora vapaapotku vastustajalle', 'Coup franc direct pour l’adversaire', 'ضربة حرة مباشرة للخصم'),
  pg_temp.o('The goalkeeper may not handle a ball deliberately kicked to them by a teammate: indirect free kick to the opponents.', 'Maalivahti ei saa ottaa käsiinsä palloa, jonka joukkuetoveri on tarkoituksella potkaissut hänelle: epäsuora vapaapotku vastustajalle.', 'Le gardien ne peut pas prendre à la main un ballon que lui a volontairement passé un coéquipier au pied : coup franc indirect pour l’adversaire.', 'لا يجوز للحارس لمس كرة مرّرها له زميله عمدًا بالقدم: ضربة حرة غير مباشرة للخصم.'), 'IFAB Laws of the Game, Law 12');

select pg_temp.q(pg_temp.o('An attacker is level with the second-last defender when the ball is passed. Offside?', 'Hyökkääjä on samalla tasolla toiseksi viimeisen puolustajan kanssa, kun pallo syötetään. Paitsio?', 'Un attaquant est à la même hauteur que l’avant-dernier défenseur au moment de la passe. Hors-jeu ?', 'المهاجم على مستوى المدافع قبل الأخير لحظة التمرير. هل هو متسلل؟'),
  pg_temp.o('No, level is onside', 'Ei, samalla tasolla ei ole paitsiota', 'Non, à la même hauteur n’est pas hors-jeu', 'لا، المستوى نفسه ليس تسللًا'), pg_temp.o('Yes, always', 'Kyllä, aina', 'Oui, toujours', 'نعم، دائمًا'),
  pg_temp.o('Only in the penalty area', 'Vain rangaistusalueella', 'Seulement dans la surface', 'فقط في منطقة الجزاء'), pg_temp.o('The referee decides freely', 'Tuomari päättää vapaasti', 'L’arbitre décide librement', 'الحكم يقرر بحرية'),
  pg_temp.o('A player level with the second-last opponent (or the last two) is not in an offside position.', 'Pelaaja, joka on samalla tasolla toiseksi viimeisen vastustajan kanssa, ei ole paitsioasemassa.', 'Un joueur à la même hauteur que l’avant-dernier adversaire n’est pas en position de hors-jeu.', 'اللاعب الذي يكون على مستوى الخصم قبل الأخير ليس في موقف تسلل.'), 'IFAB Laws of the Game, Law 11');

select pg_temp.q(pg_temp.o('A player is in their own half when the ball is played to them. Can they be offside?', 'Pelaaja on omalla kenttäpuoliskollaan, kun hänelle syötetään. Voiko hän olla paitsiossa?', 'Un joueur est dans sa propre moitié quand on lui passe le ballon. Peut-il être hors-jeu ?', 'اللاعب في نصف ملعبه لحظة تمرير الكرة إليه. هل يمكن أن يكون متسللًا؟'),
  pg_temp.o('No', 'Ei', 'Non', 'لا'), pg_temp.o('Yes', 'Kyllä', 'Oui', 'نعم'),
  pg_temp.o('Only if behind all defenders', 'Vain jos hän on kaikkien puolustajien takana', 'Seulement derrière tous les défenseurs', 'فقط إذا كان خلف كل المدافعين'), pg_temp.o('Only from a free kick', 'Vain vapaapotkusta', 'Seulement sur coup franc', 'فقط من ضربة حرة'),
  pg_temp.o('A player cannot be in an offside position in their own half of the field.', 'Pelaaja ei voi olla paitsioasemassa omalla kenttäpuoliskollaan.', 'Un joueur ne peut pas être en position de hors-jeu dans sa propre moitié de terrain.', 'لا يمكن أن يكون اللاعب في موقف تسلل في نصف ملعبه.'), 'IFAB Laws of the Game, Law 11');

select pg_temp.q(pg_temp.o('Can a goal be scored directly from a corner kick?', 'Voiko kulmapotkusta tehdä maalin suoraan?', 'Peut-on marquer directement sur corner ?', 'هل يمكن تسجيل هدف مباشرة من ضربة ركنية؟'),
  pg_temp.o('Yes, against the opponents', 'Kyllä, vastustajan maaliin', 'Oui, contre l’adversaire', 'نعم، في مرمى الخصم'), pg_temp.o('No, never', 'Ei koskaan', 'Non, jamais', 'لا، أبدًا'),
  pg_temp.o('Only with a header', 'Vain puskulla', 'Seulement de la tête', 'فقط بضربة رأس'), pg_temp.o('Only if the goalkeeper touches it', 'Vain jos maalivahti koskettaa', 'Seulement si le gardien le touche', 'فقط إذا لمسها الحارس'),
  pg_temp.o('A goal may be scored directly from a corner kick, but only against the opponents.', 'Kulmapotkusta voi tehdä maalin suoraan, mutta vain vastustajan maaliin.', 'On peut marquer directement sur corner, mais seulement contre l’adversaire.', 'يمكن التسجيل مباشرة من ضربة ركنية، لكن في مرمى الخصم فقط.'), 'IFAB Laws of the Game, Law 17');

select pg_temp.q(pg_temp.o('A goal kick goes straight into the kicker''s own goal. What is the restart?', 'Maalipotku menee suoraan potkaisijan omaan maaliin. Miten peli jatkuu?', 'Un coup de pied de but entre directement dans le but de l’équipe qui le joue. Quelle reprise ?', 'دخلت ضربة المرمى مباشرة مرمى الفريق المنفذ. كيف يُستأنف اللعب؟'),
  pg_temp.o('A corner kick to the opponents', 'Kulmapotku vastustajalle', 'Corner pour l’adversaire', 'ضربة ركنية للخصم'), pg_temp.o('An own goal', 'Oma maali', 'But contre son camp', 'هدف في المرمى الخاص'),
  pg_temp.o('The goal kick is retaken', 'Maalipotku uusitaan', 'Le coup de pied de but est rejoué', 'تُعاد ضربة المرمى'), pg_temp.o('A penalty kick', 'Rangaistuspotku', 'Penalty', 'ركلة جزاء'),
  pg_temp.o('No own goal can be scored directly from a goal kick: if it enters the kicker''s goal, the opponents get a corner kick.', 'Maalipotkusta ei voi syntyä omaa maalia suoraan: jos pallo menee potkaisijan maaliin, vastustaja saa kulmapotkun.', 'Pas de but contre son camp directement sur un coup de pied de but : l’adversaire obtient un corner.', 'لا يُحتسب هدف في المرمى الخاص مباشرة من ضربة المرمى: يحصل الخصم على ضربة ركنية.'), 'IFAB Laws of the Game, Law 16');

select pg_temp.q(pg_temp.o('Play is stopped for an injury while the ball is in the defending team''s penalty area. Who gets the dropped ball?', 'Peli keskeytetään loukkaantumisen takia pallon ollessa puolustavan joukkueen rangaistusalueella. Kuka saa pudotuspallon?', 'Le jeu est arrêté pour une blessure alors que le ballon est dans la surface de l’équipe qui défend. Qui reçoit la balle à terre ?', 'أوقف اللعب لإصابة والكرة داخل منطقة جزاء الفريق المدافع. لمن تكون الكرة الساقطة؟'),
  pg_temp.o('The defending goalkeeper', 'Puolustavan joukkueen maalivahti', 'Le gardien de l’équipe qui défend', 'حارس الفريق المدافع'), pg_temp.o('The attacking team', 'Hyökkäävä joukkue', 'L’équipe qui attaque', 'الفريق المهاجم'),
  pg_temp.o('Both teams contest it', 'Molemmat joukkueet kamppailevat', 'Les deux équipes se la disputent', 'يتنافس عليها الفريقان'), pg_temp.o('The team that is behind in the score', 'Tappiolla oleva joukkue', 'L’équipe menée au score', 'الفريق المتأخر في النتيجة'),
  pg_temp.o('In the penalty area the ball is dropped for the defending goalkeeper; elsewhere for the team that last touched it.', 'Rangaistusalueella pallo pudotetaan puolustavan joukkueen maalivahdille, muualla joukkueelle, joka viimeksi kosketti palloa.', 'Dans la surface, la balle est donnée au gardien qui défend ; ailleurs, à l’équipe qui l’a touchée en dernier.', 'داخل منطقة الجزاء تُسقط الكرة لحارس الفريق المدافع، وفي غيرها للفريق الذي لمسها آخر مرة.'), 'IFAB Laws of the Game, Law 8');

select pg_temp.q(pg_temp.o('A player spits at an opponent. What is the sanction?', 'Pelaaja sylkee vastustajaa kohti. Mikä on rangaistus?', 'Un joueur crache sur un adversaire. Quelle sanction ?', 'لاعب يبصق على خصم. ما العقوبة؟'),
  pg_temp.o('Sending-off (red card)', 'Ulosajo (punainen kortti)', 'Exclusion (carton rouge)', 'الطرد (بطاقة حمراء)'), pg_temp.o('Caution (yellow card)', 'Varoitus (keltainen kortti)', 'Avertissement (carton jaune)', 'إنذار (بطاقة صفراء)'),
  pg_temp.o('Only a free kick', 'Vain vapaapotku', 'Seulement un coup franc', 'ضربة حرة فقط'), pg_temp.o('A warning without a card', 'Huomautus ilman korttia', 'Un rappel à l’ordre sans carton', 'تنبيه دون بطاقة'),
  pg_temp.o('Spitting at someone is a sending-off offence.', 'Sylkeminen toista kohti johtaa ulosajoon.', 'Cracher sur quelqu’un est passible d’exclusion.', 'البصق على أي شخص مخالفة تستوجب الطرد.'), 'IFAB Laws of the Game, Law 12');

select pg_temp.q(pg_temp.o('Who decides how much time is added at the end of each half?', 'Kuka päättää, kuinka paljon lisäaikaa kummankin puoliajan lopussa pelataan?', 'Qui décide du temps additionnel à la fin de chaque mi-temps ?', 'من يقرر الوقت المضاف في نهاية كل شوط؟'),
  pg_temp.o('The referee', 'Päätuomari', 'L’arbitre', 'الحكم'), pg_temp.o('The two captains', 'Joukkueiden kapteenit', 'Les deux capitaines', 'القائدان'),
  pg_temp.o('The home team', 'Kotijoukkue', 'L’équipe qui reçoit', 'الفريق المضيف'), pg_temp.o('It is always 3 minutes', 'Se on aina 3 minuuttia', 'C’est toujours 3 minutes', 'دائمًا 3 دقائق'),
  pg_temp.o('The referee adds time for substitutions, injuries, time-wasting and other stoppages.', 'Tuomari lisää aikaa vaihdoista, loukkaantumisista, ajan haaskaamisesta ja muista keskeytyksistä.', 'L’arbitre ajoute le temps perdu : remplacements, blessures, gain de temps et autres arrêts.', 'يضيف الحكم الوقت الضائع بسبب التبديلات والإصابات وإضاعة الوقت وغيرها.'), 'IFAB Laws of the Game, Law 7');

select pg_temp.q(pg_temp.o('A player takes off their shirt to celebrate a goal. What happens?', 'Pelaaja riisuu paitansa maalia juhliessaan. Mitä tapahtuu?', 'Un joueur enlève son maillot pour célébrer un but. Que se passe-t-il ?', 'يخلع لاعب قميصه احتفالًا بهدف. ماذا يحدث؟'),
  pg_temp.o('A yellow card', 'Keltainen kortti', 'Un carton jaune', 'بطاقة صفراء'), pg_temp.o('The goal is cancelled', 'Maali hylätään', 'Le but est annulé', 'يُلغى الهدف'),
  pg_temp.o('A red card', 'Punainen kortti', 'Un carton rouge', 'بطاقة حمراء'), pg_temp.o('Nothing', 'Ei mitään', 'Rien', 'لا شيء'),
  pg_temp.o('Removing the shirt (or covering the head with it) when celebrating is a cautionable offence; the goal still counts.', 'Paidan riisuminen tai pään peittäminen sillä juhlinnassa johtaa varoitukseen; maali kuitenkin hyväksytään.', 'Enlever son maillot (ou s’en couvrir la tête) pour célébrer vaut un avertissement ; le but reste valable.', 'خلع القميص (أو تغطية الرأس به) عند الاحتفال يستوجب الإنذار؛ ويبقى الهدف صحيحًا.'), 'IFAB Laws of the Game, Law 12');

select pg_temp.q(pg_temp.o('How long is a normal adult match?', 'Kuinka pitkä on tavallinen aikuisten ottelu?', 'Quelle est la durée d’un match normal chez les adultes ?', 'كم مدة المباراة العادية للكبار؟'),
  pg_temp.o('Two halves of 45 minutes', 'Kaksi 45 minuutin puoliaikaa', 'Deux mi-temps de 45 minutes', 'شوطان مدة كل منهما 45 دقيقة'), pg_temp.o('Two halves of 40 minutes', 'Kaksi 40 minuutin puoliaikaa', 'Deux mi-temps de 40 minutes', 'شوطان مدة كل منهما 40 دقيقة'),
  pg_temp.o('Four quarters of 20 minutes', 'Neljä 20 minuutin neljännestä', 'Quatre quarts-temps de 20 minutes', 'أربعة أرباع مدة كل منها 20 دقيقة'), pg_temp.o('Two halves of 50 minutes', 'Kaksi 50 minuutin puoliaikaa', 'Deux mi-temps de 50 minutes', 'شوطان مدة كل منهما 50 دقيقة'),
  pg_temp.o('A match lasts two equal halves of 45 minutes, unless the competition rules agree otherwise.', 'Ottelu kestää kaksi 45 minuutin puoliaikaa, ellei kilpailumääräyksissä sovita toisin.', 'Un match dure deux mi-temps de 45 minutes, sauf accord différent du règlement de la compétition.', 'تتكون المباراة من شوطين متساويين مدة كل منهما 45 دقيقة، ما لم تنص لوائح المسابقة على غير ذلك.'), 'IFAB Laws of the Game, Law 7');

select pg_temp.q(pg_temp.o('What is the circumference of a size-5 match ball?', 'Mikä on koon 5 ottelupallon ympärysmitta?', 'Quelle est la circonférence d’un ballon de taille 5 ?', 'ما محيط كرة المباراة مقاس 5؟'),
  pg_temp.o('68–70 cm', '68–70 cm', '68–70 cm', '68–70 سم'), pg_temp.o('60–62 cm', '60–62 cm', '60–62 cm', '60–62 سم'),
  pg_temp.o('74–76 cm', '74–76 cm', '74–76 cm', '74–76 سم'), pg_temp.o('80–82 cm', '80–82 cm', '80–82 cm', '80–82 سم'),
  pg_temp.o('The ball is spherical, with a circumference of 68–70 cm (27–28 in).', 'Pallo on pyöreä ja sen ympärysmitta on 68–70 cm.', 'Le ballon est sphérique, d’une circonférence de 68 à 70 cm.', 'الكرة كروية ومحيطها بين 68 و70 سم.'), 'IFAB Laws of the Game, Law 2');

-- ---------- more club facts ----------
create or replace function public.quiz_club_facts() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_latest int; v_scorers jsonb; v_leagues jsonb; v_founded int; v_win jsonb; v_opponents jsonb; v_position jsonb; v_first int; v_cups int;
        ladder text[] := array['Veikkausliiga', 'Ykkösliiga', 'Ykkönen', 'Kakkonen', 'Kolmonen', 'Nelonen', 'Vitonen', 'Kutonen', 'Seiska'];
begin
  if not app.is_active() then raise exception 'members only' using errcode = '42501'; end if;
  select max(c.season) into v_latest from federation_competitions c join federation_player_stats s on s.competition_external_id = c.external_id
   where c.kind in ('league', 'cup') and c.show_publicly;
  select coalesce(jsonb_agg(jsonb_build_object('name', x.display_name, 'goals', x.goals) order by x.goals desc, x.display_name), '[]') into v_scorers from (
    select fp.display_name, sum(s.goals)::int as goals
    from federation_player_stats s
    join federation_competitions c on c.external_id = s.competition_external_id and c.kind in ('league', 'cup') and c.show_publicly and c.season >= v_latest - 1
    join federation_players fp on fp.external_id = s.player_external_id
    join federation_teams t on t.external_id = fp.team_external_id and t.is_club
    left join players p on p.id = fp.player_id
    where not fp.hidden and not coalesce(p.website_hidden, false)
    group by fp.external_id, fp.display_name having sum(s.goals) > 0
    order by goals desc, fp.display_name limit 6) x;
  select coalesce(jsonb_agg(distinct l.name), '[]') into v_leagues from (
    select n as name from federation_competitions c, unnest(ladder) n where c.kind = 'league' and c.category ilike '%' || n || '%') l;
  select (value ->> 'founded')::int into v_founded from site_settings where key = 'club';
  -- the club's games of the last two seasons (league and cup), from the club's side
  with g as (
    select c.season, case when h.is_club then m.away_name else m.home_name end as opponent,
           case when h.is_club then m.home_goals else m.away_goals end as gf, case when h.is_club then m.away_goals else m.home_goals end as ga, m.kickoff_at
    from federation_matches m
    join federation_competitions c on c.external_id = m.competition_external_id and c.kind in ('league', 'cup') and c.show_publicly
    left join federation_teams h on h.external_id = m.home_external_id
    left join federation_teams a on a.external_id = m.away_external_id
    where m.status = 'played' and m.home_goals is not null and (coalesce(h.is_club, false) <> coalesce(a.is_club, false))
      and c.season >= (select max(season) from federation_competitions where kind = 'league') - 1
  )
  select (select to_jsonb(w) from (select opponent, gf, ga, season from g where gf > ga order by gf - ga desc, gf desc, kickoff_at desc limit 1) w
           where (select count(*) from g where gf - ga = w.gf - w.ga and gf = w.gf) = 1),
         (select coalesce(jsonb_agg(distinct opponent), '[]') from g)
    into v_win, v_opponents;
  select to_jsonb(s) into v_position from (
    select st.position, (select count(*) from public_standings x where x.competition_external_id = st.competition_external_id) as teams, st.category, st.season, st.played
    from public_standings st where st.is_club and st.played > 0 order by st.season desc, st.played desc limit 1) s;
  select min(c.season) into v_first from federation_competitions c where c.kind = 'league' and c.season is not null;
  select count(distinct c.season) into v_cups from federation_competitions c where c.kind = 'cup' and c.season is not null;
  return jsonb_build_object('scorers', v_scorers, 'seasons', case when v_latest is null then null else jsonb_build_array(v_latest - 1, v_latest) end,
    'leagues', v_leagues, 'ladder', to_jsonb(ladder), 'founded', v_founded, 'biggest_win', v_win, 'opponents', v_opponents,
    'position', v_position, 'first_league_season', v_first, 'cup_seasons', v_cups);
end $$;
revoke all on function public.quiz_club_facts() from public, anon;
grant execute on function public.quiz_club_facts() to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.38.0','feature','More quiz questions, quiz editor',
  'Admins manage the quiz in Admin → Quiz (add, edit and translate questions, switch them on or off). 21 more Laws of the Game questions and new club questions: biggest win, league position, first Palloliitto season, Finnish Cup seasons.','2026-11-18')
on conflict (version) do nothing;


-- ===== 20260101000051_signin_log.sql =====
-- 0051 Sign-in log (release 0.39.0).
-- Admin → Sign-in help gets a summary of sign-ins: successes, failures and why (wrong password, email not confirmed,
-- waiting for approval, suspended, overdue fees, too many attempts), password-reset requests and whether Supabase could
-- send the email. The app's sign-in pages report each attempt through public.log_signin(); nobody can read the log
-- except admins. Kept 90 days. Passwords are never logged.
--  * A success can only be logged for one's own account (the signed-in user).
--  * Failures and reset requests come from the public sign-in pages, so they are accepted without a session; each email
--    address is capped at 20 entries per 10 minutes and the whole log at 300 per minute, so a flood cannot fill it.
--  * The email typed is kept, so an admin also sees attempts with a mistyped address (no account).

create table signin_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  profile_id uuid references profiles(id) on delete cascade,
  email text check (char_length(email) <= 254),
  method text not null check (method in ('password', 'google', 'facebook', 'link', 'reset')),
  outcome text not null check (outcome in ('ok', 'wrong_password', 'not_confirmed', 'pending', 'suspended', 'fee_blocked',
                                           'rate_limited', 'error', 'reset_sent', 'reset_failed', 'reset_rate_limited')),
  detail text check (char_length(detail) <= 120),
  check (profile_id is not null or email is not null)
);
create index on signin_events (created_at desc);
create index on signin_events (profile_id, created_at desc);
create index on signin_events (email, created_at desc);
alter table signin_events enable row level security;
create policy admin_read on signin_events for select to authenticated using (app.is_admin());
revoke all on signin_events from anon;

create or replace function public.log_signin(p_email text, p_method text, p_outcome text, p_detail text default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_email text := nullif(lower(trim(p_email)), ''); v_profile uuid;
begin
  if p_method not in ('password', 'google', 'facebook', 'link', 'reset') then raise exception 'unknown method' using errcode = '22023'; end if;
  if p_outcome = 'ok' then
    -- only for oneself
    if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
    select id, email into v_profile, v_email from profiles where id = auth.uid();
    if v_profile is null then return; end if;
  else
    if p_outcome not in ('wrong_password', 'not_confirmed', 'pending', 'suspended', 'fee_blocked', 'rate_limited', 'error',
                         'reset_sent', 'reset_failed', 'reset_rate_limited') then raise exception 'unknown outcome' using errcode = '22023'; end if;
    if v_email is null or char_length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+$' then raise exception 'email needed' using errcode = '22023'; end if;
    if (select count(*) from signin_events where email = v_email and created_at > now() - interval '10 minutes') >= 20
       or (select count(*) from signin_events where created_at > now() - interval '1 minute') >= 300 then return; end if;
    select id into v_profile from profiles where lower(email) = v_email limit 1;
  end if;
  insert into signin_events (profile_id, email, method, outcome, detail)
  values (v_profile, v_email, p_method, p_outcome, left(nullif(trim(p_detail), ''), 120));
end $$;
revoke all on function public.log_signin(text, text, text, text) from public;
grant execute on function public.log_signin(text, text, text, text) to anon, authenticated;

-- What Supabase Auth itself recorded for a member (sign-ins, reset and confirmation emails requested, password changes),
-- when the project keeps its Auth audit log in the database. Admins only; an empty list when the log is not available.
create or replace function public.signin_auth_log(p_profile uuid, p_limit int default 20)
returns table (created_at timestamptz, action text, provider text)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if to_regclass('auth.audit_log_entries') is null then return; end if;
  begin
  return query execute
    'select e.created_at, e.payload ->> ''action'', e.payload -> ''traits'' ->> ''provider''
       from auth.audit_log_entries e
      where e.payload ->> ''actor_id'' = $1::text
        and e.payload ->> ''action'' in (''login'', ''user_recovery_requested'', ''user_confirmation_requested'', ''user_signedup'',
                                         ''user_updated_password'', ''user_modified'', ''logout'', ''user_reauthenticate_requested'')
      order by e.created_at desc limit $2'
    using p_profile, least(greatest(p_limit, 1), 100);
  exception when insufficient_privilege or undefined_table then return;  -- the Auth log is not readable here
  end;
end $$;
revoke all on function public.signin_auth_log(uuid, int) from public, anon;
grant execute on function public.signin_auth_log(uuid, int) to authenticated;

-- 90 days, then removed
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('afrofoot-signin-log-cleanup', '23 3 * * *', $c$delete from public.signin_events where created_at < now() - interval '90 days'$c$);
  end if;
exception when others then raise notice 'Could not schedule the sign-in log clean-up (%). Enable pg_cron under Database > Extensions and run this file again.', sqlerrm;
end $$;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.39.0','feature','Sign-in log',
  'Admin → Sign-in help shows a summary of sign-ins over 1–90 days: successes, failures and their reasons, password-reset emails and whether they could be sent, members having trouble, and each member''s recent attempts. Kept 90 days.','2026-11-18')
on conflict (version) do nothing;


-- ===== 20260101000052_contract_signatory.sql =====
-- 0052 Who signs contracts for the club (release 0.41.0).
-- Admin → Contracts → settings get the club's signatory: a name and a title (e.g. "General Manager"), kept in
-- site_settings 'contracts' as signatory_name / signatory_title. When an admin countersigns, the contract records that
-- name and title as the club's signature (the admin who clicked stays in club_signed_by and the audit log). Without a
-- signatory the admin's own name is used, as before. Signatures stay frozen once made.

alter table player_contracts add column club_signed_title text check (char_length(club_signed_title) between 1 and 80);

-- Runs after app.guard_contract (triggers on the same event fire in name order: guard, guard_signatory).
create function app.contract_signatory() returns trigger language plpgsql security definer set search_path = public as $$
declare v_name text; v_title text;
begin
  if tg_op = 'INSERT' then new.club_signed_title := null; return new; end if;
  if new.status = 'active' and old.status is distinct from 'active' then
    select nullif(trim(value ->> 'signatory_name'), ''), nullif(trim(value ->> 'signatory_title'), '')
      into v_name, v_title from site_settings where key = 'contracts';
    if char_length(v_name) between 2 and 160 then new.club_signed_name := v_name; end if;
    new.club_signed_title := left(v_title, 80);
  elsif new.club_signed_title is distinct from old.club_signed_title then
    raise exception 'Signatures cannot be edited' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger guard_signatory before insert or update on player_contracts for each row execute function app.contract_signatory();

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.41.0','feature','Club signatory and contract footer',
  'Admin → Contracts → settings: the name and title of the person who signs contracts for the club, used when an admin countersigns. Contract PDFs have a footer with the club''s details on every page.','2026-11-18')
on conflict (version) do nothing;


-- ===== 20260101000053_past_due_lines.sql =====
-- 0053 Past-due amounts on invoices (release 0.42.0).
-- Admin → Invoices: on an unpaid invoice an admin adds a line for an amount still owed from an earlier season (typed in
-- by hand, e.g. "Unpaid balance, season 2025 – EUR 60"). The invoice total grows by that amount; the line can be removed
-- again while the invoice is unpaid. Both go through security-definer functions so the line and the total always change
-- together, and both are in the audit log (payments and payment_lines are audited).

alter table payment_lines add column kind text not null default 'fee' check (kind in ('fee', 'past_due'));

create function public.add_past_due(p_payment uuid, p_description text, p_amount_cents int) returns uuid
language plpgsql security definer set search_path = public as $$
declare p payments; v_desc text := trim(p_description); v_pos int; v_line uuid;
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_amount_cents is null or p_amount_cents < 1 or p_amount_cents > 500000 then raise exception 'amount between EUR 0.01 and 5000' using errcode = '22023'; end if;
  if char_length(v_desc) not between 3 and 200 then raise exception 'description 3–200 characters' using errcode = '22023'; end if;
  select * into p from payments where id = p_payment for update;
  if p.id is null or p.invoice_number is null then raise exception 'not an invoice' using errcode = '22023'; end if;
  if p.status not in ('pending', 'failed') then raise exception 'only unpaid invoices can change' using errcode = 'check_violation'; end if;
  -- an invoice from before invoice lines existed gets its original amount as a first line, so the PDF keeps showing it
  if not exists (select 1 from payment_lines where payment_id = p.id) then
    insert into payment_lines (payment_id, position, description, line_date, unit_price_cents) values (p.id, 1, 'Membership fees', p.due_on, p.amount_cents);
  end if;
  select coalesce(max(position), 0) + 1 into v_pos from payment_lines where payment_id = p.id;
  if v_pos > 100 then raise exception 'too many lines' using errcode = 'check_violation'; end if;
  insert into payment_lines (payment_id, position, description, line_date, unit_price_cents, kind)
  values (p.id, v_pos, v_desc, null, p_amount_cents, 'past_due') returning id into v_line;
  update payments set amount_cents = amount_cents + p_amount_cents, updated_at = now() where id = p.id;
  return v_line;
end $$;
revoke all on function public.add_past_due(uuid, text, int) from public, anon;
grant execute on function public.add_past_due(uuid, text, int) to authenticated;

create function public.remove_past_due(p_line uuid) returns void
language plpgsql security definer set search_path = public as $$
declare l payment_lines; p payments;
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  select * into l from payment_lines where id = p_line;
  if l.id is null or l.kind <> 'past_due' then raise exception 'not a past-due line' using errcode = '22023'; end if;
  select * into p from payments where id = l.payment_id for update;
  if p.status not in ('pending', 'failed') then raise exception 'only unpaid invoices can change' using errcode = 'check_violation'; end if;
  delete from payment_lines where id = l.id;
  update payments set amount_cents = amount_cents - l.unit_price_cents, updated_at = now() where id = p.id;
end $$;
revoke all on function public.remove_past_due(uuid) from public, anon;
grant execute on function public.remove_past_due(uuid) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.42.0','feature','Past-due amounts on invoices',
  'Admin → Invoices: add an amount still owed from an earlier season to an unpaid invoice, as its own line with your own description. The total, the PDF and the bank barcode follow; the line can be removed while the invoice is unpaid.','2026-11-18')
on conflict (version) do nothing;


-- ===== 20260101000054_finance.sql =====
-- 0054 Finance: player balances, income projection, season budget and expenses (release 0.43.0).
-- Admin → Finance groups everything about money: an overview for a season (income projected from player invoices,
-- budgeted and actual costs per category, the expected result), each player's balance, the invoices, and the expenses.
-- An invoice belongs to a season through its membership; an invoice without a membership by its due date.
-- Cost categories: team fees, field booking, kits, league fees, licences, other (the unused 0005 categories are mapped).

-- ===== Cost categories =====
alter table expenses drop constraint if exists expenses_category_check;
update expenses set category = case category when 'equipment' then 'kits' when 'pitch' then 'field_booking' when 'league_fees' then 'league_fees' else 'other' end;
alter table expenses
  add constraint expenses_category_check check (category in ('team_fees', 'field_booking', 'kits', 'league_fees', 'licences', 'other')),
  add constraint expenses_amount_max check (amount_cents <= 10000000),
  add constraint expenses_description_len check (description is null or char_length(description) between 1 and 200);
create index if not exists expenses_season_idx on expenses (season_id, incurred_on);

-- ===== Budget: one planned amount per season and category =====
create table season_budgets (
  season_id uuid not null references seasons(id) on delete cascade,
  category text not null check (category in ('team_fees', 'field_booking', 'kits', 'league_fees', 'licences', 'other')),
  amount_cents int not null check (amount_cents between 0 and 10000000),
  note text check (note is null or char_length(note) between 1 and 200),
  updated_at timestamptz not null default now(),
  primary key (season_id, category)
);
alter table season_budgets enable row level security;
create policy admin_all on season_budgets for all to authenticated using (app.is_admin()) with check (app.is_admin());
revoke all on season_budgets from anon;
create trigger audit after insert or update or delete on season_budgets for each row execute function app.audit();

-- ===== Which season an invoice belongs to =====
create function app.payment_in_season(p payments, s seasons) returns boolean language sql stable as $$
  select case when p.membership_id is not null then exists (select 1 from memberships m where m.id = p.membership_id and m.season_id = s.id)
              else coalesce(p.due_on, p.created_at::date) between s.starts_on and s.ends_on end
$$;

-- ===== Each player's balance (admins) =====
-- invoiced / paid / open / overdue for the season, plus everything still unpaid from any season (balance).
create function public.finance_balances(p_season uuid) returns table (
  player_id uuid, first_name text, last_name text, invoiced_cents bigint, paid_cents bigint, open_cents bigint, overdue_cents bigint,
  balance_cents bigint, oldest_due date, last_paid_at timestamptz, invoices int)
language plpgsql stable security definer set search_path = public as $$
declare s seasons; v_today date := (now() at time zone 'Europe/Helsinki')::date;
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  select * into s from seasons where id = p_season;
  if s.id is null then raise exception 'unknown season' using errcode = '22023'; end if;
  return query
  with mine as (
    select p.*, app.payment_in_season(p, s) as in_season from payments p where p.status in ('pending', 'failed', 'paid')
  )
  select pl.id, pl.first_name, pl.last_name,
         coalesce(sum(m.amount_cents) filter (where m.in_season), 0)::bigint,
         coalesce(sum(m.amount_cents) filter (where m.in_season and m.status = 'paid'), 0)::bigint,
         coalesce(sum(m.amount_cents) filter (where m.in_season and m.status <> 'paid' and (m.due_on is null or m.due_on >= v_today)), 0)::bigint,
         coalesce(sum(m.amount_cents) filter (where m.in_season and m.status <> 'paid' and m.due_on < v_today), 0)::bigint,
         coalesce(sum(m.amount_cents) filter (where m.status <> 'paid'), 0)::bigint,
         min(m.due_on) filter (where m.status <> 'paid'),
         max(m.paid_at),
         (count(m.id) filter (where m.in_season))::int
  from players pl
  left join mine m on m.player_id = pl.id
  where exists (select 1 from memberships ms where ms.player_id = pl.id and ms.season_id = s.id) or exists (select 1 from mine x where x.player_id = pl.id and (x.in_season or x.status <> 'paid'))
  group by pl.id, pl.first_name, pl.last_name;
end $$;
revoke all on function public.finance_balances(uuid) from public, anon;
grant execute on function public.finance_balances(uuid) to authenticated;

-- ===== Income projection for a season (admins) =====
-- collected (paid), outstanding (issued, unpaid; of which overdue) and scheduled: the invoices the nightly job will
-- still issue for active, automatically renewed memberships of the season up to its end (same rules as 0027), by month.
create function public.finance_projection(p_season uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s seasons; v_today date := (now() at time zone 'Europe/Helsinki')::date; m record; d date; step int; n int;
        v_sched jsonb := '{}'::jsonb; v_sched_total bigint := 0; v_sched_count int := 0; k text;
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  select * into s from seasons where id = p_season;
  if s.id is null then raise exception 'unknown season' using errcode = '22023'; end if;
  for m in
    select ms.next_due_on, ms.ends_on, mp.amount_cents, mp.period from memberships ms join membership_plans mp on mp.id = ms.plan_id
    where ms.season_id = s.id and ms.status = 'active' and ms.auto_renew and ms.next_due_on is not null
      and mp.amount_cents > 0 and mp.period in ('month', 'quarter', 'year', 'season')
  loop
    step := case m.period when 'month' then 1 when 'quarter' then 3 when 'year' then 12 end;
    d := m.next_due_on; n := 0;
    while d is not null and d <= s.ends_on and (m.ends_on is null or d <= m.ends_on) and n < 60 loop
      k := to_char(d, 'YYYY-MM');
      v_sched := jsonb_set(v_sched, array[k], to_jsonb(coalesce((v_sched ->> k)::bigint, 0) + m.amount_cents));
      v_sched_total := v_sched_total + m.amount_cents; v_sched_count := v_sched_count + 1; n := n + 1;
      d := case when step is null then null else (d + make_interval(months => step))::date end;
    end loop;
  end loop;
  return (
    with inv as (
      select p.amount_cents, p.status, p.due_on, to_char(coalesce(p.due_on, p.created_at::date), 'YYYY-MM') as month
      from payments p where p.status in ('pending', 'failed', 'paid') and app.payment_in_season(p, s)
    ), months as (
      select month from inv union select key from jsonb_each_text(v_sched)
    )
    select jsonb_build_object(
      'season', jsonb_build_object('id', s.id, 'name', s.name, 'starts_on', s.starts_on, 'ends_on', s.ends_on),
      'collected', coalesce((select sum(amount_cents) from inv where status = 'paid'), 0),
      'outstanding', coalesce((select sum(amount_cents) from inv where status <> 'paid'), 0),
      'overdue', coalesce((select sum(amount_cents) from inv where status <> 'paid' and due_on < v_today), 0),
      'invoices', (select count(*) from inv),
      'scheduled', v_sched_total, 'scheduled_count', v_sched_count,
      'by_month', coalesce((select jsonb_agg(jsonb_build_object(
          'month', mo.month,
          'collected', coalesce((select sum(amount_cents) from inv where inv.month = mo.month and status = 'paid'), 0),
          'outstanding', coalesce((select sum(amount_cents) from inv where inv.month = mo.month and status <> 'paid'), 0),
          'scheduled', coalesce((v_sched ->> mo.month)::bigint, 0)) order by mo.month) from months mo), '[]'::jsonb)
    ));
end $$;
revoke all on function public.finance_projection(uuid) from public, anon;
grant execute on function public.finance_projection(uuid) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.43.0','feature','Finance',
  'Admin → Finance: an overview per season (income projected from player invoices, budget and actual costs for team fees, field booking, kits, league fees, licences and other, the expected result), each player''s balance, the invoices and the expenses, grouped in one menu.','2026-11-18')
on conflict (version) do nothing;


-- ===== 20260101000055_balance_invoices.sql =====
-- 0055 Balance invoices (release 0.44.0).
-- Admin → Finance → Invoices → "New balance invoices": an admin bills one player for amounts typed in by hand, one row
-- per item with its season (e.g. "Balance 2024", "Player licence 2026"). Each row becomes its own invoice (own number,
-- reference and PDF), so the player sees them as separate invoices and pays them separately; the Membership tab shows
-- what makes up their total balance. An invoice can now carry its season (payments.season_id), which the Finance pages
-- use before the membership and the due date.

alter table payments add column season_id uuid references seasons(id) on delete set null;
create index on payments (season_id);
alter table payment_lines drop constraint if exists payment_lines_kind_check;
alter table payment_lines add constraint payment_lines_kind_check check (kind in ('fee', 'past_due', 'balance'));

-- An invoice belongs to its own season when it has one, else to its membership's, else to the season of its due date.
create or replace function app.payment_in_season(p payments, s seasons) returns boolean language sql stable as $$
  select case when p.season_id is not null then p.season_id = s.id
              when p.membership_id is not null then exists (select 1 from memberships m where m.id = p.membership_id and m.season_id = s.id)
              else coalesce(p.due_on, p.created_at::date) between s.starts_on and s.ends_on end
$$;

-- p_items: [{"season_id": uuid|null, "description": text, "amount_cents": int}, …], 1–10 items. Returns the new invoice ids.
create function public.create_balance_invoices(p_player uuid, p_due date, p_items jsonb) returns uuid[]
language plpgsql security definer set search_path = public as $$
declare it jsonb; v_desc text; v_amount int; v_season uuid; v_pay uuid; v_ids uuid[] := '{}'; v_today date := (now() at time zone 'Europe/Helsinki')::date;
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if not exists (select 1 from players where id = p_player) then raise exception 'unknown player' using errcode = '22023'; end if;
  if p_due is null or p_due < v_today - 365 or p_due > v_today + 365 then raise exception 'due date within a year' using errcode = '22023'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 10 then raise exception '1 to 10 items' using errcode = '22023'; end if;
  for it in select * from jsonb_array_elements(p_items) loop
    v_desc := trim(it ->> 'description');
    v_amount := (it ->> 'amount_cents')::int;
    v_season := nullif(it ->> 'season_id', '')::uuid;
    if char_length(coalesce(v_desc, '')) not between 3 and 200 then raise exception 'description 3–200 characters' using errcode = '22023'; end if;
    if v_amount is null or v_amount < 1 or v_amount > 500000 then raise exception 'amount between EUR 0.01 and 5000' using errcode = '22023'; end if;
    if v_season is not null and not exists (select 1 from seasons where id = v_season) then raise exception 'unknown season' using errcode = '22023'; end if;
    insert into payments (player_id, amount_cents, method, status, due_on, invoice_sent_at, notes, season_id, recorded_by)
    values (p_player, v_amount, 'invoice', 'pending', p_due, now(), 'balance invoice', v_season, auth.uid()) returning id into v_pay;
    insert into payment_lines (payment_id, position, description, line_date, unit_price_cents, kind) values (v_pay, 1, v_desc, null, v_amount, 'balance');
    v_ids := v_ids || v_pay;
  end loop;
  return v_ids;
end $$;
revoke all on function public.create_balance_invoices(uuid, date, jsonb) from public, anon;
grant execute on function public.create_balance_invoices(uuid, date, jsonb) to authenticated;

-- The player's own payments, now with the invoice's title (the first line that is not a membership fee) and season.
create or replace view my_payments as
  select p.id, p.amount_cents, p.currency, p.status, p.method, p.due_on, p.paid_at, p.reference, p.invoice_number, p.checkout_url,
         case when p.status = 'paid' then 'paid'
              when p.status in ('pending','failed') and p.due_on is not null and p.due_on < current_date then 'overdue'
              else p.status::text end as display_status,
         (select l.description from payment_lines l where l.payment_id = p.id and l.kind = 'balance' order by l.position limit 1) as title,
         (select s.name from seasons s where s.id = p.season_id) as season_name
  from payments p where p.player_id = app.my_player_id();
grant select on my_payments to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.44.0','feature','Balance invoices',
  'Admin → Finance → Invoices → New balance invoices: bill a player for amounts typed in by hand, each with its season (e.g. Balance 2024, Player licence 2026). Each becomes its own invoice; players see them separately with a breakdown of their total balance.','2026-11-18')
on conflict (version) do nothing;


-- ===== 20260101000056_partial_payments.sql =====
-- 0056 Partial payments on invoices (release 0.46.0).
-- An admin records what a player actually paid on an invoice (amount and date, e.g. EUR 10 of a EUR 20 invoice). Each
-- payment received is a row in payment_receipts; payments.paid_cents keeps the running total. An invoice is paid when the
-- receipts reach its amount (status 'paid', paid_at = the last payment's date). What is still owed is everywhere
-- amount − paid: the player's summary and Membership tab, the PDF and bank barcode, Player balances, Finance, Sign-in help.
-- A receipt recorded by mistake can be deleted, which reopens a paid invoice. "Mark paid" records the rest in one go.
-- An invoice already paid before this release counts as fully paid (no receipt rows for it).

alter table payments add column paid_cents int not null default 0;
update payments set paid_cents = amount_cents where status = 'paid';
alter table payments add constraint payments_paid_within_amount check (paid_cents between 0 and amount_cents);

create table payment_receipts (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references payments(id) on delete cascade,
  amount_cents int not null check (amount_cents between 1 and 10000000),
  paid_on date not null,
  note text check (note is null or char_length(note) between 1 and 200),
  recorded_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on payment_receipts (payment_id, paid_on);
alter table payment_receipts enable row level security;
-- written only through the functions below; admins read all, a player reads the receipts of their own invoices
create policy admin_read on payment_receipts for select to authenticated using (app.is_admin());
create policy receipts_self on payment_receipts for select to authenticated
  using (exists (select 1 from payments p where p.id = payment_id and p.player_id = app.my_player_id()));
revoke all on payment_receipts from anon;
create trigger audit after insert or update or delete on payment_receipts for each row execute function app.audit();

-- A payment created or marked paid by any other route (e.g. MobilePay, the nightly job) counts as fully paid.
create function app.payment_paid_in_full() returns trigger language plpgsql as $$
begin
  if new.status = 'paid' and (tg_op = 'INSERT' or old.status is distinct from 'paid') and new.paid_cents < new.amount_cents then new.paid_cents := new.amount_cents; end if;
  return new;
end $$;
create trigger paid_in_full before insert or update on payments for each row execute function app.payment_paid_in_full();

-- Records a payment received. p_amount null = everything still owed ("Mark paid"). Returns what is paid and left.
create function public.record_invoice_payment(p_payment uuid, p_amount int default null, p_paid_on date default null, p_note text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p payments; v_today date := (now() at time zone 'Europe/Helsinki')::date; v_on date := coalesce(p_paid_on, (now() at time zone 'Europe/Helsinki')::date);
        v_left int; v_amount int;
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  select * into p from payments where id = p_payment for update;
  if p.id is null then raise exception 'unknown payment' using errcode = '22023'; end if;
  if p.status not in ('pending', 'failed') then raise exception 'already paid' using errcode = 'check_violation'; end if;
  v_left := p.amount_cents - p.paid_cents;
  v_amount := coalesce(p_amount, v_left);
  if v_amount < 1 or v_amount > v_left then raise exception 'amount between EUR 0.01 and what is still owed' using errcode = '22023'; end if;
  if v_on > v_today or v_on < v_today - 3650 then raise exception 'payment date not in the future' using errcode = '22023'; end if;
  insert into payment_receipts (payment_id, amount_cents, paid_on, note, recorded_by) values (p.id, v_amount, v_on, nullif(trim(p_note), ''), auth.uid());
  if v_amount = v_left then
    update payments set paid_cents = amount_cents, status = 'paid', recorded_by = auth.uid(),
           paid_at = case when v_on = v_today then now() else (v_on + time '12:00') at time zone 'Europe/Helsinki' end, updated_at = now()
     where id = p.id;
  else
    update payments set paid_cents = paid_cents + v_amount, updated_at = now() where id = p.id;
  end if;
  return jsonb_build_object('paid_cents', p.paid_cents + v_amount, 'left_cents', v_left - v_amount, 'paid', v_amount = v_left);
end $$;
revoke all on function public.record_invoice_payment(uuid, int, date, text) from public, anon;
grant execute on function public.record_invoice_payment(uuid, int, date, text) to authenticated;

-- Deletes a payment received (a mistake); a paid invoice opens again.
create function public.delete_invoice_receipt(p_receipt uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r payment_receipts;
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  select * into r from payment_receipts where id = p_receipt;
  if r.id is null then raise exception 'unknown receipt' using errcode = '22023'; end if;
  perform 1 from payments where id = r.payment_id for update;
  delete from payment_receipts where id = r.id;
  update payments set paid_cents = greatest(0, paid_cents - r.amount_cents),
         status = case when status = 'paid' then 'pending'::payment_status else status end,
         paid_at = case when status = 'paid' then null else paid_at end, updated_at = now()
   where id = r.payment_id;
end $$;
revoke all on function public.delete_invoice_receipt(uuid) from public, anon;
grant execute on function public.delete_invoice_receipt(uuid) to authenticated;

-- The player's own payments, now with what is paid and still due.
create or replace view my_payments as
  select p.id, p.amount_cents, p.currency, p.status, p.method, p.due_on, p.paid_at, p.reference, p.invoice_number, p.checkout_url,
         case when p.status = 'paid' then 'paid'
              when p.status in ('pending','failed') and p.due_on is not null and p.due_on < current_date then 'overdue'
              else p.status::text end as display_status,
         (select l.description from payment_lines l where l.payment_id = p.id and l.kind = 'balance' order by l.position limit 1) as title,
         (select s.name from seasons s where s.id = p.season_id) as season_name,
         p.paid_cents, case when p.status = 'paid' then 0 else p.amount_cents - p.paid_cents end as due_cents
  from payments p where p.player_id = app.my_player_id();
grant select on my_payments to authenticated;

-- my_payment_summary: amounts still owed are now amount − paid
create or replace function public.my_payment_summary() returns table (
  team_name text, paid_cents bigint, owed_cents bigint, overdue_cents bigint,
  next_due_on date, sign_in_blocked_from date, exempt_until date, grace_days int, policy_enabled boolean)
language sql stable security definer set search_path = public as $$
  with me as (select app.my_player_id() as id),
  fp as (select * from fee_policy),
  t as (select tm.name from team_players tp join team_seasons ts on ts.id = tp.team_season_id join teams tm on tm.id = ts.team_id, me
         where tp.player_id = me.id and tp.left_on is null order by ts.created_at desc limit 1)
  select (select name from t),
         coalesce(sum(p.paid_cents), 0),
         coalesce(sum(p.amount_cents - p.paid_cents) filter (where p.status in ('pending','failed')), 0),
         coalesce(sum(p.amount_cents - p.paid_cents) filter (where p.status in ('pending','failed') and p.due_on < current_date), 0),
         min(p.due_on) filter (where p.status in ('pending','failed')),
         min(p.due_on) filter (where p.status in ('pending','failed') and p.due_on is not null) + (select grace_days from fp),
         (select fee_exempt_until from players where id = (select id from me)),
         (select grace_days from fp), (select enabled from fp)
  from payments p where p.player_id = (select id from me)
$$;

-- fee_overview: amounts still owed are now amount − paid
create or replace function public.fee_overview() returns table (player_id uuid, player_name text, team_name text, owed_cents bigint, oldest_due date, days_overdue int, blocked boolean, exempt_until date)
language plpgsql stable security definer set search_path = public as $$
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return query
  select pl.id, pl.first_name || ' ' || pl.last_name,
         (select tm.name from team_players tp join team_seasons ts on ts.id = tp.team_season_id join teams tm on tm.id = ts.team_id where tp.player_id = pl.id and tp.left_on is null order by ts.created_at desc limit 1),
         sum(p.amount_cents - p.paid_cents), min(p.due_on), greatest(0, current_date - min(p.due_on))::int,
         coalesce(pl.profile_id is not null and app.player_blocked(pl.profile_id), false), pl.fee_exempt_until
  from players pl join payments p on p.player_id = pl.id and p.status in ('pending','failed')
  group by pl.id order by min(p.due_on) nulls last;
end $$;

-- signin_status: amounts still owed are now amount − paid
create or replace function public.signin_status(p_profile uuid) returns table (
  email text, has_account boolean, email_confirmed boolean, last_sign_in_at timestamptz, providers text[], banned_until timestamptz,
  role text, status text, player_id uuid, fee_blocked boolean, owed_cents bigint, oldest_due date, exempt_until date
) language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return query
  select coalesce(u.email, pr.email)::text, u.id is not null, u.email_confirmed_at is not null, u.last_sign_in_at,
         coalesce((select array_agg(distinct i.provider order by i.provider) from auth.identities i where i.user_id = pr.id), '{}')::text[],
         case when u.banned_until > now() then u.banned_until end,
         pr.role::text, pr.status::text, pl.id,
         coalesce(app.player_blocked(pr.id), false),
         (select sum(p.amount_cents - p.paid_cents) from payments p where p.player_id = pl.id and p.status in ('pending', 'failed'))::bigint,
         (select min(p.due_on) from payments p where p.player_id = pl.id and p.status in ('pending', 'failed')),
         pl.fee_exempt_until
  from profiles pr
  left join auth.users u on u.id = pr.id
  left join players pl on pl.profile_id = pr.id
  where pr.id = p_profile;
end $$;

-- finance_summary: amounts still owed are now amount − paid
create or replace function public.finance_summary(p_season uuid) returns table (income_cents bigint, pending_cents bigint, expenses_cents bigint, net_cents bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not app.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query
  select i.paid, i.pending, e.spent, i.paid - e.spent from
   (select coalesce(sum(p.paid_cents), 0)::bigint paid, coalesce(sum(p.amount_cents - p.paid_cents) filter (where p.status = 'pending'), 0)::bigint pending
      from payments p left join memberships m on m.id = p.membership_id where m.season_id = p_season or (p.membership_id is null and p.created_at::date between (select starts_on from seasons where id = p_season) and (select ends_on from seasons where id = p_season))) i,
   (select coalesce(sum(amount_cents), 0)::bigint spent from expenses where season_id = p_season) e;
end $$;

-- finance_balances: amounts still owed are now amount − paid
create or replace function public.finance_balances(p_season uuid) returns table (
  player_id uuid, first_name text, last_name text, invoiced_cents bigint, paid_cents bigint, open_cents bigint, overdue_cents bigint,
  balance_cents bigint, oldest_due date, last_paid_at timestamptz, invoices int)
language plpgsql stable security definer set search_path = public as $$
declare s seasons; v_today date := (now() at time zone 'Europe/Helsinki')::date;
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  select * into s from seasons where id = p_season;
  if s.id is null then raise exception 'unknown season' using errcode = '22023'; end if;
  return query
  with mine as (
    select p.*, app.payment_in_season(p, s) as in_season from payments p where p.status in ('pending', 'failed', 'paid')
  )
  select pl.id, pl.first_name, pl.last_name,
         coalesce(sum(m.amount_cents) filter (where m.in_season), 0)::bigint,
         coalesce(sum(m.paid_cents) filter (where m.in_season), 0)::bigint,
         coalesce(sum(m.amount_cents - m.paid_cents) filter (where m.in_season and m.status <> 'paid' and (m.due_on is null or m.due_on >= v_today)), 0)::bigint,
         coalesce(sum(m.amount_cents - m.paid_cents) filter (where m.in_season and m.status <> 'paid' and m.due_on < v_today), 0)::bigint,
         coalesce(sum(m.amount_cents - m.paid_cents) filter (where m.status <> 'paid'), 0)::bigint,
         min(m.due_on) filter (where m.status <> 'paid'),
         greatest(max(m.paid_at), (select max(r.paid_on)::timestamptz from payment_receipts r join payments x on x.id = r.payment_id where x.player_id = pl.id)),
         (count(m.id) filter (where m.in_season))::int
  from players pl
  left join mine m on m.player_id = pl.id
  where exists (select 1 from memberships ms where ms.player_id = pl.id and ms.season_id = s.id) or exists (select 1 from mine x where x.player_id = pl.id and (x.in_season or x.status <> 'paid'))
  group by pl.id, pl.first_name, pl.last_name;
end $$;

-- finance_projection: amounts still owed are now amount − paid
create or replace function public.finance_projection(p_season uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s seasons; v_today date := (now() at time zone 'Europe/Helsinki')::date; m record; d date; step int; n int;
        v_sched jsonb := '{}'::jsonb; v_sched_total bigint := 0; v_sched_count int := 0; k text;
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  select * into s from seasons where id = p_season;
  if s.id is null then raise exception 'unknown season' using errcode = '22023'; end if;
  for m in
    select ms.next_due_on, ms.ends_on, mp.amount_cents, mp.period from memberships ms join membership_plans mp on mp.id = ms.plan_id
    where ms.season_id = s.id and ms.status = 'active' and ms.auto_renew and ms.next_due_on is not null
      and mp.amount_cents > 0 and mp.period in ('month', 'quarter', 'year', 'season')
  loop
    step := case m.period when 'month' then 1 when 'quarter' then 3 when 'year' then 12 end;
    d := m.next_due_on; n := 0;
    while d is not null and d <= s.ends_on and (m.ends_on is null or d <= m.ends_on) and n < 60 loop
      k := to_char(d, 'YYYY-MM');
      v_sched := jsonb_set(v_sched, array[k], to_jsonb(coalesce((v_sched ->> k)::bigint, 0) + m.amount_cents));
      v_sched_total := v_sched_total + m.amount_cents; v_sched_count := v_sched_count + 1; n := n + 1;
      d := case when step is null then null else (d + make_interval(months => step))::date end;
    end loop;
  end loop;
  return (
    with inv as (
      select p.paid_cents as paid, p.amount_cents - p.paid_cents as open, p.status, p.due_on, to_char(coalesce(p.due_on, p.created_at::date), 'YYYY-MM') as month
      from payments p where p.status in ('pending', 'failed', 'paid') and app.payment_in_season(p, s)
    ), months as (
      select month from inv union select key from jsonb_each_text(v_sched)
    )
    select jsonb_build_object(
      'season', jsonb_build_object('id', s.id, 'name', s.name, 'starts_on', s.starts_on, 'ends_on', s.ends_on),
      'collected', coalesce((select sum(paid) from inv), 0),
      'outstanding', coalesce((select sum(open) from inv where status <> 'paid'), 0),
      'overdue', coalesce((select sum(open) from inv where status <> 'paid' and due_on < v_today), 0),
      'invoices', (select count(*) from inv),
      'scheduled', v_sched_total, 'scheduled_count', v_sched_count,
      'by_month', coalesce((select jsonb_agg(jsonb_build_object(
          'month', mo.month,
          'collected', coalesce((select sum(paid) from inv where inv.month = mo.month), 0),
          'outstanding', coalesce((select sum(open) from inv where inv.month = mo.month and status <> 'paid'), 0),
          'scheduled', coalesce((v_sched ->> mo.month)::bigint, 0)) order by mo.month) from months mo), '[]'::jsonb)
    ));
end $$;
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.46.0','feature','Partial payments',
  'Admin → Finance → Invoices: record what a player paid on an invoice (e.g. EUR 10 of EUR 20) with its date; the rest stays owed. Players, Player balances, Finance and the invoice PDF show what is paid and what is left. A payment recorded by mistake can be deleted.','2026-11-18')
on conflict (version) do nothing;


-- ===== 20260101000057_shirt_numbers.sql =====
-- 0057 Shirt number requests (release 0.47.0).
-- A player asks for a free squad number in their team for the season; the team's coach or an admin approves or declines.
-- Approving writes the number to team_players.jersey_number (unique per team and season, migration 0002), so it is no
-- longer free; other open requests for the same number in that team are declined automatically. A player who already
-- had a number gets the new one and the old one is free again. Nobody approves their own request (a player-coach).
-- shirt_numbers(team_season) lists 1–99 for a team: who has it, how many open requests, free.

create table jersey_requests (
  id uuid primary key default gen_random_uuid(),
  team_season_id uuid not null references team_seasons(id) on delete cascade,
  player_id uuid not null references players(id) on delete cascade,
  number int not null check (number between 1 and 99),
  note text check (note is null or char_length(note) between 1 and 200),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined', 'withdrawn')),
  decided_by uuid references profiles(id) on delete set null,
  decided_at timestamptz,
  decision_note text check (decision_note is null or char_length(decision_note) between 1 and 200),
  created_at timestamptz not null default now()
);
create unique index jersey_requests_one_open on jersey_requests (team_season_id, player_id) where status = 'pending';
create index on jersey_requests (team_season_id, status);
alter table jersey_requests enable row level security;
-- reads: the player (own requests), the team's coaches, admins; writes only through the functions below
create policy own_read on jersey_requests for select to authenticated using (player_id = app.my_player_id());
create policy staff_read on jersey_requests for select to authenticated using (app.is_admin() or app.coaches_ts(team_season_id));
revoke all on jersey_requests from anon;
create trigger audit after insert or update or delete on jersey_requests for each row execute function app.audit();

-- Who may decide for a team: an admin, or a coach of that team; never for their own request.
create function app.can_decide_jersey(p_ts uuid, p_player uuid) returns boolean language sql stable security definer set search_path = public as
$$ select (app.is_admin() or app.coaches_ts(p_ts)) and p_player is distinct from app.my_player_id() $$;

-- Numbers 1–99 of one team for the season: who wears it, open requests, and whether it is free.
-- For the team's players, its coaches and admins (teammates already see each other's numbers in team_roster).
create function public.shirt_numbers(p_ts uuid) returns table (number int, player_id uuid, player_name text, requests int, mine_requested boolean, free boolean)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not (app.is_admin() or app.coaches_ts(p_ts) or exists (select 1 from team_players where team_season_id = p_ts and player_id = app.my_player_id() and left_on is null)) then
    raise exception 'not your team' using errcode = '42501';
  end if;
  return query
  select n, tp.player_id, case when tp.player_id is null then null else p.first_name || ' ' || p.last_name end,
         (select count(*)::int from jersey_requests r where r.team_season_id = p_ts and r.number = n and r.status = 'pending'),
         exists (select 1 from jersey_requests r where r.team_season_id = p_ts and r.number = n and r.status = 'pending' and r.player_id = app.my_player_id()),
         tp.player_id is null
  from generate_series(1, 99) n
  left join team_players tp on tp.team_season_id = p_ts and tp.jersey_number = n and tp.left_on is null
  left join players p on p.id = tp.player_id
  order by n;
end $$;
revoke all on function public.shirt_numbers(uuid) from public, anon;
grant execute on function public.shirt_numbers(uuid) to authenticated;

-- A player asks for a free number in one of their teams; an open request of theirs for that team is replaced.
create function public.request_shirt_number(p_ts uuid, p_number int, p_note text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_player uuid := app.my_player_id(); v_id uuid;
begin
  if v_player is null or not app.is_active() then raise exception 'members only' using errcode = '42501'; end if;
  if not exists (select 1 from team_players where team_season_id = p_ts and player_id = v_player and left_on is null) then raise exception 'not your team' using errcode = '42501'; end if;
  if p_number is null or p_number not between 1 and 99 then raise exception 'number 1–99' using errcode = '22023'; end if;
  if exists (select 1 from team_players where team_season_id = p_ts and jersey_number = p_number and left_on is null) then raise exception 'number taken' using errcode = '23505'; end if;
  update jersey_requests set status = 'withdrawn', decided_at = now() where team_season_id = p_ts and player_id = v_player and status = 'pending';
  insert into jersey_requests (team_season_id, player_id, number, note) values (p_ts, v_player, p_number, nullif(trim(p_note), '')) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.request_shirt_number(uuid, int, text) from public, anon;
grant execute on function public.request_shirt_number(uuid, int, text) to authenticated;

create function public.withdraw_shirt_request(p_request uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update jersey_requests set status = 'withdrawn', decided_at = now() where id = p_request and player_id = app.my_player_id() and status = 'pending';
  if not found then raise exception 'no open request' using errcode = '22023'; end if;
end $$;
revoke all on function public.withdraw_shirt_request(uuid) from public, anon;
grant execute on function public.withdraw_shirt_request(uuid) to authenticated;

-- Approve: the number becomes the player's squad number; others asking for it are declined. Decline: with an optional reason.
create function public.decide_shirt_request(p_request uuid, p_approve boolean, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare r jersey_requests;
begin
  select * into r from jersey_requests where id = p_request for update;
  if r.id is null or r.status <> 'pending' then raise exception 'no open request' using errcode = '22023'; end if;
  if not app.can_decide_jersey(r.team_season_id, r.player_id) then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_approve then
    if exists (select 1 from team_players where team_season_id = r.team_season_id and jersey_number = r.number and left_on is null and player_id <> r.player_id) then
      raise exception 'number taken' using errcode = '23505';
    end if;
    update team_players set jersey_number = r.number, updated_at = now() where team_season_id = r.team_season_id and player_id = r.player_id and left_on is null;
    if not found then raise exception 'player not in the team' using errcode = '22023'; end if;
    update jersey_requests set status = 'approved', decided_by = auth.uid(), decided_at = now(), decision_note = nullif(trim(p_note), '') where id = r.id;
    -- declined without a note: the player's page says the number went to someone else (in their language)
    update jersey_requests set status = 'declined', decided_by = auth.uid(), decided_at = now(), decision_note = null
     where team_season_id = r.team_season_id and number = r.number and status = 'pending' and id <> r.id;
  else
    update jersey_requests set status = 'declined', decided_by = auth.uid(), decided_at = now(), decision_note = nullif(trim(p_note), '') where id = r.id;
  end if;
end $$;
revoke all on function public.decide_shirt_request(uuid, boolean, text) from public, anon;
grant execute on function public.decide_shirt_request(uuid, boolean, text) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.47.0','feature','Shirt number requests',
  'Players ask for a free squad number in their team (My profile); the coach or an admin approves or declines. Approved numbers are no longer free. Admin → Teams & events → Shirt numbers lists the free numbers of every team for a season.','2026-11-18')
on conflict (version) do nothing;


-- ===== 20260101000058_contact_robot_check.sql =====
-- 0058 Robot check on the website's contact and sponsor forms (release 0.48.0).
-- Each message stores the one-time nonce of the football robot check it passed; the unique index makes one solved
-- check good for one message (a replayed answer is dropped). Older messages have none.
alter table contact_messages add column robot_nonce text check (robot_nonce is null or char_length(robot_nonce) between 8 and 40);
create unique index contact_messages_robot_nonce on contact_messages (robot_nonce) where robot_nonce is not null;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.48.0','feature','Robot check on the contact form, sign-out after inactivity',
  'The website''s contact and sponsor forms carry the football robot check; a solved check sends one message. The member app signs people out after a period without activity (default 60 minutes), with a warning two minutes before.','2026-11-19')
on conflict (version) do nothing;


-- ===== 20260101000059_shirt_set.sql =====
-- 0059 The club's shirt numbers and releasing a number (release 0.50.0). Safe to run again (repair version).
-- The club only has shirts with some numbers (e.g. 1–39). Admin → Shirt numbers keeps that list in site_settings
-- 'shirts' {numbers: [...]}; without it every number 1–99 counts. Players can only ask for, and staff only give,
-- numbers from the list (also on the admin team page: a trigger on team_players). A number already worn outside the
-- list stays until it is released, and shows as "not in the club's numbers".
-- release_shirt_number(): an admin, or the team's coach (never for themselves), takes a number back from a player.

create or replace function app.shirt_set() returns int[] language sql stable security definer set search_path = public as $$
  select coalesce(
    (select array_agg(distinct n order by n) from site_settings s, jsonb_array_elements_text(s.value -> 'numbers') e(v), lateral (select e.v::int as n) x
      where s.key = 'shirts' and x.n between 1 and 99),
    array(select generate_series(1, 99)))
$$;

-- squad numbers outside the club's list are refused when they are given or changed (an existing one may stay)
create or replace function app.shirt_in_set() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.jersey_number is not null and (tg_op = 'INSERT' or new.jersey_number is distinct from old.jersey_number)
     and not (new.jersey_number = any (app.shirt_set())) then
    raise exception 'shirt number % is not one of the club''s numbers', new.jersey_number using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists shirt_in_set on team_players;
create trigger shirt_in_set before insert or update of jersey_number on team_players for each row execute function app.shirt_in_set();

-- The grid: the club's numbers, plus any number worn outside them (in_set false), so it can be released.
drop function if exists public.shirt_numbers(uuid);
create function public.shirt_numbers(p_ts uuid) returns table (number int, player_id uuid, player_name text, requests int, mine_requested boolean, free boolean, in_set boolean)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare v_set int[] := app.shirt_set();
begin
  if not (app.is_admin() or app.coaches_ts(p_ts) or exists (select 1 from team_players where team_season_id = p_ts and player_id = app.my_player_id() and left_on is null)) then
    raise exception 'not your team' using errcode = '42501';
  end if;
  return query
  select n, tp.player_id, case when tp.player_id is null then null else p.first_name || ' ' || p.last_name end,
         (select count(*)::int from jersey_requests r where r.team_season_id = p_ts and r.number = n and r.status = 'pending'),
         exists (select 1 from jersey_requests r where r.team_season_id = p_ts and r.number = n and r.status = 'pending' and r.player_id = app.my_player_id()),
         tp.player_id is null and n = any (v_set),
         n = any (v_set)
  from (select unnest(v_set) as n
        union select jersey_number from team_players where team_season_id = p_ts and left_on is null and jersey_number is not null) nums
  left join team_players tp on tp.team_season_id = p_ts and tp.jersey_number = nums.n and tp.left_on is null
  left join players p on p.id = tp.player_id
  order by n;
end $$;
revoke all on function public.shirt_numbers(uuid) from public, anon;
grant execute on function public.shirt_numbers(uuid) to authenticated;

-- Asking for a number outside the club's list is refused (the rest as in 0057).
create or replace function public.request_shirt_number(p_ts uuid, p_number int, p_note text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_player uuid := app.my_player_id(); v_id uuid;
begin
  if v_player is null or not app.is_active() then raise exception 'members only' using errcode = '42501'; end if;
  if not exists (select 1 from team_players where team_season_id = p_ts and player_id = v_player and left_on is null) then raise exception 'not your team' using errcode = '42501'; end if;
  if p_number is null or not (p_number = any (app.shirt_set())) then raise exception 'not one of the club''s numbers' using errcode = '22023'; end if;
  if exists (select 1 from team_players where team_season_id = p_ts and jersey_number = p_number and left_on is null) then raise exception 'number taken' using errcode = '23505'; end if;
  update jersey_requests set status = 'withdrawn', decided_at = now() where team_season_id = p_ts and player_id = v_player and status = 'pending';
  insert into jersey_requests (team_season_id, player_id, number, note) values (p_ts, v_player, p_number, nullif(trim(p_note), '')) returning id into v_id;
  return v_id;
end $$;

-- Takes a number back from a player (it becomes free if it is one of the club's numbers).
create or replace function public.release_shirt_number(p_ts uuid, p_player uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not app.can_decide_jersey(p_ts, p_player) then raise exception 'not allowed' using errcode = '42501'; end if;
  update team_players set jersey_number = null, updated_at = now() where team_season_id = p_ts and player_id = p_player and left_on is null and jersey_number is not null;
  if not found then raise exception 'no number to release' using errcode = '22023'; end if;
end $$;
revoke all on function public.release_shirt_number(uuid, uuid) from public, anon;
grant execute on function public.release_shirt_number(uuid, uuid) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.50.0','feature','The club''s shirt numbers, releasing a number',
  'Admin → Shirt numbers: set the numbers the club has shirts for (e.g. 1–39); players only see and ask for those. Admins and coaches can release a number from a player.','2026-11-19')
on conflict (version) do nothing;


-- ===== 20260101000060_invoice_schedule.sql =====
-- 0060 Monthly invoice schedule (release 0.51.0).
-- Automatic invoices are dated on the club's invoice day of the period's month (default the 1st) and due on its due
-- day (default the 10th), both in Club billing details (billing.invoice_day / billing.due_day, 1–28). They are created
-- on the invoice day, no longer `lead_days` before. An invoice that can only be created later (e.g. the contract was
-- signed on the 15th) is due at least 7 days after it is created. Unchanged: nothing is invoiced before the player's
-- contract is signed and the Code of Conduct agreed (0036). Admins set from which month each membership is invoiced
-- (memberships.next_due_on, always the 1st of a month), one by one, for every membership without invoices yet, or from
-- the month each player's contract starts.

create or replace function app.invoice_days() returns int[] language sql stable security definer set search_path = public as $$
  select coalesce(
    (select array[least(28, greatest(1, coalesce((value ->> 'invoice_day')::int, 1))),
                  least(28, greatest(1, coalesce((value ->> 'due_day')::int, 10)))]
       from site_settings where key = 'billing'),
    array[1, 10])
$$;

-- The invoice date and due date of the period that starts in the month of p_period.
create or replace function app.invoice_dates(p_period date) returns table (issue_on date, due_on date) language sql stable security definer set search_path = public as $$
  select (date_trunc('month', p_period)::date + (d[1] - 1)),
         case when d[2] >= d[1] then date_trunc('month', p_period)::date + (d[2] - 1)
              else (date_trunc('month', p_period) + interval '1 month')::date + (d[2] - 1) end   -- due day before the invoice day: next month
  from (select app.invoice_days() d) x
$$;

create or replace function app.generate_due_invoices(p_today date default (now() at time zone 'Europe/Helsinki')::date) returns int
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
revoke all on function app.generate_due_invoices(date) from public, anon, authenticated;

-- Admins: the memberships whose invoice day has come but that wait for a signature or the Code of Conduct.
create or replace function public.invoice_holds() returns table (membership_id uuid, player_id uuid, player_name text, next_due_on date, missing text[])
language plpgsql stable security definer set search_path = public as $$
declare b jsonb;
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  select value into b from site_settings where key = 'billing';
  if not coalesce((b->>'require_consents')::boolean, true) then return; end if;
  return query
    select ms.id, ms.player_id, pl.first_name || ' ' || pl.last_name, ms.next_due_on, app.invoice_hold(ms.player_id, ms.next_due_on)
    from memberships ms join membership_plans mp on mp.id = ms.plan_id join players pl on pl.id = ms.player_id, lateral app.invoice_dates(ms.next_due_on) d
    where ms.status = 'active' and ms.auto_renew and ms.next_due_on is not null and d.issue_on <= (now() at time zone 'Europe/Helsinki')::date
      and mp.amount_cents > 0 and mp.period in ('month', 'quarter', 'year', 'season') and (ms.ends_on is null or ms.next_due_on <= ms.ends_on)
      and cardinality(app.invoice_hold(ms.player_id, ms.next_due_on)) > 0
    order by ms.next_due_on, pl.last_name;
end $$;

-- Admins: from which month memberships are invoiced (the 1st of p_month). p_membership null = every active membership
-- of the current season with automatic invoices on and no invoice yet. Returns how many memberships changed.
create or replace function public.set_invoice_start(p_month date, p_membership uuid default null) returns int
language plpgsql security definer set search_path = public as $$
declare v_first date := date_trunc('month', p_month)::date; n int;
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_month is null or v_first < date_trunc('month', now() at time zone 'Europe/Helsinki')::date - interval '12 months'
     or v_first > date_trunc('month', now() at time zone 'Europe/Helsinki')::date + interval '24 months' then
    raise exception 'month within the last year or the next two' using errcode = '22023';
  end if;
  update memberships ms set next_due_on = v_first, starts_on = least(coalesce(ms.starts_on, v_first), v_first), updated_at = now()
  where ms.status = 'active' and ms.auto_renew
    and (case when p_membership is not null then ms.id = p_membership
              else ms.season_id in (select id from seasons where is_current) and not exists (select 1 from payments p where p.membership_id = ms.id) end);
  get diagnostics n = row_count;
  if p_membership is not null and n = 0 then raise exception 'no such membership with automatic invoices' using errcode = '22023'; end if;
  return n;
end $$;
revoke all on function public.set_invoice_start(date, uuid) from public, anon;
grant execute on function public.set_invoice_start(date, uuid) to authenticated;

-- The month the player's contract starts (the first of it): their sent, signed or running contract that has not ended,
-- earliest first. Null when they have none. Used for "start invoices from each player's contract".
create or replace function app.contract_start_month(p_player uuid) returns date language sql stable security definer set search_path = public as $$
  select date_trunc('month', min(k.starts_on))::date from player_contracts k
  where k.player_id = p_player and k.status in ('sent', 'player_signed', 'active') and k.ends_on >= (now() at time zone 'Europe/Helsinki')::date
$$;
revoke all on function app.contract_start_month(uuid) from public, anon, authenticated;

-- Admins: every membership of the current season without invoices starts in the month its player's contract starts
-- (players without a contract are left as they are). Returns how many memberships changed.
create or replace function public.set_invoice_start_from_contracts() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  update memberships ms set next_due_on = c.m, starts_on = least(coalesce(ms.starts_on, c.m), c.m), updated_at = now()
  from (select ms2.id, app.contract_start_month(ms2.player_id) m from memberships ms2) c
  where c.id = ms.id and c.m is not null and ms.next_due_on is distinct from c.m
    and ms.status = 'active' and ms.auto_renew and ms.season_id in (select id from seasons where is_current)
    and not exists (select 1 from payments p where p.membership_id = ms.id);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.set_invoice_start_from_contracts() from public, anon;
grant execute on function public.set_invoice_start_from_contracts() to authenticated;

-- defaults for clubs that already saved billing details
update site_settings set value = value || jsonb_build_object('invoice_day', coalesce((value ->> 'invoice_day')::int, 1), 'due_day', coalesce((value ->> 'due_day')::int, 10))
 where key = 'billing';

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.51.0','feature','Monthly invoice schedule',
  'Automatic invoices are dated the 1st of the month and due on the 10th (Club billing details). Admins set from which month each membership is invoiced, or for all memberships without invoices at once (e.g. January 2027). Nothing is invoiced before the contract is signed.','2026-11-19')
on conflict (version) do nothing;


-- ===== 20260101000061_opponents.sql =====
-- 0061 Opponents list (release 0.52.0).
-- The teams the club plays against, ready to pick when a game or friendly is booked (Admin → Events, a coach's team
-- page). A name typed as "+ Add a new opponent" is remembered automatically when the game is saved (trigger on matches),
-- so the next booking can pick it. Admins rename or hide names (Admin → Teams & events → Opponents). Games keep the
-- name they were booked with (matches.opponent stays text), so renaming or hiding never changes past games.

create table if not exists opponents (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120 and name = btrim(name)),
  active boolean not null default true,
  created_by uuid references profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists opponents_name_key on opponents (lower(name));
alter table opponents enable row level security;
revoke all on opponents from anon;
-- read: the people who book games (coaches, admins); write: admins (coaches add names only through their games)
drop policy if exists staff_read on opponents;
create policy staff_read on opponents for select to authenticated using (app.is_admin() or app.is_coach());
drop policy if exists admin_write on opponents;
create policy admin_write on opponents for all to authenticated using (app.is_admin()) with check (app.is_admin());
drop trigger if exists audit on opponents;
create trigger audit after insert or update or delete on opponents for each row execute function app.audit();

-- a game's opponent joins the list (again visible if it had been hidden)
create or replace function app.remember_opponent() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.opponent is not null and btrim(new.opponent) <> '' then
    insert into opponents (name, created_by) values (btrim(new.opponent), auth.uid())
    on conflict ((lower(name))) do update set active = true, updated_at = now() where not opponents.active;
  end if;
  return new;
end $$;
drop trigger if exists remember_opponent on matches;
create trigger remember_opponent after insert or update of opponent on matches for each row execute function app.remember_opponent();

-- the club's list (November 2026) and every opponent already booked
insert into opponents (name) values
  ('5/1'),
  ('6/10'),
  ('AFC EMU'),
  ('AFG united'),
  ('Africa United'),
  ('Akilles'),
  ('Anadolusk'),
  ('Andalus FC'),
  ('Ariana AFG'),
  ('Chicken Wings/2'),
  ('Club Latino Español "CLE"'),
  ('Congo'),
  ('Espa United'),
  ('FC Degis'),
  ('FC Eagles'),
  ('FC Fortuna'),
  ('FC Haxi'),
  ('FC Inter Vuosaari'),
  ('FC KaKe'),
  ('FC Kontu/KoVa'),
  ('FC Mango'),
  ('FC Nile'),
  ('FC Parseh'),
  ('FC Pehmeet ja Märät'),
  ('FC POHU/Futboleros'),
  ('FC Tuusula'),
  ('FC Viikingit'),
  ('FC Viikingit/S.C.P'),
  ('FC Vuosaari (Div. 4)'),
  ('Flamingo FC, Lahti'),
  ('Flamingo United'),
  ('Gambia 🇬🇲'),
  ('HAlku'),
  ('HaPK Edustus/2'),
  ('HDS/Express'),
  ('Helsingin Ponnistus/2 (Div 5)'),
  ('HePuli'),
  ('HJK/Töölön Ihme'),
  ('HyPS'),
  ('JäPS/Akatemia'),
  ('JäPS/U23'),
  ('Jätkäsaaren pallo'),
  ('KeIA'),
  ('KeiKa/United'),
  ('Kenya 🇰🇪'),
  ('Kilo IF/1'),
  ('KoiPS'),
  ('KoiPS/Dynamo'),
  ('KPPK'),
  ('Millbrook FC'),
  ('MK-United'),
  ('MPS/Atletico Akatemia'),
  ('MPS/AtleticoAkatemia'),
  ('Nikinmäki United'),
  ('NJS/Jucola'),
  ('PETO/2'),
  ('PK-35/2'),
  ('Polin Pallo'),
  ('Ponnistajat'),
  ('Ponnistus'),
  ('PPS'),
  ('PPS/OS'),
  ('PuiU/86'),
  ('PuiU/Akatemia'),
  ('Rwanda Team 🇷🇼'),
  ('SAPA/2'),
  ('Sierra Leone 🇸🇱'),
  ('SUMU/sob'),
  ('TAT Oppenent'),
  ('TBD'),
  ('Team Congo'),
  ('Team Gambia 🇬🇲'),
  ('Team Nigeria'),
  ('Team Vietnam'),
  ('Team Zambia'),
  ('ToBK'),
  ('ToTe/Keparoi'),
  ('ToTe/Taiskin Tykit'),
  ('TuPS/Skavaböle'),
  ('United Arabs'),
  ('Valtti/3'),
  ('Veijarit'),
  ('Vietfin FC'),
  ('Wartti/Wild Boars')
on conflict ((lower(name))) do nothing;
insert into opponents (name, created_by) select distinct on (lower(btrim(opponent))) btrim(opponent), null from matches where btrim(opponent) <> ''
on conflict ((lower(name))) do nothing;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.52.0','feature','Opponents list',
  'Booking a game or friendly: pick the opponent from the club''s list, or add a new one (it is remembered). Admins rename or hide names under Teams & events → Opponents.','2026-11-20')
on conflict (version) do nothing;


-- ===== 20260101000062_event_tasks.sql =====
-- 0062 Game-day and training-day tasks (release 0.53.0). Safe to run again.
-- Jobs around a game or a training session, each with an icon: bring the balls, the water, the first-aid kit, wash the
-- kit, drive… The club keeps a list of task types (task_types: ten built in, coaches and admins add more). On a game or
-- training the coach adds tasks and gives each to a player, or leaves it open: a player of the team takes an open task
-- ("I'll do it") or gives back their own ("I can't do it") through claim_event_task / release_event_task.
-- Who sees the tasks of an event: its team's players, its coaches and admins. Who changes them: its coaches and admins.

-- the icons the app can draw (components/TaskIcon.tsx)
create or replace function app.task_icon_ok(p text) returns boolean language sql immutable as $$
  select p in ('ball', 'water', 'first_aid', 'shirt', 'bib', 'cone', 'car', 'whistle', 'camera', 'snack', 'flag', 'bag', 'key', 'clipboard', 'star', 'music')
$$;

create table if not exists task_types (
  id uuid primary key default gen_random_uuid(),
  -- built-in types have a key (their name is translated in the app); a type added by the club has its name as typed
  builtin text unique check (builtin is null or builtin ~ '^[a-z_]{2,30}$'),
  name text not null check (char_length(name) between 2 and 60 and name = btrim(name)),
  icon text not null check (app.task_icon_ok(icon)),
  position int not null default 100,
  active boolean not null default true,
  created_by uuid references profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists task_types_name_key on task_types (lower(name));
alter table task_types enable row level security;
revoke all on task_types from anon;
drop policy if exists members_read on task_types;
create policy members_read on task_types for select to authenticated using (app.is_active());
-- coaches and admins add a type; only admins change or hide one (built-in names and keys stay as they are)
drop policy if exists staff_add on task_types;
create policy staff_add on task_types for insert to authenticated with check ((app.is_admin() or app.is_coach()) and builtin is null);
drop policy if exists admin_change on task_types;
create policy admin_change on task_types for update to authenticated using (app.is_admin()) with check (app.is_admin());
drop trigger if exists audit on task_types;
create trigger audit after insert or update or delete on task_types for each row execute function app.audit();

insert into task_types (builtin, name, icon, position) values
  ('balls', 'Bring the balls', 'ball', 10),
  ('water', 'Bring the water', 'water', 20),
  ('first_aid', 'First-aid kit', 'first_aid', 30),
  ('wash_kit', 'Wash the kit', 'shirt', 40),
  ('bibs', 'Bring the bibs', 'bib', 50),
  ('cones', 'Set up the cones', 'cone', 60),
  ('carpool', 'Drive / carpool', 'car', 70),
  ('referee', 'Referee', 'whistle', 80),
  ('photos', 'Take photos', 'camera', 90),
  ('snacks', 'Fruit and snacks', 'snack', 100)
on conflict (builtin) do nothing;

create table if not exists event_tasks (
  id uuid primary key default gen_random_uuid(),
  match_id uuid references matches(id) on delete cascade,
  session_id uuid references training_sessions(id) on delete cascade,
  task_type_id uuid not null references task_types(id) on delete restrict,
  player_id uuid references players(id) on delete set null,   -- null: open, anyone in the team can take it
  note text check (note is null or char_length(note) between 1 and 120),
  created_by uuid references profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(match_id, session_id) = 1)
);
create index if not exists event_tasks_match on event_tasks (match_id) where match_id is not null;
create index if not exists event_tasks_session on event_tasks (session_id) where session_id is not null;
create index if not exists event_tasks_player on event_tasks (player_id) where player_id is not null;

-- the team (team_season) of a task's game or training
create or replace function app.task_ts(p_match uuid, p_session uuid) returns uuid language sql stable security definer set search_path = public as $$
  select coalesce((select team_season_id from matches where id = p_match), (select team_season_id from training_sessions where id = p_session))
$$;
create or replace function app.in_team_now(p_ts uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from team_players where team_season_id = p_ts and player_id = app.my_player_id() and left_on is null)
$$;
-- a task's player must be in the event's team
create or replace function app.event_task_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.player_id is not null and not exists (select 1 from team_players where team_season_id = app.task_ts(new.match_id, new.session_id) and player_id = new.player_id and left_on is null) then
    raise exception 'the player is not in this team' using errcode = 'check_violation';
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists event_task_guard on event_tasks;
create trigger event_task_guard before insert or update on event_tasks for each row execute function app.event_task_guard();

alter table event_tasks enable row level security;
revoke all on event_tasks from anon;
drop policy if exists team_read on event_tasks;
create policy team_read on event_tasks for select to authenticated
  using (app.is_admin() or app.coaches_ts(app.task_ts(match_id, session_id)) or app.in_team_now(app.task_ts(match_id, session_id)));
drop policy if exists staff_write on event_tasks;
create policy staff_write on event_tasks for all to authenticated
  using (app.is_admin() or app.coaches_ts(app.task_ts(match_id, session_id)))
  with check (app.is_admin() or app.coaches_ts(app.task_ts(match_id, session_id)));
drop trigger if exists audit on event_tasks;
create trigger audit after insert or update or delete on event_tasks for each row execute function app.audit();

-- "I'll do it": a player of the team takes an open task of an event that has not started
create or replace function public.claim_event_task(p_task uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_player uuid := app.my_player_id(); k event_tasks; v_start timestamptz;
begin
  if v_player is null or not app.is_active() then raise exception 'members only' using errcode = '42501'; end if;
  select * into k from event_tasks where id = p_task for update;
  if k.id is null or not app.in_team_now(app.task_ts(k.match_id, k.session_id)) then raise exception 'not your team' using errcode = '42501'; end if;
  select coalesce((select kickoff_at from matches where id = k.match_id), (select starts_at from training_sessions where id = k.session_id)) into v_start;
  if v_start <= now() then raise exception 'the event has started' using errcode = '22023'; end if;
  if k.player_id is not null then raise exception 'already taken' using errcode = '23505'; end if;
  update event_tasks set player_id = v_player where id = p_task;
end $$;
revoke all on function public.claim_event_task(uuid) from public, anon;
grant execute on function public.claim_event_task(uuid) to authenticated;

-- "I can't do it": a player gives back their own task (it is open again) before the event starts
create or replace function public.release_event_task(p_task uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_player uuid := app.my_player_id(); k event_tasks; v_start timestamptz;
begin
  select * into k from event_tasks where id = p_task for update;
  if k.id is null or v_player is null or k.player_id is distinct from v_player then raise exception 'not your task' using errcode = '42501'; end if;
  select coalesce((select kickoff_at from matches where id = k.match_id), (select starts_at from training_sessions where id = k.session_id)) into v_start;
  if v_start <= now() then raise exception 'the event has started' using errcode = '22023'; end if;
  update event_tasks set player_id = null where id = p_task;
end $$;
revoke all on function public.release_event_task(uuid) from public, anon;
grant execute on function public.release_event_task(uuid) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.53.0','feature','Game-day and training tasks, menu icons',
  'Coaches add tasks to a game or training (balls, water, first-aid kit, washing the kit, driving…), give them to players or leave them open; players take open tasks in their calendar. Coaches and admins can add new tasks. The Admin, Coach and Player menus have icons.','2026-11-20')
on conflict (version) do nothing;


-- ===== 20260101000063_season_invoices.sql =====
-- 0063 Past-season invoices (release 0.54.0). Safe to run again.
-- Admin → Finance → Past seasons: bill players for a season afterwards. The admin picks the season, the first and last
-- month (e.g. January–October 2025), the monthly fee, the invoice date, the due date and the players; each player gets
-- one invoice with one line per month (like the automatic invoices), marked as a season invoice of that season. A player
-- who already has a season invoice for any of those months is skipped, so running it twice bills nobody twice.
-- mark_invoices_paid() records several invoices as paid in full at once (through record_invoice_payment, 0056).
-- Players see these invoices like any other (Membership → My payments) and they count in Finance → Balances.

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
               where p.player_id = v_player and p.season_id = p_season and p.notes = 'season invoice' and p.status <> 'refunded'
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

-- Several invoices paid in full on one day (what is still owed on each); invoices already paid are left as they are.
create or replace function public.mark_invoices_paid(p_payments uuid[], p_paid_on date default null) returns int
language plpgsql security definer set search_path = public as $$
declare v_id uuid; n int := 0;
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_payments is null or cardinality(p_payments) not between 1 and 300 then raise exception '1 to 300 invoices' using errcode = '22023'; end if;
  foreach v_id in array (select array_agg(distinct x) from unnest(p_payments) x) loop
    if exists (select 1 from payments where id = v_id and status in ('pending', 'failed') and amount_cents > paid_cents) then
      perform public.record_invoice_payment(v_id, null, p_paid_on, 'marked paid with others');
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;
revoke all on function public.mark_invoices_paid(uuid[], date) from public, anon;
grant execute on function public.mark_invoices_paid(uuid[], date) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.54.0','feature','Past-season invoices',
  'Admin → Finance → Past seasons: bill chosen players for a season afterwards (first and last month, monthly fee, invoice and due date): one invoice per player with a line per month. Mark several as paid at once and see what is paid and still owed per player. Players see these invoices on their page.','2026-11-20')
on conflict (version) do nothing;


-- ===== 20260101000064_content_assistant.sql =====
-- 0064 Content assistant, step 1 (release 0.55.0). Safe to run again.
-- The app finds topics in the club's own data (match reports, previews, events, new players and sponsors, a monthly
-- recap), Claude drafts the website article (English, Finnish, French, Arabic) and the social media posts (English +
-- Finnish), and an approver checks, edits and approves. Approving publishes the article on the website and queues the
-- Facebook / Instagram / TikTok posts; they wait until the platforms are connected (step 2 and 3).
-- Approvers: admins and the club's communications people (content_editors). They also write news by hand.
-- Only facts from the app go to Claude: names only of players who agreed to be shown publicly (players.show_publicly).

-- ---------- who may publish ----------
create table if not exists content_editors (
  profile_id uuid primary key references profiles(id) on delete cascade,
  added_by uuid references profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
alter table content_editors enable row level security;
revoke all on content_editors from anon;
drop policy if exists admin_all on content_editors;
create policy admin_all on content_editors for all to authenticated using (app.is_admin()) with check (app.is_admin());
drop policy if exists self_read on content_editors;
create policy self_read on content_editors for select to authenticated using (profile_id = auth.uid());
drop trigger if exists audit on content_editors;
create trigger audit after insert or update or delete on content_editors for each row execute function app.audit();

create or replace function app.can_publish() returns boolean language sql stable security definer set search_path = public as $$
  select app.is_admin() or (app.is_active() and exists (select 1 from content_editors where profile_id = auth.uid()))
$$;
grant execute on function app.can_publish() to authenticated;
create or replace function public.can_publish() returns boolean language sql stable security definer set search_path = public as $$ select app.can_publish() $$;
revoke all on function public.can_publish() from public, anon;
grant execute on function public.can_publish() to authenticated;

-- communications people write and publish news too (admins already can: admin_all, 0008)
drop policy if exists editor_all on news_posts;
create policy editor_all on news_posts for all to authenticated using (app.can_publish()) with check (app.can_publish());

-- ---------- suggestions ----------
create table if not exists article_suggestions (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('match_report', 'match_preview', 'event', 'new_player', 'new_sponsor', 'monthly_recap')),
  source_key text not null unique check (char_length(source_key) between 3 and 120),   -- e.g. match_report:<match id>: one suggestion per topic
  facts jsonb not null,                                                                -- exactly what Claude was given
  status text not null default 'new' check (status in ('new', 'approved', 'rejected')),
  title text not null check (char_length(title) between 3 and 160),
  excerpt text check (excerpt is null or char_length(excerpt) <= 300),
  body_md text not null check (char_length(body_md) between 20 and 20000),
  translations jsonb not null default '{}' check (app.valid_translations(translations)),
  social jsonb not null default '{}' check (jsonb_typeof(social) = 'object'),        -- {facebook, instagram, tiktok}: bilingual captions
  checks text[] not null default '{}',                                                 -- what the approver should verify
  post_at timestamptz,                                                                 -- suggested time for the social posts
  model text,
  news_post_id uuid references news_posts(id) on delete set null,
  decided_by uuid references profiles(id) on delete set null,
  decided_at timestamptz,
  reject_reason text check (reject_reason is null or char_length(reject_reason) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists article_suggestions_status on article_suggestions (status, created_at desc);
alter table article_suggestions enable row level security;
revoke all on article_suggestions from anon;
drop policy if exists publishers_all on article_suggestions;
create policy publishers_all on article_suggestions for all to authenticated using (app.can_publish()) with check (app.can_publish());
drop trigger if exists audit on article_suggestions;
create trigger audit after insert or update or delete on article_suggestions for each row execute function app.audit();

-- ---------- social media posts ----------
create table if not exists social_posts (
  id uuid primary key default gen_random_uuid(),
  news_post_id uuid not null references news_posts(id) on delete cascade,
  suggestion_id uuid references article_suggestions(id) on delete set null,
  platform text not null check (platform in ('facebook', 'instagram', 'tiktok')),
  caption text not null check (char_length(caption) between 1 and 2200),
  status text not null default 'waiting' check (status in ('waiting', 'scheduled', 'posted', 'failed', 'cancelled')),
  post_at timestamptz,
  external_url text check (external_url is null or external_url ~ '^https://'),
  error text check (error is null or char_length(error) <= 500),
  attempts int not null default 0,
  posted_at timestamptz,
  created_by uuid references profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists social_posts_one_per_platform on social_posts (news_post_id, platform) where status <> 'cancelled';
alter table social_posts enable row level security;
revoke all on social_posts from anon;
drop policy if exists publishers_all on social_posts;
create policy publishers_all on social_posts for all to authenticated using (app.can_publish()) with check (app.can_publish());
drop trigger if exists audit on social_posts;
create trigger audit after insert or update or delete on social_posts for each row execute function app.audit();

-- ---------- topics found in the club's data ----------
-- A player's name only if they agreed to be shown publicly; otherwise null (the article says "a player").
create or replace function app.public_name(p uuid) returns text language sql stable security definer set search_path = public as $$
  select case when show_publicly then first_name || ' ' || last_name end from players where id = p
$$;

-- Topics not suggested yet, each with its facts. For approvers (the "Find new topics" button) and the server job.
create or replace function public.content_candidates(p_now timestamptz default now())
returns table (kind text, source_key text, facts jsonb)
language plpgsql stable security definer set search_path = public as $$
declare v_today date := (p_now at time zone 'Europe/Helsinki')::date; v_month date := date_trunc('month', (p_now at time zone 'Europe/Helsinki')::date - interval '1 month')::date;
begin
  if not (app.can_publish() or coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') = 'service_role') then raise exception 'publishers only' using errcode = '42501'; end if;
  return query
  with games as (
    select m.*, t.name as team, l.name as venue, l.city
    from matches m join team_seasons ts on ts.id = m.team_season_id join teams t on t.id = ts.team_id left join locations l on l.id = m.location_id
  )
  -- match reports: games finished in the last 3 days
  select 'match_report'::text, 'match_report:' || g.id, jsonb_build_object(
      'team', g.team, 'opponent', g.opponent, 'home_away', g.home_away, 'type', g.event_type, 'division', g.division,
      'kickoff', to_char(g.kickoff_at at time zone 'Europe/Helsinki', 'YYYY-MM-DD HH24:MI'), 'venue', g.venue, 'city', g.city,
      'goals_for', g.goals_for, 'goals_against', g.goals_against,
      'our_goals', coalesce((select jsonb_agg(jsonb_build_object('minute', e.minute, 'scorer', app.public_name(e.player_id), 'assist', app.public_name(e.assist_player_id), 'type', e.type) order by e.minute)
                    from match_events e where e.match_id = g.id and not e.voided and e.side = 'us' and e.type in ('goal', 'penalty_scored')), '[]'),
      'opponent_goal_minutes', coalesce((select jsonb_agg(e.minute order by e.minute) from match_events e where e.match_id = g.id and not e.voided and e.side = 'opponent' and e.type in ('goal', 'penalty_scored', 'own_goal')), '[]'))
  from games g
  where (g.status = 'played' or g.live_state = 'full_time') and g.goals_for is not null and g.kickoff_at between p_now - interval '3 days' and p_now
    and not exists (select 1 from article_suggestions s where s.source_key = 'match_report:' || g.id)
  union all
  -- previews: games in the next 4 days
  select 'match_preview', 'match_preview:' || g.id, jsonb_build_object(
      'team', g.team, 'opponent', g.opponent, 'home_away', g.home_away, 'type', g.event_type, 'division', g.division,
      'kickoff', to_char(g.kickoff_at at time zone 'Europe/Helsinki', 'YYYY-MM-DD HH24:MI'), 'weekday', trim(to_char(g.kickoff_at at time zone 'Europe/Helsinki', 'Day')),
      'venue', g.venue, 'city', g.city,
      'last_results', coalesce((select jsonb_agg(jsonb_build_object('opponent', p.opponent, 'score', p.goals_for || '-' || p.goals_against) order by p.kickoff_at desc)
                       from (select * from matches p where p.team_season_id = g.team_season_id and p.status = 'played' and p.kickoff_at < g.kickoff_at order by p.kickoff_at desc limit 3) p), '[]'))
  from games g
  where g.status = 'scheduled' and g.kickoff_at between p_now and p_now + interval '4 days'
    and not exists (select 1 from article_suggestions s where s.source_key = 'match_preview:' || g.id)
  union all
  -- new public club events still to come
  select 'event', 'event:' || e.id, jsonb_build_object('title', e.title, 'kind', e.kind, 'description', e.description,
      'starts', to_char(e.starts_at at time zone 'Europe/Helsinki', 'YYYY-MM-DD HH24:MI'), 'ends', to_char(e.ends_at at time zone 'Europe/Helsinki', 'YYYY-MM-DD HH24:MI'),
      'place', l.name, 'city', l.city, 'for', coalesce(t.name, 'the whole club'))
  from club_events e left join locations l on l.id = e.location_id left join team_seasons ts on ts.id = e.team_season_id left join teams t on t.id = ts.team_id
  where e.public and e.status = 'scheduled' and e.created_at > p_now - interval '7 days' and e.starts_at > p_now
    and not exists (select 1 from article_suggestions s where s.source_key = 'event:' || e.id)
  union all
  -- new players: contracts countersigned in the last 14 days, players shown publicly only
  select 'new_player', 'new_player:' || k.id, jsonb_build_object('name', pl.first_name || ' ' || pl.last_name, 'position', pl.position, 'contract_years', k.years,
      'contract_starts', k.starts_on, 'team', (select t.name from team_players tp join team_seasons ts on ts.id = tp.team_season_id join teams t on t.id = ts.team_id
                                               where tp.player_id = pl.id and tp.left_on is null order by tp.created_at desc limit 1))
  from player_contracts k join players pl on pl.id = k.player_id
  where k.status = 'active' and k.club_signed_at > p_now - interval '14 days' and pl.show_publicly
    and not exists (select 1 from article_suggestions s where s.source_key = 'new_player:' || k.id)
  union all
  -- new sponsors (last 30 days)
  select 'new_sponsor', 'new_sponsor:' || sp.id, jsonb_build_object('name', sp.name, 'tier', sp.tier, 'description', sp.description, 'website', sp.website_url)
  from sponsors sp
  where sp.active and sp.created_at > p_now - interval '30 days'
    and not exists (select 1 from article_suggestions s where s.source_key = 'new_sponsor:' || sp.id)
  union all
  -- monthly recap of last month, offered on the 1st–5th
  select 'monthly_recap', 'monthly_recap:' || to_char(v_month, 'YYYY-MM'), jsonb_build_object(
      'month', to_char(v_month, 'YYYY-MM'),
      'games', coalesce((select jsonb_agg(jsonb_build_object('date', to_char(m.kickoff_at at time zone 'Europe/Helsinki', 'YYYY-MM-DD'), 'team', t.name, 'opponent', m.opponent,
                          'home_away', m.home_away, 'score', m.goals_for || '-' || m.goals_against) order by m.kickoff_at)
                 from matches m join team_seasons ts on ts.id = m.team_season_id join teams t on t.id = ts.team_id
                 where m.status = 'played' and (m.kickoff_at at time zone 'Europe/Helsinki')::date >= v_month and (m.kickoff_at at time zone 'Europe/Helsinki')::date < (v_month + interval '1 month')::date), '[]'),
      'events', coalesce((select jsonb_agg(e.title order by e.starts_at) from club_events e where e.public and e.status = 'scheduled'
                 and (e.starts_at at time zone 'Europe/Helsinki')::date >= v_month and (e.starts_at at time zone 'Europe/Helsinki')::date < (v_month + interval '1 month')::date), '[]'),
      'new_players', (select count(*) from player_contracts k where k.status = 'active' and (k.club_signed_at at time zone 'Europe/Helsinki')::date >= v_month
                 and (k.club_signed_at at time zone 'Europe/Helsinki')::date < (v_month + interval '1 month')::date))
  where extract(day from v_today) <= 5
    and exists (select 1 from matches m where m.status = 'played' and (m.kickoff_at at time zone 'Europe/Helsinki')::date >= v_month and (m.kickoff_at at time zone 'Europe/Helsinki')::date < (v_month + interval '1 month')::date)
    and not exists (select 1 from article_suggestions s where s.source_key = 'monthly_recap:' || to_char(v_month, 'YYYY-MM'));
end $$;
revoke all on function public.content_candidates(timestamptz) from public, anon;
grant execute on function public.content_candidates(timestamptz) to authenticated, service_role;

-- ---------- approve: publish the article and queue the social posts ----------
create or replace function app.slugify(p text) returns text language sql immutable as $$
  select trim(both '-' from regexp_replace(lower(translate(coalesce(p, ''), 'ÄÖÅäöåÉÈÊéèêÇçÜüÏïÔô', 'AOAaoaEEEeeeCcUuIiOo')), '[^a-z0-9]+', '-', 'g'))
$$;

create or replace function public.approve_suggestion(p_id uuid, p_post_at timestamptz, p_platforms text[], p_captions jsonb default null, p_site_url text default 'https://www.afrofoot.club') returns uuid
language plpgsql security definer set search_path = public as $$
declare s article_suggestions; v_slug text; v_base text; v_post uuid; v_p text; v_cap text; n int := 1;
begin
  if not app.can_publish() then raise exception 'publishers only' using errcode = '42501'; end if;
  select * into s from article_suggestions where id = p_id for update;
  if s.id is null or s.status <> 'new' then raise exception 'not an open suggestion' using errcode = '22023'; end if;
  if p_post_at is not null and (p_post_at < now() - interval '1 hour' or p_post_at > now() + interval '60 days') then raise exception 'posting time: from now to 60 days ahead' using errcode = '22023'; end if;
  if p_platforms is null or not (p_platforms <@ array['facebook', 'instagram', 'tiktok']) then raise exception 'unknown platform' using errcode = '22023'; end if;
  v_base := left(coalesce(nullif(app.slugify(s.title), ''), 'news'), 70);
  v_slug := v_base;
  while exists (select 1 from news_posts where slug = v_slug) loop n := n + 1; v_slug := v_base || '-' || n; end loop;
  insert into news_posts (slug, title, excerpt, body_md, status, published_at, author_id, translations)
  values (v_slug, s.title, s.excerpt, s.body_md, 'published', now(), auth.uid(), s.translations)
  returning id into v_post;
  foreach v_p in array (select array_agg(distinct x) from unnest(p_platforms) x where x is not null) loop
    v_cap := coalesce(nullif(btrim(p_captions ->> v_p), ''), nullif(btrim(s.social ->> v_p), ''));
    if v_cap is null then raise exception 'caption missing for %', v_p using errcode = '22023'; end if;
    -- the article's address replaces {link} (Instagram and TikTok captions say "link in bio" instead)
    v_cap := replace(v_cap, '{link}', rtrim(coalesce(nullif(p_site_url, ''), 'https://www.afrofoot.club'), '/') || '/news/' || v_slug);
    insert into social_posts (news_post_id, suggestion_id, platform, caption, status, post_at)
    values (v_post, s.id, v_p, left(v_cap, 2200), 'waiting', coalesce(p_post_at, now()));
  end loop;
  update article_suggestions set status = 'approved', news_post_id = v_post, decided_by = auth.uid(), decided_at = now(), post_at = coalesce(p_post_at, post_at), updated_at = now() where id = s.id;
  return v_post;
end $$;
drop function if exists public.approve_suggestion(uuid, timestamptz, text[], jsonb);
revoke all on function public.approve_suggestion(uuid, timestamptz, text[], jsonb, text) from public, anon;
grant execute on function public.approve_suggestion(uuid, timestamptz, text[], jsonb, text) to authenticated;

-- default posting time: the best time for each kind of post (the app works it out); or a fixed time, e.g. "18:00"
insert into site_settings (key, value, is_public) values ('content', '{"post_time": "best"}', true) on conflict (key) do nothing;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.55.0','feature','Content assistant (step 1): suggested articles',
  'The app finds topics in the club''s data (match reports, previews, events, new players and sponsors, a monthly recap) and drafts the article in four languages and the social media posts in English and Finnish. Admins and the communications people check, edit and approve: the article is published on the website and the Facebook, Instagram and TikTok posts wait for the platform connections. News can also be written by hand.','2026-11-20')
on conflict (version) do nothing;


-- ===== 20260101000065_merge_accounts.sql =====
-- 0065 Merge accounts: when one person has two accounts (signed up twice, e.g. once with an email and once with a phone
-- number), an administrator merges them into one. Everything of the removed account moves to the one kept: its player
-- record (teams, games, trainings, invoices and payments, contracts, shirt numbers, tasks, votes…), its coach record,
-- consents, notifications and sign-in log, and every "done by" mark. Where both have a row for the same thing (the same
-- game, training, season…), the kept account's row stays and the other one is dropped; empty fields of the kept
-- account are filled from the other one. Then the removed login is deleted. Each merge is logged (account_merges).
--
-- Only administrators; only a super administrator merges an administrator's account. The two accounts must share an
-- email address or a phone number (account, or the player's contact details), so two different people are not merged
-- by mistake. An administrator cannot merge away their own account.

-- the contact details of an account, in one comparable form: emails in lower case, phones as + and digits
create or replace function app.account_contacts(p_profile uuid) returns setof text language sql stable security definer set search_path = public as $$
  select distinct c from (
    select lower(p.email::text) as c from profiles p where p.id = p_profile
    union all select '+' || regexp_replace(p.phone, '\D', '', 'g') from profiles p where p.id = p_profile
    union all select lower(pp.email::text) from player_private pp join players pl on pl.id = pp.player_id where pl.profile_id = p_profile
    union all select '+' || regexp_replace(pp.phone, '\D', '', 'g') from player_private pp join players pl on pl.id = pp.player_id where pl.profile_id = p_profile
  ) x where c is not null and c not in ('', '+')
$$;
revoke all on function app.account_contacts(uuid) from public;

-- Possible duplicates for Admin → People → Merge accounts: pairs of accounts that share an email or phone (admins only).
create or replace function public.duplicate_accounts() returns table (a uuid, b uuid, shared text) language sql stable security definer set search_path = public as $$
  with c as (select p.id, x.c from profiles p cross join lateral app.account_contacts(p.id) as x(c))
  select c1.id, c2.id, min(c1.c) from c c1 join c c2 on c2.c = c1.c and c2.id > c1.id
  where app.is_admin() group by c1.id, c2.id order by 1, 2
$$;
revoke all on function public.duplicate_accounts() from public, anon;
grant execute on function public.duplicate_accounts() to authenticated;

create table if not exists account_merges (
  id uuid primary key default gen_random_uuid(),
  kept_profile_id uuid references profiles(id) on delete set null,
  removed_profile_id uuid not null,                -- the login no longer exists
  removed_name text not null,
  removed_email text,
  removed_phone text,
  shared text not null,                            -- the email or phone the two had in common
  moved jsonb not null default '{}',               -- rows moved per table
  merged_by uuid references profiles(id) on delete set null default auth.uid(),
  merged_at timestamptz not null default now()
);
alter table account_merges enable row level security;
revoke all on account_merges from anon;
drop policy if exists admin_read on account_merges;
create policy admin_read on account_merges for select to authenticated using (app.is_admin());
-- no insert/update/delete policies: rows are written only by merge_accounts()
drop trigger if exists audit on account_merges;
create trigger audit after insert or update or delete on account_merges for each row execute function app.audit();

create or replace function public.merge_accounts(p_keep uuid, p_remove uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  k profiles; r profiles; kp uuid; rp uuid; ks uuid; rs uuid; shared text; moved jsonb := '{}'; n int;
  pk player_private; pr player_private; mk player_medical; mr player_medical;
begin
  if not app.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_keep is null or p_remove is null or p_keep = p_remove then raise exception 'choose two different accounts' using errcode = '22023'; end if;
  if p_remove = auth.uid() then raise exception 'you cannot merge away your own account' using errcode = '42501'; end if;
  select * into k from profiles where id = p_keep for update;
  select * into r from profiles where id = p_remove for update;
  if k.id is null or r.id is null then raise exception 'account not found' using errcode = 'P0002'; end if;
  if (k.role in ('super_admin', 'club_admin') or r.role in ('super_admin', 'club_admin')) and not app.is_super() then
    raise exception 'only a super administrator merges an administrator''s account' using errcode = '42501';
  end if;
  select min(c) into shared from app.account_contacts(p_keep) c where c in (select app.account_contacts(p_remove));
  if shared is null then raise exception 'the accounts share no email or phone number' using errcode = '22023'; end if;

  select id into kp from players where profile_id = p_keep;
  select id into rp from players where profile_id = p_remove;
  select id into ks from staff_members where profile_id = p_keep;
  select id into rs from staff_members where profile_id = p_remove;

  -- ===== the player record =====
  if rp is not null and kp is null then
    update players set profile_id = p_keep, updated_at = now() where id = rp;
    moved := moved || jsonb_build_object('player', 1);
  elsif rp is not null then
    -- one row per game / training / season / team: keep the kept player's, drop the other's
    delete from team_players x using team_players y where x.player_id = rp and y.player_id = kp and y.team_season_id = x.team_season_id;
    update team_players set player_id = kp where player_id = rp; get diagnostics n = row_count; moved := moved || jsonb_build_object('team_players', n);
    delete from match_availability x using match_availability y where x.player_id = rp and y.player_id = kp and y.match_id = x.match_id;
    update match_availability set player_id = kp where player_id = rp; get diagnostics n = row_count; moved := moved || jsonb_build_object('match_availability', n);
    delete from session_attendance x using session_attendance y where x.player_id = rp and y.player_id = kp and y.session_id = x.session_id;
    update session_attendance set player_id = kp where player_id = rp; get diagnostics n = row_count; moved := moved || jsonb_build_object('session_attendance', n);
    delete from match_squad x using match_squad y where x.player_id = rp and y.player_id = kp and y.match_id = x.match_id;
    update match_squad set player_id = kp where player_id = rp; get diagnostics n = row_count; moved := moved || jsonb_build_object('match_squad', n);
    delete from match_player_stats x using match_player_stats y where x.player_id = rp and y.player_id = kp and y.match_id = x.match_id;
    update match_player_stats set player_id = kp where player_id = rp; get diagnostics n = row_count; moved := moved || jsonb_build_object('match_player_stats', n);
    delete from mvp_votes x using mvp_votes y where x.voter_player_id = rp and y.voter_player_id = kp and y.match_id = x.match_id;
    update mvp_votes set voter_player_id = kp where voter_player_id = rp;
    update mvp_votes set candidate_player_id = kp where candidate_player_id = rp;
    delete from jersey_requests x using jersey_requests y where x.player_id = rp and x.status = 'pending' and y.player_id = kp and y.status = 'pending' and y.team_season_id = x.team_season_id;
    update jersey_requests set player_id = kp where player_id = rp; get diagnostics n = row_count; moved := moved || jsonb_build_object('jersey_requests', n);
    -- a season membership both have: the invoices of the other one move to the kept membership
    update payments pay set membership_id = y.id from memberships x join memberships y on y.player_id = kp and y.season_id = x.season_id
      where x.player_id = rp and pay.membership_id = x.id;
    delete from memberships x using memberships y where x.player_id = rp and y.player_id = kp and y.season_id = x.season_id;
    update memberships set player_id = kp where player_id = rp; get diagnostics n = row_count; moved := moved || jsonb_build_object('memberships', n);
    update payments set player_id = kp where player_id = rp; get diagnostics n = row_count; moved := moved || jsonb_build_object('payments', n);
    update player_contracts set player_id = kp where player_id = rp; get diagnostics n = row_count; moved := moved || jsonb_build_object('player_contracts', n);
    update player_enrolments set player_id = kp where player_id = rp;
    update player_ratings set player_id = kp where player_id = rp;
    update evaluations set player_id = kp where player_id = rp;
    update development_goals set player_id = kp where player_id = rp;
    update event_tasks set player_id = kp where player_id = rp; get diagnostics n = row_count; moved := moved || jsonb_build_object('event_tasks', n);
    update match_events set player_id = kp where player_id = rp;
    update match_events set assist_player_id = kp where assist_player_id = rp;
    update match_events set player_out_id = kp where player_out_id = rp;
    update match_rotation_plan set player_on_id = kp where player_on_id = rp;
    update match_rotation_plan set player_off_id = kp where player_off_id = rp;
    if exists (select 1 from federation_players where player_id = kp) then update federation_players set player_id = null where player_id = rp;
    else update federation_players set player_id = kp where player_id = rp; end if;
    -- contact and medical details: fill the kept player's empty fields
    select * into pk from player_private where player_id = kp; select * into pr from player_private where player_id = rp;
    if pr.id is not null and pk.id is null then update player_private set player_id = kp where id = pr.id;
    elsif pr.id is not null then
      update player_private set phone = coalesce(phone, pr.phone), email = coalesce(email, pr.email), address = coalesce(address, pr.address), city = coalesce(city, pr.city),
        emergency_name = coalesce(emergency_name, pr.emergency_name), emergency_phone = coalesce(emergency_phone, pr.emergency_phone),
        emergency_relation = coalesce(emergency_relation, pr.emergency_relation), updated_at = now() where id = pk.id;
      delete from player_private where id = pr.id;
    end if;
    select * into mk from player_medical where player_id = kp; select * into mr from player_medical where player_id = rp;
    if mr.player_id is not null and mk.player_id is null then update player_medical set player_id = kp where player_id = rp;
    elsif mr.player_id is not null then delete from player_medical where player_id = rp; end if;
    update players k2 set date_of_birth = coalesce(k2.date_of_birth, r2.date_of_birth), nationality = coalesce(k2.nationality, r2.nationality),
      position = coalesce(k2.position, r2.position), secondary_position = coalesce(k2.secondary_position, r2.secondary_position),
      preferred_foot = coalesce(k2.preferred_foot, r2.preferred_foot), height_cm = coalesce(k2.height_cm, r2.height_cm), weight_kg = coalesce(k2.weight_kg, r2.weight_kg),
      bio = coalesce(k2.bio, r2.bio), photo_path = coalesce(k2.photo_path, r2.photo_path), joined_on = least(k2.joined_on, r2.joined_on),
      profile_completed_at = coalesce(k2.profile_completed_at, r2.profile_completed_at), updated_at = now()
      from players r2 where k2.id = kp and r2.id = rp;
    delete from players where id = rp;
    moved := moved || jsonb_build_object('player', 1);
  end if;

  -- ===== the coach record =====
  if rs is not null and ks is null then update staff_members set profile_id = p_keep, updated_at = now() where id = rs;
  elsif rs is not null then
    delete from team_staff x using team_staff y where x.staff_id = rs and y.staff_id = ks and y.team_season_id = x.team_season_id;
    update team_staff set staff_id = ks where staff_id = rs;
    delete from staff_members where id = rs;
  end if;

  -- ===== the account's own rows =====
  delete from conduct_consents x using conduct_consents y where x.profile_id = p_remove and y.profile_id = p_keep and y.version_id = x.version_id;
  update conduct_consents set profile_id = p_keep where profile_id = p_remove;
  if exists (select 1 from content_editors where profile_id = p_keep) then delete from content_editors where profile_id = p_remove;
  else update content_editors set profile_id = p_keep where profile_id = p_remove; end if;
  update notifications set user_id = p_keep where user_id = p_remove;
  update signin_events set profile_id = p_keep where profile_id = p_remove;
  update email_outbox set profile_id = p_keep where profile_id = p_remove;
  -- "done by" marks
  update announcements set created_by = p_keep where created_by = p_remove;
  update app_releases set released_by = p_keep where released_by = p_remove;
  update article_suggestions set decided_by = p_keep where decided_by = p_remove;
  update club_events set created_by = p_keep where created_by = p_remove;
  update contact_messages set handled_by = p_keep where handled_by = p_remove;
  update content_editors set added_by = p_keep where added_by = p_remove;
  update content_revisions set changed_by = p_keep where changed_by = p_remove;
  update development_goals set created_by = p_keep where created_by = p_remove;
  update evaluations set evaluator_id = p_keep where evaluator_id = p_remove;
  update event_tasks set created_by = p_keep where created_by = p_remove;
  update expenses set recorded_by = p_keep where recorded_by = p_remove;
  update invoice_requests set handled_by = p_keep where handled_by = p_remove;
  update jersey_requests set decided_by = p_keep where decided_by = p_remove;
  update join_requests set reviewed_by = p_keep where reviewed_by = p_remove;
  update lineup_templates set created_by = p_keep where created_by = p_remove;
  update locations set created_by = p_keep where created_by = p_remove;
  update match_events set created_by = p_keep where created_by = p_remove;
  update match_events set voided_by = p_keep where voided_by = p_remove;
  update matches set created_by = p_keep where created_by = p_remove;
  update news_posts set author_id = p_keep where author_id = p_remove;
  update opponents set created_by = p_keep where created_by = p_remove;
  update pages set updated_by = p_keep where updated_by = p_remove;
  update payment_receipts set recorded_by = p_keep where recorded_by = p_remove;
  update payments set recorded_by = p_keep where recorded_by = p_remove;
  update player_contracts set club_signed_by = p_keep where club_signed_by = p_remove;
  update player_contracts set created_by = p_keep where created_by = p_remove;
  update player_enrolments set reviewed_by = p_keep where reviewed_by = p_remove;
  update player_ratings set rated_by = p_keep where rated_by = p_remove;
  update session_attendance set marked_by = p_keep where marked_by = p_remove;
  update social_posts set created_by = p_keep where created_by = p_remove;
  update task_types set created_by = p_keep where created_by = p_remove;
  update training_programs set created_by = p_keep where created_by = p_remove;
  update training_schedules set created_by = p_keep where created_by = p_remove;
  update training_sessions set created_by = p_keep where created_by = p_remove;
  update tryout_requests set reviewed_by = p_keep where reviewed_by = p_remove;
  update account_merges set kept_profile_id = p_keep where kept_profile_id = p_remove;
  update account_merges set merged_by = p_keep where merged_by = p_remove;

  -- the kept account's empty fields; an active account stays active when the kept one was still waiting
  update profiles set phone = coalesce(phone, r.phone),
    avatar_path = coalesce(avatar_path, r.avatar_path),
    status = case when status = 'pending' and r.status = 'active' then 'active' else status end, updated_at = now()
    where id = p_keep;

  insert into account_merges (kept_profile_id, removed_profile_id, removed_name, removed_email, removed_phone, shared, moved)
    values (p_keep, p_remove, trim(r.first_name || ' ' || r.last_name), r.email::text, r.phone, shared, moved);
  -- the removed login (its profile goes with it)
  delete from auth.users where id = p_remove;
  return moved || jsonb_build_object('shared', shared);
end $$;
revoke all on function public.merge_accounts(uuid, uuid) from public, anon;
grant execute on function public.merge_accounts(uuid, uuid) to authenticated;


-- ===== 20260101000066_coach_requests.sql =====
-- 0066 Coaches see tryout requests and team enrolments (read only). Coaches and player-coaches (app.is_coach) get the
-- details they need to plan a tryout and welcome a new player: name, birth date, position, previous team, Palloliitto
-- link, contact and guardian details, the message, the status and the tryout date. Not the home address, payment
-- choice, consents or the admins' internal note. The tables stay admins-only (RLS admin_all); this function is the
-- coaches' only way in, and it changes nothing. Admins still handle the requests (Admin → Requests).
create or replace function public.coach_requests(p_all boolean default false)
returns table (kind text, id uuid, created_at timestamptz, status text, first_name text, last_name text, date_of_birth date,
  email text, phone text, "position" text, nationality text, previous_team text, palloliitto_url text, guardian_name text,
  guardian_phone text, message text, tryout_on date, plan text)
language sql stable security definer set search_path = public as $$
  select * from (
    select 'tryout'::text, r.id, r.created_at, r.status::text, r.first_name, r.last_name, r.date_of_birth, r.email::text, r.phone,
      r.position::text, null::text, r.previous_team, r.palloliitto_url, r.guardian_name, r.guardian_phone, r.message, r.tryout_on, null::text
    from tryout_requests r where p_all or r.status::text in ('new', 'in_review', 'accepted')
    union all
    select 'enrolment', e.id, e.created_at, e.status::text, e.first_name, e.last_name, e.date_of_birth, e.email::text, e.phone,
      e.position::text, e.nationality, e.previous_team, e.palloliitto_url, e.guardian_name, e.guardian_phone, null, null, mp.name
    from player_enrolments e left join membership_plans mp on mp.id = e.plan_id where p_all or e.status::text in ('new', 'in_review', 'accepted')
  ) x where app.is_coach() or app.is_admin()
  order by 3 desc
  limit 300
$$;
revoke all on function public.coach_requests(boolean) from public, anon;
grant execute on function public.coach_requests(boolean) to authenticated;


-- ===== 20260101000067_duplicate_accounts.sql =====
-- 0067 Duplicate accounts: delete a duplicate that has no history, and tell the club when one is created.
-- When a person signs up a second time (once with an email, once with a phone number), 0065 lets an administrator merge
-- the two. This adds:
--  * delete_account(profile): an administrator deletes an account that has no history (no teams, games, trainings,
--    invoices, contracts, shirt numbers or tasks), e.g. a second account made by mistake. An account with history is
--    refused: merge it instead, so nothing is lost. Same rules as merging: admins only, only a super administrator for
--    an administrator's account, never your own. Logged in account_merges (action 'delete') and the audit trail.
--  * an email to the club (the request-alert address) when a new account shares an email or phone number with another,
--    with a link to Admin → People → Merge accounts. The sign-up form itself never says whether an account exists.

alter table account_merges add column if not exists action text not null default 'merge';
alter table account_merges drop constraint if exists account_merges_action_check;
alter table account_merges add constraint account_merges_action_check check (action in ('merge', 'delete'));
alter table account_merges alter column shared drop not null;

-- Works on every installed version of the database: a table or column that is not there (an older install, e.g.
-- without player contracts) is simply skipped. 0065's merge_accounts is replaced the same way below.
create or replace function app.has_column(p_table text, p_col text) returns boolean language sql stable as $$
  select exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = p_table and column_name = p_col)
$$;

-- true when p_table has a row whose p_col is one of p_ids (and p_where holds); false when the table or column is missing
create or replace function app.has_rows(p_table text, p_col text, p_ids uuid[], p_where text default 'true') returns boolean
language plpgsql stable security definer set search_path = public as $$
declare v boolean;
begin
  if p_ids is null or cardinality(p_ids) = 0 or not app.has_column(p_table, p_col) then return false; end if;
  execute format('select exists (select 1 from %I where %I = any($1) and (%s))', p_table, p_col, p_where) into v using p_ids;
  return v;
end $$;
revoke all on function app.has_rows(text, text, uuid[], text) from public;

-- moves p_table rows from p_from to p_to (column p_col). With p_key, a row of p_from that has the same p_key as a row
-- of p_to (and p_where, written with x = the moved row and y = the kept one) is dropped first: the kept row stays.
-- Returns the rows moved; 0 when the table or column is missing.
create or replace function app.repoint(p_table text, p_col text, p_from uuid, p_to uuid, p_key text default null, p_where text default 'true') returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if p_from is null or p_to is null or not app.has_column(p_table, p_col) or (p_key is not null and not app.has_column(p_table, p_key)) then return 0; end if;
  if p_key is not null then
    execute format('delete from %I x using %I y where x.%I = $1 and y.%I = $2 and y.%I is not distinct from x.%I and (%s)', p_table, p_table, p_col, p_col, p_key, p_key, p_where) using p_from, p_to;
  end if;
  execute format('update %I set %I = $2 where %I = $1', p_table, p_col, p_col) using p_from, p_to;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function app.repoint(text, text, uuid, uuid, text, text) from public;

-- true when the account has anything worth keeping (then it is merged, not deleted)
create or replace function app.account_has_history(p_profile uuid) returns boolean language plpgsql stable security definer set search_path = public as $$
declare pl uuid[] := array(select id from players where profile_id = p_profile); st uuid[] := array(select id from staff_members where profile_id = p_profile);
begin
  return app.has_rows('team_players', 'player_id', pl)
    or app.has_rows('match_availability', 'player_id', pl, 'availability::text <> ''pending''')
    or app.has_rows('session_attendance', 'player_id', pl, 'availability::text <> ''pending'' or attendance is not null')
    or app.has_rows('match_squad', 'player_id', pl) or app.has_rows('match_player_stats', 'player_id', pl)
    or app.has_rows('match_events', 'player_id', pl) or app.has_rows('match_events', 'assist_player_id', pl) or app.has_rows('match_events', 'player_out_id', pl)
    or app.has_rows('payments', 'player_id', pl) or app.has_rows('memberships', 'player_id', pl) or app.has_rows('player_contracts', 'player_id', pl)
    or app.has_rows('jersey_requests', 'player_id', pl) or app.has_rows('event_tasks', 'player_id', pl) or app.has_rows('federation_players', 'player_id', pl)
    or app.has_rows('team_staff', 'staff_id', st);
end $$;
revoke all on function app.account_has_history(uuid) from public;

-- 0065's merge, rewritten with the helpers so that it also runs where some tables are missing
create or replace function public.merge_accounts(p_keep uuid, p_remove uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  k profiles; r profiles; kp uuid; rp uuid; ks uuid; rs uuid; shared text; moved jsonb := '{}'; c text; fk record;
begin
  if not app.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_keep is null or p_remove is null or p_keep = p_remove then raise exception 'choose two different accounts' using errcode = '22023'; end if;
  if p_remove = auth.uid() then raise exception 'you cannot merge away your own account' using errcode = '42501'; end if;
  select * into k from profiles where id = p_keep for update;
  select * into r from profiles where id = p_remove for update;
  if k.id is null or r.id is null then raise exception 'account not found' using errcode = 'P0002'; end if;
  if (k.role in ('super_admin', 'club_admin') or r.role in ('super_admin', 'club_admin')) and not app.is_super() then
    raise exception 'only a super administrator merges an administrator''s account' using errcode = '42501';
  end if;
  select min(x) into shared from app.account_contacts(p_keep) x where x in (select app.account_contacts(p_remove));
  if shared is null then raise exception 'the accounts share no email or phone number' using errcode = '22023'; end if;

  select id into kp from players where profile_id = p_keep;
  select id into rp from players where profile_id = p_remove;
  select id into ks from staff_members where profile_id = p_keep;
  select id into rs from staff_members where profile_id = p_remove;

  -- ===== the player record =====
  if rp is not null and kp is null then
    update players set profile_id = p_keep, updated_at = now() where id = rp;
    moved := moved || jsonb_build_object('player', 1);
  elsif rp is not null then
    -- one row per team / game / training / season: the kept player's stays
    moved := moved || jsonb_build_object('team_players', app.repoint('team_players', 'player_id', rp, kp, 'team_season_id'));
    moved := moved || jsonb_build_object('match_availability', app.repoint('match_availability', 'player_id', rp, kp, 'match_id'));
    moved := moved || jsonb_build_object('session_attendance', app.repoint('session_attendance', 'player_id', rp, kp, 'session_id'));
    moved := moved || jsonb_build_object('match_squad', app.repoint('match_squad', 'player_id', rp, kp, 'match_id'));
    moved := moved || jsonb_build_object('match_player_stats', app.repoint('match_player_stats', 'player_id', rp, kp, 'match_id'));
    perform app.repoint('mvp_votes', 'voter_player_id', rp, kp, 'match_id');
    perform app.repoint('mvp_votes', 'candidate_player_id', rp, kp);
    moved := moved || jsonb_build_object('jersey_requests', app.repoint('jersey_requests', 'player_id', rp, kp, 'team_season_id', 'x.status = ''pending'' and y.status = ''pending'''));
    -- a season membership both have: the invoices of the other one move to the kept membership
    if app.has_column('payments', 'membership_id') then
      update payments pay set membership_id = y.id from memberships x join memberships y on y.player_id = kp and y.season_id = x.season_id
        where x.player_id = rp and pay.membership_id = x.id;
    end if;
    moved := moved || jsonb_build_object('memberships', app.repoint('memberships', 'player_id', rp, kp, 'season_id'));
    moved := moved || jsonb_build_object('payments', app.repoint('payments', 'player_id', rp, kp));
    moved := moved || jsonb_build_object('player_contracts', app.repoint('player_contracts', 'player_id', rp, kp));
    moved := moved || jsonb_build_object('event_tasks', app.repoint('event_tasks', 'player_id', rp, kp));
    foreach c in array array['player_enrolments.player_id', 'player_ratings.player_id', 'evaluations.player_id', 'development_goals.player_id',
      'match_events.player_id', 'match_events.assist_player_id', 'match_events.player_out_id', 'match_rotation_plan.player_on_id', 'match_rotation_plan.player_off_id'] loop
      perform app.repoint(split_part(c, '.', 1), split_part(c, '.', 2), rp, kp);
    end loop;
    -- the Palloliitto link: at most one per player
    if app.has_column('federation_players', 'player_id') then
      if app.has_rows('federation_players', 'player_id', array[kp]) then execute 'update federation_players set player_id = null where player_id = $1' using rp;
      else perform app.repoint('federation_players', 'player_id', rp, kp); end if;
    end if;
    -- contact details: fill the kept player's empty fields, then drop the other row
    if exists (select 1 from player_private where player_id = kp) then
      update player_private k2 set phone = coalesce(k2.phone, r2.phone), email = coalesce(k2.email, r2.email), address = coalesce(k2.address, r2.address),
        city = coalesce(k2.city, r2.city), emergency_name = coalesce(k2.emergency_name, r2.emergency_name), emergency_phone = coalesce(k2.emergency_phone, r2.emergency_phone),
        emergency_relation = coalesce(k2.emergency_relation, r2.emergency_relation), updated_at = now()
        from player_private r2 where k2.player_id = kp and r2.player_id = rp;
      delete from player_private where player_id = rp;
    else update player_private set player_id = kp where player_id = rp; end if;
    if app.has_column('player_medical', 'player_id') then
      if app.has_rows('player_medical', 'player_id', array[kp]) then execute 'delete from player_medical where player_id = $1' using rp;
      else execute 'update player_medical set player_id = $2 where player_id = $1' using rp, kp; end if;
    end if;
    -- the kept player's empty details, from the other record (only columns this database has)
    foreach c in array array['date_of_birth', 'nationality', 'position', 'secondary_position', 'preferred_foot', 'height_cm', 'weight_kg', 'bio', 'photo_path', 'profile_completed_at', 'joined_on'] loop
      if app.has_column('players', c) then
        execute format('update players k2 set %I = coalesce(k2.%I, r2.%I) from players r2 where k2.id = $1 and r2.id = $2', c, c, c) using kp, rp;
      end if;
    end loop;
    delete from players where id = rp;
    moved := moved || jsonb_build_object('player', 1);
  end if;

  -- ===== the coach record =====
  if rs is not null and ks is null then update staff_members set profile_id = p_keep, updated_at = now() where id = rs;
  elsif rs is not null then
    perform app.repoint('team_staff', 'staff_id', rs, ks, 'team_season_id');
    delete from staff_members where id = rs;
  end if;

  -- ===== the account's own rows =====
  perform app.repoint('conduct_consents', 'profile_id', p_remove, p_keep, 'version_id');
  if app.has_rows('content_editors', 'profile_id', array[p_keep]) then execute 'delete from content_editors where profile_id = $1' using p_remove;
  else perform app.repoint('content_editors', 'profile_id', p_remove, p_keep); end if;
  perform app.repoint('notifications', 'user_id', p_remove, p_keep);
  perform app.repoint('signin_events', 'profile_id', p_remove, p_keep);
  perform app.repoint('email_outbox', 'profile_id', p_remove, p_keep);
  -- every "done by" mark: each column of this database that points to an account and is emptied when the account goes
  for fk in select cl.relname::text as tbl, a.attname::text as col from pg_constraint co join pg_class cl on cl.oid = co.conrelid join pg_namespace ns on ns.oid = cl.relnamespace
      join pg_attribute a on a.attrelid = co.conrelid and a.attnum = any(co.conkey)
      where co.contype = 'f' and co.confrelid = 'public.profiles'::regclass and co.confdeltype = 'n' and ns.nspname = 'public'
        and (cl.relname::text, a.attname::text) not in (('players', 'profile_id'), ('staff_members', 'profile_id')) loop
    perform app.repoint(fk.tbl, fk.col, p_remove, p_keep);
  end loop;

  -- the kept account's empty fields; an active account stays active when the kept one was still waiting
  update profiles set phone = coalesce(phone, r.phone), avatar_path = coalesce(avatar_path, r.avatar_path),
    status = case when status = 'pending' and r.status = 'active' then 'active' else status end, updated_at = now()
    where id = p_keep;

  insert into account_merges (kept_profile_id, removed_profile_id, removed_name, removed_email, removed_phone, shared, moved)
    values (p_keep, p_remove, trim(r.first_name || ' ' || r.last_name), r.email::text, r.phone, shared, moved);
  delete from auth.users where id = p_remove;   -- the removed login (its profile goes with it)
  return moved || jsonb_build_object('shared', shared);
end $$;
revoke all on function public.merge_accounts(uuid, uuid) from public, anon;
grant execute on function public.merge_accounts(uuid, uuid) to authenticated;

-- for the admin page: which accounts can be deleted (no history)
create or replace function public.account_deletable(p_profile uuid) returns boolean language sql stable security definer set search_path = public as $$
  select app.is_admin() and not app.account_has_history(p_profile)
$$;
revoke all on function public.account_deletable(uuid) from public, anon;
grant execute on function public.account_deletable(uuid) to authenticated;

create or replace function public.delete_account(p_profile uuid) returns void language plpgsql security definer set search_path = public as $$
declare r profiles; shared text;
begin
  if not app.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_profile = auth.uid() then raise exception 'you cannot delete your own account' using errcode = '42501'; end if;
  select * into r from profiles where id = p_profile for update;
  if r.id is null then raise exception 'account not found' using errcode = 'P0002'; end if;
  if r.role in ('super_admin', 'club_admin') and not app.is_super() then
    raise exception 'only a super administrator deletes an administrator''s account' using errcode = '42501';
  end if;
  if app.account_has_history(p_profile) then raise exception 'the account has history: merge it instead' using errcode = '23503'; end if;
  select min(c) into shared from app.account_contacts(p_profile) c
    where exists (select 1 from profiles o where o.id <> p_profile and c in (select app.account_contacts(o.id)));
  insert into account_merges (action, kept_profile_id, removed_profile_id, removed_name, removed_email, removed_phone, shared)
    values ('delete', null, p_profile, trim(r.first_name || ' ' || r.last_name), r.email::text, r.phone, shared);
  -- the empty player and coach records go too (their private and medical rows, replies still pending, follow by cascade)
  delete from match_availability where player_id in (select id from players where profile_id = p_profile);
  delete from session_attendance where player_id in (select id from players where profile_id = p_profile);
  delete from players where profile_id = p_profile;
  delete from staff_members where profile_id = p_profile;
  delete from auth.users where id = p_profile;
end $$;
revoke all on function public.delete_account(uuid) from public, anon;
grant execute on function public.delete_account(uuid) to authenticated;

-- ---------- tell the club about a new duplicate ----------
-- Only where the email outbox (migration 0048) is installed; elsewhere this part is skipped and the duplicates simply
-- show on Admin → People → Merge accounts (with a count in the menu).
do $do$
begin
  if to_regclass('public.email_templates') is null or to_regclass('public.email_outbox') is null
     or to_regprocedure('app.queue_email(text,text,text,jsonb,uuid,uuid,text)') is null or to_regprocedure('app.email_setting(text)') is null then
    raise notice 'email outbox (0048) not installed: no duplicate alert email';
    return;
  end if;
  alter table email_templates drop constraint if exists email_templates_kind_check;
  alter table email_templates add constraint email_templates_kind_check check (kind in ('reminder_3d', 'reminder_last', 'approved', 'request_alert', 'label_game', 'duplicate_alert'));
  alter table email_outbox drop constraint if exists email_outbox_kind_check;
  alter table email_outbox add constraint email_outbox_kind_check check (kind in ('reminder_3d', 'reminder_last', 'approved', 'request_alert', 'duplicate_alert'));
  insert into email_templates (kind, locale, subject, body, cta) values
   ('duplicate_alert', 'en', 'Possible duplicate account: {name}', E'A new account was created with an email or phone number that another account already uses ({shared}): {name}.\n\nCompare the two and merge them (or delete the empty one) in Admin → People → Merge accounts.', 'Open Merge accounts')
  on conflict (kind, locale) do update set subject = excluded.subject, body = excluded.body, cta = excluded.cta;

  create or replace function app.email_on_duplicate() returns trigger language plpgsql security definer set search_path = public as $fn$
  declare v_shared text; v_to text := coalesce(app.email_setting('alert_to'), 'info@afrofoot.club');
  begin
    select min(c) into v_shared from app.account_contacts(new.id) c
      where exists (select 1 from profiles o where o.id <> new.id and c in (select app.account_contacts(o.id)));
    if v_shared is not null then
      perform app.queue_email('duplicate_alert', v_to, 'en', jsonb_build_object('name', trim(new.first_name || ' ' || new.last_name), 'shared', v_shared), new.id, null,
        coalesce(app.email_setting('app_url'), 'https://app.afrofoot.club') || '/admin/members/merge');
    end if;
    return new;
  end $fn$;
  drop trigger if exists email_on_duplicate on profiles;
  create trigger email_on_duplicate after insert or update of phone on profiles for each row execute function app.email_on_duplicate();
end $do$;


-- ===== 20260101000068_minor_contracts.sql =====
-- 0068 Contracts of players under 18: a parent or guardian signs too.
-- When the player is under 18 on the day they sign (from their birth date; when it is not known, the player says so),
-- the contract asks for a parent or guardian: name, relation, phone (with country code) and email, and the parent or
-- guardian types their own name to sign, on the same screen, together with the player. Admins see "Under 18" on the
-- contract and cannot countersign until a parent or guardian has signed. Needs player contracts (migration 0030).
do $$ begin
  if to_regclass('public.player_contracts') is null then
    raise exception 'Player contracts are not installed in this database (migration 0030): install them first';
  end if;
end $$;

alter table player_contracts
  add column if not exists is_minor boolean not null default false,
  add column if not exists guardian_name text,
  add column if not exists guardian_relation text,
  add column if not exists guardian_phone text,
  add column if not exists guardian_email citext,
  add column if not exists guardian_signed_name text,
  add column if not exists guardian_signed_at timestamptz;
alter table player_contracts drop constraint if exists player_contracts_guardian_check;
alter table player_contracts add constraint player_contracts_guardian_check check (
  (guardian_name is null or char_length(guardian_name) between 2 and 120)
  and (guardian_relation is null or guardian_relation in ('mother', 'father', 'parent', 'guardian'))
  and (guardian_phone is null or regexp_replace(guardian_phone, '[ ()-]', '', 'g') ~ '^\+[1-9][0-9]{6,14}$')
  and (guardian_email is null or (char_length(guardian_email) <= 200 and guardian_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'))
  and (guardian_signed_at is null or (guardian_name is not null and guardian_relation is not null and guardian_phone is not null and guardian_signed_name is not null))
  -- a contract signed as a minor carries the parent's or guardian's signature
  and (not is_minor or player_signed_at is null or guardian_signed_at is not null)
);

-- under 18 today (Helsinki), from the birth date; null when the birth date is not known
create or replace function app.is_minor(p_player uuid) returns boolean language sql stable security definer set search_path = public as $$
  select case when date_of_birth is null then null
              else date_of_birth > ((now() at time zone 'Europe/Helsinki')::date - interval '18 years')::date end
  from players where id = p_player
$$;

-- for the player's contract page: is the signed-in player under 18 (true / false / null = birth date unknown)
create or replace function public.my_minor_status() returns boolean language sql stable security definer set search_path = public as $$
  select app.is_minor(app.my_player_id())
$$;
revoke all on function public.my_minor_status() from public, anon;
grant execute on function public.my_minor_status() to authenticated;

-- The player signs. Under 18 (or, without a birth date, when the player says so): the parent or guardian's details
-- and their typed name are required and stored with the signature. The old two-argument form stays for adults.
create or replace function public.sign_contract(p_id uuid, p_name text, p_minor boolean, p_guardian_name text, p_guardian_relation text,
  p_guardian_phone text, p_guardian_email text, p_guardian_sign text) returns void
language plpgsql security definer set search_path = public as $$
declare c player_contracts; v_expected text; norm text; v_minor boolean; g text;
begin
  select * into c from player_contracts where id = p_id and player_id = app.my_player_id() and status = 'sent' for update;
  if not found or not app.is_active() then raise exception 'No contract to sign' using errcode = 'no_data_found'; end if;
  if c.ends_on < current_date then raise exception 'This contract has expired' using errcode = 'check_violation'; end if;
  if c.body_sha256 is distinct from encode(sha256(convert_to(c.body, 'UTF8')), 'hex') then raise exception 'Contract text changed' using errcode = 'check_violation'; end if;
  norm := lower(regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g'));
  select lower(regexp_replace(trim(first_name || ' ' || last_name), '\s+', ' ', 'g')) into v_expected from profiles where id = auth.uid();
  if norm = '' or norm is distinct from v_expected then raise exception 'Type your full name as it appears on your account' using errcode = 'check_violation'; end if;
  -- the birth date decides; without one, the player's own answer
  v_minor := coalesce(app.is_minor(c.player_id), p_minor, false);
  if v_minor then
    g := regexp_replace(trim(coalesce(p_guardian_name, '')), '\s+', ' ', 'g');
    if char_length(g) < 2 or char_length(g) > 120 then raise exception 'guardian: enter the parent or guardian''s full name' using errcode = 'check_violation'; end if;
    if lower(g) = norm then raise exception 'guardian: the parent or guardian is someone else than the player' using errcode = 'check_violation'; end if;
    if coalesce(p_guardian_relation, '') not in ('mother', 'father', 'parent', 'guardian') then raise exception 'guardian: choose the relation' using errcode = 'check_violation'; end if;
    if regexp_replace(coalesce(p_guardian_phone, ''), '[ ()-]', '', 'g') !~ '^\+[1-9][0-9]{6,14}$' then raise exception 'guardian: phone with country code' using errcode = 'check_violation'; end if;
    if nullif(trim(coalesce(p_guardian_email, '')), '') is not null and trim(p_guardian_email) !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'guardian: email' using errcode = 'check_violation'; end if;
    if lower(regexp_replace(trim(coalesce(p_guardian_sign, '')), '\s+', ' ', 'g')) is distinct from lower(g) then
      raise exception 'guardian: the parent or guardian types their own full name to sign' using errcode = 'check_violation';
    end if;
  end if;
  update player_contracts set status = 'player_signed', player_signed_name = regexp_replace(trim(p_name), '\s+', ' ', 'g'),
    is_minor = v_minor,
    guardian_name = case when v_minor then g end, guardian_relation = case when v_minor then p_guardian_relation end,
    guardian_phone = case when v_minor then trim(p_guardian_phone) end, guardian_email = case when v_minor then nullif(trim(p_guardian_email), '') end,
    guardian_signed_name = case when v_minor then g end, guardian_signed_at = case when v_minor then now() end
  where id = p_id;
end $$;
revoke all on function public.sign_contract(uuid, text, boolean, text, text, text, text, text) from public, anon;
grant execute on function public.sign_contract(uuid, text, boolean, text, text, text, text, text) to authenticated;

-- the old form: adults only (a minor is sent to the form with the parent or guardian)
create or replace function public.sign_contract(p_id uuid, p_name text) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.sign_contract(p_id, p_name, false, null, null, null, null, null);
end $$;
revoke all on function public.sign_contract(uuid, text) from public, anon;
grant execute on function public.sign_contract(uuid, text) to authenticated;

-- The parent's or guardian's details change only with the player's signature (in sign_contract), and the club
-- countersigns a minor's contract only once the parent or guardian has signed. Runs after app.guard_contract.
create or replace function app.guard_guardian() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.is_minor, new.guardian_name, new.guardian_relation, new.guardian_phone, new.guardian_email, new.guardian_signed_name, new.guardian_signed_at)
      is distinct from (old.is_minor, old.guardian_name, old.guardian_relation, old.guardian_phone, old.guardian_email, old.guardian_signed_name, old.guardian_signed_at)
     and not (old.status = 'sent' and new.status = 'player_signed') then
    raise exception 'The parent or guardian''s signature cannot be edited' using errcode = 'check_violation';
  end if;
  if new.status = 'active' and old.status = 'player_signed' and new.is_minor and new.guardian_signed_at is null then
    raise exception 'A parent or guardian must sign first' using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists guard_guardian on player_contracts;
create trigger guard_guardian before update on player_contracts for each row execute function app.guard_guardian();

-- For Admin → Contracts: the players who are under 18 today (birth date known), to flag their contracts before signing.
create or replace function public.minor_players() returns setof uuid language sql stable security definer set search_path = public as $$
  select id from players where app.is_admin() and app.is_minor(id)
$$;
revoke all on function public.minor_players() from public, anon;
grant execute on function public.minor_players() to authenticated;


-- ===== 20260101000069_reply_counts.sql =====
-- 0069 How many teammates said they are in: for the player's home screen ("14 in · 2 out · 4 waiting"). Counts only,
-- never names, and only for trainings and games of a team the caller plays in or coaches (admins: any).
create or replace function public.event_reply_counts(p_ids uuid[])
returns table (event_id uuid, yes int, no int, maybe int, pending int)
language sql stable security definer set search_path = public as $$
  select s.id, count(*) filter (where a.availability = 'yes')::int, count(*) filter (where a.availability = 'no')::int,
         count(*) filter (where a.availability = 'maybe')::int, count(*) filter (where a.availability = 'pending')::int
  from training_sessions s join session_attendance a on a.session_id = s.id
  where s.id = any(p_ids) and (app.is_admin() or app.coaches_ts(s.team_season_id) or app.in_team_ts(s.team_season_id))
  group by s.id
  union all
  select m.id, count(*) filter (where a.availability = 'yes')::int, count(*) filter (where a.availability = 'no')::int,
         count(*) filter (where a.availability = 'maybe')::int, count(*) filter (where a.availability = 'pending')::int
  from matches m join match_availability a on a.match_id = m.id
  where m.id = any(p_ids) and (app.is_admin() or app.coaches_ts(m.team_season_id) or app.in_team_ts(m.team_season_id))
  group by m.id
$$;
revoke all on function public.event_reply_counts(uuid[]) from public, anon;
grant execute on function public.event_reply_counts(uuid[]) to authenticated;


-- ===== 20260101000070_coach_permissions.sql =====
-- 0070 Coach permissions: extra rights an administrator grants to a coach (or player-coach), one tick per right, on
-- Admin → People → Coach permissions. Each right only ever reaches the teams the coach coaches this season. Off by default.
--   contracts  see the contracts of their teams' players (read only; replaces 0031's rule that every coach saw them)
--   fees       see their teams' players' invoices and whether they are paid (read only)
--   opponents  add, rename and hide names in the opponents list
--   posters    upload and remove matchday poster photos and sponsor logos (storage: public-media/posters/)
-- Safe to run more than once; parts for tables that are not installed (e.g. player contracts) are skipped.

create table if not exists coach_permissions (
  profile_id uuid not null references profiles(id) on delete cascade,
  permission text not null check (permission in ('contracts', 'fees', 'opponents', 'posters')),
  granted_by uuid references profiles(id) on delete set null default auth.uid(),
  granted_at timestamptz not null default now(),
  primary key (profile_id, permission)
);
alter table coach_permissions enable row level security;
revoke all on coach_permissions from anon;
drop policy if exists admin_all on coach_permissions;
create policy admin_all on coach_permissions for all to authenticated using (app.is_admin()) with check (app.is_admin());
drop policy if exists self_read on coach_permissions;
create policy self_read on coach_permissions for select to authenticated using (profile_id = auth.uid());
drop trigger if exists audit on coach_permissions;
create trigger audit after insert or update or delete on coach_permissions for each row execute function app.audit();

-- only coaches and player-coaches hold a permission
create or replace function app.guard_coach_permission() returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- role::text: a database installed before 0045 has no 'player_coach' role value yet
  if not exists (select 1 from profiles where id = new.profile_id and role::text in ('coach', 'player_coach')) then
    raise exception 'Permissions are for coaches and player-coaches' using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists guard on coach_permissions;
create trigger guard before insert or update on coach_permissions for each row execute function app.guard_coach_permission();

-- true when the signed-in coach (still a coach or player-coach, active) has been granted this right. Uses app.role()
-- (migration 0007) rather than app.is_coach() (0045), so it also works on a database installed before 0045.
create or replace function app.coach_may(p_permission text) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(app.role()::text in ('coach', 'player_coach'), false)
     and exists (select 1 from coach_permissions where profile_id = auth.uid() and permission = p_permission)
$$;

-- contracts: only with the right (it was every coach of the player's team since 0031)
do $$ begin
  if to_regclass('public.player_contracts') is not null then
    drop policy if exists contract_coach_read on player_contracts;
    create policy contract_coach_read on player_contracts for select to authenticated
      using (status <> 'draft' and app.coach_may('contracts') and app.coaches_player(player_id));
  end if;
end $$;

-- fees: the invoices (and their lines and receipts) of the coach's players
drop policy if exists coach_fees_read on payments;
create policy coach_fees_read on payments for select to authenticated using (app.coach_may('fees') and app.coaches_player(player_id));
drop policy if exists coach_fees_read on memberships;
create policy coach_fees_read on memberships for select to authenticated using (app.coach_may('fees') and app.coaches_player(player_id));

-- opponents: coaches with the right add, rename and hide names (every coach already reads them, 0061; skipped before 0061)
do $$ begin
  if to_regclass('public.opponents') is not null then
    drop policy if exists coach_write on opponents;
    create policy coach_write on opponents for all to authenticated using (app.coach_may('opponents')) with check (app.coach_may('opponents'));
  end if;
end $$;

-- poster photos and logos (only where Supabase Storage is installed)
do $$ begin
  if to_regclass('storage.objects') is not null then
    execute 'drop policy if exists "public-media posters by coaches" on storage.objects';
    execute $p$create policy "public-media posters by coaches" on storage.objects for all to authenticated
      using (bucket_id = 'public-media' and name like 'posters/%' and app.coach_may('posters'))
      with check (bucket_id = 'public-media' and name like 'posters/%' and app.coach_may('posters'))$p$;
  end if;
end $$;


-- ===== 20260101000071_social_publishing.sql =====
-- 0071 Social media publishing (content assistant, step 2). Release 0.66.0.
-- The posts queued when an article is approved (social_posts, migration 0064) are now sent by the app to the club's
-- Facebook Page, Instagram account, LinkedIn page and X account. TikTok stays queued ("waiting for the connection").
--  * New platforms LinkedIn and X. An X post has at most 280 characters (link included, as X counts them at most).
--    Approving a suggestion drafted before LinkedIn and X existed uses the Facebook text for LinkedIn and the headline
--    with the link for X, unless the approver wrote their own.
--  * Admins switch automatic posting on or off per platform (site setting "social_posting", not public). The keys
--    themselves are server settings on Vercel (Meta, LinkedIn, X), never stored in the database.
--  * The app claims due posts with public.claim_social_posts (service role only): one post is sent once, even when two
--    runs overlap (status 'posting', for update skip locked). A run interrupted while posting marks the post failed
--    instead of sending it again.
--  * Only the publisher (service role) marks a post posted, with its link. Admins and communications people may edit a
--    waiting or failed post, retry a failed one ("waiting" again), post it now or cancel it.
--  * Supabase pg_cron calls the app every 10 minutes (needs the Vault secret "cron_secret", the same value as Vercel's
--    CRON_SECRET). Posts due more than 3 days ago are not sent automatically: a person chooses "Post now".
-- Safe to run more than once. Needs the content assistant (migration 0064).
do $$ begin
  if to_regclass('public.social_posts') is null then
    raise exception 'The content assistant is not installed in this database (migration 0064): install it first';
  end if;
end $$;

alter table social_posts add column if not exists external_id text check (external_id is null or char_length(external_id) <= 200);
alter table social_posts drop constraint if exists social_posts_status_check;
alter table social_posts add constraint social_posts_status_check check (status in ('waiting', 'scheduled', 'posting', 'posted', 'failed', 'cancelled'));
alter table social_posts drop constraint if exists social_posts_platform_check;
alter table social_posts add constraint social_posts_platform_check check (platform in ('facebook', 'instagram', 'tiktok', 'linkedin', 'x'));
alter table social_posts drop constraint if exists social_posts_x_length;
alter table social_posts add constraint social_posts_x_length check (platform <> 'x' or char_length(caption) <= 280) not valid;
create index if not exists social_posts_due on social_posts (post_at) where status in ('waiting', 'scheduled');

-- Approving: the same as 0064, with LinkedIn and X (a suggestion drafted without them gets a text from the others).
create or replace function public.approve_suggestion(p_id uuid, p_post_at timestamptz, p_platforms text[], p_captions jsonb default null, p_site_url text default 'https://www.afrofoot.club') returns uuid
language plpgsql security definer set search_path = public as $$
declare s article_suggestions; v_slug text; v_base text; v_post uuid; v_p text; v_cap text; v_link text; n int := 1;
begin
  if not app.can_publish() then raise exception 'publishers only' using errcode = '42501'; end if;
  select * into s from article_suggestions where id = p_id for update;
  if s.id is null or s.status <> 'new' then raise exception 'not an open suggestion' using errcode = '22023'; end if;
  if p_post_at is not null and (p_post_at < now() - interval '1 hour' or p_post_at > now() + interval '60 days') then raise exception 'posting time: from now to 60 days ahead' using errcode = '22023'; end if;
  if p_platforms is null or not (p_platforms <@ array['facebook', 'instagram', 'tiktok', 'linkedin', 'x']) then raise exception 'unknown platform' using errcode = '22023'; end if;
  v_base := left(coalesce(nullif(app.slugify(s.title), ''), 'news'), 70);
  v_slug := v_base;
  while exists (select 1 from news_posts where slug = v_slug) loop n := n + 1; v_slug := v_base || '-' || n; end loop;
  v_link := rtrim(coalesce(nullif(p_site_url, ''), 'https://www.afrofoot.club'), '/') || '/news/' || v_slug;
  insert into news_posts (slug, title, excerpt, body_md, status, published_at, author_id, translations)
  values (v_slug, s.title, s.excerpt, s.body_md, 'published', now(), auth.uid(), s.translations)
  returning id into v_post;
  foreach v_p in array (select array_agg(distinct x) from unnest(p_platforms) x where x is not null) loop
    v_cap := coalesce(nullif(btrim(p_captions ->> v_p), ''), nullif(btrim(s.social ->> v_p), ''),
                      case v_p when 'linkedin' then nullif(btrim(s.social ->> 'facebook'), '')
                               when 'x' then left(s.title, 200) || ' {link} #afrofootclub' end);
    if v_cap is null then raise exception 'caption missing for %', v_p using errcode = '22023'; end if;
    -- the article's address replaces {link} (Instagram and TikTok captions say "link in bio" instead)
    v_cap := replace(v_cap, '{link}', v_link);
    if v_p = 'x' and char_length(v_cap) > 280 then raise exception 'x: at most 280 characters with the link' using errcode = '22023'; end if;
    insert into social_posts (news_post_id, suggestion_id, platform, caption, status, post_at)
    values (v_post, s.id, v_p, left(v_cap, 2200), 'waiting', coalesce(p_post_at, now()));
  end loop;
  update article_suggestions set status = 'approved', news_post_id = v_post, decided_by = auth.uid(), decided_at = now(), post_at = coalesce(p_post_at, post_at), updated_at = now() where id = s.id;
  return v_post;
end $$;
revoke all on function public.approve_suggestion(uuid, timestamptz, text[], jsonb, text) from public, anon;
grant execute on function public.approve_suggestion(uuid, timestamptz, text[], jsonb, text) to authenticated;

-- what people may change; the publisher (service role: no signed-in user) may change everything
create or replace function app.guard_social_post() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    if tg_op = 'INSERT' or new.updated_at is not distinct from old.updated_at then new.updated_at := now(); end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.status not in ('waiting', 'scheduled') or new.external_url is not null or new.external_id is not null or new.posted_at is not null or new.attempts <> 0 then
      raise exception 'A new social post starts as waiting' using errcode = '42501';
    end if;
    return new;
  end if;
  if old.status in ('posting', 'posted') then
    raise exception 'This post is being sent or has been sent' using errcode = '42501';
  end if;
  if (new.status not in ('waiting', 'scheduled', 'cancelled') and not (new.status = 'failed' and old.status = 'failed')) or (new.external_url, new.external_id, new.posted_at, new.attempts) is distinct from (old.external_url, old.external_id, old.posted_at, old.attempts) then
    raise exception 'Only the app marks a post as sent' using errcode = '42501';
  end if;
  if old.status = 'failed' and new.status in ('waiting', 'scheduled') then new.error := null; end if;   -- Retry
  new.updated_at := now();
  return new;
end $$;
revoke all on function app.guard_social_post() from public, anon, authenticated;
drop trigger if exists guard on social_posts;
create trigger guard before insert or update on social_posts for each row execute function app.guard_social_post();

-- The publisher takes the due posts of the platforms that are switched on. Posts left "posting" for 15 minutes (a run
-- that stopped half-way) become failed: whether they reached the platform is unknown, so a person decides.
create or replace function public.claim_social_posts(p_platforms text[], p_limit int default 5)
returns setof social_posts language plpgsql security definer set search_path = public as $$
begin
  update social_posts set status = 'failed', error = 'Interrupted while posting: check the page before you retry.'
   where status = 'posting' and updated_at < now() - interval '15 minutes';
  return query
  update social_posts s set status = 'posting', attempts = s.attempts + 1, error = null
   where s.id in (select id from social_posts
                   where status in ('waiting', 'scheduled') and platform = any(coalesce(p_platforms, '{}'))
                     and post_at <= now() and post_at > now() - interval '3 days'
                   order by post_at limit least(greatest(coalesce(p_limit, 5), 1), 20) for update skip locked)
  returning s.*;
end $$;
revoke all on function public.claim_social_posts(text[], int) from public, anon, authenticated;

-- "Post now": the same claim for one post, whatever its time, for a person who may publish (called by the app with
-- the service role after it has checked the person's rights).
create or replace function public.claim_social_post(p_id uuid)
returns setof social_posts language plpgsql security definer set search_path = public as $$
begin
  return query
  update social_posts s set status = 'posting', attempts = s.attempts + 1, error = null, post_at = least(s.post_at, now())
   where s.id = (select id from social_posts where id = p_id and status in ('waiting', 'scheduled', 'failed') for update skip locked)
  returning s.*;
end $$;
revoke all on function public.claim_social_post(uuid) from public, anon, authenticated;

-- ---------- every 10 minutes: Supabase asks the app to post what is due ----------
create or replace function app.vault_secret(p_name text) returns text language plpgsql stable security definer set search_path = public as $$
declare k text;
begin
  if to_regclass('vault.decrypted_secrets') is null then return null; end if;
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1' into k using p_name;
  return nullif(trim(k), '');
exception when others then return null;
end $$;
revoke all on function app.vault_secret(text) from public, anon, authenticated;

create or replace function app.ping_social_publisher() returns bigint language plpgsql security definer set search_path = public as $$
declare k text := app.vault_secret('cron_secret'); rid bigint;
begin
  if k is null or to_regprocedure('net.http_get(text,jsonb,jsonb,integer)') is null then return null; end if;
  if not exists (select 1 from social_posts where status in ('waiting', 'scheduled', 'posting') and post_at <= now() and post_at > now() - interval '3 days') then return null; end if;
  execute 'select net.http_get(url := $1, params := $2, headers := $3, timeout_milliseconds := 60000)' into rid
    using rtrim(coalesce(app.vault_secret('app_url'), 'https://app.afrofoot.club'), '/') || '/api/social/publish', '{}'::jsonb,
          jsonb_build_object('Authorization', 'Bearer ' || k);
  return rid;
end $$;
revoke all on function app.ping_social_publisher() from public, anon, authenticated;

-- For Admin → Website → Social media: is the 10-minute job set up (never the secret itself).
create or replace function public.social_job_status() returns table (secret_set boolean, http_ready boolean, scheduled boolean)
language plpgsql stable security definer set search_path = public as $$
declare j boolean := false;
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if to_regclass('cron.job') is not null then execute 'select exists (select 1 from cron.job where jobname = $1)' into j using 'afrofoot-social-publish'; end if;
  return query select app.vault_secret('cron_secret') is not null, to_regprocedure('net.http_get(text,jsonb,jsonb,integer)') is not null, j;
end $$;
revoke all on function public.social_job_status() from public, anon;
grant execute on function public.social_job_status() to authenticated;

do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    if exists (select 1 from pg_available_extensions where name = 'pg_net') then create extension if not exists pg_net; end if;
    perform cron.schedule('afrofoot-social-publish', '*/10 * * * *', 'select app.ping_social_publisher();');
  end if;
exception when others then raise notice 'Could not schedule the social media job (%). Enable pg_cron and pg_net under Database > Extensions and run this file again.', sqlerrm;
end $$;

-- automatic posting: off until an admin switches it on
insert into site_settings (key, value, is_public) values ('social_posting', '{"facebook": false, "instagram": false, "linkedin": false, "x": false}', false)
on conflict (key) do nothing;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.66.0','feature','Posting to Facebook, Instagram, LinkedIn and X',
  'Approved articles are posted to the club''s Facebook Page, Instagram, LinkedIn page and X account at their time, with the club''s picture. Admin → Website → Social media shows the connection, switches automatic posting on or off, and lists every post: posted (with a link), failed (with the reason and Retry), or waiting (Post now).','2026-11-22')
on conflict (version) do nothing;


-- ===== 20260101000072_coach_replies.sql =====
-- 0072 Coaches sign in and out of their teams' events too. Release 0.73.0.
-- A coach (or player-coach) answers I'm in / Maybe / Can't, with an optional note, for the trainings, games and team
-- events (club_events) of the teams they coach this season, like players do. Players' answers stay where they are
-- (session_attendance, match_availability); a coach who is not a player has no row there, so coaches' answers have their
-- own table.
--  * A coach writes only their own answer, only for an event of a team they coach (app.coaches_ts), only while the
--    event is scheduled and has not started. Admins may correct any answer at any time.
--  * Coaches of the team and admins read the answers. Every change is in the audit trail.
-- Uses only functions from migrations 0007-0008 (app.coaches_ts, app.is_admin, app.role), so it also installs on a
-- database without later updates; team events are answerable once club events (migration 0034) are installed.
-- Safe to run more than once.

create table if not exists coach_replies (
  id uuid primary key default gen_random_uuid(),
  event_kind text not null check (event_kind in ('practice', 'match', 'event')),
  event_id uuid not null,
  profile_id uuid not null references profiles(id) on delete cascade default auth.uid(),
  availability text not null check (availability in ('yes', 'no', 'maybe')),
  note text check (note is null or char_length(note) <= 300),
  responded_at timestamptz not null default now(),
  unique (event_kind, event_id, profile_id)
);
create index if not exists coach_replies_event on coach_replies (event_kind, event_id);
alter table coach_replies enable row level security;
revoke all on coach_replies from anon;

-- The team, start and status of an event (null when it does not exist, or club events are not installed).
create or replace function app.reply_event(p_kind text, p_id uuid, out team_season_id uuid, out starts_at timestamptz, out status text)
language plpgsql stable security definer set search_path = public as $$
begin
  if p_kind = 'practice' then
    select s.team_season_id, s.starts_at, s.status::text into team_season_id, starts_at, status from training_sessions s where s.id = p_id;
  elsif p_kind = 'match' then
    select m.team_season_id, m.kickoff_at, m.status::text into team_season_id, starts_at, status from matches m where m.id = p_id;
  elsif p_kind = 'event' and to_regclass('public.club_events') is not null then
    execute 'select e.team_season_id, e.starts_at, e.status::text from club_events e where e.id = $1' into team_season_id, starts_at, status using p_id;
  end if;
end $$;
revoke all on function app.reply_event(text, uuid) from public, anon;
grant execute on function app.reply_event(text, uuid) to authenticated;

-- true when the signed-in coach coaches the team of this event (role::text: works before the player-coach role, 0045)
create or replace function app.coaches_event(p_kind text, p_id uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(app.role()::text in ('coach', 'player_coach'), false)
     and coalesce((select app.coaches_ts(e.team_season_id) from app.reply_event(p_kind, p_id) e where e.team_season_id is not null), false)
$$;
grant execute on function app.coaches_event(text, uuid) to authenticated;

drop policy if exists admin_all on coach_replies;
create policy admin_all on coach_replies for all to authenticated using (app.is_admin()) with check (app.is_admin());
drop policy if exists coach_read on coach_replies;
create policy coach_read on coach_replies for select to authenticated using (app.coaches_event(event_kind, event_id));
drop policy if exists coach_own on coach_replies;
create policy coach_own on coach_replies for insert to authenticated with check (profile_id = auth.uid() and app.is_active() and app.coaches_event(event_kind, event_id));
drop policy if exists coach_own_update on coach_replies;
create policy coach_own_update on coach_replies for update to authenticated
  using (profile_id = auth.uid() and app.coaches_event(event_kind, event_id))
  with check (profile_id = auth.uid() and app.is_active() and app.coaches_event(event_kind, event_id));

-- The answer time is the database's; a coach's answer closes when the event starts or if it is cancelled.
create or replace function app.guard_coach_reply() returns trigger language plpgsql security definer set search_path = public as $$
declare e record;
begin
  if tg_op = 'UPDATE' and (new.event_kind, new.event_id, new.profile_id) is distinct from (old.event_kind, old.event_id, old.profile_id) then
    raise exception 'An answer cannot be moved to another event or person' using errcode = 'check_violation';
  end if;
  new.responded_at := now();
  if auth.uid() is null or app.is_admin() then return new; end if;
  select * into e from app.reply_event(new.event_kind, new.event_id);
  if e.team_season_id is null then raise exception 'No such event of a team' using errcode = 'check_violation'; end if;
  if e.status is distinct from 'scheduled' or e.starts_at <= now() then
    raise exception 'Replies are closed for this event' using errcode = 'check_violation';
  end if;
  return new;
end $$;
revoke all on function app.guard_coach_reply() from public, anon, authenticated;
drop trigger if exists guard on coach_replies;
create trigger guard before insert or update on coach_replies for each row execute function app.guard_coach_reply();
drop trigger if exists audit on coach_replies;
create trigger audit after insert or update or delete on coach_replies for each row execute function app.audit();

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.73.0','feature','Coaches sign in and out',
  'Coaches answer I''m in / Maybe / Can''t for their teams'' trainings, games and team events on the Coach home, like players do. The other coaches of the team and admins see who is coming.','2026-11-26')
on conflict (version) do nothing;


-- ===== 20260101000073_birth_date_self.sql =====
-- 0073 Players set their own birth date; it guards the contract. Release 0.77.0.
-- The birth date decides whether a contract needs a parent or guardian (migration 0068), so:
--  * A player (or player-coach) enters their own birth date once, when none is saved: from 1940 to 5 years ago
--    (Helsinki). After that only an admin can change it (to correct a mistake); every change is in the audit trail.
--  * A contract can only be signed by the player once a birth date is saved (no more "are you under 18?" answer).
-- Safe to run more than once. Works without the contracts (0030) and the minor contracts (0068) features: the contract
-- rule is added only where player contracts are installed.

-- the range the registration forms and the admin form accept: 1940-01-01 .. 5 years ago (Helsinki)
create or replace function app.birth_date_ok(d date) returns boolean language sql stable set search_path = public as $$
  select d is not null and d >= date '1940-01-01' and d <= ((now() at time zone 'Europe/Helsinki')::date - interval '5 years')::date
$$;

-- who may change a birth date: admins (and the service role) always; anyone else only from "not saved" to a valid date
create or replace function app.guard_birth_date() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or app.is_admin() or new.date_of_birth is not distinct from old.date_of_birth then return new; end if;
  if old.date_of_birth is not null then
    raise exception 'Your birth date is already saved: ask an admin to correct it' using errcode = '42501';
  end if;
  if not app.birth_date_ok(new.date_of_birth) then
    raise exception 'birth date: from 1940 to 5 years ago' using errcode = '23514';
  end if;
  return new;
end $$;
revoke all on function app.guard_birth_date() from public, anon, authenticated;
drop trigger if exists guard_birth_date on players;
create trigger guard_birth_date before update of date_of_birth on players for each row execute function app.guard_birth_date();

-- players may now change date_of_birth on their own row (RLS players_self_update); the guard above limits how.
-- Same list as 0042 (website_hidden) plus date_of_birth; a name missing from an older database is simply ignored.
drop trigger if exists restrict_cols on players;
create trigger restrict_cols before update on players for each row
  execute function app.restrict_columns('preferred_foot','height_cm','weight_kg','bio','photo_path','show_publicly','website_hidden','date_of_birth','updated_at');

-- the contract: the player signs only once their birth date is saved
create or replace function app.contract_needs_birth_date() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'player_signed' and old.status is distinct from 'player_signed'
     and (select date_of_birth from players where id = new.player_id) is null then
    raise exception 'birth date: save your birth date before you sign the contract' using errcode = '23514';
  end if;
  return new;
end $$;
revoke all on function app.contract_needs_birth_date() from public, anon, authenticated;
do $$ begin
  if to_regclass('public.player_contracts') is not null then
    drop trigger if exists needs_birth_date on player_contracts;
    create trigger needs_birth_date before update of status on player_contracts for each row execute function app.contract_needs_birth_date();
  end if;
end $$;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.77.0','feature','Players enter their birth date',
  'Players without a saved birth date are asked for it when they sign in; it decides whether their contract needs a parent or guardian, and a contract can only be signed once it is saved. Players enter it once; after that an admin corrects it if needed (Admin → Members → ⋯ → Birth date). New contracts run for one year from 1 December by default.','2026-11-27')
on conflict (version) do nothing;


-- ===== 20260101000074_publish_posters.sql =====
-- 0074 Publish posters to the website and social media. Release 0.79.0.
-- The Matchday poster and the Player announcement page (new signing, farewell, open tryout) get a Publish button:
--  * a news article on the website with the poster as its picture (news_posts.cover_path, public-media/posters/published/),
--    a title and a short text written by the publisher;
--  * posts on the platforms chosen (Facebook, Instagram, LinkedIn, X), now or at a set time, with the poster itself as the
--    image (social_posts.image_path) and a caption per platform; the 10-minute publisher of migration 0071 sends them;
--  * an open tryout also goes on the club calendar (club_events, public), where club events are installed (0034).
-- Only people who may publish (admins, and the communications people of 0064) can do it. Safe to run more than once.
-- Needs social media posting (migration 0071).
do $$ begin
  if to_regprocedure('public.claim_social_posts(text[],integer)') is null then
    raise exception 'Social media posting is not installed in this database (migration 0071): install it first';
  end if;
end $$;

-- the poster as the post's image (only a published poster file); people cannot swap it afterwards
alter table social_posts add column if not exists image_path text;
alter table social_posts drop constraint if exists social_posts_image_path;
alter table social_posts add constraint social_posts_image_path check (image_path is null or image_path ~ '^posters/published/[0-9a-f-]{36}\.jpg$');
create or replace function app.guard_social_image() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and new.image_path is distinct from old.image_path then
    raise exception 'The picture of a social post cannot be changed' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function app.guard_social_image() from public, anon, authenticated;
drop trigger if exists guard_image on social_posts;
create trigger guard_image before update on social_posts for each row execute function app.guard_social_image();

/*
 * Publish a poster: the article, the social posts and (open tryout) the calendar event, in one go.
 *  p_kind: matchday | welcome | farewell | tryout;  p_image: posters/published/<uuid>.jpg (uploaded by the app first)
 *  p_platforms: facebook / instagram / linkedin / x;  p_captions: {platform: text}, "{link}" becomes the article's address
 *  p_post_at: null = now, else from now to 60 days ahead;  p_event (tryout): {starts_at, ends_at, place}
 * Returns the article's id.
 */
create or replace function public.publish_poster(p_kind text, p_title text, p_text text, p_image text, p_platforms text[], p_captions jsonb,
  p_post_at timestamptz default null, p_event jsonb default null, p_site_url text default 'https://www.afrofoot.club') returns uuid
language plpgsql security definer set search_path = public as $$
declare v_title text := btrim(coalesce(p_title, '')); v_text text := btrim(coalesce(p_text, '')); v_base text; v_slug text; v_post uuid; v_link text;
        v_p text; v_cap text; n int := 1; v_start timestamptz; v_end timestamptz;
begin
  if not app.can_publish() then raise exception 'publishers only' using errcode = '42501'; end if;
  if coalesce(p_kind, '') not in ('matchday', 'welcome', 'farewell', 'tryout') then raise exception 'unknown poster' using errcode = '22023'; end if;
  if char_length(v_title) not between 3 and 160 then raise exception 'title: 3 to 160 characters' using errcode = '22023'; end if;
  if char_length(v_text) > 2000 then raise exception 'text: at most 2000 characters' using errcode = '22023'; end if;
  if coalesce(p_image, '') !~ '^posters/published/[0-9a-f-]{36}\.jpg$' then raise exception 'poster picture missing' using errcode = '22023'; end if;
  if p_platforms is not null and not (p_platforms <@ array['facebook', 'instagram', 'linkedin', 'x']) then raise exception 'unknown platform' using errcode = '22023'; end if;
  if p_post_at is not null and (p_post_at < now() - interval '1 hour' or p_post_at > now() + interval '60 days') then raise exception 'posting time: from now to 60 days ahead' using errcode = '22023'; end if;

  -- the article
  v_base := left(coalesce(nullif(app.slugify(v_title), ''), 'news'), 70);
  v_slug := v_base;
  while exists (select 1 from news_posts where slug = v_slug) loop n := n + 1; v_slug := v_base || '-' || n; end loop;
  insert into news_posts (slug, title, excerpt, body_md, cover_path, status, published_at, author_id)
  values (v_slug, v_title, nullif(left(regexp_replace(v_text, '\s+', ' ', 'g'), 300), ''), v_text, p_image, 'published', now(), auth.uid())
  returning id into v_post;
  v_link := rtrim(coalesce(nullif(p_site_url, ''), 'https://www.afrofoot.club'), '/') || '/news/' || v_slug;

  -- the social posts, with the poster as the picture
  foreach v_p in array coalesce((select array_agg(distinct x) from unnest(p_platforms) x where x is not null), '{}') loop
    v_cap := replace(coalesce(nullif(btrim(p_captions ->> v_p), ''), case when v_p = 'x' then left(v_title, 200) || ' {link}' else v_title || E'\n\n' || v_text || E'\n\n{link}' end), '{link}', v_link);
    if v_p = 'x' and char_length(v_cap) > 280 then raise exception 'x: at most 280 characters with the link' using errcode = '22023'; end if;
    insert into social_posts (news_post_id, platform, caption, status, post_at, image_path)
    values (v_post, v_p, left(v_cap, 2200), 'waiting', coalesce(p_post_at, now()), p_image);
  end loop;

  -- an open tryout on the club calendar (public), where club events are installed
  if p_kind = 'tryout' and p_event is not null and to_regclass('public.club_events') is not null then
    begin
      v_start := (p_event ->> 'starts_at')::timestamptz;
      v_end := coalesce(nullif(p_event ->> 'ends_at', '')::timestamptz, v_start + interval '90 minutes');
    exception when others then raise exception 'tryout: date and time' using errcode = '22023';
    end;
    if v_start is not null then
      execute 'insert into club_events (kind, title, starts_at, ends_at, public, description) values ($1, $2, $3, $4, true, $5)'
        using 'other', left(v_title, 120), v_start, v_end, left(concat_ws(E'\n', nullif(btrim(p_event ->> 'place'), ''), nullif(v_text, ''), v_link), 2000);
    end if;
  end if;
  return v_post;
end $$;
revoke all on function public.publish_poster(text, text, text, text, text[], jsonb, timestamptz, jsonb, text) from public, anon;
grant execute on function public.publish_poster(text, text, text, text, text[], jsonb, timestamptz, jsonb, text) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.79.0','feature','Publish posters',
  'The Matchday poster and the Player announcement page (new signing, farewell, open tryout) have a Publish button: a news article on the website with the poster as its picture, posts on the chosen social media now or at a set time with the poster as the image, and open tryouts on the club calendar.','2026-11-27')
on conflict (version) do nothing;


-- ===== 20260101000075_admin_mfa.sql =====
-- 0075 Two-step sign-in (MFA) for admins. Release 0.81.0.
-- Admins (club admins and super admins) confirm every sign-in with a 6-digit code from an authenticator app (Supabase
-- Auth TOTP); the app asks for it before the admin pages open. This makes the database agree: admin rights count only on
-- a session confirmed with the code (the token's "aal" is "aal2"). Without the code an admin's session works like a
-- member's own account (their profile, their two-step setup), nothing more.
-- Sessions without token claims (the service role, migrations, database tests) are not affected. Safe to run more than once.
-- Run it after the app with the two-step sign-in screens is live (release 0.81.0), or admins lose their rights until then.

create or replace function app.mfa_ok() returns boolean language sql stable set search_path = public as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'aal', 'aal2') = 'aal2'
$$;
grant execute on function app.mfa_ok() to authenticated;

create or replace function app.is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce(app.role() in ('super_admin','club_admin'), false) and app.mfa_ok() $$;
create or replace function app.is_super() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce(app.role() = 'super_admin', false) and app.mfa_ok() $$;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.81.0','security','Two-step sign-in for admins',
  'Admins confirm every sign-in with a 6-digit code from an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password …). The first time, they scan a QR code. A super admin can reset it for an admin who lost their phone.','2026-11-27')
on conflict (version) do nothing;


-- ===== 20260101000076_squad_planner.sql =====
-- 0076 Squad planner (Admin and Coach → Squad planner). Release 0.82.0.
-- Plan a team's squad for a coming season: a formation, a starter and up to two back-ups per position (current players or
-- try-out / join applicants), and each current player's outlook for that season (confirmed, likely, unsure, leaving)
-- with a short note. A signed contract covering the season counts as confirmed by itself (the app reads the contracts).
-- Admins plan every team; coaches the teams they coach (any season). Players never see the plans. Plans are saved in one
-- step through public.save_squad_plan (no direct writes); every change is in the audit trail. Safe to run more than once.

create table if not exists squad_plans (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references teams(id) on delete cascade,
  season_year smallint not null check (season_year between 2020 and 2100),
  formation text not null references formations(code),
  notes text check (char_length(notes) <= 2000),
  updated_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (team_id, season_year)
);
create table if not exists squad_plan_slots (
  plan_id uuid not null references squad_plans(id) on delete cascade,
  slot smallint not null check (slot between 1 and 11),
  depth smallint not null check (depth between 1 and 3),           -- 1 = starter, 2 and 3 = back-ups
  player_id uuid references players(id) on delete cascade,
  applicant_kind text check (applicant_kind in ('tryout', 'enrolment')),
  applicant_id uuid,
  primary key (plan_id, slot, depth),
  check ((player_id is not null) <> (applicant_kind is not null and applicant_id is not null)),
  check ((applicant_kind is null) = (applicant_id is null))
);
create table if not exists squad_plan_players (
  plan_id uuid not null references squad_plans(id) on delete cascade,
  player_id uuid not null references players(id) on delete cascade,
  status text not null check (status in ('confirmed', 'likely', 'unsure', 'leaving')),
  note text check (char_length(note) <= 300),
  primary key (plan_id, player_id)
);

-- who may plan this team: admins, and the coaches of the team (in any season)
create or replace function app.plans_team(p_team uuid) returns boolean language sql stable security definer set search_path = public as $$
  select app.is_admin() or (app.is_coach() and exists (
    select 1 from team_staff t join staff_members s on s.id = t.staff_id join team_seasons ts on ts.id = t.team_season_id
    where s.profile_id = auth.uid() and ts.team_id = p_team))
$$;
revoke all on function app.plans_team(uuid) from public, anon;
grant execute on function app.plans_team(uuid) to authenticated;
-- for the app (the assistant's analysis): may the signed-in person plan this team
create or replace function public.can_plan_team(p_team uuid) returns boolean language sql stable security definer set search_path = public as $$ select app.plans_team(p_team) $$;
revoke all on function public.can_plan_team(uuid) from public, anon;
grant execute on function public.can_plan_team(uuid) to authenticated;

alter table squad_plans enable row level security;
alter table squad_plan_slots enable row level security;
alter table squad_plan_players enable row level security;
revoke all on squad_plans, squad_plan_slots, squad_plan_players from anon;
drop policy if exists planners_read on squad_plans;
create policy planners_read on squad_plans for select to authenticated using (app.plans_team(team_id));
drop policy if exists planners_read on squad_plan_slots;
create policy planners_read on squad_plan_slots for select to authenticated using (exists (select 1 from squad_plans p where p.id = plan_id and app.plans_team(p.team_id)));
drop policy if exists planners_read on squad_plan_players;
create policy planners_read on squad_plan_players for select to authenticated using (exists (select 1 from squad_plans p where p.id = plan_id and app.plans_team(p.team_id)));
-- removing a whole plan: admins and the team's coaches
drop policy if exists planners_delete on squad_plans;
create policy planners_delete on squad_plans for delete to authenticated using (app.plans_team(team_id));

drop trigger if exists audit on squad_plans;
create trigger audit after insert or update or delete on squad_plans for each row execute function app.audit();
drop trigger if exists audit on squad_plan_players;
create trigger audit after insert or update or delete on squad_plan_players for each row execute function app.audit();

/*
 * Save a whole plan in one step (insert or replace): the formation, the notes, the board and the players' outlook.
 *  p_slots:    [{slot, depth, player_id} | {slot, depth, applicant_kind, applicant_id}]
 *  p_statuses: [{player_id, status, note}]
 * Slots must exist in the formation; players must exist; applicants must be open try-out or join requests.
 */
create or replace function public.save_squad_plan(p_team uuid, p_year int, p_formation text, p_slots jsonb, p_statuses jsonb, p_notes text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_plan uuid; v_size int; s jsonb;
begin
  if not app.plans_team(p_team) then raise exception 'only admins and the team''s coaches plan its squad' using errcode = '42501'; end if;
  if p_year not between 2020 and 2100 then raise exception 'season year' using errcode = '22023'; end if;
  select jsonb_array_length(slots) into v_size from formations where code = p_formation;
  if v_size is null then raise exception 'unknown formation' using errcode = '22023'; end if;
  if jsonb_typeof(coalesce(p_slots, '[]')) <> 'array' or jsonb_typeof(coalesce(p_statuses, '[]')) <> 'array' then raise exception 'plan format' using errcode = '22023'; end if;
  if jsonb_array_length(coalesce(p_slots, '[]')) > 33 or jsonb_array_length(coalesce(p_statuses, '[]')) > 200 then raise exception 'plan too large' using errcode = '22023'; end if;

  insert into squad_plans (team_id, season_year, formation, notes, updated_by)
  values (p_team, p_year, p_formation, nullif(btrim(coalesce(p_notes, '')), ''), auth.uid())
  on conflict (team_id, season_year) do update set formation = excluded.formation, notes = excluded.notes, updated_by = auth.uid(), updated_at = now()
  returning id into v_plan;

  delete from squad_plan_slots where plan_id = v_plan;
  for s in select * from jsonb_array_elements(coalesce(p_slots, '[]')) loop
    if (s ->> 'slot')::int not between 1 and v_size then raise exception 'slot not in the formation' using errcode = '22023'; end if;
    if s ? 'applicant_id' then
      if coalesce(s ->> 'applicant_kind', '') = 'tryout' and not exists (select 1 from tryout_requests where id = (s ->> 'applicant_id')::uuid) then raise exception 'unknown applicant' using errcode = '22023'; end if;
      if coalesce(s ->> 'applicant_kind', '') = 'enrolment' and (to_regclass('public.player_enrolments') is null
         or not exists (select 1 from player_enrolments where id = (s ->> 'applicant_id')::uuid)) then raise exception 'unknown applicant' using errcode = '22023'; end if;
      insert into squad_plan_slots (plan_id, slot, depth, applicant_kind, applicant_id) values (v_plan, (s ->> 'slot')::int, (s ->> 'depth')::int, s ->> 'applicant_kind', (s ->> 'applicant_id')::uuid);
    else
      insert into squad_plan_slots (plan_id, slot, depth, player_id) values (v_plan, (s ->> 'slot')::int, (s ->> 'depth')::int, (s ->> 'player_id')::uuid);
    end if;
  end loop;

  delete from squad_plan_players where plan_id = v_plan;
  insert into squad_plan_players (plan_id, player_id, status, note)
  select v_plan, (x ->> 'player_id')::uuid, x ->> 'status', nullif(left(btrim(coalesce(x ->> 'note', '')), 300), '')
  from jsonb_array_elements(coalesce(p_statuses, '[]')) x
  on conflict (plan_id, player_id) do update set status = excluded.status, note = excluded.note;
  return v_plan;
end $$;
revoke all on function public.save_squad_plan(uuid, int, text, jsonb, jsonb, text) from public, anon;
grant execute on function public.save_squad_plan(uuid, int, text, jsonb, jsonb, text) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.82.0','feature','Squad planner',
  'Plan next season''s squad: a formation with a starter and two back-ups per position, every player''s outlook (confirmed, likely, unsure, leaving; a signed contract counts as confirmed), try-out and join applicants as targets, the gaps per position, suggested players with the reasons, warnings and an analysis by the assistant. For admins and the team''s coaches.','2026-11-27')
on conflict (version) do nothing;


-- ===== 20260101000077_event_guests.sql =====
-- 0077 Guests at trainings and games (Admin and Coach → Events). Release 0.83.0.
-- Admins (and the team's coaches) add people who are not club players yet to a training or a game: a try-out or join
-- applicant, or a walk-in typed by name. They count as signed in and can be marked present like players.
-- (Club players who were not invited are added as ordinary replies, and admins already answer for players who cannot
-- sign in themselves: guard_event_reply, migration 0029.) Players never see the guests. Safe to run more than once.

create table if not exists event_guests (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references training_sessions(id) on delete cascade,
  match_id uuid references matches(id) on delete cascade,
  tryout_id uuid references tryout_requests(id) on delete cascade,
  enrolment_id uuid,                                               -- player_enrolments (0015), when installed
  name text not null check (char_length(btrim(name)) between 2 and 120),
  availability response_status not null default 'yes',
  attendance attendance_status,
  note text check (char_length(note) <= 300),
  added_by uuid references profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  check ((session_id is null) <> (match_id is null)),
  check (tryout_id is null or enrolment_id is null)
);
create unique index if not exists event_guests_one_tryout on event_guests (coalesce(session_id, match_id), tryout_id) where tryout_id is not null;
create unique index if not exists event_guests_one_enrolment on event_guests (coalesce(session_id, match_id), enrolment_id) where enrolment_id is not null;
create index if not exists event_guests_session on event_guests (session_id) where session_id is not null;
create index if not exists event_guests_match on event_guests (match_id) where match_id is not null;

-- the team of the guest's training or game
create or replace function app.guest_team(p_session uuid, p_match uuid) returns uuid language sql stable security definer set search_path = public as $$
  select coalesce((select team_season_id from training_sessions where id = p_session), (select team_season_id from matches where id = p_match))
$$;
revoke all on function app.guest_team(uuid, uuid) from public, anon;
grant execute on function app.guest_team(uuid, uuid) to authenticated;

alter table event_guests enable row level security;
revoke all on event_guests from anon;
drop policy if exists guests_staff on event_guests;
create policy guests_staff on event_guests for all to authenticated
  using (app.is_admin() or app.coaches_ts(app.guest_team(session_id, match_id)))
  with check (app.is_admin() or app.coaches_ts(app.guest_team(session_id, match_id)));
drop trigger if exists audit on event_guests;
create trigger audit after insert or update or delete on event_guests for each row execute function app.audit('redact');

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.83.0','feature','Sign players in and add attendees',
  'On Events, admins and the team''s coaches sign players in or out for them (for example a player who cannot use the app) and add attendees by hand: club players who were not invited, try-out or join applicants, or a walk-in by name.','2026-11-28')
on conflict (version) do nothing;


-- ===== 20260101000078_merge_by_name.sql =====
-- 0078 Merge two accounts of one person that share no email or phone (Admin → People → Merge accounts). Release 0.84.0.
-- A player can end up with two accounts that have nothing in common but the name, e.g. one added by hand before the
-- player signed up with another email. 0067's merge only joined accounts sharing an email or phone. Now an administrator
-- can also merge two accounts with the same first and last name (spaces and letter case ignored) after confirming it is
-- the same person: merge_accounts(keep, remove, p_same_name => true). The merge log records "name: …" as what they shared.
-- Also: a sent or signed contract of the removed player now moves to the kept player (it used to stop the merge, since a
-- sent contract cannot be changed); its text, dates and signatures stay as they are. Safe to run more than once.

-- a name in comparable form: trimmed, single spaces, lower case
create or replace function app.person_name(p_first text, p_last text) returns text language sql immutable as $$
  select lower(regexp_replace(btrim(coalesce(p_first, '') || ' ' || coalesce(p_last, '')), '\s+', ' ', 'g'))
$$;

-- the two-argument form is replaced by the one below (the third argument defaults to false: same behaviour)
drop function if exists public.merge_accounts(uuid, uuid);

create or replace function public.merge_accounts(p_keep uuid, p_remove uuid, p_same_name boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  k profiles; r profiles; kp uuid; rp uuid; ks uuid; rs uuid; shared text; moved jsonb := '{}'; c text; fk record;
begin
  if not app.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_keep is null or p_remove is null or p_keep = p_remove then raise exception 'choose two different accounts' using errcode = '22023'; end if;
  if p_remove = auth.uid() then raise exception 'you cannot merge away your own account' using errcode = '42501'; end if;
  select * into k from profiles where id = p_keep for update;
  select * into r from profiles where id = p_remove for update;
  if k.id is null or r.id is null then raise exception 'account not found' using errcode = 'P0002'; end if;
  if (k.role in ('super_admin', 'club_admin') or r.role in ('super_admin', 'club_admin')) and not app.is_super() then
    raise exception 'only a super administrator merges an administrator''s account' using errcode = '42501';
  end if;
  select min(x) into shared from app.account_contacts(p_keep) x where x in (select app.account_contacts(p_remove));
  -- 0078: no shared email or phone: only when the admin confirms it is the same person and both accounts carry the same name
  if shared is null and not coalesce(p_same_name, false) then raise exception 'the accounts share no email or phone number' using errcode = '22023'; end if;
  if shared is null then
    if app.person_name(k.first_name, k.last_name) = '' or app.person_name(k.first_name, k.last_name) is distinct from app.person_name(r.first_name, r.last_name) then
      raise exception 'the accounts share no email or phone number and their names differ' using errcode = '22023';
    end if;
    shared := 'name: ' || trim(k.first_name || ' ' || k.last_name);
  end if;
  -- a sent or signed contract keeps its text and dates; only its player moves (app.guard_contract reads this, for this transaction)
  perform set_config('app.merging', 'on', true);

  select id into kp from players where profile_id = p_keep;
  select id into rp from players where profile_id = p_remove;
  select id into ks from staff_members where profile_id = p_keep;
  select id into rs from staff_members where profile_id = p_remove;

  -- ===== the player record =====
  if rp is not null and kp is null then
    update players set profile_id = p_keep, updated_at = now() where id = rp;
    moved := moved || jsonb_build_object('player', 1);
  elsif rp is not null then
    -- one row per team / game / training / season: the kept player's stays
    moved := moved || jsonb_build_object('team_players', app.repoint('team_players', 'player_id', rp, kp, 'team_season_id'));
    moved := moved || jsonb_build_object('match_availability', app.repoint('match_availability', 'player_id', rp, kp, 'match_id'));
    moved := moved || jsonb_build_object('session_attendance', app.repoint('session_attendance', 'player_id', rp, kp, 'session_id'));
    moved := moved || jsonb_build_object('match_squad', app.repoint('match_squad', 'player_id', rp, kp, 'match_id'));
    moved := moved || jsonb_build_object('match_player_stats', app.repoint('match_player_stats', 'player_id', rp, kp, 'match_id'));
    perform app.repoint('mvp_votes', 'voter_player_id', rp, kp, 'match_id');
    perform app.repoint('mvp_votes', 'candidate_player_id', rp, kp);
    moved := moved || jsonb_build_object('jersey_requests', app.repoint('jersey_requests', 'player_id', rp, kp, 'team_season_id', 'x.status = ''pending'' and y.status = ''pending'''));
    -- a season membership both have: the invoices of the other one move to the kept membership
    if app.has_column('payments', 'membership_id') then
      update payments pay set membership_id = y.id from memberships x join memberships y on y.player_id = kp and y.season_id = x.season_id
        where x.player_id = rp and pay.membership_id = x.id;
    end if;
    moved := moved || jsonb_build_object('memberships', app.repoint('memberships', 'player_id', rp, kp, 'season_id'));
    moved := moved || jsonb_build_object('payments', app.repoint('payments', 'player_id', rp, kp));
    moved := moved || jsonb_build_object('player_contracts', app.repoint('player_contracts', 'player_id', rp, kp));
    moved := moved || jsonb_build_object('event_tasks', app.repoint('event_tasks', 'player_id', rp, kp));
    foreach c in array array['player_enrolments.player_id', 'player_ratings.player_id', 'evaluations.player_id', 'development_goals.player_id',
      'match_events.player_id', 'match_events.assist_player_id', 'match_events.player_out_id', 'match_rotation_plan.player_on_id', 'match_rotation_plan.player_off_id'] loop
      perform app.repoint(split_part(c, '.', 1), split_part(c, '.', 2), rp, kp);
    end loop;
    -- the Palloliitto link: at most one per player
    if app.has_column('federation_players', 'player_id') then
      if app.has_rows('federation_players', 'player_id', array[kp]) then execute 'update federation_players set player_id = null where player_id = $1' using rp;
      else perform app.repoint('federation_players', 'player_id', rp, kp); end if;
    end if;
    -- contact details: fill the kept player's empty fields, then drop the other row
    if exists (select 1 from player_private where player_id = kp) then
      update player_private k2 set phone = coalesce(k2.phone, r2.phone), email = coalesce(k2.email, r2.email), address = coalesce(k2.address, r2.address),
        city = coalesce(k2.city, r2.city), emergency_name = coalesce(k2.emergency_name, r2.emergency_name), emergency_phone = coalesce(k2.emergency_phone, r2.emergency_phone),
        emergency_relation = coalesce(k2.emergency_relation, r2.emergency_relation), updated_at = now()
        from player_private r2 where k2.player_id = kp and r2.player_id = rp;
      delete from player_private where player_id = rp;
    else update player_private set player_id = kp where player_id = rp; end if;
    if app.has_column('player_medical', 'player_id') then
      if app.has_rows('player_medical', 'player_id', array[kp]) then execute 'delete from player_medical where player_id = $1' using rp;
      else execute 'update player_medical set player_id = $2 where player_id = $1' using rp, kp; end if;
    end if;
    -- the kept player's empty details, from the other record (only columns this database has)
    foreach c in array array['date_of_birth', 'nationality', 'position', 'secondary_position', 'preferred_foot', 'height_cm', 'weight_kg', 'bio', 'photo_path', 'profile_completed_at', 'joined_on'] loop
      if app.has_column('players', c) then
        execute format('update players k2 set %I = coalesce(k2.%I, r2.%I) from players r2 where k2.id = $1 and r2.id = $2', c, c, c) using kp, rp;
      end if;
    end loop;
    delete from players where id = rp;
    moved := moved || jsonb_build_object('player', 1);
  end if;

  -- ===== the coach record =====
  if rs is not null and ks is null then update staff_members set profile_id = p_keep, updated_at = now() where id = rs;
  elsif rs is not null then
    perform app.repoint('team_staff', 'staff_id', rs, ks, 'team_season_id');
    delete from staff_members where id = rs;
  end if;

  -- ===== the account's own rows =====
  perform app.repoint('conduct_consents', 'profile_id', p_remove, p_keep, 'version_id');
  if app.has_rows('content_editors', 'profile_id', array[p_keep]) then execute 'delete from content_editors where profile_id = $1' using p_remove;
  else perform app.repoint('content_editors', 'profile_id', p_remove, p_keep); end if;
  perform app.repoint('notifications', 'user_id', p_remove, p_keep);
  perform app.repoint('signin_events', 'profile_id', p_remove, p_keep);
  perform app.repoint('email_outbox', 'profile_id', p_remove, p_keep);
  -- every "done by" mark: each column of this database that points to an account and is emptied when the account goes
  for fk in select cl.relname::text as tbl, a.attname::text as col from pg_constraint co join pg_class cl on cl.oid = co.conrelid join pg_namespace ns on ns.oid = cl.relnamespace
      join pg_attribute a on a.attrelid = co.conrelid and a.attnum = any(co.conkey)
      where co.contype = 'f' and co.confrelid = 'public.profiles'::regclass and co.confdeltype = 'n' and ns.nspname = 'public'
        and (cl.relname::text, a.attname::text) not in (('players', 'profile_id'), ('staff_members', 'profile_id')) loop
    perform app.repoint(fk.tbl, fk.col, p_remove, p_keep);
  end loop;

  -- the kept account's empty fields; an active account stays active when the kept one was still waiting
  update profiles set phone = coalesce(phone, r.phone), avatar_path = coalesce(avatar_path, r.avatar_path),
    status = case when status = 'pending' and r.status = 'active' then 'active' else status end, updated_at = now()
    where id = p_keep;

  insert into account_merges (kept_profile_id, removed_profile_id, removed_name, removed_email, removed_phone, shared, moved)
    values (p_keep, p_remove, trim(r.first_name || ' ' || r.last_name), r.email::text, r.phone, shared, moved);
  delete from auth.users where id = p_remove;   -- the removed login (its profile goes with it)
  perform set_config('app.merging', 'off', true);
  return moved || jsonb_build_object('shared', shared);
end $$;
revoke all on function public.merge_accounts(uuid, uuid, boolean) from public, anon;
grant execute on function public.merge_accounts(uuid, uuid, boolean) to authenticated;

create or replace function app.guard_contract() returns trigger language plpgsql security definer set search_path = public as $$
declare v_player_profile uuid;
begin
  if tg_op = 'DELETE' then
    if old.status <> 'draft' then raise exception 'Only drafts can be deleted' using errcode = 'check_violation'; end if;
    return old;
  end if;
  if tg_op = 'INSERT' and new.status <> 'draft' then raise exception 'A contract starts as a draft' using errcode = 'check_violation'; end if;
  if tg_op = 'UPDATE' then
    -- 0078: merging two accounts of one person (public.merge_accounts, admins only) moves the contract to the kept player
    if old.status <> 'draft' and (new.body, new.player_id, new.starts_on, new.ends_on, new.years, new.title, new.body_sha256, new.sent_at)
        is distinct from (old.body, case when coalesce(current_setting('app.merging', true), '') = 'on' and app.is_admin() then new.player_id else old.player_id end,
                          old.starts_on, old.ends_on, old.years, old.title, old.body_sha256, old.sent_at) then
      raise exception 'A sent contract cannot be changed' using errcode = 'check_violation';
    end if;
    if new.status is distinct from old.status then
      if not ((old.status = 'draft' and new.status in ('sent', 'cancelled'))
           or (old.status = 'sent' and new.status in ('player_signed', 'declined', 'cancelled'))
           or (old.status = 'player_signed' and new.status in ('active', 'cancelled'))
           or (old.status = 'active' and new.status = 'terminated')) then
        raise exception 'Contract cannot go from % to %', old.status, new.status using errcode = 'check_violation';
      end if;
      select profile_id into v_player_profile from players where id = new.player_id;
      if new.status = 'sent' then
        if position('[[' in new.body) > 0 then raise exception 'Fill in every [[…]] blank before sending' using errcode = 'check_violation'; end if;
        new.sent_at := now();
        new.body_sha256 := encode(sha256(convert_to(new.body, 'UTF8')), 'hex');
      elsif new.status in ('player_signed', 'declined') then
        if auth.uid() is distinct from v_player_profile then raise exception 'Only the player can sign or decline' using errcode = '42501'; end if;
        if new.status = 'player_signed' then new.player_signed_at := now(); else new.declined_at := now(); end if;
      elsif new.status = 'active' then
        if not app.is_admin() or auth.uid() is not distinct from v_player_profile then
          raise exception 'A club admin countersigns' using errcode = '42501';
        end if;
        new.club_signed_at := now();
        new.club_signed_by := auth.uid();
        new.club_signed_name := coalesce(nullif(trim((select first_name || ' ' || last_name from profiles where id = auth.uid())), ''), 'Club representative');
      elsif new.status = 'cancelled' then
        new.cancelled_at := now();
      end if;
    end if;
    -- signature fields only change together with the matching status change above
    if new.status = old.status and (new.player_signed_at, new.player_signed_name, new.club_signed_at, new.club_signed_by, new.club_signed_name)
        is distinct from (old.player_signed_at, old.player_signed_name, old.club_signed_at, old.club_signed_by, old.club_signed_name) then
      raise exception 'Signatures cannot be edited' using errcode = 'check_violation';
    end if;
  end if;
  -- one live contract at a time for the same dates
  if new.status in ('sent', 'player_signed', 'active') and exists (
      select 1 from player_contracts c where c.player_id = new.player_id and c.id <> new.id
        and c.status in ('sent', 'player_signed', 'active') and daterange(c.starts_on, c.ends_on, '[]') && daterange(new.starts_on, new.ends_on, '[]')) then
    raise exception 'This player already has a contract for these dates' using errcode = 'unique_violation';
  end if;
  return new;
end $$;


insert into app_releases (version, kind, title, notes, released_at) values
 ('0.84.0','feature','Merge accounts with the same name; contract warnings',
  'Admin → People → Merge accounts also merges two accounts of one person that share no email or phone but have the same name, after you confirm it is the same person. Contracts move with the merge, also sent and signed ones. Admin → Contracts warns when a sent contract''s player has never signed in with that account, and points to another account with the same name.','2026-11-28')
on conflict (version) do nothing;


-- ===== 20260101000079_shirt_paperwork.sql =====
-- 0079 Shirt numbers need the paperwork first (My profile → Shirt number). Release 0.85.0.
-- A player asks for a shirt number only once they have signed their contract (signed by them: waiting for the club's
-- countersignature or active, and not ended) and agreed to the current code of conduct. Coaches and admins can still
-- give a number directly. Where contracts (0030) or the code of conduct (0028) are not installed, that check is skipped.
-- Safe to run more than once.

-- what the player still has to do before asking for a number: 'contract', 'conduct' (empty when nothing)
create or replace function app.shirt_paperwork_missing(p_player uuid) returns text[] language plpgsql stable security definer set search_path = public as $$
declare v_profile uuid; out text[] := '{}'; v boolean;
begin
  select profile_id into v_profile from players where id = p_player;
  if to_regclass('public.player_contracts') is not null then
    execute $q$select exists (select 1 from player_contracts where player_id = $1 and status in ('player_signed', 'active') and ends_on >= current_date)$q$ into v using p_player;
    if not v then out := array_append(out, 'contract'); end if;
  end if;
  if to_regclass('public.conduct_versions') is not null and to_regclass('public.conduct_consents') is not null then
    execute $q$select not exists (select 1 from conduct_versions where is_current)
                   or exists (select 1 from conduct_consents c join conduct_versions v on v.id = c.version_id where v.is_current and c.profile_id = $1)$q$ into v using v_profile;
    if not v then out := array_append(out, 'conduct'); end if;
  end if;
  return out;
end $$;
revoke all on function app.shirt_paperwork_missing(uuid) from public, anon;

-- for the player's own page: what is missing for me
create or replace function public.my_shirt_paperwork() returns text[] language sql stable security definer set search_path = public as $$
  select case when app.my_player_id() is null then '{}'::text[] else app.shirt_paperwork_missing(app.my_player_id()) end
$$;
revoke all on function public.my_shirt_paperwork() from public, anon;
grant execute on function public.my_shirt_paperwork() to authenticated;

create or replace function public.request_shirt_number(p_ts uuid, p_number int, p_note text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_player uuid := app.my_player_id(); v_id uuid; v_missing text[];
begin
  if v_player is null or not app.is_active() then raise exception 'members only' using errcode = '42501'; end if;
  if not exists (select 1 from team_players where team_season_id = p_ts and player_id = v_player and left_on is null) then raise exception 'not your team' using errcode = '42501'; end if;
  -- 0079: the contract and the code of conduct come first
  v_missing := app.shirt_paperwork_missing(v_player);
  if 'contract' = any (v_missing) then raise exception 'paperwork: sign your contract before asking for a shirt number' using errcode = '42501'; end if;
  if 'conduct' = any (v_missing) then raise exception 'paperwork: agree to the code of conduct before asking for a shirt number' using errcode = '42501'; end if;
  if p_number is null or not (p_number = any (app.shirt_set())) then raise exception 'not one of the club''s numbers' using errcode = '22023'; end if;
  if exists (select 1 from team_players where team_season_id = p_ts and jersey_number = p_number and left_on is null) then raise exception 'number taken' using errcode = '23505'; end if;
  update jersey_requests set status = 'withdrawn', decided_at = now() where team_season_id = p_ts and player_id = v_player and status = 'pending';
  insert into jersey_requests (team_season_id, player_id, number, note) values (p_ts, v_player, p_number, nullif(trim(p_note), '')) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.request_shirt_number(uuid, int, text) from public, anon;
grant execute on function public.request_shirt_number(uuid, int, text) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.85.0','feature','Shirt numbers after the paperwork',
  'Players ask for a shirt number only after signing their contract and agreeing to the code of conduct. The Shirt number card says what is missing, with links; coaches and admins can still give a number directly.','2026-11-29')
on conflict (version) do nothing;


-- ===== 20260101000080_site_previews.sql =====
-- 0080 Website previews for admins (Admin → Website → Preview pages). Release 0.86.0.
-- Pages that are not public yet (first: the junior section) are shown on the website only in preview mode. An admin
-- asks the app for a preview pass (public.create_site_preview); the website checks it once (public.site_preview_ok)
-- and switches on Next.js draft mode for that browser. A pass is random, stored only as its SHA-256 fingerprint, works
-- for 8 hours and may be checked by anyone holding it (the website has no sign-in). Safe to run more than once.

create table if not exists site_previews (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  created_by uuid references profiles(id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '8 hours'
);
alter table site_previews enable row level security;
revoke all on site_previews from anon, authenticated;
-- no policies: only the two functions below read or write it
drop trigger if exists audit on site_previews;
create trigger audit after insert or update or delete on site_previews for each row execute function app.audit();

-- a new pass for the signed-in admin (two-step sign-in required, as everywhere in admin); old passes are cleared
create or replace function public.create_site_preview() returns text language plpgsql volatile security definer set search_path = public as $$
declare v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not app.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  delete from site_previews where expires_at < now();
  insert into site_previews (token_hash) values (encode(sha256(convert_to(v_token, 'UTF8')), 'hex'));
  return v_token;
end $$;
revoke all on function public.create_site_preview() from public, anon;
grant execute on function public.create_site_preview() to authenticated;

-- for the website: is this pass valid now
create or replace function public.site_preview_ok(p_token text) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(p_token ~ '^[0-9a-f]{64}$', false) and exists (
    select 1 from site_previews where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') and expires_at > now())
$$;
revoke all on function public.site_preview_ok(text) from public;
grant execute on function public.site_preview_ok(text) to anon, authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.86.0','feature','Junior pages (preview for admins)',
  'The new junior section of the website (Afro Foot Club Juniors, Myllypuro, girls and boys aged 6–9) is ready to review. It is not public yet: admins open it from Admin → Website → Preview pages.','2026-11-29')
on conflict (version) do nothing;


-- ===== 20260101000081_social_manual.sql =====
-- 0081 Post to TikTok by hand (Admin → Website → Social media). Release 0.87.0.
-- TikTok has no automatic connection yet (it needs TikTok's review of the club's developer app). Until then an admin
-- posts by hand with the helper on each TikTok post (the picture to download, the caption to copy) and marks it as posted,
-- optionally with the link to the TikTok post. Only waiting, scheduled or failed posts; admins only (two-step sign-in).
-- Any platform may be marked this way (e.g. a post made by hand on Facebook). Safe to run more than once.

create or replace function app.guard_social_post() returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- 0081: an admin marks a post as posted by hand (public.mark_social_posted, for this transaction only)
  if auth.uid() is null or (coalesce(current_setting('app.social_manual', true), '') = 'on' and app.is_admin()) then
    if tg_op = 'INSERT' or new.updated_at is not distinct from old.updated_at then new.updated_at := now(); end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.status not in ('waiting', 'scheduled') or new.external_url is not null or new.external_id is not null or new.posted_at is not null or new.attempts <> 0 then
      raise exception 'A new social post starts as waiting' using errcode = '42501';
    end if;
    return new;
  end if;
  if old.status in ('posting', 'posted') then
    raise exception 'This post is being sent or has been sent' using errcode = '42501';
  end if;
  if (new.status not in ('waiting', 'scheduled', 'cancelled') and not (new.status = 'failed' and old.status = 'failed')) or (new.external_url, new.external_id, new.posted_at, new.attempts) is distinct from (old.external_url, old.external_id, old.posted_at, old.attempts) then
    raise exception 'Only the app marks a post as sent' using errcode = '42501';
  end if;
  if old.status = 'failed' and new.status in ('waiting', 'scheduled') then new.error := null; end if;   -- Retry
  new.updated_at := now();
  return new;
end $$;

create or replace function public.mark_social_posted(p_id uuid, p_url text default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_url text := nullif(btrim(coalesce(p_url, '')), '');
begin
  if not app.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  if v_url is not null and (v_url !~ '^https://[^\s]+$' or char_length(v_url) > 500) then raise exception 'link: an https address' using errcode = '22023'; end if;
  perform set_config('app.social_manual', 'on', true);
  update social_posts set status = 'posted', posted_at = now(), external_url = v_url, error = null
   where id = p_id and status in ('waiting', 'scheduled', 'failed');
  if not found then perform set_config('app.social_manual', 'off', true); raise exception 'not an open post' using errcode = 'P0002'; end if;
  perform set_config('app.social_manual', 'off', true);
end $$;
revoke all on function public.mark_social_posted(uuid, text) from public, anon;
grant execute on function public.mark_social_posted(uuid, text) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.87.0','feature','Post to TikTok by hand',
  'Admin → Website → Social media: each TikTok post has a helper with the tall picture to download, the caption to copy and a link to TikTok; mark it as posted afterwards, with the link to the post. Automatic TikTok posting follows once TikTok approves the club''s app.','2026-11-29')
on conflict (version) do nothing;


-- ===== 20260101000082_applicant_messages.sql =====
-- 0082 Replying to try-out applicants from the app (Admin → Requests → Tryouts). Release 0.88.0.
--  * Admins email an applicant from the app: a ready text in the applicant's language (invitation, waiting list, not
--    this time, welcome) or their own, edited before sending. It goes out from the club's address through the email
--    outbox (0048: Resend, sent every 2 minutes); without 0048 the email cannot be sent and the app says so.
--  * Every email and every WhatsApp chat started from the app is kept in the applicant's history: what, when, by whom,
--    and for emails whether it was sent. Admins only; written only by the functions below; audited.
--  * The website's try-out form asks applicants to confirm they live in Finland (the club cannot help with visas):
--    tryout_requests.lives_in_finland. New requests must not say "no"; older ones stay as they are.
-- Safe to run more than once.

alter table tryout_requests add column if not exists lives_in_finland boolean;
alter table tryout_requests drop constraint if exists tryout_lives_in_finland;
alter table tryout_requests add constraint tryout_lives_in_finland check (lives_in_finland is not false) not valid;

create table if not exists applicant_messages (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references tryout_requests(id) on delete cascade,
  channel text not null check (channel in ('email', 'whatsapp')),
  template text not null default 'custom' check (template in ('invite', 'waitlist', 'decline', 'welcome', 'custom')),
  to_address text not null check (char_length(to_address) between 3 and 200),
  subject text check (char_length(subject) <= 200),
  body text not null check (char_length(body) between 1 and 4000),
  outbox_id uuid,                                                   -- the email in email_outbox (0048)
  sent_by uuid references profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  check (channel <> 'email' or subject is not null)
);
create index if not exists applicant_messages_request on applicant_messages (request_id, created_at desc);
alter table applicant_messages enable row level security;
revoke all on applicant_messages from anon;
drop policy if exists admin_read on applicant_messages;
create policy admin_read on applicant_messages for select to authenticated using (app.is_admin());
-- no insert/update/delete policies: rows are written only by the functions below
drop trigger if exists audit on applicant_messages;
create trigger audit after insert or update or delete on applicant_messages for each row execute function app.audit('redact');

-- emails to applicants go through the outbox as their own kind
do $$ begin
  if to_regclass('public.email_outbox') is not null then
    alter table email_outbox drop constraint if exists email_outbox_kind_check;
    alter table email_outbox add constraint email_outbox_kind_check check (kind in ('reminder_3d', 'reminder_last', 'approved', 'request_alert', 'duplicate_alert', 'applicant'));
  end if;
end $$;

/*
 * Email one applicant (admins only). The text is the admin's (a ready text, edited or not); it is sent from the club's
 * address in the email outbox, and kept in the applicant's history. Returns the history row.
 */
create or replace function public.email_applicant(p_request uuid, p_subject text, p_body text, p_template text default 'custom')
returns uuid language plpgsql security definer set search_path = public as $$
declare r tryout_requests; v_id uuid := gen_random_uuid(); v_out uuid; v_html text; v_locale text;
        v_subject text := btrim(coalesce(p_subject, '')); v_body text := btrim(coalesce(p_body, ''));
begin
  if not app.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  if to_regclass('public.email_outbox') is null or to_regproc('app.html_escape') is null then
    raise exception 'email: the club''s email sending (migration 0048) is not installed' using errcode = '0A000';
  end if;
  if char_length(v_subject) not between 1 and 200 then raise exception 'subject: 1–200 characters' using errcode = '22023'; end if;
  if char_length(v_body) not between 1 and 4000 then raise exception 'body: 1–4000 characters' using errcode = '22023'; end if;
  if coalesce(p_template, 'custom') not in ('invite', 'waitlist', 'decline', 'welcome', 'custom') then raise exception 'template' using errcode = '22023'; end if;
  select * into r from tryout_requests where id = p_request;
  if r.id is null then raise exception 'applicant not found' using errcode = 'P0002'; end if;
  v_locale := case when r.locale in ('en', 'fi', 'fr', 'ar') then r.locale else 'en' end;
  v_html := '<div dir="' || case when v_locale = 'ar' then 'rtl' else 'ltr' end || '" style="font-family:Figtree,Arial,sans-serif;font-size:15px;line-height:1.55;color:#101510;max-width:560px">'
            || '<div style="height:6px;background:linear-gradient(90deg,#3DAF2C,#EDF70F);border-radius:3px;margin-bottom:18px"></div>'
            || replace(app.html_escape(v_body), E'\n', '<br>')
            || '<p style="color:#5D675F;font-size:13px">Afro Foot Club ry · www.afrofoot.club</p></div>';
  insert into email_outbox (kind, ref_id, profile_id, to_email, locale, subject, body_text, body_html)
  values ('applicant', v_id, null, r.email, v_locale, v_subject, v_body || E'\n\n– Afro Foot Club', v_html)
  returning id into v_out;
  insert into applicant_messages (id, request_id, channel, template, to_address, subject, body, outbox_id)
  values (v_id, r.id, 'email', coalesce(p_template, 'custom'), r.email::text, v_subject, v_body, v_out);
  -- a new applicant who was written to is being looked at
  update tryout_requests set status = 'in_review', reviewed_by = auth.uid() where id = r.id and status = 'new';
  return v_id;
end $$;
revoke all on function public.email_applicant(uuid, text, text, text) from public, anon;
grant execute on function public.email_applicant(uuid, text, text, text) to authenticated;

-- A WhatsApp chat opened from the app (the message itself is sent by the admin in WhatsApp): kept in the history.
create or replace function public.log_applicant_whatsapp(p_request uuid, p_body text, p_template text default 'custom')
returns uuid language plpgsql security definer set search_path = public as $$
declare r tryout_requests; v_id uuid; v_body text := btrim(coalesce(p_body, ''));
begin
  if not app.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  if char_length(v_body) not between 1 and 4000 then raise exception 'body: 1–4000 characters' using errcode = '22023'; end if;
  if coalesce(p_template, 'custom') not in ('invite', 'waitlist', 'decline', 'welcome', 'custom') then raise exception 'template' using errcode = '22023'; end if;
  select * into r from tryout_requests where id = p_request;
  if r.id is null then raise exception 'applicant not found' using errcode = 'P0002'; end if;
  insert into applicant_messages (request_id, channel, template, to_address, body) values (r.id, 'whatsapp', coalesce(p_template, 'custom'), r.phone, v_body) returning id into v_id;
  update tryout_requests set status = 'in_review', reviewed_by = auth.uid() where id = r.id and status = 'new';
  return v_id;
end $$;
revoke all on function public.log_applicant_whatsapp(uuid, text, text) from public, anon;
grant execute on function public.log_applicant_whatsapp(uuid, text, text) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.88.0','feature','Reply to try-out applicants',
  'Admin → Requests → Tryouts: email an applicant from the app with a ready text in their language (invitation, waiting list, not this time, welcome) or your own, or open a WhatsApp chat with the message ready; every email and chat is kept in the applicant''s history. The website''s try-out form now asks applicants to confirm they live in Finland: the club cannot help with visas.','2026-12-01')
on conflict (version) do nothing;


-- ===== 20260101000083_invoice_emails.sql =====
-- 0083 Emails about invoices (needs 0048: the club's email outbox). Release 0.90.0.
--  * "New invoice": when an invoice is created (by hand, automatic invoicing, a balance invoice or Invoice a group),
--    once, with its title, amount, due date and number, and a button to pay in the app.
--  * Reminders while it is unpaid (the amount still owed): 3 days before the due date, on the due day, and the day after
--    (when sign-in is blocked: then the link goes to the website's Membership page, where paying stays possible).
--  * Only to players with an active account and an email address, not exempt from fees on the due date; sent whatever
--    the reply-reminder setting (it is about money owed). Each email at most once per invoice (the outbox's own rule).
--  * The reminders are queued by a daily job at 08:15 Helsinki time (pg_cron), next to the reply reminders.
-- Without 0048 nothing is installed (a notice says so). Safe to run more than once.

do $outer$
begin
  if to_regclass('public.email_outbox') is null or to_regclass('public.email_templates') is null or to_regprocedure('app.queue_email(text,text,text,jsonb,uuid,uuid,text)') is null then
    raise notice 'email outbox (0048) not installed: invoice emails skipped';
    return;
  end if;

  alter table email_templates drop constraint if exists email_templates_kind_check;
  alter table email_templates add constraint email_templates_kind_check check (kind in ('reminder_3d', 'reminder_last', 'approved', 'request_alert', 'label_game', 'duplicate_alert', 'invoice_new', 'invoice_due_3d', 'invoice_due_today', 'invoice_overdue'));
  alter table email_outbox drop constraint if exists email_outbox_kind_check;
  alter table email_outbox add constraint email_outbox_kind_check check (kind in ('reminder_3d', 'reminder_last', 'approved', 'request_alert', 'duplicate_alert', 'applicant', 'invoice_new', 'invoice_due_3d', 'invoice_due_today', 'invoice_overdue'));

  insert into email_templates (kind, locale, subject, body, cta) values
   ('invoice_new', 'en', 'New invoice: {title}', E'Hi {name},\n\nYou have a new invoice from Afro Foot Club:\n\n{title}\nAmount: {amount}\nDue date: {due}\nInvoice number: {number}\n\nYou can pay it in the club app (Membership), or by bank transfer with the reference on the invoice. Thank you!', 'Pay in the app'),
   ('invoice_new', 'fi', 'Uusi lasku: {title}', E'Hei {name},\n\nSinulle on uusi lasku Afro Foot Clubilta:\n\n{title}\nSumma: {amount}\nEräpäivä: {due}\nLaskun numero: {number}\n\nVoit maksaa sen seuran sovelluksessa (Jäsenyys) tai pankkisiirrolla laskun viitteellä. Kiitos!', 'Maksa sovelluksessa'),
   ('invoice_new', 'fr', 'Nouvelle facture : {title}', E'Bonjour {name},\n\nTu as une nouvelle facture de l’Afro Foot Club :\n\n{title}\nMontant : {amount}\nÉchéance : {due}\nNuméro de facture : {number}\n\nTu peux la payer dans l’application du club (Adhésion) ou par virement avec la référence de la facture. Merci !', 'Payer dans l’app'),
   ('invoice_new', 'ar', 'فاتورة جديدة: {title}', E'مرحباً {name}،\n\nلديك فاتورة جديدة من نادي أفرو فوت:\n\n{title}\nالمبلغ: {amount}\nتاريخ الاستحقاق: {due}\nرقم الفاتورة: {number}\n\nيمكنك دفعها في تطبيق النادي (العضوية) أو بتحويل بنكي مع المرجع المذكور في الفاتورة. شكراً!', 'ادفع في التطبيق'),
   ('invoice_due_3d', 'en', 'Reminder: {title} is due on {due}', E'Hi {name},\n\nA friendly reminder: your invoice "{title}" ({amount}, number {number}) is due on {due}.\n\nIf you have already paid, thank you, and please ignore this message.', 'Pay in the app'),
   ('invoice_due_3d', 'fi', 'Muistutus: {title} erääntyy {due}', E'Hei {name},\n\nYstävällinen muistutus: laskusi "{title}" ({amount}, numero {number}) erääntyy {due}.\n\nJos olet jo maksanut, kiitos, ja voit jättää tämän viestin huomiotta.', 'Maksa sovelluksessa'),
   ('invoice_due_3d', 'fr', 'Rappel : {title} est dû le {due}', E'Bonjour {name},\n\nPetit rappel : ta facture « {title} » ({amount}, numéro {number}) est due le {due}.\n\nSi tu as déjà payé, merci, et ne tiens pas compte de ce message.', 'Payer dans l’app'),
   ('invoice_due_3d', 'ar', 'تذكير: {title} مستحقة في {due}', E'مرحباً {name}،\n\nتذكير ودّي: فاتورتك «{title}» ({amount}، رقم {number}) مستحقة في {due}.\n\nإذا كنت قد دفعت بالفعل، فشكراً لك ويمكنك تجاهل هذه الرسالة.', 'ادفع في التطبيق'),
   ('invoice_due_today', 'en', 'Due today: {title}', E'Hi {name},\n\nYour invoice "{title}" ({amount}, number {number}) is due today.\n\nPlease pay it today: from tomorrow, signing in to the club app is paused until it is paid.', 'Pay now'),
   ('invoice_due_today', 'fi', 'Erääntyy tänään: {title}', E'Hei {name},\n\nLaskusi "{title}" ({amount}, numero {number}) erääntyy tänään.\n\nMaksathan sen tänään: huomisesta alkaen kirjautuminen seuran sovellukseen on estetty, kunnes lasku on maksettu.', 'Maksa nyt'),
   ('invoice_due_today', 'fr', 'Échéance aujourd’hui : {title}', E'Bonjour {name},\n\nTa facture « {title} » ({amount}, numéro {number}) arrive à échéance aujourd’hui.\n\nMerci de la payer aujourd’hui : à partir de demain, la connexion à l’application du club est suspendue jusqu’au paiement.', 'Payer maintenant'),
   ('invoice_due_today', 'ar', 'مستحقة اليوم: {title}', E'مرحباً {name}،\n\nفاتورتك «{title}» ({amount}، رقم {number}) مستحقة اليوم.\n\nيرجى دفعها اليوم: ابتداءً من الغد يتوقف تسجيل الدخول إلى تطبيق النادي حتى يتم الدفع.', 'ادفع الآن'),
   ('invoice_overdue', 'en', 'Overdue: {title}', E'Hi {name},\n\nYour invoice "{title}" ({amount}, number {number}) was due on {due} and is not paid yet, so signing in to the club app is paused.\n\nYou can still pay it on the club website (Membership page) with your email address; access comes back as soon as it is paid. If something is wrong, reply to this email.', 'Pay on the website'),
   ('invoice_overdue', 'fi', 'Erääntynyt: {title}', E'Hei {name},\n\nLaskusi "{title}" ({amount}, numero {number}) erääntyi {due} eikä sitä ole vielä maksettu, joten kirjautuminen seuran sovellukseen on estetty.\n\nVoit maksaa sen seuran verkkosivuilla (Jäsenyys-sivu) sähköpostiosoitteellasi; pääsy palaa heti, kun lasku on maksettu. Jos jokin on vialla, vastaa tähän viestiin.', 'Maksa verkkosivuilla'),
   ('invoice_overdue', 'fr', 'En retard : {title}', E'Bonjour {name},\n\nTa facture « {title} » ({amount}, numéro {number}) était due le {due} et n’est pas encore payée : la connexion à l’application du club est suspendue.\n\nTu peux toujours la payer sur le site du club (page Adhésion) avec ton adresse e-mail ; l’accès revient dès le paiement. En cas de problème, réponds à cet e-mail.', 'Payer sur le site'),
   ('invoice_overdue', 'ar', 'متأخرة: {title}', E'مرحباً {name}،\n\nفاتورتك «{title}» ({amount}، رقم {number}) كانت مستحقة في {due} ولم تُدفع بعد، لذلك توقف تسجيل الدخول إلى تطبيق النادي.\n\nلا يزال بإمكانك دفعها على موقع النادي (صفحة العضوية) باستخدام بريدك الإلكتروني؛ يعود الوصول فور الدفع. إذا كان هناك خطأ، فردّ على هذه الرسالة.', 'ادفع على الموقع')
  on conflict (kind, locale) do update set subject = excluded.subject, body = excluded.body, cta = excluded.cta;
end $outer$;

-- the amount as players read it: "€20.00" (en, ar) or "20,00 €" (fi, fr)
create or replace function app.money(p_cents bigint, p_locale text) returns text language sql immutable as $$
  select case when p_locale in ('fi', 'fr') then replace(to_char(p_cents / 100.0, 'FM999999990.00'), '.', ',') || ' €'
              else '€' || to_char(p_cents / 100.0, 'FM999999990.00') end
$$;

-- Queues one email about an invoice; false when it is not for an email (paid, nothing owed, no account, exempt, …) or was sent before.
create or replace function app.queue_invoice_email(p_kind text, p_payment uuid) returns boolean language plpgsql security definer set search_path = public as $$
declare r record; v_locale text; v_owed bigint; v_link text;
begin
  if to_regclass('public.email_outbox') is null then return false; end if;
  select p.id, p.amount_cents, coalesce((to_jsonb(p) ->> 'paid_cents')::bigint, 0) as paid_cents, p.status, p.due_on, p.invoice_number, p.reference,
         pl.fee_exempt_until, pr.id as profile_id, pr.email, pr.first_name, pr.status as account, pr.locale,
         (select l.description from payment_lines l where l.payment_id = p.id order by l.position limit 1) as title
    into r
    from payments p join players pl on pl.id = p.player_id left join profiles pr on pr.id = pl.profile_id
   where p.id = p_payment;
  if r.id is null or r.status not in ('pending', 'failed') or r.due_on is null or r.email is null or r.account <> 'active' then return false; end if;
  if r.fee_exempt_until is not null and r.fee_exempt_until >= r.due_on then return false; end if;
  v_owed := r.amount_cents - r.paid_cents;
  if v_owed <= 0 then return false; end if;
  v_locale := case when r.locale in ('en', 'fi', 'fr', 'ar') then r.locale else 'en' end;
  v_link := case when p_kind = 'invoice_overdue'
    then coalesce(app.email_setting('site_url'), 'https://www.afrofoot.club') || case when v_locale = 'en' then '' else '/' || v_locale end || '/membership'
    else coalesce(app.email_setting('app_url'), 'https://app.afrofoot.club') || '/me/membership' end;
  return app.queue_email(p_kind, r.email, v_locale, jsonb_build_object(
      'name', coalesce(nullif(r.first_name, ''), ''),
      'title', coalesce(r.title, case v_locale when 'fi' then 'Jäsenmaksu' when 'fr' then 'Cotisation' when 'ar' then 'رسوم العضوية' else 'Membership fee' end),
      'amount', app.money(v_owed, v_locale),
      'due', to_char(r.due_on, 'DD.MM.YYYY'),
      'number', coalesce(r.invoice_number, r.reference, '–')),
    r.id, r.profile_id, v_link);
end $$;
revoke all on function app.queue_invoice_email(text, uuid) from public, anon, authenticated;

-- "New invoice": at the end of the transaction that created it, when its lines (the title) are in
create or replace function app.email_on_invoice() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform app.queue_invoice_email('invoice_new', new.id);
  return null;
end $$;
revoke all on function app.email_on_invoice() from public, anon, authenticated;
drop trigger if exists email_on_invoice on payments;
create constraint trigger email_on_invoice after insert on payments deferrable initially deferred
  for each row when (new.status in ('pending', 'failed') and new.due_on is not null) execute function app.email_on_invoice();

-- the daily reminders: 3 days before, on the due day, the day after (Helsinki dates)
create or replace function app.queue_invoice_reminders(p_now timestamptz default now()) returns int language plpgsql security definer set search_path = public as $$
declare v_today date := (p_now at time zone 'Europe/Helsinki')::date; r record; n int := 0;
begin
  if to_regclass('public.email_outbox') is null then return 0; end if;
  for r in
    select id, case when due_on = v_today + 3 then 'invoice_due_3d' when due_on = v_today then 'invoice_due_today' else 'invoice_overdue' end as kind
      from payments where status in ('pending', 'failed') and due_on in (v_today + 3, v_today, v_today - 1)
  loop
    if app.queue_invoice_email(r.kind, r.id) then n := n + 1; end if;
  end loop;
  return n;
end $$;
revoke all on function app.queue_invoice_reminders(timestamptz) from public, anon, authenticated;

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('afrofoot-invoice-reminders', '15 6 * * *', 'select app.queue_invoice_reminders();');   -- 08:15 / 09:15 Helsinki
  else
    raise notice 'pg_cron not enabled: invoice reminders are not scheduled (Database > Extensions > pg_cron, then run this file again).';
  end if;
exception when others then raise notice 'Could not schedule the invoice reminders (%).', sqlerrm;
end $$;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.90.0','feature','Invoice emails and reminders',
  'Players get an email when an invoice is created, and reminders while it is unpaid: 3 days before the due date, on the due day, and the day after (with the link to pay on the website, where paying stays possible while sign-in is paused). In the player''s language; each at most once per invoice.','2026-12-01')
on conflict (version) do nothing;


-- ===== 20260101000084_player_records.sql =====
-- 0084 Player records: archive or delete duplicates and test players (Admin → People → Player records). Release 0.91.0.
--  * Archive: the record leaves every current team list (left today) and becomes inactive; its history stays (games,
--    invoices, contracts…). Archived players are no longer on lists, so they get no group invoices, reminders or
--    line-ups. Restore makes the record active again (add it back to a team on the team page).
--  * Delete: only a record without an app account (use Merge accounts or Delete account for those) and without history:
--    no answered replies, games, statistics, invoices, memberships, contracts, shirt requests, tasks or Palloliitto link.
--    Its team-list rows, unanswered replies and private details go with it.
-- Admins only; every change is in the audit trail. Needs 0067 (app.has_rows). Safe to run more than once.

-- what a player record has that must not be lost (team lists and unanswered replies are not history)
create or replace function app.player_has_history(p_player uuid) returns boolean language plpgsql stable security definer set search_path = public as $$
declare pl uuid[] := array[p_player];
begin
  return app.has_rows('match_availability', 'player_id', pl, 'availability::text <> ''pending''')
    or app.has_rows('session_attendance', 'player_id', pl, 'availability::text <> ''pending'' or attendance is not null')
    or app.has_rows('match_squad', 'player_id', pl) or app.has_rows('match_player_stats', 'player_id', pl)
    or app.has_rows('match_events', 'player_id', pl) or app.has_rows('match_events', 'assist_player_id', pl) or app.has_rows('match_events', 'player_out_id', pl)
    or app.has_rows('payments', 'player_id', pl) or app.has_rows('memberships', 'player_id', pl) or app.has_rows('player_contracts', 'player_id', pl)
    or app.has_rows('jersey_requests', 'player_id', pl) or app.has_rows('event_tasks', 'player_id', pl) or app.has_rows('federation_players', 'player_id', pl);
end $$;
revoke all on function app.player_has_history(uuid) from public, anon, authenticated;

-- for the page: the records that can be deleted (no account, no history)
create or replace function public.deletable_players() returns setof uuid language sql stable security definer set search_path = public as $$
  select id from players where app.is_admin() and profile_id is null and not app.player_has_history(id)
$$;
revoke all on function public.deletable_players() from public, anon;
grant execute on function public.deletable_players() to authenticated;

create or replace function public.archive_player(p_player uuid, p_archive boolean default true) returns void
language plpgsql security definer set search_path = public as $$
declare v_today date := (now() at time zone 'Europe/Helsinki')::date;
begin
  if not app.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  if not exists (select 1 from players where id = p_player) then raise exception 'player not found' using errcode = 'P0002'; end if;
  if p_archive then
    update team_players set left_on = greatest(v_today, coalesce(joined_on, v_today)) where player_id = p_player and left_on is null;
    update players set status = 'inactive', updated_at = now() where id = p_player;
  else
    update players set status = 'active', updated_at = now() where id = p_player;
  end if;
end $$;
revoke all on function public.archive_player(uuid, boolean) from public, anon;
grant execute on function public.archive_player(uuid, boolean) to authenticated;

create or replace function public.delete_player_record(p_player uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r players;
begin
  if not app.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  select * into r from players where id = p_player for update;
  if r.id is null then raise exception 'player not found' using errcode = 'P0002'; end if;
  if r.profile_id is not null then raise exception 'the player has an app account: merge or delete the account instead' using errcode = '42501'; end if;
  if app.player_has_history(p_player) then raise exception 'the player has history: archive it instead' using errcode = '23503'; end if;
  delete from match_availability where player_id = p_player;
  delete from session_attendance where player_id = p_player;
  delete from team_players where player_id = p_player;
  delete from player_private where player_id = p_player;
  if to_regclass('public.player_medical') is not null then execute 'delete from player_medical where player_id = $1' using p_player; end if;
  delete from players where id = p_player;
end $$;
revoke all on function public.delete_player_record(uuid) from public, anon;
grant execute on function public.delete_player_record(uuid) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.91.0','feature','Player records; leave players out of a group invoice',
  'Admin → People → Player records lists every player record (with or without an app account) and flags duplicates: archive a record (off every team list, history kept) or delete one without an account and without history. Invoice a group: untick players (e.g. test players) to leave them out.','2026-12-01')
on conflict (version) do nothing;


-- ===== 20260101000085_other_invoices.sql =====
-- 0085 Other invoices: sponsors, partners and other customers (Admin → Finance → Other invoices). Release 0.92.0.
-- Player invoices (payments) are unchanged. This adds:
--  * billing_contacts: businesses, associations and individuals the club invoices (address, business and VAT ids, contact
--    person, email, phone, language of their invoices).
--  * invoice_models: saved invoices to reuse, e.g. "Sponsorship Package" with its validity line, amount and VAT.
--  * other_invoices (+ other_invoice_lines): each with its own number (YYYYMM-n, per month) and Finnish reference number
--    (issue date + counter + check digit, e.g. 20261203011), the customer's details as they were when it was made, and a
--    status (unpaid → paid or cancelled; paid can be undone). Once made, an invoice's customer, lines, dates and amounts do
--    not change: a mistake is cancelled and invoiced again.
-- Admins only (two-step sign-in), audited. Created through public.create_other_invoice, which can also take an existing
-- number and reference (to register an invoice made before). Safe to run more than once.

create table if not exists billing_contacts (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'business' check (kind in ('business', 'association', 'individual')),
  name text not null check (char_length(btrim(name)) between 2 and 160),
  contact_person text check (char_length(contact_person) <= 120),
  street text check (char_length(street) <= 160),
  postal_code text check (char_length(postal_code) <= 20),
  city text check (char_length(city) <= 80),
  country text not null default 'FI' check (country ~ '^[A-Z]{2}$'),
  business_id text check (business_id ~ '^[0-9]{7}-[0-9]$'),
  vat_id text check (vat_id ~ '^[A-Z]{2}[0-9A-Z]{2,13}$'),
  email citext check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 200),
  phone text check (phone ~ '^\+[0-9][0-9 ()-]{5,19}$'),
  language text not null default 'en' check (language in ('en', 'fi')),
  notes text check (char_length(notes) <= 1000),
  archived_at timestamptz,
  created_by uuid references profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists invoice_models (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  description text not null check (char_length(btrim(description)) between 2 and 200),
  note text check (char_length(note) <= 200),                          -- second line, e.g. "Validity 1.1.2027 – 31.12.2027"
  unit text not null default 'pcs' check (char_length(unit) between 1 and 20),
  amount_cents int not null check (amount_cents between 1 and 10000000),
  vat_percent numeric(4, 2) not null default 0 check (vat_percent between 0 and 50),
  terms_days int not null default 14 check (terms_days between 0 and 120),
  archived_at timestamptz,
  created_by uuid references profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists other_invoices (
  id uuid primary key default gen_random_uuid(),
  number text not null unique check (char_length(number) between 1 and 40),
  reference text not null unique check (reference ~ '^[0-9]{4,20}$'),
  contact_id uuid not null references billing_contacts(id) on delete restrict,
  model_id uuid references invoice_models(id) on delete set null,
  customer jsonb not null check (jsonb_typeof(customer) = 'object'),      -- the contact's details when the invoice was made
  language text not null default 'en' check (language in ('en', 'fi')),
  issued_on date not null,
  due_on date not null check (due_on >= issued_on),
  total_cents int not null check (total_cents between 1 and 100000000),
  status text not null default 'unpaid' check (status in ('unpaid', 'paid', 'cancelled')),
  paid_on date,
  notes text check (char_length(notes) <= 1000),
  created_by uuid references profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'paid') = (paid_on is not null))
);
create index if not exists other_invoices_issued on other_invoices (issued_on desc);
create index if not exists other_invoices_contact on other_invoices (contact_id);

create table if not exists other_invoice_lines (
  invoice_id uuid not null references other_invoices(id) on delete cascade,
  position smallint not null check (position between 1 and 20),
  description text not null check (char_length(btrim(description)) between 2 and 200),
  note text check (char_length(note) <= 200),
  quantity numeric(9, 2) not null check (quantity > 0 and quantity <= 100000),
  unit text not null default 'pcs' check (char_length(unit) between 1 and 20),
  unit_price_cents int not null check (unit_price_cents between 1 and 10000000),
  vat_percent numeric(4, 2) not null default 0 check (vat_percent between 0 and 50),
  primary key (invoice_id, position)
);

-- admins only; the invoices and their lines are written by the functions below
alter table billing_contacts enable row level security;
alter table invoice_models enable row level security;
alter table other_invoices enable row level security;
alter table other_invoice_lines enable row level security;
revoke all on billing_contacts, invoice_models, other_invoices, other_invoice_lines from anon;
drop policy if exists admin_all on billing_contacts;
create policy admin_all on billing_contacts for all to authenticated using (app.is_admin()) with check (app.is_admin());
drop policy if exists admin_all on invoice_models;
create policy admin_all on invoice_models for all to authenticated using (app.is_admin()) with check (app.is_admin());
drop policy if exists admin_read on other_invoices;
create policy admin_read on other_invoices for select to authenticated using (app.is_admin());
drop policy if exists admin_status on other_invoices;
create policy admin_status on other_invoices for update to authenticated using (app.is_admin()) with check (app.is_admin());
drop policy if exists admin_read on other_invoice_lines;
create policy admin_read on other_invoice_lines for select to authenticated using (app.is_admin());

-- an invoice changes only its status, payment date and notes (and only by an admin)
create or replace function app.guard_other_invoice() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.number, new.reference, new.contact_id, new.customer, new.language, new.issued_on, new.due_on, new.total_cents, new.created_by, new.created_at)
     is distinct from (old.number, old.reference, old.contact_id, old.customer, old.language, old.issued_on, old.due_on, old.total_cents, old.created_by, old.created_at) then
    raise exception 'An invoice cannot be changed once made: cancel it and make a new one' using errcode = 'check_violation';
  end if;
  if new.status is distinct from old.status and not (
       (old.status = 'unpaid' and new.status in ('paid', 'cancelled')) or (old.status = 'paid' and new.status = 'unpaid')) then
    raise exception 'Invoice cannot go from % to %', old.status, new.status using errcode = 'check_violation';
  end if;
  if new.status <> 'paid' then new.paid_on := null; elsif new.paid_on is null then new.paid_on := (now() at time zone 'Europe/Helsinki')::date; end if;
  new.updated_at := now();
  return new;
end $$;
revoke all on function app.guard_other_invoice() from public, anon, authenticated;
drop trigger if exists guard on other_invoices;
create trigger guard before update on other_invoices for each row execute function app.guard_other_invoice();

create or replace function app.touch_row() returns trigger language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists touch on billing_contacts;
create trigger touch before update on billing_contacts for each row execute function app.touch_row();
drop trigger if exists touch on invoice_models;
create trigger touch before update on invoice_models for each row execute function app.touch_row();

drop trigger if exists audit on billing_contacts;
create trigger audit after insert or update or delete on billing_contacts for each row execute function app.audit('redact');
drop trigger if exists audit on invoice_models;
create trigger audit after insert or update or delete on invoice_models for each row execute function app.audit();
drop trigger if exists audit on other_invoices;
create trigger audit after insert or update or delete on other_invoices for each row execute function app.audit('redact');

/*
 * Make an invoice for a contact (admins only):
 *  p_lines: [{description, note?, quantity, unit?, unit_price_cents, vat_percent?}], 1–20 lines
 *  p_number / p_reference: leave empty for the next ones; give both to register an invoice made before (the reference
 *  must be a valid Finnish reference number).
 * Returns the invoice id.
 */
create or replace function public.create_other_invoice(p_contact uuid, p_issued date, p_due date, p_lines jsonb, p_model uuid default null,
  p_number text default null, p_reference text default null, p_notes text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare c billing_contacts; v_id uuid := gen_random_uuid(); v_number text := nullif(btrim(coalesce(p_number, '')), ''); v_ref text := nullif(regexp_replace(coalesce(p_reference, ''), '\s', '', 'g'), '');
        v_total bigint := 0; l jsonb; i int := 0; v_n int; v_line_total bigint;
begin
  if not app.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  select * into c from billing_contacts where id = p_contact;
  if c.id is null then raise exception 'contact not found' using errcode = 'P0002'; end if;
  if p_issued is null or p_due is null or p_due < p_issued then raise exception 'dates: the due date is on or after the invoice date' using errcode = '22023'; end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) not between 1 and 20 then raise exception 'lines: 1 to 20' using errcode = '22023'; end if;
  if (v_number is null) <> (v_ref is null) then raise exception 'number and reference: give both or neither' using errcode = '22023'; end if;
  if v_ref is not null and app.finnish_reference(left(v_ref, -1)::bigint) <> v_ref then raise exception 'reference: not a valid Finnish reference number' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext('other_invoices_numbering'));
  if v_number is null then
    select count(*) + 1 into v_n from other_invoices where number like to_char(p_issued, 'YYYYMM') || '-%';
    loop
      v_number := to_char(p_issued, 'YYYYMM') || '-' || v_n;
      exit when not exists (select 1 from other_invoices where number = v_number);
      v_n := v_n + 1;
    end loop;
    select count(*) + 1 into v_n from other_invoices where issued_on = p_issued;
    loop
      v_ref := app.finnish_reference((to_char(p_issued, 'YYYYMMDD') || lpad(v_n::text, 2, '0'))::bigint);
      exit when not exists (select 1 from other_invoices where reference = v_ref);
      v_n := v_n + 1;
    end loop;
  end if;
  -- the lines first (to know the total), then the invoice
  create temp table if not exists _oi_lines (like other_invoice_lines including defaults) on commit drop;
  delete from _oi_lines where true;  -- "where true": Supabase's safeupdate refuses a DELETE without WHERE
  for l in select * from jsonb_array_elements(p_lines) loop
    i := i + 1;
    insert into _oi_lines (invoice_id, position, description, note, quantity, unit, unit_price_cents, vat_percent)
    values (v_id, i, btrim(l ->> 'description'), nullif(btrim(coalesce(l ->> 'note', '')), ''), (l ->> 'quantity')::numeric, coalesce(nullif(btrim(l ->> 'unit'), ''), 'pcs'),
            (l ->> 'unit_price_cents')::int, coalesce((l ->> 'vat_percent')::numeric, 0));
  end loop;
  select sum(round(quantity * unit_price_cents) + round(round(quantity * unit_price_cents) * vat_percent / 100)) into v_total from _oi_lines;
  insert into other_invoices (id, number, reference, contact_id, model_id, customer, language, issued_on, due_on, total_cents, notes)
  values (v_id, v_number, v_ref, c.id, p_model,
          jsonb_strip_nulls(jsonb_build_object('kind', c.kind, 'name', c.name, 'contact_person', c.contact_person, 'street', c.street, 'postal_code', c.postal_code,
            'city', c.city, 'country', c.country, 'business_id', c.business_id, 'vat_id', c.vat_id, 'email', c.email)),
          c.language, p_issued, p_due, v_total, nullif(btrim(coalesce(p_notes, '')), ''));
  insert into other_invoice_lines select * from _oi_lines;
  return v_id;
end $$;
revoke all on function public.create_other_invoice(uuid, date, date, jsonb, uuid, text, text, text) from public, anon;
grant execute on function public.create_other_invoice(uuid, date, date, jsonb, uuid, text, text, text) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.92.0','feature','Other invoices: sponsors, partners and other customers',
  'Admin → Finance → Other invoices: keep contacts (businesses, associations, individuals), save invoice models (e.g. Sponsorship Package) and make invoices from them, each with its own number, reference number and PDF in English or Finnish; mark them paid or cancel them. Player invoices are unchanged.','2026-12-04')
on conflict (version) do nothing;


-- ===== 20260101000086_invoice_language.sql =====
-- 0086 Invoice language: every invoice has a language option.
--  * An other invoice's language (English or Finnish) is chosen on the form (default: the contact's language) and can be
--    changed later: it only decides how the PDF is printed, not what is owed.
--  * create_other_invoice takes p_language (new last argument); the old 8-argument version is dropped.
--  Player invoices need no database change: their PDF is printed in the language picked when downloading it.

-- an invoice changes only its status, payment date, notes and language (and only by an admin)
create or replace function app.guard_other_invoice() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.number, new.reference, new.contact_id, new.customer, new.issued_on, new.due_on, new.total_cents, new.created_by, new.created_at)
     is distinct from (old.number, old.reference, old.contact_id, old.customer, old.issued_on, old.due_on, old.total_cents, old.created_by, old.created_at) then
    raise exception 'An invoice cannot be changed once made: cancel it and make a new one' using errcode = 'check_violation';
  end if;
  if new.status is distinct from old.status and not (
       (old.status = 'unpaid' and new.status in ('paid', 'cancelled')) or (old.status = 'paid' and new.status = 'unpaid')) then
    raise exception 'Invoice cannot go from % to %', old.status, new.status using errcode = 'check_violation';
  end if;
  if new.status <> 'paid' then new.paid_on := null; elsif new.paid_on is null then new.paid_on := (now() at time zone 'Europe/Helsinki')::date; end if;
  new.updated_at := now();
  return new;
end $$;

drop function if exists public.create_other_invoice(uuid, date, date, jsonb, uuid, text, text, text);
create or replace function public.create_other_invoice(p_contact uuid, p_issued date, p_due date, p_lines jsonb, p_model uuid default null,
  p_number text default null, p_reference text default null, p_notes text default null, p_language text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare c billing_contacts; v_id uuid := gen_random_uuid(); v_number text := nullif(btrim(coalesce(p_number, '')), ''); v_ref text := nullif(regexp_replace(coalesce(p_reference, ''), '\s', '', 'g'), '');
        v_total bigint := 0; l jsonb; i int := 0; v_n int; v_line_total bigint;
begin
  if not app.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  select * into c from billing_contacts where id = p_contact;
  if c.id is null then raise exception 'contact not found' using errcode = 'P0002'; end if;
  if p_issued is null or p_due is null or p_due < p_issued then raise exception 'dates: the due date is on or after the invoice date' using errcode = '22023'; end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) not between 1 and 20 then raise exception 'lines: 1 to 20' using errcode = '22023'; end if;
  if p_language is not null and p_language not in ('en', 'fi') then raise exception 'language: en or fi' using errcode = '22023'; end if;
  if (v_number is null) <> (v_ref is null) then raise exception 'number and reference: give both or neither' using errcode = '22023'; end if;
  if v_ref is not null and app.finnish_reference(left(v_ref, -1)::bigint) <> v_ref then raise exception 'reference: not a valid Finnish reference number' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext('other_invoices_numbering'));
  if v_number is null then
    select count(*) + 1 into v_n from other_invoices where number like to_char(p_issued, 'YYYYMM') || '-%';
    loop
      v_number := to_char(p_issued, 'YYYYMM') || '-' || v_n;
      exit when not exists (select 1 from other_invoices where number = v_number);
      v_n := v_n + 1;
    end loop;
    select count(*) + 1 into v_n from other_invoices where issued_on = p_issued;
    loop
      v_ref := app.finnish_reference((to_char(p_issued, 'YYYYMMDD') || lpad(v_n::text, 2, '0'))::bigint);
      exit when not exists (select 1 from other_invoices where reference = v_ref);
      v_n := v_n + 1;
    end loop;
  end if;
  -- the lines first (to know the total), then the invoice
  create temp table if not exists _oi_lines (like other_invoice_lines including defaults) on commit drop;
  delete from _oi_lines where true;  -- "where true": Supabase's safeupdate refuses a DELETE without WHERE
  for l in select * from jsonb_array_elements(p_lines) loop
    i := i + 1;
    insert into _oi_lines (invoice_id, position, description, note, quantity, unit, unit_price_cents, vat_percent)
    values (v_id, i, btrim(l ->> 'description'), nullif(btrim(coalesce(l ->> 'note', '')), ''), (l ->> 'quantity')::numeric, coalesce(nullif(btrim(l ->> 'unit'), ''), 'pcs'),
            (l ->> 'unit_price_cents')::int, coalesce((l ->> 'vat_percent')::numeric, 0));
  end loop;
  select sum(round(quantity * unit_price_cents) + round(round(quantity * unit_price_cents) * vat_percent / 100)) into v_total from _oi_lines;
  insert into other_invoices (id, number, reference, contact_id, model_id, customer, language, issued_on, due_on, total_cents, notes)
  values (v_id, v_number, v_ref, c.id, p_model,
          jsonb_strip_nulls(jsonb_build_object('kind', c.kind, 'name', c.name, 'contact_person', c.contact_person, 'street', c.street, 'postal_code', c.postal_code,
            'city', c.city, 'country', c.country, 'business_id', c.business_id, 'vat_id', c.vat_id, 'email', c.email)),
          coalesce(p_language, c.language), p_issued, p_due, v_total, nullif(btrim(coalesce(p_notes, '')), ''));
  insert into other_invoice_lines select * from _oi_lines;
  return v_id;
end $$;
revoke all on function public.create_other_invoice(uuid, date, date, jsonb, uuid, text, text, text, text) from public, anon;
grant execute on function public.create_other_invoice(uuid, date, date, jsonb, uuid, text, text, text, text) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.92.1','fix','Invoice language for every invoice',
  'Player invoices and other invoices can be printed in Finnish or English: choose the language when creating an other invoice, change it later, or download any invoice PDF in either language. In Finnish PDFs the total line no longer runs into its amount.','2026-12-04')
on conflict (version) do nothing;


-- ===== 20260101000087_staff_page.sql =====
-- 0087 Staff page: the website's Staff page (board, coaches, team staff) is edited from the app.
--  * staff_members gains public contact details (public_email, public_phone): shown on the website only when filled in,
--    and separate from the person's sign-in email and phone.
--  * Admins edit everything (Admin → Website → Staff). A staff member with an account edits their own title, description,
--    photo and public contact details (Coach → My staff profile); name, role, order and visibility stay with admins.
--  * public_staff (the website's view) adds the public contact details; photos live in public-media/staff/<staff id>/.

alter table staff_members add column if not exists public_email citext;
alter table staff_members add column if not exists public_phone text;
alter table staff_members drop constraint if exists staff_public_email_check, drop constraint if exists staff_public_phone_check,
  drop constraint if exists staff_title_check, drop constraint if exists staff_photo_check;
alter table staff_members add constraint staff_public_email_check check (public_email is null or (public_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(public_email) <= 200)) not valid;
alter table staff_members add constraint staff_public_phone_check check (public_phone is null or public_phone ~ '^\+[0-9][0-9 ()-]{5,19}$') not valid;
alter table staff_members add constraint staff_title_check check (title is null or char_length(title) between 2 and 80) not valid;
alter table staff_members add constraint staff_photo_check check (photo_path is null or photo_path ~ '^staff/[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$') not valid;

-- a staff member editing their own profile changes only the texts, the photo and the public contact details
create or replace function app.guard_staff_self() returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- admins, and maintenance without a signed-in user (database owner, service key), change anything
  if app.is_admin() or auth.uid() is null then return new; end if;
  if (new.profile_id, new.first_name, new.last_name, new.type, new.is_public, new.sort_order, new.active, new.created_at)
     is distinct from (old.profile_id, old.first_name, old.last_name, old.type, old.is_public, old.sort_order, old.active, old.created_at) then
    raise exception 'Only an admin can change the name, role, order or visibility' using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end $$;
revoke all on function app.guard_staff_self() from public, anon, authenticated;
drop trigger if exists guard_self on staff_members;
create trigger guard_self before update on staff_members for each row execute function app.guard_staff_self();

-- the website's view: public, active staff with their public contact details (columns appended at the end)
create or replace view public_staff as
select id, (first_name || ' ' || last_name) as display_name, type, title, bio, photo_path, sort_order, translations, public_email::text as public_email, public_phone
from staff_members where is_public and active;
grant select on public_staff to anon, authenticated;

-- photos: a staff member may upload into their own folder (admins already write anywhere in public-media)
do $$ begin
  if to_regclass('storage.objects') is not null then
    execute 'drop policy if exists "public-media own staff photo" on storage.objects';
    execute $p$create policy "public-media own staff photo" on storage.objects for all to authenticated
      using (bucket_id = 'public-media' and (storage.foldername(name))[1] = 'staff'
             and (storage.foldername(name))[2] in (select id::text from public.staff_members where profile_id = auth.uid()))
      with check (bucket_id = 'public-media' and (storage.foldername(name))[1] = 'staff'
             and (storage.foldername(name))[2] in (select id::text from public.staff_members where profile_id = auth.uid()))$p$;
  end if;
end $$;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.93.0','feature','Staff page on the website',
  'Website → Club → Staff shows the board, coaches and team staff with photo, title, description and public contact details. Admins edit everyone in Admin → Website → Staff; staff with an account update their own description, photo and contact details in Coach → My staff profile.','2026-12-04')
on conflict (version) do nothing;


-- ===== 20260101000088_club_awards.sql =====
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


-- ===== 20260101000089_sponsors_admin.sql =====
-- 0089 Sponsors managed in the app (Admin → Website → Sponsors) instead of the website's code.
--  main_year: the year a main sponsor is the main sponsor (the home page's next-match card shows that year's logo).
--  One active main sponsor per year. Checks as in the app's form; existing rows are not rechecked (not valid).

alter table sponsors add column if not exists main_year int;
do $$ begin
  alter table sponsors add constraint sponsors_main_year check (main_year is null or main_year between 2000 and 2100) not valid;
  alter table sponsors add constraint sponsors_name_len check (char_length(name) between 2 and 120) not valid;
  alter table sponsors add constraint sponsors_description_len check (description is null or char_length(description) <= 600) not valid;
  alter table sponsors add constraint sponsors_logo_path check (logo_path is null or logo_path ~ '^sponsors/[0-9a-f-]{36}/[0-9a-f-]{36}\.png$') not valid;
  alter table sponsors add constraint sponsors_sort_order check (sort_order between 0 and 999) not valid;
  alter table sponsors add constraint sponsors_year_only_main check (main_year is null or tier = 'main') not valid;
exception when duplicate_object then null; end $$;
create unique index if not exists sponsors_one_main_per_year on sponsors (main_year) where tier = 'main' and active and main_year is not null;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.96.0','feature','Sponsors from the app',
  'Admins manage the sponsors in Admin → Website → Sponsors: logo, website, description and the year of the main sponsor. The website''s Sponsors page and the home page''s next-match card (with the main sponsor''s logo) read them from there.','2026-12-04')
on conflict (version) do nothing;


-- ===== 20260101000090_season_top_scorer.sql =====
-- 0090 Top scorer of the season on the website (home page and Team page key numbers). Release 0.98.1.
-- The latest season in which the club has scored in a public league or cup game (the ongoing season, or the last one
-- between seasons): the club's top three scorers of that season, league and cup goals together, never friendlies.
-- Same safeguards as the all-time list (0043): a player hidden by the club or who removed themselves is never listed.
-- Players level on goals share the rank.

create or replace view public_season_top_scorers as
with base as (
  select fp.external_id, fp.display_name, fp.on_roster, c.season, fs.goals, fs.appearances
  from federation_players fp
  join federation_teams ft on ft.external_id = fp.team_external_id and ft.is_club
  left join players p on p.id = fp.player_id
  join federation_player_stats fs on fs.player_external_id = fp.external_id
  join federation_competitions c on c.external_id = fs.competition_external_id and c.kind in ('league', 'cup') and c.show_publicly
  where not fp.hidden and not coalesce(p.website_hidden, false) and c.season is not null
), cur as (
  select max(season) as season from base where goals > 0
), totals as (
  select b.display_name, b.on_roster, b.season, sum(b.goals)::int as goals, sum(b.appearances)::int as appearances
  from base b join cur on b.season = cur.season
  group by b.external_id, b.display_name, b.on_roster, b.season
)
select (rank() over (order by goals desc))::int as rank, season, display_name, goals, appearances, on_roster as current_player
from totals
where goals > 0
order by rank, appearances, display_name
limit 3;
grant select on public_season_top_scorers to anon, authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.98.1','design','Top scorer of the season',
  'The website''s key numbers (home page and Team page) show the top scorer of the current or last season instead of the all-time top scorer. The all-time top three stay on the Team page.','2026-12-04')
on conflict (version) do nothing;


-- ===== 20260101000091_event_teammates.sql =====
-- 0091 Who's coming, and "Remind now". Release 0.100.0.
--  * public.event_teammates(ids): the replies to trainings and games as the team sees them: each roster
--    player's name and answer (yes / no / maybe / pending), and which row is the caller. Never notes, ids or contact details.
--    For players on that team's current roster, the team's coaches and admins; anyone else gets no rows.
--  * public.remind_no_replies(kind, event): an admin or one of the team's coaches emails the roster players who have not
--    replied yet (new email kind reminder_now, needs 0048). Only for scheduled events that have not started, only to
--    players with an active account, an email address and reminder emails on, and at most once per player per event
--    (the outbox's own rule), so pressing it again does not send twice. Returns how many emails were queued.
-- Safe to run more than once.

create or replace function public.event_teammates(p_ids uuid[])
returns table (event_id uuid, display_name text, availability text, is_me boolean) -- availability: yes, no, maybe or pending
language sql stable security definer set search_path = public as $$
  with ev as (
    select s.id, s.team_season_id from training_sessions s where s.id = any(p_ids)
    union all
    select m.id, m.team_season_id from matches m where m.id = any(p_ids)
  ), allowed as (
    select ev.* from ev
    where app.is_admin() or app.coaches_ts(ev.team_season_id) or (app.is_playing() and exists (
      select 1 from team_players tp where tp.team_season_id = ev.team_season_id and tp.left_on is null and tp.player_id = app.my_player_id()))
  ), r as (
    select a.session_id as event_id, a.player_id, a.availability::text as availability from session_attendance a where a.session_id = any(p_ids)
    union all
    select a.match_id, a.player_id, a.availability::text from match_availability a where a.match_id = any(p_ids)
  )
  select r.event_id, (p.first_name || ' ' || p.last_name)::text, r.availability, p.id is not distinct from app.my_player_id()
  from allowed
  join r on r.event_id = allowed.id
  join players p on p.id = r.player_id
  join team_players tp on tp.player_id = r.player_id and tp.team_season_id = allowed.team_season_id and tp.left_on is null
  order by r.event_id, p.first_name, p.last_name
$$;
revoke all on function public.event_teammates(uuid[]) from public, anon;
grant execute on function public.event_teammates(uuid[]) to authenticated;

do $outer$
begin
  if to_regclass('public.email_outbox') is null or to_regclass('public.email_templates') is null or to_regprocedure('app.queue_email(text,text,text,jsonb,uuid,uuid,text)') is null then
    raise notice 'email outbox (0048) not installed: Remind now skipped';
    return;
  end if;
  alter table email_templates drop constraint if exists email_templates_kind_check;
  alter table email_templates add constraint email_templates_kind_check check (kind in ('reminder_3d', 'reminder_last', 'reminder_now', 'approved', 'request_alert', 'label_game', 'duplicate_alert', 'invoice_new', 'invoice_due_3d', 'invoice_due_today', 'invoice_overdue'));
  alter table email_outbox drop constraint if exists email_outbox_kind_check;
  alter table email_outbox add constraint email_outbox_kind_check check (kind in ('reminder_3d', 'reminder_last', 'reminder_now', 'approved', 'request_alert', 'duplicate_alert', 'applicant', 'invoice_new', 'invoice_due_3d', 'invoice_due_today', 'invoice_overdue'));
  insert into email_templates (kind, locale, subject, body, cta) values
   ('reminder_now', 'en', 'Your coach is asking: {event}, {when}', E'Hi {name},\n\n{event} is on {when} and you have not replied yet. Please tell your coach if you are coming.', 'Reply in the app'),
   ('reminder_now', 'fi', 'Valmentaja kysyy: {event}, {when}', E'Hei {name},\n\n{event} on {when}, etkä ole vielä vastannut. Kerro valmentajalle, tuletko.', 'Vastaa sovelluksessa'),
   ('reminder_now', 'fr', 'Ton entraîneur demande : {event}, {when}', E'Bonjour {name},\n\n{event} a lieu le {when} et tu n’as pas encore répondu. Dis à ton entraîneur si tu viens.', 'Répondre dans l’app'),
   ('reminder_now', 'ar', 'مدربك يسأل: {event}، {when}', E'مرحبًا {name}،\n\n{event} في {when} ولم تردّ بعد. أخبر مدربك إن كنت ستحضر.', 'الرد في التطبيق')
  on conflict (kind, locale) do update set subject = excluded.subject, body = excluded.body, cta = excluded.cta;
end $outer$;

create or replace function public.remind_no_replies(p_kind text, p_event uuid) returns int
language plpgsql security definer set search_path = public as $$
declare ev record; r record; n int := 0; v_app text;
begin
  if p_kind = 'training' then
    select s.id, s.team_season_id, s.title as label, s.starts_at, s.status::text as status into ev from training_sessions s where s.id = p_event;
  elsif p_kind = 'game' then
    select m.id, m.team_season_id, m.opponent as label, m.kickoff_at as starts_at, m.status::text as status into ev from matches m where m.id = p_event;
  end if;
  if ev.id is null or not (app.is_admin() or app.coaches_ts(ev.team_season_id)) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if ev.status <> 'scheduled' or ev.starts_at <= now() or to_regclass('public.email_outbox') is null then return 0; end if;
  v_app := coalesce(app.email_setting('app_url'), 'https://app.afrofoot.club');
  for r in
    with pending as (
      select a.player_id from session_attendance a where p_kind = 'training' and a.session_id = p_event and a.availability = 'pending'
      union all
      select a.player_id from match_availability a where p_kind = 'game' and a.match_id = p_event and a.availability = 'pending'
    )
    select pr.id as profile_id, pr.email, pr.first_name, pr.locale
    from pending x
    join players pl on pl.id = x.player_id
    join profiles pr on pr.id = pl.profile_id
    join team_players tp on tp.player_id = x.player_id and tp.team_season_id = ev.team_season_id and tp.left_on is null
    where pr.status = 'active' and pr.email is not null and pr.reminder_emails and not app.player_blocked(pr.id)
  loop
    if app.queue_email('reminder_now', r.email, r.locale, jsonb_build_object(
         'name', coalesce(r.first_name, ''),
         'event', case when p_kind = 'game' then app.fill((select subject from email_templates where kind = 'label_game' and locale = case when r.locale in ('en','fi','fr','ar') then r.locale else 'en' end), jsonb_build_object('opponent', ev.label)) else ev.label end,
         'when', to_char(ev.starts_at at time zone 'Europe/Helsinki', 'DD.MM.YYYY HH24:MI')),
       ev.id, r.profile_id, v_app || '/me?m=' || to_char(ev.starts_at at time zone 'Europe/Helsinki', 'YYYY-MM') || '#ev-' || ev.id) then
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;
revoke all on function public.remind_no_replies(text, uuid) from public, anon;
grant execute on function public.remind_no_replies(text, uuid) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.100.0','feature','Who''s coming, and a new Events page',
  'Players see which teammates are coming to a training or game (names and answers only; notes stay with the coaches). Admin and coach Events are agenda cards with a replies bar, a phone-friendly replies sheet with search and one-tap in/out, and a Remind button that emails the players who have not replied (once per player per event).','2026-12-05')
on conflict (version) do nothing;


-- ===== 20260101000092_expense_receipts.sql =====
-- 0092 Receipts for expenses (release 0.101.0).
-- Admin → Finance → Expenses: upload a receipt (PDF or photo); the app reads the date, vendor, amount, VAT and a short English
-- description, the admin checks them and saves the expense with the receipt attached. Receipts are stored in the private,
-- admins-only bucket private-docs (migration 0009) under receipts/<uuid>.<ext>; only the path and file details are kept here.
-- New cost category "administration" (registry and bank fees, insurance, memberships of federations…), for the budget too.
-- Safe to run more than once.

alter table expenses
  add column if not exists vendor text,
  add column if not exists vat_cents int,
  add column if not exists receipt_name text,
  add column if not exists receipt_type text,
  add column if not exists read_from_receipt boolean not null default false;

alter table expenses drop constraint if exists expenses_vendor_len;
alter table expenses add constraint expenses_vendor_len check (vendor is null or char_length(vendor) between 1 and 120);
alter table expenses drop constraint if exists expenses_vat_range;
alter table expenses add constraint expenses_vat_range check (vat_cents is null or (vat_cents >= 0 and vat_cents <= amount_cents));
alter table expenses drop constraint if exists expenses_receipt_path_format;
alter table expenses add constraint expenses_receipt_path_format check (receipt_path is null or receipt_path ~ '^receipts/[0-9a-f-]{36}\.(pdf|jpg|png|webp)$');
alter table expenses drop constraint if exists expenses_receipt_name_len;
alter table expenses add constraint expenses_receipt_name_len check (receipt_name is null or char_length(receipt_name) between 1 and 160);
alter table expenses drop constraint if exists expenses_receipt_type_check;
alter table expenses add constraint expenses_receipt_type_check check (receipt_type is null or receipt_type in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp'));
alter table expenses drop constraint if exists expenses_receipt_complete;
alter table expenses add constraint expenses_receipt_complete check ((receipt_path is null) = (receipt_type is null));
create unique index if not exists expenses_receipt_path_key on expenses (receipt_path) where receipt_path is not null;

-- the new category, for expenses and the season budget
alter table expenses drop constraint if exists expenses_category_check;
alter table expenses add constraint expenses_category_check check (category in ('team_fees', 'field_booking', 'kits', 'league_fees', 'licences', 'administration', 'other'));
alter table season_budgets drop constraint if exists season_budgets_category_check;
alter table season_budgets add constraint season_budgets_category_check check (category in ('team_fees', 'field_booking', 'kits', 'league_fees', 'licences', 'administration', 'other'));

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.101.0','feature','Receipts for expenses',
  'Admin → Finance → Expenses: upload a receipt (PDF or photo) and the app reads the date, vendor, amount, VAT and an English description; check them and save. The receipt is kept with the expense (admins only) and the amount counts in the Finance overview. New cost category: Administration.','2026-12-09')
on conflict (version) do nothing;


-- ===== 20260101000093_mobilepay.sql =====
-- 0093 MobilePay (Vipps MobilePay ePayment API) and finding an invoice on the public payment page.
-- * online_payments: one row per MobilePay attempt for an invoice (payments row). Written only by the server with the
--   service role through the functions below; admins read them (Admin → Invoices → MobilePay).
-- * lookup_invoice: anyone (also a player whose sign-in is blocked for overdue fees) finds an open invoice by its
--   invoice number or reference number. It returns what is needed to pay, never a name.
-- * settle_online_payment: once MobilePay has captured the money, records it like an admin's "payment received"
--   (payment_receipts, migration 0056), so the invoice is paid automatically.

create table if not exists online_payments (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references payments(id) on delete restrict,
  provider text not null default 'mobilepay' check (provider in ('mobilepay')),
  reference text not null unique check (reference ~ '^[A-Za-z0-9-]{8,50}$'),
  amount_cents int not null check (amount_cents between 1 and 10000000),
  state text not null default 'created' check (state in ('created', 'authorized', 'captured', 'aborted', 'expired', 'cancelled', 'failed', 'refund_needed')),
  captured_cents int not null default 0 check (captured_cents between 0 and amount_cents),
  psp_reference text check (psp_reference is null or char_length(psp_reference) between 1 and 100),
  receipt_id uuid references payment_receipts(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists online_payments_payment_idx on online_payments (payment_id, created_at desc);
alter table online_payments enable row level security;
revoke all on online_payments from anon, authenticated;
grant select on online_payments to authenticated;
drop policy if exists admin_read on online_payments;
create policy admin_read on online_payments for select to authenticated using (app.is_admin());
drop trigger if exists audit on online_payments;
create trigger audit after insert or update or delete on online_payments for each row execute function app.audit();
drop trigger if exists touch_updated_at on online_payments;
create trigger touch_updated_at before update on online_payments for each row execute function app.touch_updated_at();

-- the webhook log of 0013 also takes MobilePay events (it already does) - nothing to change there.

-- Finds an invoice by its invoice number (2026-00012) or reference number (spaces ignored). Open, paid or nothing.
create or replace function public.lookup_invoice(p_code text)
returns table (payment_id uuid, invoice_number text, reference text, open_cents int, due_on date, is_paid boolean, overdue boolean)
language plpgsql stable security definer set search_path = public as $$
declare v text := upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g'));
begin
  if char_length(v) not between 3 and 30 then return; end if;
  return query
    select p.id, p.invoice_number, p.reference,
           case when p.status in ('pending', 'failed') then p.amount_cents - p.paid_cents else 0 end,
           p.due_on, p.status = 'paid',
           p.status in ('pending', 'failed') and p.due_on < (now() at time zone 'Europe/Helsinki')::date
      from payments p
     where p.status in ('pending', 'failed', 'paid')
       and (p.invoice_number = v or (v ~ '^[0-9]+$' and p.reference = ltrim(v, '0')) or (v ~ '^[0-9]+$' and p.reference = v))
     order by p.created_at desc
     limit 1;
end $$;
revoke all on function public.lookup_invoice(text) from public;
grant execute on function public.lookup_invoice(text) to anon, authenticated;

-- Starts an attempt for what is still owed on an open invoice. Server only (service role).
create or replace function public.begin_online_payment(p_payment uuid, p_reference text)
returns int language plpgsql security definer set search_path = public as $$
declare p payments; v_left int;
begin
  select * into p from payments where id = p_payment for update;
  if p.id is null then raise exception 'unknown payment' using errcode = '22023'; end if;
  if p.status not in ('pending', 'failed') then raise exception 'already paid' using errcode = 'check_violation'; end if;
  v_left := p.amount_cents - p.paid_cents;
  if v_left < 1 then raise exception 'nothing owed' using errcode = 'check_violation'; end if;
  insert into online_payments (payment_id, reference, amount_cents) values (p.id, p_reference, v_left);
  return v_left;
end $$;
revoke all on function public.begin_online_payment(uuid, text) from public, anon, authenticated;
grant execute on function public.begin_online_payment(uuid, text) to service_role;

-- Keeps the state MobilePay reports (not yet captured). A captured or refund-needed attempt is never changed back.
create or replace function public.mark_online_payment(p_reference text, p_state text, p_psp text default null)
returns text language plpgsql security definer set search_path = public as $$
declare o online_payments;
begin
  if p_state not in ('created', 'authorized', 'aborted', 'expired', 'cancelled', 'failed') then raise exception 'state' using errcode = '22023'; end if;
  select * into o from online_payments where reference = p_reference for update;
  if o.id is null then raise exception 'unknown reference' using errcode = '22023'; end if;
  if o.state in ('captured', 'refund_needed') then return o.state; end if;
  update online_payments set state = p_state, psp_reference = coalesce(nullif(p_psp, ''), psp_reference) where id = o.id;
  return p_state;
end $$;
revoke all on function public.mark_online_payment(text, text, text) from public, anon, authenticated;
grant execute on function public.mark_online_payment(text, text, text) to service_role;

-- Records money MobilePay captured. Idempotent per attempt. If the invoice was paid meanwhile (bank transfer), or more
-- was captured than is still owed, the attempt is marked refund_needed for an admin to refund in the MobilePay portal.
create or replace function public.settle_online_payment(p_reference text, p_captured int, p_psp text default null)
returns text language plpgsql security definer set search_path = public as $$
declare o online_payments; p payments; v_left int; v_amount int; v_receipt uuid; v_today date := (now() at time zone 'Europe/Helsinki')::date;
begin
  select * into o from online_payments where reference = p_reference for update;
  if o.id is null then raise exception 'unknown reference' using errcode = '22023'; end if;
  if o.state in ('captured', 'refund_needed') then return o.state; end if;
  if p_captured is null or p_captured < 1 or p_captured > o.amount_cents then raise exception 'captured amount' using errcode = '22023'; end if;
  select * into p from payments where id = o.payment_id for update;
  v_left := case when p.status in ('pending', 'failed') then p.amount_cents - p.paid_cents else 0 end;
  v_amount := least(p_captured, v_left);
  if v_amount > 0 then
    insert into payment_receipts (payment_id, amount_cents, paid_on, note)
      values (p.id, v_amount, v_today, left('MobilePay ' || o.reference, 200)) returning id into v_receipt;
    if v_amount = v_left then
      update payments set paid_cents = amount_cents, status = 'paid', paid_at = now(), provider = 'mobilepay', provider_ref = o.reference
       where id = p.id;
    else
      update payments set paid_cents = paid_cents + v_amount where id = p.id;
    end if;
  end if;
  update online_payments set state = case when p_captured > v_amount then 'refund_needed' else 'captured' end,
         captured_cents = p_captured, receipt_id = v_receipt, psp_reference = coalesce(nullif(p_psp, ''), psp_reference)
   where id = o.id;
  return case when p_captured > v_amount then 'refund_needed' else 'captured' end;
end $$;
revoke all on function public.settle_online_payment(text, int, text) from public, anon, authenticated;
grant execute on function public.settle_online_payment(text, int, text) to service_role;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.102.0','feature','Pay with MobilePay; find an invoice by its number',
  'The payment page finds an invoice by its invoice or reference number and shows the amount, the reference and the bank barcode. Invoices can be paid with MobilePay, there and on My membership; the invoice is then marked paid automatically.','2026-12-09')
on conflict (version) do nothing;


-- ===== 20260101000094_pitch_watch.sql =====
-- 0094 Pitch watch ("Kenttävahti", Admin → Pitch watch). Release 0.103.0.
-- The app's server checks the City of Helsinki football calendar (liikuntakauppa.hel.fi) every 30 minutes for the
-- pitches below and tells the chosen admins by email (SMS later) when a new free time appears.
--  * pitch_watch_settings: one row: on/off, how many weeks ahead, the shortest gap worth telling, the time windows per
--    weekday and how the last check went.
--  * pitch_watches: the pitches (city resource ids), e.g. Myllypuro Pallomylly whole / half a / half b.
--  * pitch_slots: the free times found ("free") and the club quota times "jaetaan myöhemmin" ("later"). Written only
--    by the server through record_pitch_scan; admins read them.
--  * pitch_alert_recipients: who is told, by email and/or SMS.
-- New email kind pitch_alert (needs 0048). Safe to run more than once.

create table if not exists pitch_watch_settings (
  id uuid primary key default gen_random_uuid(),
  singleton boolean not null default true unique check (singleton),   -- one row only
  enabled boolean not null default true,
  weeks_ahead int not null default 8 check (weeks_ahead between 1 and 12),
  min_minutes int not null default 60 check (min_minutes between 30 and 240),
  -- {"mon":[["17:00","22:30"]], …, "sun":[["09:00","21:00"]]}; a missing or empty day is not watched
  windows jsonb not null default '{}'::jsonb check (jsonb_typeof(windows) = 'object'),
  last_run_at timestamptz,
  last_ok_at timestamptz,
  last_error text check (last_error is null or char_length(last_error) <= 400),
  updated_at timestamptz not null default now()
);

-- each window HH:MM–HH:MM, start before end, at most 4 per day, only the 7 weekday keys
create or replace function app.pitch_windows_ok(p jsonb) returns boolean language sql immutable as $$
  select jsonb_typeof(p) = 'object'
     and not exists (select 1 from jsonb_object_keys(p) k where k not in ('mon','tue','wed','thu','fri','sat','sun'))
     and not exists (
       select 1 from jsonb_each(p) d
        where jsonb_typeof(d.value) <> 'array' or jsonb_array_length(d.value) > 4
           or exists (select 1 from jsonb_array_elements(d.value) w
                       where jsonb_typeof(w) <> 'array' or jsonb_array_length(w) <> 2
                          or (w ->> 0) !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
                          or (w ->> 1) !~ '^(([01][0-9]|2[0-3]):[0-5][0-9]|24:00)$'
                          or (w ->> 0) >= (w ->> 1)))
$$;
do $$ begin
  alter table pitch_watch_settings add constraint pitch_watch_settings_windows_ok check (app.pitch_windows_ok(windows));
exception when duplicate_object then null; end $$;

create table if not exists pitch_watches (
  id uuid primary key default gen_random_uuid(),
  location_id int not null check (location_id between 1 and 999999),
  location_name text check (location_name is null or char_length(location_name) <= 120),
  resource_id int not null unique check (resource_id between 1 and 999999),
  name text not null check (char_length(name) between 1 and 120),
  active boolean not null default true,
  last_scanned_at timestamptz,          -- the last check that read this pitch; null = never (no alert on the first)
  last_error text check (last_error is null or char_length(last_error) <= 400),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists pitch_slots (
  id uuid primary key default gen_random_uuid(),
  resource_id int not null references pitch_watches(resource_id) on delete cascade on update cascade,
  kind text not null check (kind in ('free', 'later')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  alerted_at timestamptz,
  check (ends_at > starts_at and ends_at - starts_at <= interval '24 hours'),
  unique (resource_id, kind, starts_at, ends_at)
);
create index if not exists pitch_slots_starts_idx on pitch_slots (starts_at);

create table if not exists pitch_alert_recipients (
  profile_id uuid primary key references profiles(id) on delete cascade,
  by_email boolean not null default true,
  by_sms boolean not null default false,
  created_at timestamptz not null default now()
);

alter table pitch_watch_settings enable row level security;
alter table pitch_watches enable row level security;
alter table pitch_slots enable row level security;
alter table pitch_alert_recipients enable row level security;
revoke all on pitch_watch_settings, pitch_watches, pitch_slots, pitch_alert_recipients from anon, authenticated;
grant select, update on pitch_watch_settings to authenticated;
grant select, insert, update, delete on pitch_watches to authenticated;
grant select on pitch_slots to authenticated;
grant select, insert, update, delete on pitch_alert_recipients to authenticated;

drop policy if exists admin_all on pitch_watch_settings;
create policy admin_all on pitch_watch_settings for all to authenticated using (app.is_admin()) with check (app.is_admin());
drop policy if exists admin_all on pitch_watches;
create policy admin_all on pitch_watches for all to authenticated using (app.is_admin()) with check (app.is_admin());
drop policy if exists admin_read on pitch_slots;
create policy admin_read on pitch_slots for select to authenticated using (app.is_admin());
-- only admins can be told (the alert links to the admin page)
drop policy if exists admin_all on pitch_alert_recipients;
create policy admin_all on pitch_alert_recipients for all to authenticated using (app.is_admin())
  with check (app.is_admin() and exists (select 1 from profiles p where p.id = profile_id and p.role in ('super_admin', 'club_admin') and p.status = 'active'));

drop trigger if exists audit on pitch_watch_settings;
create trigger audit after insert or update or delete on pitch_watch_settings for each row execute function app.audit();
drop trigger if exists audit on pitch_watches;
create trigger audit after insert or update or delete on pitch_watches for each row execute function app.audit();
drop trigger if exists audit on pitch_alert_recipients;
create trigger audit after insert or update or delete on pitch_alert_recipients for each row execute function app.audit();
drop trigger if exists touch_updated_at on pitch_watch_settings;
create trigger touch_updated_at before update on pitch_watch_settings for each row execute function app.touch_updated_at();
drop trigger if exists touch_updated_at on pitch_watches;
create trigger touch_updated_at before update on pitch_watches for each row execute function app.touch_updated_at();

-- defaults: the original tool's config (Myllypuro), weekday evenings and weekend days
insert into pitch_watch_settings (singleton, windows) values (true,
  '{"mon":[["17:00","22:30"]],"tue":[["17:00","22:30"]],"wed":[["17:00","22:30"]],"thu":[["17:00","22:30"]],"fri":[["17:00","22:30"]],"sat":[["09:00","21:00"]],"sun":[["09:00","21:00"]]}')
on conflict (singleton) do nothing;
insert into pitch_watches (location_id, location_name, resource_id, name) values
 (72, 'Myllypuro', 100, 'Myllypuron Pallomylly (koko)'),
 (72, 'Myllypuro', 101, 'Myllypuron Pallomylly osa a'),
 (72, 'Myllypuro', 102, 'Myllypuron Pallomylly osa b'),
 (72, 'Myllypuro', 301, 'Myllypuron tekonurmikenttä 4')
on conflict (resource_id) do nothing;

-- The server's check. p_results:
--  {"pitches":[{"resource_id":101,"ok":true,"slots":[{"kind":"free","starts_at":"2026-12-20T12:30:00+02:00","ends_at":"…"}]},
--              {"resource_id":102,"ok":false,"error":"timeout"}]}
-- Keeps the slots still seen, drops those gone (only for pitches read fine), and emails the recipients about the new
-- ones, except on a pitch's first check. Returns {"new":n,"emails":n,"sms":[{"phone":…,"text":…}]} (the server sends SMS).
create or replace function public.record_pitch_scan(p_results jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p jsonb; s jsonb; w pitch_watches; v_now timestamptz := clock_timestamp(); v_first boolean; v_new int := 0; v_ins boolean;
        v_errors text[] := '{}'; v_batch uuid := gen_random_uuid(); v_list text; v_count int; v_emails int := 0;
        v_app text; v_sms jsonb := '[]'::jsonb; r record; v_start timestamptz; v_end timestamptz;
begin
  if jsonb_typeof(p_results -> 'pitches') is distinct from 'array' then raise exception 'Bad scan' using errcode = '22023'; end if;
  for p in select * from jsonb_array_elements(p_results -> 'pitches') loop
    select * into w from pitch_watches where resource_id = (p ->> 'resource_id')::int;
    if w.id is null then continue; end if;
    if coalesce((p ->> 'ok')::boolean, false) then
      v_first := w.last_scanned_at is null;
      for s in select * from jsonb_array_elements(coalesce(p -> 'slots', '[]'::jsonb)) loop
        v_start := (s ->> 'starts_at')::timestamptz; v_end := (s ->> 'ends_at')::timestamptz;
        if v_end <= v_now then continue; end if;
        insert into pitch_slots (resource_id, kind, starts_at, ends_at, first_seen_at, last_seen_at, alerted_at)
        values (w.resource_id, s ->> 'kind', v_start, v_end, v_now, v_now, case when v_first then v_now end)
        on conflict (resource_id, kind, starts_at, ends_at) do update set last_seen_at = v_now
        returning (xmax = 0) into v_ins;
        if v_ins and not v_first then v_new := v_new + 1; end if;
      end loop;
      delete from pitch_slots where resource_id = w.resource_id and last_seen_at < v_now;
      update pitch_watches set last_scanned_at = v_now, last_error = null where id = w.id;
    else
      v_errors := v_errors || (w.name || ': ' || left(coalesce(p ->> 'error', 'failed'), 150));
      update pitch_watches set last_error = left(coalesce(p ->> 'error', 'failed'), 400) where id = w.id;
    end if;
  end loop;
  delete from pitch_slots where ends_at <= v_now;

  if v_new > 0 then
    select string_agg('• ' || w2.name || ': ' || to_char(x.starts_at at time zone 'Europe/Helsinki', 'Dy DD.MM.YYYY HH24:MI') || '–'
                      || to_char(x.ends_at at time zone 'Europe/Helsinki', 'HH24:MI')
                      || case when x.kind = 'later' then ' (jaetaan myöhemmin)' else '' end, E'\n' order by x.starts_at, w2.name),
           count(*)
      into v_list, v_count
      from pitch_slots x join pitch_watches w2 on w2.resource_id = x.resource_id
     where x.alerted_at is null;
    update pitch_slots set alerted_at = v_now where alerted_at is null;
    v_app := coalesce(app.email_setting('app_url'), 'https://app.afrofoot.club');
    for r in
      select pr.id, pr.email, pr.first_name, pr.locale, pr.phone, a.by_email, a.by_sms
        from pitch_alert_recipients a join profiles pr on pr.id = a.profile_id
       where pr.role in ('super_admin', 'club_admin') and pr.status = 'active'
    loop
      if r.by_email and r.email is not null and to_regprocedure('app.queue_email(text,text,text,jsonb,uuid,uuid,text)') is not null then
        if app.queue_email('pitch_alert', r.email, r.locale,
             jsonb_build_object('name', r.first_name, 'count', v_count, 'slots', v_list), v_batch, r.id, v_app || '/admin/pitches') then
          v_emails := v_emails + 1;
        end if;
      end if;
      if r.by_sms and r.phone is not null then
        v_sms := v_sms || jsonb_build_object('phone', regexp_replace(r.phone, '[ ()-]', '', 'g'),
                   'text', left('Afro Foot: ' || v_count || ' new pitch time(s)' || E'\n' || v_list, 600));
      end if;
    end loop;
  end if;

  update pitch_watch_settings set last_run_at = v_now,
         last_ok_at = case when cardinality(v_errors) = 0 then v_now else last_ok_at end,
         last_error = case when cardinality(v_errors) = 0 then null else left(array_to_string(v_errors, '; '), 400) end
   where singleton;
  return jsonb_build_object('new', v_new, 'emails', v_emails, 'sms', v_sms);
end $$;
revoke all on function public.record_pitch_scan(jsonb) from public, anon, authenticated;
grant execute on function public.record_pitch_scan(jsonb) to service_role;

-- a check that could not run at all (the city did not answer)
create or replace function public.record_pitch_scan_failure(p_error text) returns void
language sql security definer set search_path = public as $$
  update pitch_watch_settings set last_run_at = now(), last_error = left(coalesce(nullif(p_error, ''), 'failed'), 400) where singleton
$$;
revoke all on function public.record_pitch_scan_failure(text) from public, anon, authenticated;
grant execute on function public.record_pitch_scan_failure(text) to service_role;

do $outer$
begin
  if to_regclass('public.email_outbox') is null or to_regclass('public.email_templates') is null or to_regprocedure('app.queue_email(text,text,text,jsonb,uuid,uuid,text)') is null then
    raise notice 'email outbox (0048) not installed: pitch alert emails skipped';
    return;
  end if;
  alter table email_templates drop constraint if exists email_templates_kind_check;
  alter table email_templates add constraint email_templates_kind_check check (kind in ('reminder_3d', 'reminder_last', 'reminder_now', 'approved', 'request_alert', 'label_game', 'duplicate_alert', 'invoice_new', 'invoice_due_3d', 'invoice_due_today', 'invoice_overdue', 'pitch_alert'));
  alter table email_outbox drop constraint if exists email_outbox_kind_check;
  alter table email_outbox add constraint email_outbox_kind_check check (kind in ('reminder_3d', 'reminder_last', 'reminder_now', 'approved', 'request_alert', 'duplicate_alert', 'applicant', 'invoice_new', 'invoice_due_3d', 'invoice_due_today', 'invoice_overdue', 'pitch_alert'));
  insert into email_templates (kind, locale, subject, body, cta) values
   ('pitch_alert', 'en', 'Pitch watch: {count} new free time(s)', E'Hi {name},\n\nNew free times on the City of Helsinki football calendar:\n\n{slots}\n\nBook quickly in the city''s booking service; a free gap is not always bookable. "jaetaan myöhemmin" = club quota time to be allocated later.', 'Open pitch watch'),
   ('pitch_alert', 'fi', 'Kenttävahti: {count} uutta vapaata aikaa', E'Hei {name},\n\nHelsingin kaupungin jalkapallokalenteriin on tullut vapaita aikoja:\n\n{slots}\n\nVaraa nopeasti kaupungin varauspalvelusta; vapaa rako ei aina ole varattavissa.', 'Avaa kenttävahti'),
   ('pitch_alert', 'fr', 'Veille terrains : {count} nouveau(x) créneau(x) libre(s)', E'Bonjour {name},\n\nNouveaux créneaux libres dans le calendrier football de la Ville d’Helsinki :\n\n{slots}\n\nRéserve vite dans le service de réservation de la ville ; un créneau libre n’est pas toujours réservable. « jaetaan myöhemmin » = quota de club attribué plus tard.', 'Ouvrir la veille terrains'),
   ('pitch_alert', 'ar', 'مراقبة الملاعب: {count} موعد شاغر جديد', E'مرحبًا {name}،\n\nمواعيد شاغرة جديدة في تقويم كرة القدم لمدينة هلسنكي:\n\n{slots}\n\nاحجز بسرعة في خدمة الحجز التابعة للمدينة؛ الفراغ لا يكون دائمًا قابلًا للحجز. «jaetaan myöhemmin» = حصة أندية تُوزَّع لاحقًا.', 'فتح مراقبة الملاعب')
  on conflict (kind, locale) do update set subject = excluded.subject, body = excluded.body, cta = excluded.cta;
end $outer$;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.103.0','feature','Pitch watch',
  'Admin → Pitch watch checks the City of Helsinki football calendar every 30 minutes for the chosen pitches and times, lists the free times and emails the chosen admins when a new one appears.','2026-12-09')
on conflict (version) do nothing;


-- ===== 20260101000095_merge_keeps_logins.sql =====
-- 0095 Merging two accounts keeps both ways to sign in. Release 0.104.0.
-- Until now, merging (Admin → People → Merge accounts, 0065/0067/0078) deleted the removed account's login: a player
-- kept with their email account could no longer sign in with the phone number of their other account. Now the kept
-- login takes over what the removed one had and the kept one lacks:
--   * its email address (with its confirmation) together with its password, so "email + password" works;
--   * its phone number (with its confirmation), so "phone + code by text message" works;
--   * its Google / Facebook links.
-- An email or phone the kept login already has differently cannot be added (a login has one of each): the merge result
-- says so ("logins" -> "lost_email" / "lost_phone").
-- Also: two accounts with different names and no shared email or phone (a nickname, a second first name) can be merged
-- once an administrator confirms it is the same person; the merge log records "confirmed: <removed> = <kept>".
-- Safe to run more than once.

-- Moves the removed login's sign-in methods to the kept login and deletes the removed login. Only merge_accounts calls it.
create or replace function app.carry_logins(p_keep uuid, p_remove uuid) returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare ra auth.users; ka auth.users; out jsonb := '{}'; n int; has_ident boolean := to_regclass('auth.identities') is not null;
begin
  select * into ra from auth.users where id = p_remove for update;
  select * into ka from auth.users where id = p_keep for update;
  if ra.id is null or ka.id is null then
    delete from auth.users where id = p_remove;
    return out;
  end if;
  -- Google / Facebook (one link per provider)
  if has_ident then
    update auth.identities i set user_id = p_keep, updated_at = now()
     where i.user_id = p_remove and i.provider not in ('email', 'phone')
       and not exists (select 1 from auth.identities y where y.user_id = p_keep and y.provider = i.provider);
    get diagnostics n = row_count;
    if n > 0 then out := out || jsonb_build_object('providers', n); end if;
  end if;
  delete from auth.users where id = p_remove;

  if nullif(ra.email, '') is not null and lower(ra.email) is distinct from lower(nullif(ka.email, '')) then
    if nullif(ka.email, '') is null and not exists (select 1 from auth.users u where lower(u.email) = lower(ra.email) and u.id <> p_keep) then
      update auth.users set email = ra.email, email_confirmed_at = ra.email_confirmed_at, updated_at = now() where id = p_keep;
      if has_ident then
        insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
        select p_keep::text, p_keep, jsonb_build_object('sub', p_keep::text, 'email', ra.email, 'email_verified', ra.email_confirmed_at is not null, 'phone_verified', false), 'email', now(), now()
         where not exists (select 1 from auth.identities y where y.user_id = p_keep and y.provider = 'email');
      end if;
      out := out || jsonb_build_object('email', ra.email);
    else
      out := out || jsonb_build_object('lost_email', ra.email);
    end if;
  end if;
  if nullif(ra.phone, '') is not null and ltrim(ra.phone, '+') is distinct from ltrim(nullif(ka.phone, ''), '+') then
    if nullif(ka.phone, '') is null and not exists (select 1 from auth.users u where ltrim(u.phone, '+') = ltrim(ra.phone, '+') and u.id <> p_keep) then
      update auth.users set phone = ra.phone, phone_confirmed_at = ra.phone_confirmed_at, updated_at = now() where id = p_keep;
      if has_ident then
        insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
        select p_keep::text, p_keep, jsonb_build_object('sub', p_keep::text, 'phone', ra.phone, 'email_verified', false, 'phone_verified', ra.phone_confirmed_at is not null), 'phone', now(), now()
         where not exists (select 1 from auth.identities y where y.user_id = p_keep and y.provider = 'phone');
      end if;
      out := out || jsonb_build_object('phone', '+' || ltrim(ra.phone, '+'));
    else
      out := out || jsonb_build_object('lost_phone', '+' || ltrim(ra.phone, '+'));
    end if;
  end if;
  -- the password goes with the email address it was used with (a login made with a phone number only has a random,
  -- unknown password from the sign-in system)
  if out ? 'email' and coalesce(ra.encrypted_password, '') <> '' then
    update auth.users set encrypted_password = ra.encrypted_password, updated_at = now() where id = p_keep;
    out := out || jsonb_build_object('password', true);
  end if;
  return out;
end $$;
revoke all on function app.carry_logins(uuid, uuid) from public, anon, authenticated;

-- Profiles: the email is still set only by the sign-in system, or by a merge.
create or replace function app.guard_profiles() returns trigger language plpgsql security definer set search_path = public as $$
declare privileged user_role[] := array['super_admin','club_admin']::user_role[];
begin
  if auth.uid() is null then return new; end if;   -- service role / migrations
  -- 0095: a merge (merge_accounts, for this transaction) gives the kept account the other one's email
  if new.id is distinct from old.id or (new.email is distinct from old.email and coalesce(current_setting('app.merging', true), '') <> 'on') then
    raise exception 'id and email are managed by the authentication system' using errcode = '42501'; end if;
  if new.role is distinct from old.role or new.status is distinct from old.status then
    if not app.is_admin() then raise exception 'Only administrators can change role or status' using errcode = '42501'; end if;
    if (new.role = any(privileged) or old.role = any(privileged)) and not app.is_super() then
      raise exception 'Only a super administrator can manage administrator accounts' using errcode = '42501'; end if;
    if old.role = 'super_admin' and old.status = 'active' and (new.role <> 'super_admin' or new.status <> 'active')
       and (select count(*) from profiles where role = 'super_admin' and status = 'active') <= 1 then
      raise exception 'The last active super administrator cannot be removed' using errcode = '23514'; end if;
  end if;
  return new;
end $$;

-- The same merge as 0078, with the two changes above (marked 0095).
create or replace function public.merge_accounts(p_keep uuid, p_remove uuid, p_same_name boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  k profiles; r profiles; kp uuid; rp uuid; ks uuid; rs uuid; shared text; moved jsonb := '{}'; c text; fk record;
  logins jsonb;
begin
  if not app.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_keep is null or p_remove is null or p_keep = p_remove then raise exception 'choose two different accounts' using errcode = '22023'; end if;
  if p_remove = auth.uid() then raise exception 'you cannot merge away your own account' using errcode = '42501'; end if;
  select * into k from profiles where id = p_keep for update;
  select * into r from profiles where id = p_remove for update;
  if k.id is null or r.id is null then raise exception 'account not found' using errcode = 'P0002'; end if;
  if (k.role in ('super_admin', 'club_admin') or r.role in ('super_admin', 'club_admin')) and not app.is_super() then
    raise exception 'only a super administrator merges an administrator''s account' using errcode = '42501';
  end if;
  select min(x) into shared from app.account_contacts(p_keep) x where x in (select app.account_contacts(p_remove));
  -- 0078: no shared email or phone: only when the admin confirms it is the same person and both accounts carry the same name
  if shared is null and not coalesce(p_same_name, false) then raise exception 'the accounts share no email or phone number' using errcode = '22023'; end if;
  if shared is null then
    -- 0095: also two different names (e.g. a nickname), once the admin confirmed it is the same person
    shared := case when app.person_name(k.first_name, k.last_name) <> '' and app.person_name(k.first_name, k.last_name) = app.person_name(r.first_name, r.last_name)
                   then 'name: ' || trim(k.first_name || ' ' || k.last_name)
                   else left('confirmed: ' || trim(r.first_name || ' ' || r.last_name) || ' = ' || trim(k.first_name || ' ' || k.last_name), 200) end;
  end if;
  -- a sent or signed contract keeps its text and dates; only its player moves (app.guard_contract reads this, for this transaction)
  perform set_config('app.merging', 'on', true);

  select id into kp from players where profile_id = p_keep;
  select id into rp from players where profile_id = p_remove;
  select id into ks from staff_members where profile_id = p_keep;
  select id into rs from staff_members where profile_id = p_remove;

  -- ===== the player record =====
  if rp is not null and kp is null then
    update players set profile_id = p_keep, updated_at = now() where id = rp;
    moved := moved || jsonb_build_object('player', 1);
  elsif rp is not null then
    -- one row per team / game / training / season: the kept player's stays
    moved := moved || jsonb_build_object('team_players', app.repoint('team_players', 'player_id', rp, kp, 'team_season_id'));
    moved := moved || jsonb_build_object('match_availability', app.repoint('match_availability', 'player_id', rp, kp, 'match_id'));
    moved := moved || jsonb_build_object('session_attendance', app.repoint('session_attendance', 'player_id', rp, kp, 'session_id'));
    moved := moved || jsonb_build_object('match_squad', app.repoint('match_squad', 'player_id', rp, kp, 'match_id'));
    moved := moved || jsonb_build_object('match_player_stats', app.repoint('match_player_stats', 'player_id', rp, kp, 'match_id'));
    perform app.repoint('mvp_votes', 'voter_player_id', rp, kp, 'match_id');
    perform app.repoint('mvp_votes', 'candidate_player_id', rp, kp);
    moved := moved || jsonb_build_object('jersey_requests', app.repoint('jersey_requests', 'player_id', rp, kp, 'team_season_id', 'x.status = ''pending'' and y.status = ''pending'''));
    -- a season membership both have: the invoices of the other one move to the kept membership
    if app.has_column('payments', 'membership_id') then
      update payments pay set membership_id = y.id from memberships x join memberships y on y.player_id = kp and y.season_id = x.season_id
        where x.player_id = rp and pay.membership_id = x.id;
    end if;
    moved := moved || jsonb_build_object('memberships', app.repoint('memberships', 'player_id', rp, kp, 'season_id'));
    moved := moved || jsonb_build_object('payments', app.repoint('payments', 'player_id', rp, kp));
    moved := moved || jsonb_build_object('player_contracts', app.repoint('player_contracts', 'player_id', rp, kp));
    moved := moved || jsonb_build_object('event_tasks', app.repoint('event_tasks', 'player_id', rp, kp));
    foreach c in array array['player_enrolments.player_id', 'player_ratings.player_id', 'evaluations.player_id', 'development_goals.player_id',
      'match_events.player_id', 'match_events.assist_player_id', 'match_events.player_out_id', 'match_rotation_plan.player_on_id', 'match_rotation_plan.player_off_id'] loop
      perform app.repoint(split_part(c, '.', 1), split_part(c, '.', 2), rp, kp);
    end loop;
    -- the Palloliitto link: at most one per player
    if app.has_column('federation_players', 'player_id') then
      if app.has_rows('federation_players', 'player_id', array[kp]) then execute 'update federation_players set player_id = null where player_id = $1' using rp;
      else perform app.repoint('federation_players', 'player_id', rp, kp); end if;
    end if;
    -- contact details: fill the kept player's empty fields, then drop the other row
    if exists (select 1 from player_private where player_id = kp) then
      update player_private k2 set phone = coalesce(k2.phone, r2.phone), email = coalesce(k2.email, r2.email), address = coalesce(k2.address, r2.address),
        city = coalesce(k2.city, r2.city), emergency_name = coalesce(k2.emergency_name, r2.emergency_name), emergency_phone = coalesce(k2.emergency_phone, r2.emergency_phone),
        emergency_relation = coalesce(k2.emergency_relation, r2.emergency_relation), updated_at = now()
        from player_private r2 where k2.player_id = kp and r2.player_id = rp;
      delete from player_private where player_id = rp;
    else update player_private set player_id = kp where player_id = rp; end if;
    if app.has_column('player_medical', 'player_id') then
      if app.has_rows('player_medical', 'player_id', array[kp]) then execute 'delete from player_medical where player_id = $1' using rp;
      else execute 'update player_medical set player_id = $2 where player_id = $1' using rp, kp; end if;
    end if;
    -- the kept player's empty details, from the other record (only columns this database has)
    foreach c in array array['date_of_birth', 'nationality', 'position', 'secondary_position', 'preferred_foot', 'height_cm', 'weight_kg', 'bio', 'photo_path', 'profile_completed_at', 'joined_on'] loop
      if app.has_column('players', c) then
        execute format('update players k2 set %I = coalesce(k2.%I, r2.%I) from players r2 where k2.id = $1 and r2.id = $2', c, c, c) using kp, rp;
      end if;
    end loop;
    delete from players where id = rp;
    moved := moved || jsonb_build_object('player', 1);
  end if;

  -- ===== the coach record =====
  if rs is not null and ks is null then update staff_members set profile_id = p_keep, updated_at = now() where id = rs;
  elsif rs is not null then
    perform app.repoint('team_staff', 'staff_id', rs, ks, 'team_season_id');
    delete from staff_members where id = rs;
  end if;

  -- ===== the account's own rows =====
  perform app.repoint('conduct_consents', 'profile_id', p_remove, p_keep, 'version_id');
  if app.has_rows('content_editors', 'profile_id', array[p_keep]) then execute 'delete from content_editors where profile_id = $1' using p_remove;
  else perform app.repoint('content_editors', 'profile_id', p_remove, p_keep); end if;
  perform app.repoint('notifications', 'user_id', p_remove, p_keep);
  perform app.repoint('signin_events', 'profile_id', p_remove, p_keep);
  perform app.repoint('email_outbox', 'profile_id', p_remove, p_keep);
  -- every "done by" mark: each column of this database that points to an account and is emptied when the account goes
  for fk in select cl.relname::text as tbl, a.attname::text as col from pg_constraint co join pg_class cl on cl.oid = co.conrelid join pg_namespace ns on ns.oid = cl.relnamespace
      join pg_attribute a on a.attrelid = co.conrelid and a.attnum = any(co.conkey)
      where co.contype = 'f' and co.confrelid = 'public.profiles'::regclass and co.confdeltype = 'n' and ns.nspname = 'public'
        and (cl.relname::text, a.attname::text) not in (('players', 'profile_id'), ('staff_members', 'profile_id')) loop
    perform app.repoint(fk.tbl, fk.col, p_remove, p_keep);
  end loop;

  -- the kept account's empty fields; an active account stays active when the kept one was still waiting
  update profiles set phone = coalesce(phone, r.phone), avatar_path = coalesce(avatar_path, r.avatar_path),
    status = case when status = 'pending' and r.status = 'active' then 'active' else status end, updated_at = now()
    where id = p_keep;

  insert into account_merges (kept_profile_id, removed_profile_id, removed_name, removed_email, removed_phone, shared, moved)
    values (p_keep, p_remove, trim(r.first_name || ' ' || r.last_name), r.email::text, r.phone, shared, moved);
  -- 0095: the kept login takes over the removed one's ways to sign in, then the removed login goes (its profile with it)
  logins := app.carry_logins(p_keep, p_remove);
  update profiles set email = coalesce(email, r.email), updated_at = now() where id = p_keep;
  perform set_config('app.merging', 'off', true);
  return moved || jsonb_build_object('shared', shared, 'logins', logins);
end $$;
revoke all on function public.merge_accounts(uuid, uuid, boolean) from public, anon;
grant execute on function public.merge_accounts(uuid, uuid, boolean) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.104.0','feature','Merged accounts keep both ways to sign in',
  'When an admin merges two accounts of one person (Admin → People → Merge accounts), the account kept takes over the other one''s email address, password, phone number and Google or Facebook link, so the person signs in either way. Accounts with different names can be merged once the admin confirms it is the same person.','2026-12-12')
on conflict (version) do nothing;


-- ===== 20260101000096_merge_contracts.sql =====
-- 0096 Merging two accounts closes a duplicate contract by itself. Release 0.105.0.
-- A player may have a live contract (sent, signed by the player, or active) on each of their two accounts, for the same
-- dates. A player can only have one live contract for the same dates, so the merge stopped with "Both accounts have a live
-- contract for the same dates. Cancel one of them first". Now the merge settles it: the contract furthest along stays
-- (active, then signed by the player, then sent; on a tie the kept account's), and the other is cancelled (sent or signed by
-- the player) or ended on the merge day (active, with the reason written down). The texts and signatures stay as they were.
-- Safe to run more than once.

create or replace function app.settle_contract_overlaps(p_keep_player uuid, p_remove_player uuid) returns int
language plpgsql security definer set search_path = public as $$
declare pair record; a record; b record; loser record; n int := 0; live text[] := array['sent', 'player_signed', 'active'];
begin
  if to_regclass('public.player_contracts') is null then return 0; end if;
  for pair in
    select ka.id as keep_id, rb.id as remove_id
      from player_contracts ka join player_contracts rb on daterange(ka.starts_on, ka.ends_on, '[]') && daterange(rb.starts_on, rb.ends_on, '[]')
     where ka.player_id = p_keep_player and rb.player_id = p_remove_player and ka.status::text = any(live) and rb.status::text = any(live)
     order by ka.starts_on, rb.starts_on
  loop
    select id, status::text as status, starts_on, ends_on into a from player_contracts where id = pair.keep_id;
    select id, status::text as status, starts_on, ends_on into b from player_contracts where id = pair.remove_id;
    if not (a.status = any(live) and b.status = any(live)) then continue; end if;  -- closed in an earlier round
    loser := case when array_position(live, b.status) > array_position(live, a.status) then a else b end;
    if loser.status = 'active' then
      update player_contracts set status = 'terminated', terminated_on = greatest(loser.starts_on, least((now() at time zone 'Europe/Helsinki')::date, loser.ends_on)),
             termination_reason = 'Ended when two accounts of the same player were merged; the other contract for these dates stays.'
       where id = loser.id;
    else
      update player_contracts set status = 'cancelled' where id = loser.id;
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function app.settle_contract_overlaps(uuid, uuid) from public, anon, authenticated;

-- The same merge as 0095, with the step above (marked 0096).
create or replace function public.merge_accounts(p_keep uuid, p_remove uuid, p_same_name boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  k profiles; r profiles; kp uuid; rp uuid; ks uuid; rs uuid; shared text; moved jsonb := '{}'; c text; fk record;
  logins jsonb;
begin
  if not app.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_keep is null or p_remove is null or p_keep = p_remove then raise exception 'choose two different accounts' using errcode = '22023'; end if;
  if p_remove = auth.uid() then raise exception 'you cannot merge away your own account' using errcode = '42501'; end if;
  select * into k from profiles where id = p_keep for update;
  select * into r from profiles where id = p_remove for update;
  if k.id is null or r.id is null then raise exception 'account not found' using errcode = 'P0002'; end if;
  if (k.role in ('super_admin', 'club_admin') or r.role in ('super_admin', 'club_admin')) and not app.is_super() then
    raise exception 'only a super administrator merges an administrator''s account' using errcode = '42501';
  end if;
  select min(x) into shared from app.account_contacts(p_keep) x where x in (select app.account_contacts(p_remove));
  -- 0078: no shared email or phone: only when the admin confirms it is the same person and both accounts carry the same name
  if shared is null and not coalesce(p_same_name, false) then raise exception 'the accounts share no email or phone number' using errcode = '22023'; end if;
  if shared is null then
    -- 0095: also two different names (e.g. a nickname), once the admin confirmed it is the same person
    shared := case when app.person_name(k.first_name, k.last_name) <> '' and app.person_name(k.first_name, k.last_name) = app.person_name(r.first_name, r.last_name)
                   then 'name: ' || trim(k.first_name || ' ' || k.last_name)
                   else left('confirmed: ' || trim(r.first_name || ' ' || r.last_name) || ' = ' || trim(k.first_name || ' ' || k.last_name), 200) end;
  end if;
  -- a sent or signed contract keeps its text and dates; only its player moves (app.guard_contract reads this, for this transaction)
  perform set_config('app.merging', 'on', true);

  select id into kp from players where profile_id = p_keep;
  select id into rp from players where profile_id = p_remove;
  select id into ks from staff_members where profile_id = p_keep;
  select id into rs from staff_members where profile_id = p_remove;

  -- ===== the player record =====
  if rp is not null and kp is null then
    update players set profile_id = p_keep, updated_at = now() where id = rp;
    moved := moved || jsonb_build_object('player', 1);
  elsif rp is not null then
    -- one row per team / game / training / season: the kept player's stays
    moved := moved || jsonb_build_object('team_players', app.repoint('team_players', 'player_id', rp, kp, 'team_season_id'));
    moved := moved || jsonb_build_object('match_availability', app.repoint('match_availability', 'player_id', rp, kp, 'match_id'));
    moved := moved || jsonb_build_object('session_attendance', app.repoint('session_attendance', 'player_id', rp, kp, 'session_id'));
    moved := moved || jsonb_build_object('match_squad', app.repoint('match_squad', 'player_id', rp, kp, 'match_id'));
    moved := moved || jsonb_build_object('match_player_stats', app.repoint('match_player_stats', 'player_id', rp, kp, 'match_id'));
    perform app.repoint('mvp_votes', 'voter_player_id', rp, kp, 'match_id');
    perform app.repoint('mvp_votes', 'candidate_player_id', rp, kp);
    moved := moved || jsonb_build_object('jersey_requests', app.repoint('jersey_requests', 'player_id', rp, kp, 'team_season_id', 'x.status = ''pending'' and y.status = ''pending'''));
    -- a season membership both have: the invoices of the other one move to the kept membership
    if app.has_column('payments', 'membership_id') then
      update payments pay set membership_id = y.id from memberships x join memberships y on y.player_id = kp and y.season_id = x.season_id
        where x.player_id = rp and pay.membership_id = x.id;
    end if;
    moved := moved || jsonb_build_object('memberships', app.repoint('memberships', 'player_id', rp, kp, 'season_id'));
    moved := moved || jsonb_build_object('payments', app.repoint('payments', 'player_id', rp, kp));
    -- 0096: both have a live contract for the same dates: the one furthest along stays, the other is closed
    moved := moved || jsonb_build_object('contracts_closed', app.settle_contract_overlaps(kp, rp));
    moved := moved || jsonb_build_object('player_contracts', app.repoint('player_contracts', 'player_id', rp, kp));
    moved := moved || jsonb_build_object('event_tasks', app.repoint('event_tasks', 'player_id', rp, kp));
    foreach c in array array['player_enrolments.player_id', 'player_ratings.player_id', 'evaluations.player_id', 'development_goals.player_id',
      'match_events.player_id', 'match_events.assist_player_id', 'match_events.player_out_id', 'match_rotation_plan.player_on_id', 'match_rotation_plan.player_off_id'] loop
      perform app.repoint(split_part(c, '.', 1), split_part(c, '.', 2), rp, kp);
    end loop;
    -- the Palloliitto link: at most one per player
    if app.has_column('federation_players', 'player_id') then
      if app.has_rows('federation_players', 'player_id', array[kp]) then execute 'update federation_players set player_id = null where player_id = $1' using rp;
      else perform app.repoint('federation_players', 'player_id', rp, kp); end if;
    end if;
    -- contact details: fill the kept player's empty fields, then drop the other row
    if exists (select 1 from player_private where player_id = kp) then
      update player_private k2 set phone = coalesce(k2.phone, r2.phone), email = coalesce(k2.email, r2.email), address = coalesce(k2.address, r2.address),
        city = coalesce(k2.city, r2.city), emergency_name = coalesce(k2.emergency_name, r2.emergency_name), emergency_phone = coalesce(k2.emergency_phone, r2.emergency_phone),
        emergency_relation = coalesce(k2.emergency_relation, r2.emergency_relation), updated_at = now()
        from player_private r2 where k2.player_id = kp and r2.player_id = rp;
      delete from player_private where player_id = rp;
    else update player_private set player_id = kp where player_id = rp; end if;
    if app.has_column('player_medical', 'player_id') then
      if app.has_rows('player_medical', 'player_id', array[kp]) then execute 'delete from player_medical where player_id = $1' using rp;
      else execute 'update player_medical set player_id = $2 where player_id = $1' using rp, kp; end if;
    end if;
    -- the kept player's empty details, from the other record (only columns this database has)
    foreach c in array array['date_of_birth', 'nationality', 'position', 'secondary_position', 'preferred_foot', 'height_cm', 'weight_kg', 'bio', 'photo_path', 'profile_completed_at', 'joined_on'] loop
      if app.has_column('players', c) then
        execute format('update players k2 set %I = coalesce(k2.%I, r2.%I) from players r2 where k2.id = $1 and r2.id = $2', c, c, c) using kp, rp;
      end if;
    end loop;
    delete from players where id = rp;
    moved := moved || jsonb_build_object('player', 1);
  end if;

  -- ===== the coach record =====
  if rs is not null and ks is null then update staff_members set profile_id = p_keep, updated_at = now() where id = rs;
  elsif rs is not null then
    perform app.repoint('team_staff', 'staff_id', rs, ks, 'team_season_id');
    delete from staff_members where id = rs;
  end if;

  -- ===== the account's own rows =====
  perform app.repoint('conduct_consents', 'profile_id', p_remove, p_keep, 'version_id');
  if app.has_rows('content_editors', 'profile_id', array[p_keep]) then execute 'delete from content_editors where profile_id = $1' using p_remove;
  else perform app.repoint('content_editors', 'profile_id', p_remove, p_keep); end if;
  perform app.repoint('notifications', 'user_id', p_remove, p_keep);
  perform app.repoint('signin_events', 'profile_id', p_remove, p_keep);
  perform app.repoint('email_outbox', 'profile_id', p_remove, p_keep);
  -- every "done by" mark: each column of this database that points to an account and is emptied when the account goes
  for fk in select cl.relname::text as tbl, a.attname::text as col from pg_constraint co join pg_class cl on cl.oid = co.conrelid join pg_namespace ns on ns.oid = cl.relnamespace
      join pg_attribute a on a.attrelid = co.conrelid and a.attnum = any(co.conkey)
      where co.contype = 'f' and co.confrelid = 'public.profiles'::regclass and co.confdeltype = 'n' and ns.nspname = 'public'
        and (cl.relname::text, a.attname::text) not in (('players', 'profile_id'), ('staff_members', 'profile_id')) loop
    perform app.repoint(fk.tbl, fk.col, p_remove, p_keep);
  end loop;

  -- the kept account's empty fields; an active account stays active when the kept one was still waiting
  update profiles set phone = coalesce(phone, r.phone), avatar_path = coalesce(avatar_path, r.avatar_path),
    status = case when status = 'pending' and r.status = 'active' then 'active' else status end, updated_at = now()
    where id = p_keep;

  insert into account_merges (kept_profile_id, removed_profile_id, removed_name, removed_email, removed_phone, shared, moved)
    values (p_keep, p_remove, trim(r.first_name || ' ' || r.last_name), r.email::text, r.phone, shared, moved);
  -- 0095: the kept login takes over the removed one's ways to sign in, then the removed login goes (its profile with it)
  logins := app.carry_logins(p_keep, p_remove);
  update profiles set email = coalesce(email, r.email), updated_at = now() where id = p_keep;
  perform set_config('app.merging', 'off', true);
  return moved || jsonb_build_object('shared', shared, 'logins', logins);
end $$;
revoke all on function public.merge_accounts(uuid, uuid, boolean) from public, anon;
grant execute on function public.merge_accounts(uuid, uuid, boolean) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.105.0','fix','Merging closes a duplicate contract',
  'When both accounts of one player have a contract for the same dates, merging them keeps the contract furthest along (active, then signed, then sent) and closes the other one, instead of asking you to cancel it first.','2026-12-12')
on conflict (version) do nothing;


-- ===== 20260101000097_media_library.sql =====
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


-- ===== 20260101000098_match_lineups.sql =====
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


-- ===== 20260101000099_event_signups.sql =====
-- 0099 Editable events with sign-up, tryout dates and invitations (release 0.111.0).
--  * Club events (0034) can be opened for sign-up, with an optional closing time and number of places.
--    Members answer "I'm in" / "Can't" in the app; public events also take sign-ups from the website (name, email,
--    phone), through public.sign_up_for_event only. Both are kept in event_signups.
--  * A new kind of event, "tryout": its website sign-up is the tryout application form (tryout_requests.event_id), so
--    each application belongs to a tryout date. The club accepts or declines applicants in Admin → Requests.
--  * Emails (where the email outbox of 0048 is installed): a confirmation to each website sign-up and, the day before,
--    a reminder to everyone who signed up and to the accepted tryout applicants of that date.
-- Safe to run more than once.

-- ===== club events: tryout kind, sign-up settings =====
alter table club_events drop constraint if exists club_events_kind_check;
alter table club_events add constraint club_events_kind_check check (kind in ('meeting', 'social', 'tournament', 'camp', 'tryout', 'other'));
alter table club_events add column if not exists signup_open boolean not null default false;
alter table club_events add column if not exists signup_closes_at timestamptz;
alter table club_events add column if not exists signup_limit int;
alter table club_events drop constraint if exists club_events_signup_limit;
alter table club_events add constraint club_events_signup_limit check (signup_limit is null or signup_limit between 1 and 1000);
alter table club_events drop constraint if exists club_events_signup_closes;
alter table club_events add constraint club_events_signup_closes check (signup_closes_at is null or signup_closes_at <= ends_at);

-- ===== sign-ups =====
create table if not exists event_signups (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references club_events(id) on delete cascade,
  source text not null check (source in ('member', 'website')),
  profile_id uuid references profiles(id) on delete cascade,
  answer text not null default 'yes' check (answer in ('yes', 'no')),
  first_name text check (char_length(btrim(first_name)) between 1 and 80),
  last_name text check (char_length(btrim(last_name)) between 1 and 80),
  email citext check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 200),
  phone text check (phone is null or regexp_replace(phone, '[ ()-]', '', 'g') ~ '^\+[1-9][0-9]{6,14}$'),
  note text check (char_length(note) <= 500),
  locale text not null default 'en' check (locale in ('en', 'fi', 'fr', 'ar')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- a member answers as themselves; a website sign-up has a name and an email
  check ((source = 'member' and profile_id is not null) or (source = 'website' and profile_id is null and first_name is not null and last_name is not null and email is not null))
);
create unique index if not exists event_signups_member on event_signups (event_id, profile_id) where profile_id is not null;
create unique index if not exists event_signups_email on event_signups (event_id, lower(email::text)) where source = 'website';
create index if not exists event_signups_event on event_signups (event_id);
alter table event_signups enable row level security;
revoke all on event_signups from anon;
drop trigger if exists touch on event_signups;
create trigger touch before update on event_signups for each row execute function app.touch_updated_at();
drop trigger if exists audit on event_signups;
create trigger audit after insert or update or delete on event_signups for each row execute function app.audit('redact');

-- ===== tryout applications belong to a tryout date =====
alter table tryout_requests add column if not exists event_id uuid references club_events(id) on delete set null;
create index if not exists tryout_requests_event on tryout_requests (event_id);

-- Places taken: members and website sign-ups who said yes, and tryout applications that were not declined.
create or replace function app.event_taken(p_event uuid) returns int language sql stable security definer set search_path = public as $$
  select (select count(*) from event_signups s where s.event_id = p_event and s.answer = 'yes')::int
       + (select count(*) from tryout_requests r where r.event_id = p_event and r.status not in ('declined', 'archived'))::int
$$;
revoke all on function app.event_taken(uuid) from public;
-- the website's public_open_events calls it (a view's functions run as the visitor): a number of places, nothing else
grant execute on function app.event_taken(uuid) to anon, authenticated;

-- 'open', or why not: 'missing' | 'closed' | 'full'
create or replace function app.event_signup_state(p_event uuid) returns text language sql stable security definer set search_path = public as $$
  select case
    when e.id is null then 'missing'
    when e.status <> 'scheduled' or not e.signup_open or e.starts_at <= now() or (e.signup_closes_at is not null and e.signup_closes_at <= now()) then 'closed'
    when e.signup_limit is not null and app.event_taken(e.id) >= e.signup_limit then 'full'
    else 'open' end
  from (select 1) one left join club_events e on e.id = p_event
$$;
revoke all on function app.event_signup_state(uuid) from public, anon;
grant execute on function app.event_signup_state(uuid) to authenticated;

-- Members: their own answer, for an event they can see (club_events_read), while sign-up is open; a "yes" needs a place.
-- Admins may add, change and remove anyone at any time. The coaches of the team read their team's sign-ups.
drop policy if exists admin_all on event_signups;
create policy admin_all on event_signups for all to authenticated using (app.is_admin()) with check (app.is_admin());
drop policy if exists coach_read on event_signups;
create policy coach_read on event_signups for select to authenticated
  using (exists (select 1 from club_events e where e.id = event_id and e.team_season_id is not null and app.coaches_ts(e.team_season_id)));
drop policy if exists own_read on event_signups;
create policy own_read on event_signups for select to authenticated using (profile_id = auth.uid());
drop policy if exists own_insert on event_signups;
create policy own_insert on event_signups for insert to authenticated
  with check (source = 'member' and profile_id = auth.uid() and app.is_active() and exists (select 1 from club_events e where e.id = event_id));
drop policy if exists own_update on event_signups;
create policy own_update on event_signups for update to authenticated
  using (profile_id = auth.uid()) with check (source = 'member' and profile_id = auth.uid() and app.is_active());

create or replace function app.guard_event_signup() returns trigger language plpgsql security definer set search_path = public as $$
declare v_state text; v_kind text;
begin
  if tg_op = 'UPDATE' and (new.event_id, new.source, new.profile_id) is distinct from (old.event_id, old.source, old.profile_id) then
    raise exception 'A sign-up cannot be moved to another event or person' using errcode = 'check_violation';
  end if;
  if new.source = 'member' then
    select p.first_name, p.last_name into new.first_name, new.last_name from profiles p where p.id = new.profile_id;
    new.email := null; new.phone := null;
  end if;
  if auth.uid() is null or app.is_admin() then return new; end if;
  select kind into v_kind from club_events where id = new.event_id;
  if v_kind = 'tryout' then raise exception 'Tryouts take applications, not sign-ups' using errcode = 'check_violation'; end if;
  -- saying "no" stays possible while the event is open, even when it is full
  v_state := app.event_signup_state(new.event_id);
  if v_state = 'closed' or v_state = 'missing' then raise exception 'Sign-up is closed for this event' using errcode = 'check_violation'; end if;
  if new.answer = 'yes' and (tg_op = 'INSERT' or old.answer <> 'yes') and v_state = 'full' then
    raise exception 'This event is full' using errcode = 'check_violation';
  end if;
  return new;
end $$;
revoke all on function app.guard_event_signup() from public, anon, authenticated;
drop trigger if exists guard on event_signups;
create trigger guard before insert or update on event_signups for each row execute function app.guard_event_signup();

-- A tryout application for a date: only for an open, public tryout with places left (applicants cannot read events).
create or replace function app.check_tryout_event() returns trigger language plpgsql security definer set search_path = public as $$
declare e club_events;
begin
  if new.event_id is null or app.is_admin() then return new; end if;
  if tg_op = 'UPDATE' and new.event_id is not distinct from old.event_id then return new; end if;
  select * into e from club_events where id = new.event_id;
  if e.id is null or e.kind <> 'tryout' or not e.public then raise exception 'Not a tryout date' using errcode = 'check_violation'; end if;
  if app.event_signup_state(e.id) <> 'open' then raise exception 'This tryout is closed or full' using errcode = 'check_violation'; end if;
  return new;
end $$;
revoke all on function app.check_tryout_event() from public, anon, authenticated;
drop trigger if exists check_tryout_event on tryout_requests;
create trigger check_tryout_event before insert or update of event_id on tryout_requests for each row execute function app.check_tryout_event();

-- ===== the website =====
-- Public events open for sign-up (also the tryout dates): what a visitor needs to sign up. No names of who signed up.
create or replace view public_open_events as
select e.id, e.kind, e.title, e.description, e.starts_at, e.ends_at, e.signup_closes_at,
       case when e.signup_limit is null then null else greatest(e.signup_limit - app.event_taken(e.id), 0) end as spots_left,
       l.name as venue, l.address as venue_address, l.city, l.maps_url, t.name as team_name
from club_events e
left join locations l on l.id = e.location_id
left join team_seasons ts on ts.id = e.team_season_id
left join teams t on t.id = ts.team_id
where e.public and e.signup_open and e.status = 'scheduled' and e.starts_at > now()
  and (e.signup_closes_at is null or e.signup_closes_at > now())
  and (e.team_season_id is null or ts.is_public);
revoke all on public_open_events from public;
grant select on public_open_events to anon, authenticated;

/*
 * A sign-up from the website for a public event (not a tryout: those use the application form). Answers 'ok' also for
 * an email that already signed up, so nobody can find out who did; 'closed' or 'full' otherwise.
 */
create or replace function public.sign_up_for_event(p_event uuid, p_first text, p_last text, p_email text, p_phone text, p_note text, p_locale text default 'en')
returns text language plpgsql security definer set search_path = public as $$
declare e club_events; v_state text; v_id uuid; v_locale text := case when p_locale in ('en', 'fi', 'fr', 'ar') then p_locale else 'en' end;
begin
  -- the same rules as the table, checked first so a bad form gets an error whatever the event's state
  if char_length(btrim(coalesce(p_first, ''))) not between 1 and 80 or char_length(btrim(coalesce(p_last, ''))) not between 1 and 80 then raise exception 'invalid name' using errcode = '22023'; end if;
  if coalesce(btrim(p_email), '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(p_email) > 200 then raise exception 'invalid email' using errcode = '22023'; end if;
  if nullif(btrim(coalesce(p_phone, '')), '') is not null and regexp_replace(p_phone, '[ ()-]', '', 'g') !~ '^\+[1-9][0-9]{6,14}$' then raise exception 'phone needs the country code' using errcode = '22023'; end if;
  if char_length(coalesce(p_note, '')) > 500 then raise exception 'note too long' using errcode = '22023'; end if;
  select * into e from club_events where id = p_event;
  if e.id is null or not e.public or e.kind = 'tryout' or not exists (select 1 from public_open_events where id = e.id) then return 'closed'; end if;
  -- already signed up: the same answer, whether or not places are left (no probing)
  if exists (select 1 from event_signups where event_id = e.id and source = 'website' and lower(email::text) = lower(btrim(p_email))) then return 'ok'; end if;
  v_state := app.event_signup_state(e.id);
  if v_state <> 'open' then return v_state; end if;
  insert into event_signups (event_id, source, answer, first_name, last_name, email, phone, note, locale)
  values (e.id, 'website', 'yes', btrim(p_first), btrim(p_last), btrim(p_email), nullif(btrim(coalesce(p_phone, '')), ''), nullif(btrim(coalesce(p_note, '')), ''), v_locale)
  returning id into v_id;
  if to_regprocedure('app.queue_event_signup_email(uuid)') is not null then perform app.queue_event_signup_email(v_id); end if;
  return 'ok';
end $$;
revoke all on function public.sign_up_for_event(uuid, text, text, text, text, text, text) from public;
grant execute on function public.sign_up_for_event(uuid, text, text, text, text, text, text) to anon, authenticated;

-- ===== emails (with the email outbox of 0048) =====
do $outer$
begin
  if to_regclass('public.email_outbox') is null or to_regclass('public.email_templates') is null or to_regprocedure('app.queue_email(text,text,text,jsonb,uuid,uuid,text)') is null then
    raise notice 'email outbox (0048) not installed: sign-up emails skipped';
    return;
  end if;
  alter table email_templates drop constraint if exists email_templates_kind_check;
  alter table email_templates add constraint email_templates_kind_check check (kind in ('reminder_3d', 'reminder_last', 'reminder_now', 'approved', 'request_alert', 'label_game', 'duplicate_alert', 'invoice_new', 'invoice_due_3d', 'invoice_due_today', 'invoice_overdue', 'pitch_alert', 'event_signup', 'event_reminder'));
  alter table email_outbox drop constraint if exists email_outbox_kind_check;
  alter table email_outbox add constraint email_outbox_kind_check check (kind in ('reminder_3d', 'reminder_last', 'reminder_now', 'approved', 'request_alert', 'duplicate_alert', 'applicant', 'invoice_new', 'invoice_due_3d', 'invoice_due_today', 'invoice_overdue', 'pitch_alert', 'event_signup', 'event_reminder'));
  insert into email_templates (kind, locale, subject, body, cta) values
   ('event_signup', 'en', 'You are signed up: {event}', E'Hi {name},\n\nThanks for signing up. See you at:\n\n{event}\n{when}\n{place}\n\nIf you cannot come after all, just reply to this email.', 'Club calendar'),
   ('event_signup', 'fi', 'Ilmoittautuminen vastaanotettu: {event}', E'Hei {name},\n\nKiitos ilmoittautumisesta. Nähdään:\n\n{event}\n{when}\n{place}\n\nJos et pääsekään paikalle, vastaa tähän viestiin.', 'Seuran kalenteri'),
   ('event_signup', 'fr', 'Inscription confirmée : {event}', E'Bonjour {name},\n\nMerci pour ton inscription. Rendez-vous :\n\n{event}\n{when}\n{place}\n\nSi tu ne peux finalement pas venir, réponds simplement à cet e-mail.', 'Calendrier du club'),
   ('event_signup', 'ar', 'تم تسجيلك: {event}', E'مرحبًا {name}،\n\nشكرًا على التسجيل. نراك في:\n\n{event}\n{when}\n{place}\n\nإذا لم تتمكن من الحضور، يكفي الرد على هذه الرسالة.', 'تقويم النادي'),
   ('event_reminder', 'en', 'Tomorrow: {event}', E'Hi {name},\n\nA reminder: see you tomorrow.\n\n{event}\n{when}\n{place}\n\nIf you cannot come, please reply to this email.', 'Club calendar'),
   ('event_reminder', 'fi', 'Huomenna: {event}', E'Hei {name},\n\nMuistutus: nähdään huomenna.\n\n{event}\n{when}\n{place}\n\nJos et pääse, vastaathan tähän viestiin.', 'Seuran kalenteri'),
   ('event_reminder', 'fr', 'Demain : {event}', E'Bonjour {name},\n\nPetit rappel : rendez-vous demain.\n\n{event}\n{when}\n{place}\n\nSi tu ne peux pas venir, réponds à cet e-mail.', 'Calendrier du club'),
   ('event_reminder', 'ar', 'غدًا: {event}', E'مرحبًا {name}،\n\nتذكير: نراك غدًا.\n\n{event}\n{when}\n{place}\n\nإذا لم تتمكن من الحضور، يرجى الرد على هذه الرسالة.', 'تقويم النادي')
  on conflict (kind, locale) do update set subject = excluded.subject, body = excluded.body, cta = excluded.cta;
end $outer$;

-- the date, time and place of an event as text for an email (Helsinki time)
create or replace function app.event_email_vars(p_event uuid, p_name text) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('name', coalesce(nullif(btrim(p_name), ''), 'friend'), 'event', e.title,
    'when', to_char(e.starts_at at time zone 'Europe/Helsinki', 'DD.MM.YYYY HH24:MI') || '–' || to_char(e.ends_at at time zone 'Europe/Helsinki', 'HH24:MI'),
    'place', coalesce(concat_ws(', ', l.name, l.address, l.city), ''))
  from club_events e left join locations l on l.id = e.location_id where e.id = p_event
$$;
revoke all on function app.event_email_vars(uuid, text) from public, anon, authenticated;

create or replace function app.queue_event_signup_email(p_signup uuid) returns boolean language plpgsql security definer set search_path = public as $$
declare s event_signups;
begin
  if to_regprocedure('app.queue_email(text,text,text,jsonb,uuid,uuid,text)') is null then return false; end if;
  select * into s from event_signups where id = p_signup and source = 'website';
  if s.id is null then return false; end if;
  return app.queue_email('event_signup', s.email::text, s.locale, app.event_email_vars(s.event_id, s.first_name), s.id, null,
    coalesce(app.email_setting('site_url'), 'https://www.afrofoot.club') || '/calendar');
end $$;
revoke all on function app.queue_event_signup_email(uuid) from public, anon, authenticated;

/*
 * The day before (Helsinki dates): a reminder to members and website sign-ups who said yes, and to the accepted tryout
 * applicants of that date. Each person once per event (the outbox is unique per kind, sign-up and address).
 */
create or replace function app.queue_event_reminders(p_now timestamptz default now()) returns int language plpgsql security definer set search_path = public as $$
declare r record; n int := 0; v_tomorrow date := (p_now at time zone 'Europe/Helsinki')::date + 1; v_site text;
begin
  if to_regprocedure('app.queue_email(text,text,text,jsonb,uuid,uuid,text)') is null then return 0; end if;
  v_site := coalesce(app.email_setting('site_url'), 'https://www.afrofoot.club') || '/calendar';
  for r in
    select s.id as ref, s.event_id, coalesce(s.email::text, p.email::text) as email, coalesce(s.first_name, p.first_name) as name,
           case when s.source = 'member' then p.locale else s.locale end as locale, s.profile_id
    from event_signups s join club_events e on e.id = s.event_id left join profiles p on p.id = s.profile_id
    where s.answer = 'yes' and e.status = 'scheduled' and (e.starts_at at time zone 'Europe/Helsinki')::date = v_tomorrow
    union all
    select t.id, t.event_id, t.email::text, t.first_name, t.locale, null
    from tryout_requests t join club_events e on e.id = t.event_id
    where t.status = 'accepted' and e.status = 'scheduled' and (e.starts_at at time zone 'Europe/Helsinki')::date = v_tomorrow
  loop
    if app.queue_email('event_reminder', r.email, r.locale, app.event_email_vars(r.event_id, r.name), r.ref, r.profile_id, v_site) then n := n + 1; end if;
  end loop;
  return n;
end $$;
revoke all on function app.queue_event_reminders(timestamptz) from public, anon, authenticated;

do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('afrofoot-event-reminders', '7 15 * * *', 'select app.queue_event_reminders();');   -- 17:07 / 18:07 Helsinki
  end if;
exception when others then raise notice 'Could not schedule the event reminders (%). Enable pg_cron under Database > Extensions and run this file again.', sqlerrm;
end $$;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.111.0','feature','Edit events, sign-ups and tryout invitations',
  'Club events can be edited after they are published (date, time, place, text) and opened for sign-up, with a closing time and a number of places: members answer in the app and public events take sign-ups on the website. Tryout dates take applications from the website and the tryout poster has a QR code to them; applicants are accepted with an email invitation and a ready WhatsApp message, and everyone gets a reminder the day before.','2026-12-14')
on conflict (version) do nothing;


-- ===== 20260101000100_player_pass.sql =====
-- 0100 Player pass (release 0.113.0): a digital club pass for each player, with the club crest, the player's photo,
-- name, shirt number, team, season and the player's ID in the Palloliitto results service (TASO), which links a
-- player record to federation_players (set by an administrator, migration 0011).
--  * Players read their own pass. They cannot read federation_players itself (admins and coaches only), so the pass
--    comes from public.player_pass, which returns only the caller's own row.
--  * Admins read any player's pass (with the authenticator code, app.is_admin()).
-- No birth date, contact details or fees: the pass is meant to be shown and shared.
-- Safe to run more than once.

create or replace function public.player_pass(p_player uuid default null)
returns table (
  player_id uuid, first_name text, last_name text, "position" text, photo_path text, joined_on date, nationality text[],
  taso_id text, team_name text, jersey_number int, season_name text, has_account boolean
)
language plpgsql stable security definer set search_path = public as $$
declare v_player uuid;
begin
  if auth.uid() is null then raise exception 'Sign in to see a player pass' using errcode = '42501'; end if;
  if p_player is null then
    select p.id into v_player from players p where p.profile_id = auth.uid();
  elsif app.is_admin() then
    v_player := p_player;
  else
    -- a player asking for their own record by id is fine; anyone else's is not
    select p.id into v_player from players p where p.id = p_player and p.profile_id = auth.uid();
    if v_player is null then raise exception 'Only admins see other players'' passes' using errcode = '42501'; end if;
  end if;
  if v_player is null then return; end if;
  return query
    select p.id, p.first_name, p.last_name, p.position::text, p.photo_path, p.joined_on, p.nationality,
      (select f.external_id from federation_players f where f.player_id = p.id limit 1),
      cur.team_name, cur.jersey_number, cur.season_name, p.profile_id is not null
    from players p
    left join lateral (
      -- this season's team: the one with a shirt number first, then by name
      select t.name as team_name, tp.jersey_number, s.name as season_name
      from team_players tp
      join team_seasons ts on ts.id = tp.team_season_id
      join teams t on t.id = ts.team_id
      join seasons s on s.id = ts.season_id
      where tp.player_id = p.id and tp.left_on is null and s.is_current
      order by tp.jersey_number is null, t.name
      limit 1
    ) cur on true
    where p.id = v_player;
end $$;
revoke all on function public.player_pass(uuid) from public, anon;
grant execute on function public.player_pass(uuid) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.113.0','feature','Player pass',
  'Every player has a digital club pass on their profile: the club crest, their photo, name, shirt number, team, season and their FA ID from Palloliitto, with a QR code. Players can save it to their phone; admins see each player''s FA ID and pass.','2026-12-15')
on conflict (version) do nothing;


-- ===== 20260101000101_player_fa_id.sql =====
-- 0101 The player's FA ID (release 0.114.0). The player pass (0100) showed the player's id in the Palloliitto results
-- service (federation_players.external_id), which is not the number the club and the FA use: the player's number in
-- TASO, Palloliitto's registration system (e.g. 35318892), which the results service does not send. It is now kept on
-- the player record, typed in by an admin from TASO (Joukkue → Pelaajat).
--  * players.fa_id: digits only (5–10), one record per number. Admins set it; players cannot (restrict_columns keeps
--    their own updates to the fields they may edit, and fa_id is not one of them).
--  * public.player_pass returns fa_id (in place of the results-service id).
-- Safe to run more than once.

alter table players add column if not exists fa_id text;
alter table players drop constraint if exists players_fa_id_format;
alter table players add constraint players_fa_id_format check (fa_id is null or fa_id ~ '^[0-9]{5,10}$');
create unique index if not exists players_fa_id_key on players (fa_id) where fa_id is not null;

drop function if exists public.player_pass(uuid);
create function public.player_pass(p_player uuid default null)
returns table (
  player_id uuid, first_name text, last_name text, "position" text, photo_path text, joined_on date, nationality text[],
  fa_id text, team_name text, jersey_number int, season_name text, has_account boolean
)
language plpgsql stable security definer set search_path = public as $$
declare v_player uuid;
begin
  if auth.uid() is null then raise exception 'Sign in to see a player pass' using errcode = '42501'; end if;
  if p_player is null then
    select p.id into v_player from players p where p.profile_id = auth.uid();
  elsif app.is_admin() then
    v_player := p_player;
  else
    select p.id into v_player from players p where p.id = p_player and p.profile_id = auth.uid();
    if v_player is null then raise exception 'Only admins see other players'' passes' using errcode = '42501'; end if;
  end if;
  if v_player is null then return; end if;
  return query
    select p.id, p.first_name, p.last_name, p.position::text, p.photo_path, p.joined_on, p.nationality,
      p.fa_id, cur.team_name, cur.jersey_number, cur.season_name, p.profile_id is not null
    from players p
    left join lateral (
      select t.name as team_name, tp.jersey_number, s.name as season_name
      from team_players tp
      join team_seasons ts on ts.id = tp.team_season_id
      join teams t on t.id = ts.team_id
      join seasons s on s.id = ts.season_id
      where tp.player_id = p.id and tp.left_on is null and s.is_current
      order by tp.jersey_number is null, t.name
      limit 1
    ) cur on true
    where p.id = v_player;
end $$;
revoke all on function public.player_pass(uuid) from public, anon;
grant execute on function public.player_pass(uuid) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.114.0','fix','Remember this device; the FA ID on the player pass',
  'Admins can tick "Remember this device for 7 days" on the two-step sign-in. The player pass now shows the player''s FA ID, the number in TASO (Palloliitto''s registration system), instead of the id used by the results service. Admins add it to each player record in Player records.','2026-12-15')
on conflict (version) do nothing;


-- ===== 20260101000102_remove_social_post.sql =====
-- 0102 Remove a social post that went out with wrong information (release 0.115.0). Admin → Website → Social media →
-- a posted post → Remove. The app deletes it on the platform where the platform allows it (Facebook, X, LinkedIn);
-- Instagram and TikTok posts are deleted by the admin in the app, then marked here. The post stays in the list as
-- "removed", with when, by whom and how; optionally the news article goes back to draft (off the website).
--  * social_posts.status 'removed' (only from 'posted'), removed_at, removed_by, removed_how ('platform' | 'by_hand').
--  * public.mark_social_removed(post, how, unpublish): admins only (two-step sign-in, app.is_admin), through the same
--    one-transaction switch as mark_social_posted (0081), so app.guard_social_post still refuses every other change.
--  * A removed post no longer counts for "one post per article and platform", so the corrected one can be posted.
-- Safe to run more than once.

alter table social_posts drop constraint if exists social_posts_status_check;
alter table social_posts add constraint social_posts_status_check check (status in ('waiting', 'scheduled', 'posting', 'posted', 'failed', 'cancelled', 'removed'));
alter table social_posts add column if not exists removed_at timestamptz;
alter table social_posts add column if not exists removed_by uuid references profiles(id) on delete set null;
alter table social_posts add column if not exists removed_how text;
alter table social_posts drop constraint if exists social_posts_removed_how;
alter table social_posts add constraint social_posts_removed_how check (removed_how is null or removed_how in ('platform', 'by_hand'));
alter table social_posts drop constraint if exists social_posts_removed_state;
alter table social_posts add constraint social_posts_removed_state check ((status = 'removed') = (removed_at is not null and removed_how is not null));

drop index if exists social_posts_one_per_platform;
create unique index social_posts_one_per_platform on social_posts (news_post_id, platform) where status not in ('cancelled', 'removed');

-- p_how: 'platform' (the app deleted it there) or 'by_hand' (the admin deleted it in the app); p_unpublish: the news
-- article goes back to draft as well. Returns the news article's id.
create or replace function public.mark_social_removed(p_id uuid, p_how text, p_unpublish boolean default false) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_news uuid;
begin
  if not app.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  if p_how is null or p_how not in ('platform', 'by_hand') then raise exception 'how: platform or by_hand' using errcode = '22023'; end if;
  perform set_config('app.social_manual', 'on', true);
  update social_posts set status = 'removed', removed_at = now(), removed_by = auth.uid(), removed_how = p_how
   where id = p_id and status = 'posted'
   returning news_post_id into v_news;
  perform set_config('app.social_manual', 'off', true);
  if v_news is null then raise exception 'not a posted post' using errcode = 'P0002'; end if;
  if p_unpublish then update news_posts set status = 'draft' where id = v_news and status = 'published'; end if;
  return v_news;
end $$;
revoke all on function public.mark_social_removed(uuid, text, boolean) from public, anon;
grant execute on function public.mark_social_removed(uuid, text, boolean) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.115.0','feature','Remove a social post',
  'Admin → Website → Social media: a post that went out with wrong information can be removed. Facebook, X and LinkedIn posts are deleted by the app; Instagram and TikTok posts are deleted in the app and then marked as removed. The news article can be taken off the website at the same time, and the corrected post can go out again.','2026-12-16')
on conflict (version) do nothing;


-- ===== 20260101000103_pass_photo_frame.sql =====
-- 0103 Adjust the photo on the player pass (release 0.116.0): zoom, position, opacity, colour boost and tone, like the
-- announcement posters' photo controls. Saved on the player record, because the pass is drawn whenever it is opened.
--  * players.photo_zoom (100–200 %), photo_x / photo_y (the focus point, 0–100 %), photo_opacity (30–100 %),
--    photo_vivid (colour boost, 0–100), photo_tone ('natural' | 'green' | 'mono'). Empty = the defaults (the pass picks the
--    face automatically, full opacity, a light colour boost, natural colours).
--  * The player may set these on their own record (like their photo): restrict_columns lists them; admins set them too.
-- Safe to run more than once.

alter table players add column if not exists photo_zoom int;
alter table players add column if not exists photo_x int;
alter table players add column if not exists photo_y int;
alter table players add column if not exists photo_opacity int;
alter table players add column if not exists photo_vivid int;
alter table players add column if not exists photo_tone text;
alter table players drop constraint if exists players_photo_frame;
alter table players add constraint players_photo_frame check (
  (photo_zoom is null or photo_zoom between 100 and 200)
  and (photo_x is null or photo_x between 0 and 100) and (photo_y is null or photo_y between 0 and 100)
  and (photo_opacity is null or photo_opacity between 30 and 100)
  and (photo_vivid is null or photo_vivid between 0 and 100)
  and (photo_tone is null or photo_tone in ('natural', 'green', 'mono')));

-- the player's own editable fields (0073) plus the photo framing
drop trigger if exists restrict_cols on players;
create trigger restrict_cols before update on players for each row
  execute function app.restrict_columns('preferred_foot','height_cm','weight_kg','bio','photo_path','show_publicly','website_hidden','date_of_birth',
    'photo_zoom','photo_x','photo_y','photo_opacity','photo_vivid','photo_tone','updated_at');

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.116.0','feature','Adjust the photo on the pass and the tryout poster',
  'The photo on the player pass can be zoomed, moved, faded and given more colour or another tone, by the player on their profile or by an admin. The tryout poster''s background photo gets the same zoom, drag-to-move, opacity and colour controls as the announcement posters.','2026-12-16')
on conflict (version) do nothing;


-- ===== 20260101000104_match_streams.sql =====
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


-- ===== 20260101000105_live_posts.sql =====
-- 0105 "We're LIVE" posts at kick-off (release 0.118.0). When a club game is streamed (its own Veo link, migration 0104,
-- or the club's YouTube channel, site setting "live"), a short post is queued for each switched-on platform (site setting
-- "social_posting", migration 0071) at kick-off, with the link to the game's page on the website. The 10-minute
-- publisher sends it like the other posts; for the YouTube channel the app first checks that the channel is really live
-- and waits until it is (an hour after kick-off at most, then it does not post).
--  * social_posts: a post is about a news article or about a game (match_external_id), never both.
--  * One LIVE post per game and platform. A post an admin cancelled or removed is not queued again.
--  * app.queue_live_posts(), run before every 10-minute publisher call: queues the games of the next two days, moves
--    the time of a waiting post when the kick-off changes, cancels a waiting post when the game is no longer streamed
--    (or cancelled), or when the admin switched the LIVE posts off.
--  * Site setting "live_posts" ({"on": true}, not public): Admin → Palloliitto → Live streams switches it.
-- Safe to run more than once. Needs migrations 0071 and 0104.
do $$ begin
  if to_regclass('public.match_streams') is null or to_regprocedure('public.claim_social_posts(text[],integer)') is null then
    raise exception 'Install migrations 0071 (social publishing) and 0104 (live streams) first';
  end if;
end $$;

alter table social_posts alter column news_post_id drop not null;
alter table social_posts add column if not exists match_external_id text references federation_matches(external_id) on delete cascade;
alter table social_posts drop constraint if exists social_posts_subject;
alter table social_posts add constraint social_posts_subject check (num_nonnulls(news_post_id, match_external_id) = 1);
create unique index if not exists social_posts_one_live_per_platform on social_posts (match_external_id, platform)
  where match_external_id is not null and status not in ('cancelled', 'removed');

insert into site_settings (key, value, is_public) values ('live_posts', '{"on": true}', false)
on conflict (key) do nothing;

create or replace function app.queue_live_posts(p_site_url text default 'https://www.afrofoot.club') returns int
language plpgsql security definer set search_path = public as $$
declare
  v_on boolean := coalesce((select (value ->> 'on')::boolean from site_settings where key = 'live_posts'), false);
  v_channel boolean := coalesce((select value ->> 'youtube_channel' ~ '^UC[\w-]{22}$' from site_settings where key = 'live'), false);
  v_sp jsonb := coalesce((select value from site_settings where key = 'social_posting'), '{}');
  v_site text := rtrim(coalesce(nullif(p_site_url, ''), 'https://www.afrofoot.club'), '/');
  g record; v_p text; v_cap text; v_link text; n int := 0;
begin
  -- waiting LIVE posts of games that are no longer streamed, cancelled, or with the LIVE posts switched off
  update social_posts s set status = 'cancelled', error = 'Not posted: the game is no longer streamed, or LIVE posts are off.'
   where s.match_external_id is not null and s.status in ('waiting', 'scheduled')
     and (not v_on or not exists (
       select 1 from federation_matches m
        where m.external_id = s.match_external_id and m.kickoff_at is not null and coalesce(m.status, 'fixture') = 'fixture'
          and (v_channel or exists (select 1 from match_streams ms where ms.match_external_id = m.external_id))));
  if not v_on then return 0; end if;
  -- a kick-off that moved: the waiting post moves with it
  update social_posts s set post_at = m.kickoff_at
    from federation_matches m
   where m.external_id = s.match_external_id and s.status in ('waiting', 'scheduled') and s.post_at is distinct from m.kickoff_at;
  for g in
    select m.external_id, m.home_name, m.away_name, m.kickoff_at
      from federation_matches m
      join federation_competitions c on c.external_id = m.competition_external_id and c.show_publicly
     where m.kickoff_at between now() - interval '30 minutes' and now() + interval '2 days'
       and coalesce(m.status, 'fixture') = 'fixture'
       and exists (select 1 from federation_teams t where t.is_club and t.external_id in (m.home_external_id, m.away_external_id))
       and (v_channel or exists (select 1 from match_streams ms where ms.match_external_id = m.external_id))
  loop
    v_link := v_site || '/results/' || g.external_id;
    foreach v_p in array array['facebook', 'instagram', 'linkedin', 'x'] loop
      continue when coalesce((v_sp ->> v_p)::boolean, false) is not true;
      continue when exists (select 1 from social_posts where match_external_id = g.external_id and platform = v_p);
      v_cap := case v_p
        when 'instagram' then format(E'🔴 LIVE NOW: %s – %s\nWatch the game live, link in bio.\nKatso ottelu suorana, linkki biossa.\n#afrofootclub #football #jalkapallo', g.home_name, g.away_name)
        when 'x' then format(E'🔴 LIVE NOW: %s – %s\nWatch live / Katso suorana: %s\n#afrofootclub', left(g.home_name, 60), left(g.away_name, 60), v_link)
        else format(E'🔴 LIVE NOW: %s – %s\nWatch the game live / Katso ottelu suorana:\n%s\n#afrofootclub #football #jalkapallo', g.home_name, g.away_name, v_link) end;
      insert into social_posts (match_external_id, platform, caption, status, post_at)
      values (g.external_id, v_p, left(v_cap, 2200), 'waiting', g.kickoff_at);
      n := n + 1;
    end loop;
  end loop;
  return n;
end $$;
revoke all on function app.queue_live_posts(text) from public, anon, authenticated;

-- for the app (service role): when a stream, the channel or the switch is saved, and in the publisher's own run
create or replace function public.queue_live_posts(p_site_url text default 'https://www.afrofoot.club') returns int
language sql security definer set search_path = public as $$ select app.queue_live_posts(p_site_url) $$;
revoke all on function public.queue_live_posts(text) from public, anon, authenticated;
grant execute on function public.queue_live_posts(text) to service_role;

-- the 10-minute job (0071) queues the LIVE posts first
create or replace function app.ping_social_publisher() returns bigint language plpgsql security definer set search_path = public as $$
declare k text := app.vault_secret('cron_secret'); rid bigint;
begin
  begin perform public.queue_live_posts(); exception when others then raise notice 'LIVE posts not queued: %', sqlerrm; end;
  if k is null or to_regprocedure('net.http_get(text,jsonb,jsonb,integer)') is null then return null; end if;
  if not exists (select 1 from social_posts where status in ('waiting', 'scheduled', 'posting') and post_at <= now() and post_at > now() - interval '3 days') then return null; end if;
  execute 'select net.http_get(url := $1, params := $2, headers := $3, timeout_milliseconds := 60000)' into rid
    using rtrim(coalesce(app.vault_secret('app_url'), 'https://app.afrofoot.club'), '/') || '/api/social/publish', '{}'::jsonb,
          jsonb_build_object('Authorization', 'Bearer ' || k);
  return rid;
end $$;
revoke all on function app.ping_social_publisher() from public, anon, authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.118.0','feature','"We''re LIVE" posts at kick-off',
  'When a club game is streamed (its Veo link or the club''s YouTube channel), the app posts "LIVE NOW" with the link to the game''s page on the website to the switched-on social media accounts at kick-off. For the YouTube channel it waits until the stream has really started. Admin → Palloliitto → Live streams switches it on or off; the posts are listed under Website → Social media, where they can be posted now or cancelled before they go out.','2026-12-17')
on conflict (version) do nothing;


-- ===== 20260101000106_rejoin_replies.sql =====
-- 0106 A player added back to a team can reply to its trainings and games (release 0.118.2). Until now the reply rows
-- (session_attendance, match_availability) of upcoming events were only made when a player was inserted into a team
-- (trigger roster_backfill, migration 0007). Adding someone who had left reopens their old row (left_on back to null),
-- an update, so they saw the team's events but had no "I'm in / Can't come" buttons. Likewise an event moved to another
-- team kept only the old team's rows.
--  * roster_backfill now also runs when a player's row is reopened or moved to another team season.
--  * seed_attendance / seed_availability now also run when a training or game moves to another team season (the old
--    team's answers stay).
--  * Once: every player on a team gets the missing rows of its upcoming scheduled trainings and games.
-- Safe to run more than once.

drop trigger if exists roster_backfill on team_players;
create trigger roster_backfill after insert or update of left_on, team_season_id on team_players for each row
  execute function app.roster_join_backfill();

drop trigger if exists seed_attendance_moved on training_sessions;
create trigger seed_attendance_moved after update of team_season_id on training_sessions for each row
  when (old.team_season_id is distinct from new.team_season_id) execute function app.seed_session_attendance();
drop trigger if exists seed_availability_moved on matches;
create trigger seed_availability_moved after update of team_season_id on matches for each row
  when (old.team_season_id is distinct from new.team_season_id) execute function app.seed_match_availability();

insert into session_attendance (session_id, player_id)
select s.id, tp.player_id from training_sessions s join team_players tp on tp.team_season_id = s.team_season_id and tp.left_on is null
 where s.starts_at > now() and s.status = 'scheduled'
on conflict do nothing;
insert into match_availability (match_id, player_id)
select m.id, tp.player_id from matches m join team_players tp on tp.team_season_id = m.team_season_id and tp.left_on is null
 where m.kickoff_at > now() and m.status = 'scheduled'
on conflict do nothing;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.118.2','fix','Players added back to a team can reply to its trainings',
  'A player who had left a team and was added back saw the team''s trainings and games but could not answer them. They now get the upcoming events when they are added back, and the players affected so far have them already. An event moved to another team is offered to that team''s players too.','2026-12-19')
on conflict (version) do nothing;


-- ===== 20260101000107_junior_interest.sql =====
-- 0107 Junior interest (release 0.119.0). The juniors page goes public, with a short form for parents before registration
-- opens: the child's first name and birth year, the guardian's name, email and phone, the language to contact them in,
-- and whether they want the free trial dates or could help. Admin → People → Junior interest lists them.
--  * junior_interest: visitors may only insert a new row (status 'new', no admin fields); admins see and handle all.
--    No account, no plan, no terms: it is an expression of interest, not a membership.
--  * One open entry per guardian email, child's first name and birth year: sending again answers like a success.
--  * The robot check's nonce is unique, as for contact messages (0058); the campaign source (utm_source) is kept, so
--    the club sees which ads bring families.
--  * Audited with personal data redacted; each new entry emails the club (request alert, 0048).
-- Safe to run more than once.

create table if not exists junior_interest (
  id uuid primary key default gen_random_uuid(),
  child_first_name text not null check (char_length(btrim(child_first_name)) between 1 and 60),
  child_birth_year int not null check (child_birth_year between 2014 and 2023),
  child_gender text check (child_gender in ('girl', 'boy')),
  guardian_name text not null check (char_length(btrim(guardian_name)) between 2 and 120),
  guardian_email citext not null check (guardian_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(guardian_email) <= 200),
  guardian_phone text not null check (regexp_replace(guardian_phone, '[ ()-]', '', 'g') ~ '^\+[1-9][0-9]{6,14}$'),
  contact_language text not null default 'en' check (contact_language in ('fi', 'en', 'fr', 'ar', 'sv', 'other')),
  wants_trial boolean not null default true,
  can_help boolean not null default false,
  message text check (char_length(message) <= 1000),
  privacy_accepted boolean not null check (privacy_accepted),
  source text check (source is null or source ~ '^[a-z0-9_.-]{1,40}$'),
  locale text not null default 'en' check (locale in ('en', 'fi', 'fr', 'ar')),
  robot_nonce text check (robot_nonce is null or char_length(robot_nonce) between 8 and 40),
  status text not null default 'new' check (status in ('new', 'contacted', 'registered', 'declined')),
  notes text check (notes is null or char_length(notes) <= 1000),
  reviewed_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists junior_interest_one_open on junior_interest (lower(guardian_email::text), lower(btrim(child_first_name)), child_birth_year)
  where status in ('new', 'contacted');
create unique index if not exists junior_interest_robot_nonce on junior_interest (robot_nonce) where robot_nonce is not null;
create index if not exists junior_interest_created on junior_interest (created_at desc);

alter table junior_interest enable row level security;
drop policy if exists admin_all on junior_interest;
create policy admin_all on junior_interest for all to authenticated using (app.is_admin()) with check (app.is_admin());
drop policy if exists public_insert on junior_interest;
create policy public_insert on junior_interest for insert to anon, authenticated
  with check (status = 'new' and reviewed_by is null and notes is null);
revoke all on junior_interest from anon;
grant insert on junior_interest to anon;
grant select, insert, update, delete on junior_interest to authenticated;

drop trigger if exists touch on junior_interest;
create trigger touch before update on junior_interest for each row execute function app.touch_updated_at();
drop trigger if exists audit on junior_interest;
create trigger audit after insert or update or delete on junior_interest for each row execute function app.audit('redact');

-- the club's request alert (0048), with the junior interest as its own kind
create or replace function app.email_on_request() returns trigger language plpgsql security definer set search_path = public as $$
declare v_kind text; v_name text; v_to text := coalesce(app.email_setting('alert_to'), 'info@afrofoot.club'); v_path text := '/admin/requests';
begin
  v_kind := case tg_table_name when 'tryout_requests' then 'tryout request' when 'player_enrolments' then 'team enrolment'
                               when 'invoice_requests' then 'invoice request' when 'junior_interest' then 'junior interest' else 'message' end;
  v_name := case tg_table_name when 'invoice_requests' then to_jsonb(new) ->> 'full_name' when 'contact_messages' then to_jsonb(new) ->> 'name'
                 when 'junior_interest' then concat(to_jsonb(new) ->> 'child_first_name', ' (', to_jsonb(new) ->> 'child_birth_year', ')')
                 else concat_ws(' ', to_jsonb(new) ->> 'first_name', to_jsonb(new) ->> 'last_name') end;
  if tg_table_name = 'contact_messages' and to_jsonb(new) ->> 'topic' = 'partnership' then v_kind := 'sponsor enquiry'; end if;
  if tg_table_name = 'junior_interest' then v_path := '/admin/juniors'; end if;
  perform app.queue_email('request_alert', v_to, 'en', jsonb_build_object('kind', v_kind, 'name', v_name), new.id, null,
    coalesce(app.email_setting('app_url'), 'https://app.afrofoot.club') || v_path);
  return new;
end $$;
drop trigger if exists email_on_request on junior_interest;
create trigger email_on_request after insert on junior_interest for each row execute function app.email_on_request();

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.119.0','feature','The juniors page is public, with a form for parents',
  'afrofoot.club/juniors now shows the new junior section (girls and boys aged 6–9 in Myllypuro, from April 2027) with a short "Register your interest" form: the child''s first name and birth year, the guardian''s contact details and language, and whether they want the free trial dates or could help. Admin → People → Junior interest lists the families, with the birth years, girls and boys, and where they heard of us; mark each as contacted, registered or declined, and copy all the emails for the trial invitation.','2026-12-21')
on conflict (version) do nothing;


-- ===== 20260101000108_site_texts.sql =====
-- 0108 Page texts (release 0.120.0). Admins edit the website's texts in Admin → Website → Page texts, in all four
-- languages, without a code change. The texts in packages/i18n stay the defaults; a saved text replaces its default on
-- the website (within about a minute); deleting it brings the default back.
--  * site_texts: one row per language and text key ("site.jr_h", "privacyPolicy.contact"). Everyone may read them (they
--    are on the public website); publishers (admins and the communications people, app.can_publish) write them.
--  * Plain text only: no markup, except the <s>…</s> tag one text uses for the half-time score. The app also checks that
--    placeholders like {count} stay and that the text is a valid message.
--  * site_text_history: every change with the text before and after (null = the default), who and when, so a change can
--    be undone. Written only by the trigger. Also in the audit trail.
-- Safe to run more than once.

create table if not exists site_texts (
  locale text not null check (locale in ('en', 'fi', 'fr', 'ar')),
  key text not null check (key ~ '^(site|nav|events|privacyPolicy)\.[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)*$' and char_length(key) <= 160),
  value text not null check (char_length(btrim(value)) between 1 and 4000 and regexp_replace(value, '</?s>', '', 'g') !~ '[<>]'),
  updated_by uuid default auth.uid() references profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (locale, key)
);
alter table site_texts enable row level security;
drop policy if exists public_read on site_texts;
create policy public_read on site_texts for select to anon, authenticated using (true);
drop policy if exists publishers_write on site_texts;
create policy publishers_write on site_texts for all to authenticated using (app.can_publish()) with check (app.can_publish());
revoke all on site_texts from anon;
grant select on site_texts to anon;
grant select, insert, update, delete on site_texts to authenticated;

create or replace function app.stamp_site_text() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  return new;
end $$;
revoke all on function app.stamp_site_text() from public, anon, authenticated;
drop trigger if exists stamp on site_texts;
create trigger stamp before insert or update on site_texts for each row execute function app.stamp_site_text();
drop trigger if exists audit on site_texts;
create trigger audit after insert or update or delete on site_texts for each row execute function app.audit();

create table if not exists site_text_history (
  id bigint generated always as identity primary key,
  locale text not null,
  key text not null,
  old_value text,
  new_value text,
  changed_by uuid references profiles(id) on delete set null,
  changed_at timestamptz not null default now()
);
create index if not exists site_text_history_recent on site_text_history (changed_at desc);
alter table site_text_history enable row level security;
drop policy if exists publishers_read on site_text_history;
create policy publishers_read on site_text_history for select to authenticated using (app.can_publish());
revoke all on site_text_history from anon, authenticated;
grant select on site_text_history to authenticated;

create or replace function app.log_site_text() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.value is not distinct from old.value then return new; end if;
  insert into site_text_history (locale, key, old_value, new_value, changed_by)
  values (coalesce(new.locale, old.locale), coalesce(new.key, old.key),
          case when tg_op = 'INSERT' then null else old.value end,
          case when tg_op = 'DELETE' then null else new.value end, auth.uid());
  return coalesce(new, old);
end $$;
revoke all on function app.log_site_text() from public, anon, authenticated;
drop trigger if exists history on site_texts;
create trigger history after insert or update or delete on site_texts for each row execute function app.log_site_text();

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.120.0','feature','Edit the website''s texts',
  'Admin → Website → Page texts: every text on the website, by page and in all four languages, with a search to find a word or a misspelling. Save and the website shows it within about a minute; Reset brings back the original. Placeholders like {count} are protected, and every change is kept in a history with Undo.','2026-12-21')
on conflict (version) do nothing;


-- ===== 20260101000109_squad_cards.sql =====
-- 0109 Squad cards on the website (release 0.121.0): assists from the club's own game records, an optional market value
-- and "Open to offers" for scouts.
--  * players.market_value_eur (whole euros, 0–100 000 000), market_value_public (shown on the website only when true:
--    the player agreed, a guardian for an under-18) and open_to_offers. Only admins change them (app.guard_market_fields):
--    not the player, not a coach.
--  * match_player_stats.edited_at: goals and assists typed in after the game (game page in the app, "Goals and
--    assists"). app.finalize_match_stats keeps them when the events are recomputed; other rows stay automatic.
--  * public_squad (the website's "Meet the squad") gains assists (the player's own game records in the year of the shown
--    league season, linked club players only), market_value (only when public) and open_to_offers. Games and goals stay
--    Palloliitto's.
--  * Fix: a squad player without a position made the recompute fail (clean_sheet null); now false.
-- Safe to run more than once.

alter table players add column if not exists market_value_eur int check (market_value_eur is null or market_value_eur between 0 and 100000000);
alter table players add column if not exists market_value_public boolean not null default false;
alter table players add column if not exists open_to_offers boolean not null default false;

create or replace function app.guard_market_fields() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or app.is_admin() then return new; end if;
  if (new.market_value_eur, new.market_value_public, new.open_to_offers) is distinct from (old.market_value_eur, old.market_value_public, old.open_to_offers) then
    raise exception 'Only admins set the market value and "Open to offers"' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function app.guard_market_fields() from public, anon, authenticated;
drop trigger if exists guard_market on players;
create trigger guard_market before update on players for each row execute function app.guard_market_fields();
create or replace function app.guard_market_insert() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not app.is_admin() and (new.market_value_eur is not null or new.market_value_public or new.open_to_offers) then
    raise exception 'Only admins set the market value and "Open to offers"' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function app.guard_market_insert() from public, anon, authenticated;
drop trigger if exists guard_market_insert on players;
create trigger guard_market_insert before insert on players for each row execute function app.guard_market_insert();

-- goals and assists typed in after the game
alter table match_player_stats add column if not exists edited_at timestamptz;
create or replace function app.stamp_stats_edit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- a person changing goals or assists marks the row as typed in; the recompute (app.finalize_match_stats, which runs
  -- inside the coach's own change of an event) never does
  if coalesce(current_setting('app.recompute', true), '') = 'on' then return new; end if;
  if auth.uid() is not null and (tg_op = 'INSERT' or (new.goals, new.assists) is distinct from (old.goals, old.assists)) then new.edited_at := now(); end if;
  return new;
end $$;
revoke all on function app.stamp_stats_edit() from public, anon, authenticated;
drop trigger if exists stamp_edit on match_player_stats;
create trigger stamp_edit before insert or update on match_player_stats for each row execute function app.stamp_stats_edit();

-- the statistics of a finished match (0012), keeping goals and assists typed in after the game
create or replace function app.finalize_match_stats(p_match uuid) returns void language plpgsql security definer set search_path = public as $$
declare m matches; endmin int;
begin
  select * into m from matches where id = p_match;
  select greatest(90, coalesce(max(minute), 90)) into endmin from match_events where match_id = p_match and type = 'full_time' and not voided;
  perform set_config('app.recompute', 'on', true);
  insert into match_player_stats (match_id, player_id, minutes, goals, assists, yellow_cards, red_card, clean_sheet)
  select s.match_id, s.player_id,
    greatest(0, least(endmin, coalesce(
        (select min(e.minute) from match_events e where e.match_id = s.match_id and not e.voided and e.player_id = s.player_id and e.type in ('red_card','second_yellow')),
        (select e.minute from match_events e where e.match_id = s.match_id and not e.voided and e.type = 'substitution' and e.player_out_id = s.player_id limit 1), endmin))
      - case when s.status = 'starter' then 0 else coalesce((select e.minute from match_events e where e.match_id = s.match_id and not e.voided and e.type = 'substitution' and e.player_id = s.player_id limit 1), endmin) end),
    (select count(*) from match_events e where e.match_id = s.match_id and not e.voided and e.side = 'us' and e.type in ('goal','penalty_scored') and e.player_id = s.player_id),
    (select count(*) from match_events e where e.match_id = s.match_id and not e.voided and e.assist_player_id = s.player_id),
    least(2, (select count(*) from match_events e where e.match_id = s.match_id and not e.voided and e.type in ('yellow_card','second_yellow') and e.player_id = s.player_id)),
    exists (select 1 from match_events e where e.match_id = s.match_id and not e.voided and e.type in ('red_card','second_yellow') and e.player_id = s.player_id),
    -- a squad player without a position is no goalkeeper (before 0109 this was null and the whole recompute failed)
    coalesce(s.position = 'goalkeeper' and s.status = 'starter' and coalesce(m.goals_against, 0) = 0, false)
  from match_squad s where s.match_id = p_match and s.status <> 'not_selected'
  on conflict (match_id, player_id) do update set minutes = excluded.minutes,
    goals = case when match_player_stats.edited_at is null then excluded.goals else match_player_stats.goals end,
    assists = case when match_player_stats.edited_at is null then excluded.assists else match_player_stats.assists end,
    yellow_cards = excluded.yellow_cards, red_card = excluded.red_card, clean_sheet = excluded.clean_sheet;
  perform set_config('app.recompute', '', true);
end $$;

-- the website's squad (0042) with assists, the public market value and "Open to offers"
drop view if exists public_squad;
create view public_squad as
select fp.external_id as id, fp.display_name, fp.shirt_number, fp.position, st.goals, st.appearances, st.season as stats_season,
  case when p.id is null then null else (
    select coalesce(sum(ms.assists), 0)::int from match_player_stats ms join matches m on m.id = ms.match_id
     where ms.player_id = p.id and extract(year from m.kickoff_at at time zone 'Europe/Helsinki') = coalesce(st.season, extract(year from now() at time zone 'Europe/Helsinki'))
  ) end as assists,
  case when p.market_value_public then p.market_value_eur end as market_value,
  coalesce(p.open_to_offers, false) as open_to_offers
from federation_players fp
join federation_teams ft on ft.external_id = fp.team_external_id and ft.is_club
left join players p on p.id = fp.player_id
left join lateral (
  select fs.goals, fs.appearances, c.season
  from federation_player_stats fs
  join federation_competitions c on c.external_id = fs.competition_external_id and c.kind = 'league' and c.show_publicly
  where fs.player_external_id = fp.external_id
  order by c.season desc nulls last, fs.appearances desc
  limit 1
) st on true
where fp.on_roster and not fp.hidden and not coalesce(p.website_hidden, false);
grant select on public_squad to anon, authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.121.0','feature','New squad cards on the website, assists and market value',
  'The website''s "Meet the squad" shows a card per player in the club''s poster style, with games and goals (Palloliitto) and assists from our own game records. After a game, coaches type each player''s goals and assists on the game page. Admins can enter a market value and mark a player "Open to offers" in Palloliitto → Squad; the value is shown on the website only when "Show on the website" is ticked.','2026-12-21')
on conflict (version) do nothing;


-- ===== 20260101000110_player_cards.sql =====
-- 0110 Player cards with a picture and more statistics (release 0.124.0).
--  * federation_players.website_photo: a picture for the website's "Meet the squad", uploaded by an admin (Admin →
--    Palloliitto players) into public-media/squad/<player>/. Separate from the player's profile photo (player-photos,
--    private). website_photo_agreed_at: when the admin confirmed that the player (a guardian for an under-18) agreed; a
--    picture cannot be stored without it. The Palloliitto sync never touches either column.
--  * public_squad gains photo, all-time games and goals (league and cup, as public_top_scorers), and minutes and clean
--    sheets from the club's own game records. Those two are shown only when the records cover at least as many games as
--    Palloliitto counts, so a season recorded in part never shows a too low number.
--  * Yellow and red cards are deliberately left out: opponents could use them against the team.
-- Safe to run more than once.

alter table federation_players add column if not exists website_photo text;
alter table federation_players add column if not exists website_photo_agreed_at timestamptz;
alter table federation_players drop constraint if exists federation_players_website_photo;
alter table federation_players add constraint federation_players_website_photo check (website_photo is null or
  (website_photo_agreed_at is not null and website_photo ~ '^squad/[0-9]{1,12}/[0-9a-f-]{36}\.jpg$'));

create or replace view public_squad as
select fp.external_id as id, fp.display_name, fp.shirt_number, fp.position, st.goals, st.appearances, st.season as stats_season,
  case when p.id is null then null else (
    select coalesce(sum(ms.assists), 0)::int from match_player_stats ms join matches m on m.id = ms.match_id
     where ms.player_id = p.id and extract(year from m.kickoff_at at time zone 'Europe/Helsinki') = coalesce(st.season, extract(year from now() at time zone 'Europe/Helsinki'))
  ) end as assists,
  case when p.market_value_public then p.market_value_eur end as market_value,
  coalesce(p.open_to_offers, false) as open_to_offers,
  fp.website_photo as photo, al.games as all_games, al.goals as all_goals, own.minutes,
  case when fp.position = 'goalkeeper' then own.clean_sheets end as clean_sheets
from federation_players fp
join federation_teams ft on ft.external_id = fp.team_external_id and ft.is_club
left join players p on p.id = fp.player_id
left join lateral (
  select fs.goals, fs.appearances, c.season
  from federation_player_stats fs
  join federation_competitions c on c.external_id = fs.competition_external_id and c.kind = 'league' and c.show_publicly
  where fs.player_external_id = fp.external_id
  order by c.season desc nulls last, fs.appearances desc
  limit 1
) st on true
left join lateral (
  select sum(fs.appearances)::int as games, sum(fs.goals)::int as goals
  from federation_player_stats fs
  join federation_competitions c on c.external_id = fs.competition_external_id and c.kind in ('league', 'cup') and c.show_publicly
  where fs.player_external_id = fp.external_id
) al on true
left join lateral (
  select sum(ms.minutes)::int as minutes, count(*) filter (where ms.clean_sheet)::int as clean_sheets
  from match_player_stats ms join matches m on m.id = ms.match_id
  where ms.player_id = p.id and ms.minutes > 0 and extract(year from m.kickoff_at at time zone 'Europe/Helsinki') = st.season
  having count(*) >= st.appearances and count(*) > 0
) own on true
where fp.on_roster and not fp.hidden and not coalesce(p.website_hidden, false);
grant select on public_squad to anon, authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.124.0','feature','Bigger player cards with a picture',
  'The website''s "Meet the squad" shows bigger cards, four in a row at most, with the shirt number on the player''s picture and games, goals and assists below. Pointing at or tapping a card opens more statistics. Admins add the pictures in Palloliitto → Squad, once the player has agreed.','2026-12-22')
on conflict (version) do nothing;

-- ===== 20260101000111_event_to_training.sql =====
-- 0111 Turn an event into a training (release 0.138.0). Admin or Coach → Events → ⋯ → Edit → Type of event → Training.
-- Trainings live in their own table (training_sessions: every player of the team has a reply row), other events in
-- club_events, so a new type means a move. This function does it in one step: the training is created with the details
-- from the edit form and the event's id, answers come along (players' sign-ups become training replies, coaches'
-- answers stay answers), and the event is removed. If anything fails, nothing changes.
--  * Admins: any event. Coaches: events of a team they coach, to a team they coach (club-wide events: admins only).
--  * Not when people signed up on the website or applied for a tryout: they would lose their place without knowing.
-- Safe to run more than once.
create or replace function public.event_to_training(
  p_event uuid, p_team uuid, p_title text, p_focus text, p_starts timestamptz, p_ends timestamptz,
  p_meet timestamptz, p_meeting_point text, p_location uuid, p_public boolean
) returns uuid language plpgsql security definer set search_path = public as $$
declare e club_events; v_replies coach_replies[]; r coach_replies; v_open boolean;
begin
  select * into e from club_events where id = p_event for update;
  if e.id is null or p_team is null or not coalesce(app.is_admin()
       or (e.team_season_id is not null and app.coaches_ts(e.team_season_id) and app.coaches_ts(p_team)), false) then
    raise exception 'Not allowed to change this event' using errcode = '42501';
  end if;
  if exists (select 1 from event_signups s where s.event_id = e.id and s.source = 'website')
     or exists (select 1 from tryout_requests q where q.event_id = e.id) then
    raise exception 'People from outside the club signed up for this event' using errcode = '55000';
  end if;

  -- the trigger seed_attendance (0007) adds a waiting reply for every player of the team
  insert into training_sessions (id, team_season_id, title, focus, starts_at, ends_at, meet_at, meeting_point, location_id, public, status, created_by)
  values (e.id, p_team, p_title, p_focus, p_starts, p_ends, p_meet, p_meeting_point, p_location, p_public,
          (case when e.status = 'cancelled' then 'cancelled' else 'scheduled' end)::session_status, e.created_by);

  -- a coach cannot answer for themselves once replies are closed (0048, 0072); then those answers are left out
  v_open := app.is_admin() or (p_starts > now() and e.status = 'scheduled');
  update session_attendance a set availability = s.answer::response_status, note = left(s.note, 300)
    from event_signups s join players p on p.profile_id = s.profile_id
   where s.event_id = e.id and a.session_id = e.id and a.player_id = p.id and (v_open or p.profile_id is distinct from auth.uid());

  select array_agg(c) into v_replies from coach_replies c where c.event_kind = 'event' and c.event_id = e.id;
  delete from coach_replies where event_kind = 'event' and event_id = e.id;
  if v_open then
    foreach r in array coalesce(v_replies, '{}') loop
      insert into coach_replies (event_kind, event_id, profile_id, availability, note) values ('practice', e.id, r.profile_id, r.availability, r.note);
    end loop;
  end if;

  delete from club_events where id = e.id;
  return e.id;
end $$;
revoke all on function public.event_to_training(uuid, uuid, text, text, timestamptz, timestamptz, timestamptz, text, uuid, boolean) from public, anon;
grant execute on function public.event_to_training(uuid, uuid, text, text, timestamptz, timestamptz, timestamptz, text, uuid, boolean) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.138.0','feature','Turn an event into a training',
  'An event added as a team meeting or another type can be changed to a training: Events, Edit, Type of event, Training. The team, date, place, meeting time and answers come along, and every player of the team can reply.','2026-12-23')
on conflict (version) do nothing;

-- ===== 20260101000112_cancel_emails.sql =====
-- 0112 The team is told by email when something is cancelled (release 0.139.0).
-- When a training, game or event that has not started is cancelled (from any screen, or by the club's own jobs), everyone
-- expected gets an email in their language through the outbox of 0048 (sent within a few minutes):
--  * the team's players and coaches with an active account, whatever they answered, except the person who cancelled it;
--  * guests added to a training or game (0077) who have an email, and who did not say no;
--  * people who signed up for the event (yes) and tryout applicants of that date (not declined or archived);
--  * a whole-club event that takes no sign-ups and has none: every active member (not for tryouts).
-- It is news, not a reminder, so it also goes to members who turned reply reminders off.
-- Restored: emails not sent yet are dropped, and whoever was already told gets a "back on" email.
-- A problem with the emails never stops the cancelling. Safe to run more than once.
do $outer$
begin
  alter table email_templates drop constraint if exists email_templates_kind_check;
  alter table email_templates add constraint email_templates_kind_check check (kind in ('reminder_3d', 'reminder_last', 'reminder_now', 'approved', 'request_alert', 'label_game', 'duplicate_alert', 'invoice_new', 'invoice_due_3d', 'invoice_due_today', 'invoice_overdue', 'pitch_alert', 'event_signup', 'event_reminder', 'event_cancelled', 'event_restored'));
  alter table email_outbox drop constraint if exists email_outbox_kind_check;
  alter table email_outbox add constraint email_outbox_kind_check check (kind in ('reminder_3d', 'reminder_last', 'reminder_now', 'approved', 'request_alert', 'duplicate_alert', 'applicant', 'invoice_new', 'invoice_due_3d', 'invoice_due_today', 'invoice_overdue', 'pitch_alert', 'event_signup', 'event_reminder', 'event_cancelled', 'event_restored'));
end $outer$;
insert into email_templates (kind, locale, subject, body, cta) values
 ('event_cancelled', 'en', 'Cancelled: {event}, {when}', E'Hi {name},\n\nThis is cancelled:\n\n{event}\n{when}\n{place}\n\nYou do not need to do anything.', 'Open the calendar'),
 ('event_cancelled', 'fi', 'Peruttu: {event}, {when}', E'Hei {name},\n\nTämä on peruttu:\n\n{event}\n{when}\n{place}\n\nSinun ei tarvitse tehdä mitään.', 'Avaa kalenteri'),
 ('event_cancelled', 'fr', 'Annulé : {event}, {when}', E'Bonjour {name},\n\nCeci est annulé :\n\n{event}\n{when}\n{place}\n\nTu n’as rien à faire.', 'Ouvrir le calendrier'),
 ('event_cancelled', 'ar', 'أُلغي: {event}، {when}', E'مرحبًا {name}،\n\nتم إلغاء ما يلي:\n\n{event}\n{when}\n{place}\n\nلا يلزمك فعل أي شيء.', 'فتح التقويم'),
 ('event_restored', 'en', 'Back on: {event}, {when}', E'Hi {name},\n\nWe told you this was cancelled. It is back on:\n\n{event}\n{when}\n{place}\n\nSee you there.', 'Open the calendar'),
 ('event_restored', 'fi', 'Järjestetään sittenkin: {event}, {when}', E'Hei {name},\n\nKerroimme, että tämä on peruttu. Se järjestetään sittenkin:\n\n{event}\n{when}\n{place}\n\nNähdään siellä.', 'Avaa kalenteri'),
 ('event_restored', 'fr', 'Finalement maintenu : {event}, {when}', E'Bonjour {name},\n\nNous t’avions dit que c’était annulé. C’est finalement maintenu :\n\n{event}\n{when}\n{place}\n\nÀ bientôt.', 'Ouvrir le calendrier'),
 ('event_restored', 'ar', 'سيُقام في موعده: {event}، {when}', E'مرحبًا {name}،\n\nأخبرناك أنه أُلغي، لكنه سيُقام في موعده:\n\n{event}\n{when}\n{place}\n\nنراك هناك.', 'فتح التقويم')
on conflict (kind, locale) do update set subject = excluded.subject, body = excluded.body, cta = excluded.cta;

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
      -- guests of a training or game
      select null, coalesce(q.email, n.email)::text, coalesce(q.first_name, n.first_name), coalesce(q.locale, n.locale), v_site, 3
        from event_guests g left join tryout_requests q on q.id = g.tryout_id left join player_enrolments n on n.id = g.enrolment_id
       where new.id in (g.session_id, g.match_id) and g.availability <> 'no'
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

drop trigger if exists tell_cancelled on training_sessions;
create trigger tell_cancelled after update of status on training_sessions for each row
  when (old.status is distinct from new.status and 'cancelled' in (old.status::text, new.status::text)) execute function app.tell_cancelled();
drop trigger if exists tell_cancelled on matches;
create trigger tell_cancelled after update of status on matches for each row
  when (old.status is distinct from new.status and 'cancelled' in (old.status::text, new.status::text)) execute function app.tell_cancelled();
drop trigger if exists tell_cancelled on club_events;
create trigger tell_cancelled after update of status on club_events for each row
  when (old.status is distinct from new.status and 'cancelled' in (old.status, new.status)) execute function app.tell_cancelled();

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.139.0','feature','The team is told when something is cancelled',
  'Cancelling a training, game or event that has not started emails the team''s players and coaches, guests and people who signed up, each in their own language. Restoring it tells those who got the email that it is back on. Cancelling now asks for a confirmation first.','2026-12-23')
on conflict (version) do nothing;

-- ===== 20260101000113_pitch_period.sql =====
-- 0113 Pitch watch: a longer search and your own dates (release 0.140.0). Admin → Pitch watch → Days and times.
--  * weeks_ahead goes up to 26 weeks (was 12).
--  * search_from / search_to: search between two dates instead (both or neither, at most 26 weeks apart); empty = weeks ahead.
--  * When the period, the hours or the shortest time change, the next check only fills the list and alerts nobody (like a
--    pitch's first check, 0094): otherwise a longer search would email every free time in it at once.
-- Safe to run more than once.
alter table pitch_watch_settings drop constraint if exists pitch_watch_settings_weeks_ahead_check;
alter table pitch_watch_settings add constraint pitch_watch_settings_weeks_ahead_check check (weeks_ahead between 1 and 26);
alter table pitch_watch_settings add column if not exists search_from date;
alter table pitch_watch_settings add column if not exists search_to date;
alter table pitch_watch_settings drop constraint if exists pitch_watch_settings_period;
alter table pitch_watch_settings add constraint pitch_watch_settings_period check (
  (search_from is null and search_to is null)
  or (search_from is not null and search_to is not null and search_to >= search_from and search_to - search_from < 182));

create or replace function app.pitch_search_changed() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update pitch_watches set last_scanned_at = null where last_scanned_at is not null;
  return new;
end $$;
revoke all on function app.pitch_search_changed() from public, anon, authenticated;
drop trigger if exists search_changed on pitch_watch_settings;
create trigger search_changed after update on pitch_watch_settings for each row
  when ((old.weeks_ahead, old.min_minutes, old.windows, old.search_from, old.search_to)
        is distinct from (new.weeks_ahead, new.min_minutes, new.windows, new.search_from, new.search_to))
  execute function app.pitch_search_changed();

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.140.0','feature','Pitch watch: search further ahead or between two dates',
  'The pitch watch can search up to 26 weeks ahead (was 12), or between two dates you choose, for example 1 April to 30 June. After a change the next check fills the list without sending alerts.','2026-12-23')
on conflict (version) do nothing;

-- ===== 20260101000114_pitch_schedule.sql =====
-- 0114 Pitch watch: the automatic checks are started by the database (release 0.141.0).
-- Until now a GitHub workflow had to start them. It never did: its secret was missing, and GitHub ran it only a few times
-- a day. Now pg_cron asks the app every 30 minutes (pg_net), like the social media job (0071), with the Vault secret
-- "cron_secret" (the same value as CRON_SECRET in Vercel).
--  * app.ping_pitch_watch: one call to /api/pitches/scan, 06:00–23:00 Helsinki time, only while the watch is on.
--  * pitch_watch_job: when the app was last asked (one row, read only through pitch_job_problem).
--  * public.pitch_job_problem: for admins, why the automatic checks are not working, or null.
-- Safe to run more than once.
create table if not exists pitch_watch_job (
  singleton boolean primary key default true check (singleton),
  request_id bigint,
  requested_at timestamptz
);
alter table pitch_watch_job enable row level security;
revoke all on pitch_watch_job from anon, authenticated;
insert into pitch_watch_job (singleton) values (true) on conflict do nothing;

create or replace function app.ping_pitch_watch(p_now timestamptz default now()) returns bigint language plpgsql security definer set search_path = public as $$
declare k text := app.vault_secret('cron_secret'); rid bigint;
begin
  if k is null or to_regprocedure('net.http_get(text,jsonb,jsonb,integer)') is null then return null; end if;
  if extract(hour from p_now at time zone 'Europe/Helsinki') not between 6 and 22 then return null; end if;
  if not exists (select 1 from pitch_watch_settings where enabled) then return null; end if;
  execute 'select net.http_get(url := $1, params := $2, headers := $3, timeout_milliseconds := 60000)' into rid
    using rtrim(coalesce(app.vault_secret('app_url'), 'https://app.afrofoot.club'), '/') || '/api/pitches/scan', '{}'::jsonb,
          jsonb_build_object('Authorization', 'Bearer ' || k);
  update pitch_watch_job set request_id = rid, requested_at = p_now where singleton;
  return rid;
end $$;
revoke all on function app.ping_pitch_watch(timestamptz) from public, anon, authenticated;

-- 'no_key': no cron_secret in the Vault; 'no_job': pg_cron or pg_net missing; 'bad_key': the app refused the secret;
-- 'not_ready': the app has no database key; 'stale': no check for 2 hours in the daytime; null: fine, off or period over.
create or replace function public.pitch_job_problem(p_now timestamptz default now()) returns text language plpgsql stable security definer set search_path = public as $$
declare s pitch_watch_settings; j pitch_watch_job; v_job boolean := false; v_code int; v_local timestamp := p_now at time zone 'Europe/Helsinki';
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  select * into s from pitch_watch_settings where singleton;
  if s.id is null or not s.enabled or s.search_to < v_local::date then return null; end if;
  if app.vault_secret('cron_secret') is null then return 'no_key'; end if;
  if to_regclass('cron.job') is not null then execute 'select exists (select 1 from cron.job where jobname = $1)' into v_job using 'afrofoot-pitch-watch'; end if;
  if not v_job or to_regprocedure('net.http_get(text,jsonb,jsonb,integer)') is null then return 'no_job'; end if;
  select * into j from pitch_watch_job where singleton;
  if j.request_id is not null and to_regclass('net._http_response') is not null then
    execute 'select status_code from net._http_response where id = $1' into v_code using j.request_id;
    if v_code in (401, 403) then return 'bad_key'; elsif v_code = 503 then return 'not_ready'; end if;
  end if;
  -- the first check of the day is just after 06:00; a changed setting gets two hours too
  if v_local::time between '08:30' and '23:00' and greatest(s.last_run_at, s.updated_at) < p_now - interval '2 hours' then return 'stale'; end if;
  return null;
end $$;
revoke all on function public.pitch_job_problem(timestamptz) from public, anon;
grant execute on function public.pitch_job_problem(timestamptz) to authenticated;

do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    if exists (select 1 from pg_available_extensions where name = 'pg_net') then create extension if not exists pg_net; end if;
    perform cron.schedule('afrofoot-pitch-watch', '7,37 * * * *', 'select app.ping_pitch_watch();');
  end if;
exception when others then raise notice 'Could not schedule the pitch watch (%). Enable pg_cron and pg_net under Database > Extensions and run this file again.', sqlerrm;
end $$;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.141.0','fix','Pitch watch checks run by themselves',
  'The automatic pitch checks had not been running. The database now starts them every 30 minutes between 06:00 and 23:00, and the Pitch watch page and the Admin home page say what is wrong if they stop.','2026-12-24')
on conflict (version) do nothing;

-- ===== 20260101000115_tryout_guests.sql =====
-- 0115 Accepted tryout applicants join the training held at the same time (release 0.142.0).
-- When a tryout and a training overlap, the tryout's accepted applicants are added to the training as attendees
-- (event_guests, 0077), so coaches see them in the replies and mark them present. It follows every change: an applicant
-- accepted or declined, a tryout or training added, moved, cancelled or restored.
--  * A tryout of a team: that team's trainings. A whole-club tryout: trainings at the same place (or with no place set on
--    one of the two). An adult is never added to a junior team's training.
--  * Added this way (event_guests.auto) they are also taken off again when it no longer applies, unless their attendance
--    was marked. People added by hand are never touched, and someone staff took off is not put back.
--  * An email about a cancelled training does not go to them: the tryout is their event, and tells them itself (0112).
-- A problem here never stops the change that caused it. Safe to run more than once.
alter table event_guests add column if not exists auto boolean not null default false;

-- applicants staff took off a training
create table if not exists event_guest_removed (
  session_id uuid not null references training_sessions(id) on delete cascade,
  tryout_id uuid not null references tryout_requests(id) on delete cascade,
  removed_at timestamptz not null default now(),
  primary key (session_id, tryout_id)
);
alter table event_guest_removed enable row level security;   -- no policies: only the functions below use it
revoke all on event_guest_removed from anon, authenticated;

create or replace function app.remember_guest_removed() returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- not when the training or the application itself is deleted, nor when the function below takes someone off
  if coalesce(current_setting('app.guest_sync', true), '') <> 'on'
     and exists (select 1 from training_sessions where id = old.session_id) and exists (select 1 from tryout_requests where id = old.tryout_id) then
    insert into event_guest_removed (session_id, tryout_id) values (old.session_id, old.tryout_id) on conflict do nothing;
  end if;
  return null;
end $$;
revoke all on function app.remember_guest_removed() from public, anon, authenticated;
drop trigger if exists remember_removed on event_guests;
create trigger remember_removed after delete on event_guests for each row
  when (old.session_id is not null and old.tryout_id is not null) execute function app.remember_guest_removed();

-- who belongs at which training that is not over yet
create or replace function app.tryout_guests() returns table (session_id uuid, tryout_id uuid, name text)
language sql stable security definer set search_path = public as $$
  select distinct s.id, q.id, left(btrim(q.first_name || ' ' || q.last_name), 120)
    from club_events e
    join training_sessions s on s.starts_at < e.ends_at and s.ends_at > e.starts_at
    join team_seasons ts on ts.id = s.team_season_id
    join teams tm on tm.id = ts.team_id
    join tryout_requests q on q.status = 'accepted'
    left join club_events own on own.id = q.event_id
    cross join lateral (select (e.starts_at at time zone 'Europe/Helsinki')::date as d) day
   where e.kind = 'tryout' and e.status = 'scheduled' and s.status = 'scheduled' and s.ends_at > now()
     and case when e.team_season_id is not null then s.team_season_id = e.team_season_id
              else coalesce(s.location_id = e.location_id, true) end
     and not (tm.category = 'junior' and q.date_of_birth <= day.d - interval '18 years')
     -- the date they applied for, unless they were invited for another day
     and case when q.tryout_on is null or q.tryout_on = (own.starts_at at time zone 'Europe/Helsinki')::date then q.event_id = e.id
              else q.tryout_on = day.d end
$$;
revoke all on function app.tryout_guests() from public, anon, authenticated;

create or replace function app.sync_tryout_guests() returns void language plpgsql security definer set search_path = public as $$
begin
  perform set_config('app.guest_sync', 'on', true);
  -- a cancelled training keeps its list, in case it is restored
  delete from event_guests g using training_sessions s
   where s.id = g.session_id and g.auto and g.attendance is null and s.ends_at > now() and s.status <> 'cancelled'
     and not exists (select 1 from app.tryout_guests() x where x.session_id = g.session_id and x.tryout_id = g.tryout_id);
  insert into event_guests (session_id, tryout_id, name, auto)
  select x.session_id, x.tryout_id, x.name, true from app.tryout_guests() x
   where not exists (select 1 from event_guest_removed r where r.session_id = x.session_id and r.tryout_id = x.tryout_id)
  on conflict do nothing;
  perform set_config('app.guest_sync', '', true);
end $$;
revoke all on function app.sync_tryout_guests() from public, anon, authenticated;

create or replace function app.on_tryout_guests() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform app.sync_tryout_guests();
  return null;
exception when others then
  perform set_config('app.guest_sync', '', true);
  raise warning 'tryout applicants not added to trainings: %', sqlerrm;
  return null;
end $$;
revoke all on function app.on_tryout_guests() from public, anon, authenticated;

drop trigger if exists tryout_guests on tryout_requests;
create trigger tryout_guests after insert or update of status, tryout_on, event_id on tryout_requests for each statement execute function app.on_tryout_guests();
drop trigger if exists tryout_guests on club_events;
create trigger tryout_guests after insert or delete or update of kind, status, starts_at, ends_at, team_season_id, location_id on club_events
  for each statement execute function app.on_tryout_guests();
drop trigger if exists tryout_guests on training_sessions;
create trigger tryout_guests after insert or update of status, starts_at, ends_at, team_season_id, location_id on training_sessions
  for each statement execute function app.on_tryout_guests();

-- As in 0112, except that applicants added by the functions above are not told about the training.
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

-- trainings and tryouts already in the calendar
select app.sync_tryout_guests();

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.142.0','feature','Tryout players in the training, and admins on a team''s staff',
  'Accepted tryout applicants are added to a training held at the same time as the tryout, and taken off when that changes. Admins can be put on a team''s staff and then answer for its trainings, games and events on the Admin home page.','2026-12-24')
on conflict (version) do nothing;

-- ===== 20260101000116_staff_attend.sql =====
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

-- ===== 20260101000117_christmas_2026.sql =====
-- 0117 Christmas greeting 2026: a news article in the four languages, with the poster as its picture (release 0.143.1).
-- The picture is part of the website: apps/web/public/news/merry-christmas-2026/cover.jpg. Safe to run more than once:
-- an article that is already there, also one edited in the app, is left as it is. An empty, newly installed database gets none.
insert into news_posts (slug, title, excerpt, body_md, cover_path, status, published_at, translations)
select
  'merry-christmas-2026', 'Merry Christmas from Afro Foot Club', 'To our players, staff and supporters: thank you for 2026.',
  'Merry Christmas from Afro Foot Club! Eleven on the tree, one club behind it. To our players, staff and supporters: thank you for 2026. Rest well, eat well and enjoy the people around you. See you in 2027.

## Players

To our players: thank you for every training, every sprint and every time you picked a teammate up. You wear the shirt with heart. Enjoy Christmas, let your legs rest, and come back hungry for 2027. Merry Christmas!

## Staff members

To our coaches and staff: you are there before the first whistle and after the last player has gone home. The club runs because of you. Thank you for your time, your patience and your care. Merry Christmas, and a well-earned rest!

## Supporters

To our supporters: every cheer, every message and every cold evening by the pitch counts. You are our twelfth player. Thank you for standing with us in 2026. Merry Christmas to you and your family, and see you at the pitch in 2027!

**Where the world plays as one, and grows as one**',
  '/news/merry-christmas-2026/cover.jpg', 'published', now(),
  '{"fi": {"title": "Hyvää joulua Afro Foot Clubilta", "excerpt": "Pelaajille, toimihenkilöille ja kannattajille: kiitos vuodesta 2026.", "body_md": "Hyvää joulua Afro Foot Clubilta! Kuusessa on yksitoista, ja niiden takana yksi seura. Pelaajille, toimihenkilöille ja kannattajille: kiitos vuodesta 2026. Levätkää, syökää hyvin ja nauttikaa läheisistänne. Nähdään vuonna 2027.\n\n## Pelaajat\n\nPelaajillemme: kiitos jokaisesta harjoituksesta, jokaisesta juoksusta ja jokaisesta kerrasta, kun autoitte joukkuekaverin ylös. Kannatte paitaa sydämellä. Nauttikaa joulusta, antakaa jalkojen levätä ja palatkaa nälkäisinä vuoteen 2027. Hyvää joulua!\n\n## Toimihenkilöt\n\nValmentajillemme ja toimihenkilöillemme: olette paikalla ennen ensimmäistä vihellystä ja vielä silloin, kun viimeinen pelaaja on lähtenyt kotiin. Seura toimii teidän ansiostanne. Kiitos ajastanne, kärsivällisyydestänne ja välittämisestänne. Hyvää joulua ja ansaittua lepoa!\n\n## Kannattajat\n\nKannattajillemme: jokainen kannustus, jokainen viesti ja jokainen kylmä ilta kentän laidalla merkitsee. Te olette kahdestoista pelaajamme. Kiitos, että seisoitte rinnallamme vuonna 2026. Hyvää joulua teille ja perheillenne, nähdään kentällä vuonna 2027!\n\n**Missä maailma pelaa yhtenä ja kasvaa yhtenä**"}, "fr": {"title": "Joyeux Noël de la part d’Afro Foot Club", "excerpt": "À nos joueurs, à notre staff et à nos supporters : merci pour 2026.", "body_md": "Joyeux Noël de la part d’Afro Foot Club ! Onze dans le sapin, un seul club derrière. À nos joueurs, à notre staff et à nos supporters : merci pour 2026. Reposez-vous, régalez-vous et profitez de vos proches. Rendez-vous en 2027.\n\n## Joueurs\n\nÀ nos joueurs : merci pour chaque entraînement, chaque sprint et chaque main tendue à un coéquipier. Vous portez le maillot avec le cœur. Profitez de Noël, reposez vos jambes et revenez avec la faim en 2027. Joyeux Noël !\n\n## Staff\n\nÀ nos entraîneurs et à notre staff : vous êtes là avant le premier coup de sifflet et encore après le départ du dernier joueur. Le club avance grâce à vous. Merci pour votre temps, votre patience et votre attention. Joyeux Noël et bon repos bien mérité !\n\n## Supporters\n\nÀ nos supporters : chaque encouragement, chaque message et chaque soirée froide au bord du terrain comptent. Vous êtes notre douzième homme. Merci d’avoir été à nos côtés en 2026. Joyeux Noël à vous et à vos familles, et rendez-vous au bord du terrain en 2027 !\n\n**Where the world plays as one, and grows as one**"}, "ar": {"title": "عيد ميلاد مجيد من Afro Foot Club", "excerpt": "إلى لاعبينا وجهازنا ومشجعينا: شكرًا لكم على عام 2026.", "body_md": "عيد ميلاد مجيد من Afro Foot Club! أحد عشر على الشجرة، ونادٍ واحد خلفهم. إلى لاعبينا وجهازنا ومشجعينا: شكرًا لكم على عام 2026. استريحوا واستمتعوا بوقتكم مع أحبّتكم. نلتقي في 2027.\n\n## اللاعبون\n\nإلى لاعبينا: شكرًا لكم على كل تدريب وكل انطلاقة وكل مرة ساعدتم فيها زميلًا على النهوض. ترتدون القميص من القلب. استمتعوا بالعيد وأريحوا أقدامكم، وعودوا بشغف في 2027. عيد ميلاد مجيد!\n\n## أعضاء الجهاز\n\nإلى مدربينا وأعضاء جهازنا: أنتم هناك قبل الصافرة الأولى وبعد مغادرة آخر لاعب. بفضلكم يسير النادي. شكرًا لوقتكم وصبركم واهتمامكم. عيد ميلاد مجيد وراحة تستحقونها!\n\n## المشجعون\n\nإلى مشجعينا: كل هتاف وكل رسالة وكل أمسية باردة بجانب الملعب لها قيمتها. أنتم لاعبنا الثاني عشر. شكرًا لوقوفكم معنا في 2026. عيد ميلاد مجيد لكم ولعائلاتكم، ونلتقي في الملعب في 2027!\n\n**حيث يلعب العالم كفريق واحد، وينمو كفريق واحد**"}}'::jsonb
where exists (select 1 from news_posts)
on conflict (slug) do nothing;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.143.1','feature','Christmas greeting on the website','A Christmas article for players, staff members and supporters, in four languages, with the Christmas poster.','2026-12-24')
on conflict (version) do nothing;

-- ===== 20260101000118_christmas_social.sql =====
-- 0118 The Christmas greeting on social media, and the club's slogan in full (release 0.143.2).
--  * social_posts.image_path may also name a ready-made picture that is part of the app: social/<name>.jpg is
--    apps/app/public/posters/social/<name>.jpg.
--  * The Christmas article (0117) ends with "Afro Foot Club, where the world plays as one, and grows as one", in the four
--    languages, and gets the picture with the same words. Text edited in the app is left as it is.
--  * One post each for Facebook, Instagram, LinkedIn and X waits with the Christmas poster, due 20 minutes after this runs
--    (the new version of the app must be live first). The publisher sends them on the platforms that are switched on.
--    Not after Christmas, not for a platform where the article already has or had a post. Safe to run more than once.
alter table social_posts drop constraint if exists social_posts_image_path;
alter table social_posts add constraint social_posts_image_path check (image_path is null or image_path ~ '^(posters/published/[0-9a-f-]{36}|social/[a-z0-9-]{3,80})\.jpg$');

update news_posts set
  body_md = replace(body_md, '**Where the world plays as one, and grows as one**', '**Afro Foot Club, where the world plays as one, and grows as one**'),
  translations = replace(replace(replace(translations::text,
    '**Where the world plays as one, and grows as one**', '**Afro Foot Club, where the world plays as one, and grows as one**'),
    '**Missä maailma pelaa yhtenä ja kasvaa yhtenä**', '**Afro Foot Club, missä maailma pelaa yhtenä ja kasvaa yhtenä**'),
    '**حيث يلعب العالم كفريق واحد، وينمو كفريق واحد**', '**Afro Foot Club، حيث يلعب العالم كفريق واحد، وينمو كفريق واحد**')::jsonb,
  cover_path = case when cover_path = '/news/merry-christmas-2026/cover.jpg' then '/news/merry-christmas-2026/poster.jpg' else cover_path end
where slug = 'merry-christmas-2026';

insert into social_posts (news_post_id, platform, caption, status, post_at, image_path)
select n.id, c.platform, c.caption, 'waiting', now() + interval '20 minutes', 'social/christmas-2026.jpg'
from news_posts n
cross join lateral (
  select 'Hyvää joulua Afro Foot Clubilta! Kuusessa on yksitoista, ja niiden takana yksi seura. Pelaajille, toimihenkilöille ja kannattajille: kiitos vuodesta 2026. Levätkää, syökää hyvin ja nauttikaa läheisistänne. Nähdään vuonna 2027.' as fi,
         'Merry Christmas from Afro Foot Club! Eleven on the tree, one club behind it. To our players, staff and supporters: thank you for 2026. Rest well, eat well and enjoy the people around you. See you in 2027.' as en,
         'Afro Foot Club, where the world plays as one, and grows as one.' as slogan,
         'https://www.afrofoot.club/news/merry-christmas-2026' as link
) t
cross join lateral (values
  ('facebook', concat_ws(E'\n\n', t.fi, t.en, t.slogan, t.link)),
  ('linkedin', concat_ws(E'\n\n', t.fi, t.en, t.slogan, t.link)),
  ('instagram', concat_ws(E'\n\n', t.fi, t.en, t.slogan, 'Linkki biossa / Link in bio', '#AfroFootClub #WhereTheWorldPlaysAsOne #HyvääJoulua #MerryChristmas #Helsinki')),
  ('x', concat_ws(E'\n\n', 'Hyvää joulua! Merry Christmas!', t.slogan, t.link, '#AfroFootClub'))
) c(platform, caption)
where n.slug = 'merry-christmas-2026' and n.status = 'published'
  and now() < timestamptz '2026-12-27 00:00 Europe/Helsinki'
  and not exists (select 1 from social_posts s where s.news_post_id = n.id and s.platform = c.platform);

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.143.2','feature','Christmas greeting on social media','The Christmas poster goes out on the connected platforms, and the greeting carries the club''s slogan in full.','2026-12-24')
on conflict (version) do nothing;

-- ===== 20260101000119_junior_age_groups.sql =====
-- 0119 Two junior age groups on the website (release 0.144.0). Release note only: no schema change.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.144.0','feature','Two junior age groups','The juniors page shows two groups, ages 6–7 and 8–9, with birth years and game format, instead of one group for ages 6–9.','2026-12-25')
on conflict (version) do nothing;

-- ===== 20260101000120_junior_parents_page.sql =====
-- 0120 The juniors page in two pages (release 0.145.0). Release note only: no schema change.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.145.0','feature','Info for parents','The juniors page is two pages: Juniors, and Info for parents with the kit, phones, questions and how to help. The footer and the player guides carry the current slogan.','2026-12-25')
on conflict (version) do nothing;

-- ===== 20260101000121_junior_form_gender.sql =====
-- 0121 The juniors form asks for girl or boy (release 0.145.1). Release note only: no schema change.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.145.1','fix','Girl or boy on the juniors form','Parents choose girl, boy or prefer not to say. Before, prefer not to say was already chosen.','2026-12-25')
on conflict (version) do nothing;

-- ===== 20260101000122_juniors_hero.sql =====
-- 0122 A lower hero on the juniors page (release 0.145.2). Release note only: no schema change.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.145.2','design','Lower top section on the juniors page','The introduction is shorter and stands on the yellow, above the children. The top section takes less of the screen.','2026-12-25')
on conflict (version) do nothing;

-- ===== 20260101000123_junior_kit_set.sql =====
-- 0123 The junior team set: shirt, shorts and socks (release 0.145.3). Release note only: no schema change.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.145.3','content','Junior team set: shirt, shorts and socks','The parents page now says that the club sells the team shirt, shorts and socks. Boots, ball and drinking bottle come from sports shops.','2026-12-25')
on conflict (version) do nothing;

-- ===== 20260101000124_junior_kit_viewer.sql =====
-- 0124 The junior team kit on the parents page (release 0.146.0). Release note only: no schema change.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.146.0','feature','See the junior team kit and try your name on it','The parents page shows the four junior kits. Families can turn them round and children can try their name on the back. The name is not saved.','2026-12-25')
on conflict (version) do nothing;

-- ===== 20260101000125_junior_kids_kit.sql =====
-- 0125 The drawn children wear the junior kit (release 0.146.1). Release note only: no schema change.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.146.1','design','The drawn children wear the junior kit','The four children in the drawings on the junior pages wear the new kits. One of them is the goalkeeper.','2026-12-26')
on conflict (version) do nothing;

-- ===== 20260101000126_share_juniors_kit.sql =====
-- 0126 Sharing picture with the junior kits (release 0.146.2). Release note only: no schema change.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.146.2','design','New sharing picture for the juniors','When someone shares a junior page, the picture shows the children in the new kits.','2026-12-26')
on conflict (version) do nothing;

-- ===== 20260101000127_junior_three_groups.sql =====
-- 0127 Three junior groups (release 0.147.0). Release note only: no schema change (junior_interest already has the birth year and girl or boy).
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.147.0','feature','Three junior groups','Ages 6–7 play together, girls and boys; at ages 8–9 girls and boys have their own groups. The juniors page, the interest form and Admin → Junior interest show the three groups.','2026-12-26')
on conflict (version) do nothing;

-- ===== 20260101000128_page_texts_editors.sql =====
-- 0128 Page texts for the communications people (release 0.148.0). Release note only: the database already lets them
-- (app.can_publish, migrations 0064 and 0108); now the app shows them the page.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.148.0','feature','Page texts for the communications people','The communications people (Admin → Website → Suggestions) can now also edit every text on the website, in all four languages. They do not see members, fees or the junior families.','2026-12-26')
on conflict (version) do nothing;

-- ===== 20260101000129_simpler_juniors_page.sql =====
-- 0129 Simpler juniors page (release 0.148.1). Release note only: no schema change.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.148.1','content','Simpler juniors page','A shorter top, only the ages and birth years for the three groups, and every child can bring a friend to the trial sessions.','2026-12-26')
on conflict (version) do nothing;

-- ===== 20260101000130_shorter_junior_form.sql =====
-- 0130 Shorter junior interest form (release 0.148.2). Release note only: no schema change.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.148.2','content','Shorter junior interest form','The two help lines under the birth year and girl or boy are gone; the form still shows the child''s group.','2026-12-26')
on conflict (version) do nothing;

-- ===== 20260101000131_edit_website_home.sql =====
-- 0131 "Edit the website" on the home page (release 0.149.0). Release note only: no schema change.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.149.0','feature','Edit the website from your home page','The communications people have a button for every page of the website at the top of their home page, and "Edit website" in the top bar.','2026-12-26')
on conflict (version) do nothing;

-- ===== 20260101000132_save_all_texts.sql =====
-- 0132 Page texts: one button saves every change (release 0.150.0). Release note only: no schema change.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.150.0','feature','Save all text changes at once','Page texts: change as many texts as you like and save them with one button at the bottom. The page is no longer loaded again, and unsaved changes are kept if the page reloads.','2026-12-26')
on conflict (version) do nothing;

-- ===== 20260101000133_invite_only_signup.sql =====
-- 0133 Accounts by invitation only (release 0.151.0). Re-runnable.
--  * signup_invites: a personal sign-up link made by an admin (for a tryout applicant, a player, a coach or a helper). It
--    works once, for 14 days. Cancelling an unused invitation deletes it.
--  * app.handle_new_user() refuses a new account without a valid invitation, whatever way it is made (form, phone, Google,
--    Facebook, or Supabase's own sign-up address). Existing accounts and signing in are not touched.
--  * account_check(): what the club knows about an account, for the admin's check before approving.
--  * decline_account(): removes an account that waits for approval, with an optional email to the person.
-- Emergency switch (SQL editor): update signup_settings set invite_only = false;

create table if not exists signup_settings (
  id boolean primary key default true check (id),
  invite_only boolean not null default true
);
insert into signup_settings (id) values (true) on conflict do nothing;
alter table signup_settings enable row level security;
drop policy if exists admin_read on signup_settings;
create policy admin_read on signup_settings for select to authenticated using (app.is_admin());
revoke all on signup_settings from anon;

create table if not exists signup_invites (
  id uuid primary key default gen_random_uuid(),
  -- two random UUIDs: 244 random bits, cannot be guessed. Only admins can read it (to copy the link again).
  token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  purpose text not null default 'player' check (purpose in ('player', 'coach', 'helper')),
  first_name text not null default '' check (char_length(first_name) <= 80),
  last_name text not null default '' check (char_length(last_name) <= 80),
  email citext check (email is null or (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 200)),
  locale text not null default 'en' check (locale in ('en', 'fi', 'fr', 'ar')),
  request_id uuid references tryout_requests(id) on delete set null,
  created_by uuid default auth.uid() references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  sent_at timestamptz,
  used_at timestamptz,
  used_by uuid references profiles(id) on delete set null
);
create index if not exists signup_invites_request on signup_invites (request_id);
create index if not exists signup_invites_used_by on signup_invites (used_by);
create index if not exists signup_invites_email on signup_invites (email);
alter table signup_invites enable row level security;
drop policy if exists admin_all on signup_invites;
create policy admin_all on signup_invites for all to authenticated using (app.is_admin()) with check (app.is_admin());
revoke all on signup_invites from anon;
drop trigger if exists audit on signup_invites;
create trigger audit after insert or update or delete on signup_invites for each row execute function app.audit('redact');

-- open: not used, or used by an account whose email or phone was never confirmed (a typing mistake must not burn the link)
create or replace function app.invite_state(i signup_invites) returns text language sql stable security definer set search_path = public as $$
  select case
    when i.id is null then 'unknown'
    when i.used_at is not null and (i.used_by is null
      or not exists (select 1 from auth.users u where u.id = i.used_by and u.email_confirmed_at is null and u.phone_confirmed_at is null)) then 'used'
    when i.expires_at <= now() then 'expired'
    else 'open' end;
$$;
revoke all on function app.invite_state(signup_invites) from public;

-- the sign-up page: is this link good, and what to fill in. Nothing about the person unless the link is open.
create or replace function public.signup_invite(p_token text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare i signup_invites; s text;
begin
  if coalesce(p_token, '') ~ '^[0-9a-f]{64}$' then select * into i from signup_invites where token = p_token; end if;
  s := app.invite_state(i);
  if s <> 'open' then return jsonb_build_object('state', s); end if;
  return jsonb_build_object('state', s, 'first_name', i.first_name, 'last_name', i.last_name, 'email', i.email, 'locale', i.locale);
end $$;
revoke all on function public.signup_invite(text) from public;
grant execute on function public.signup_invite(text) to anon, authenticated;

create or replace function app.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  full_name text := btrim(regexp_replace(coalesce(nullif(m->>'full_name', ''), nullif(m->>'name', ''), ''), '\s+', ' ', 'g'));
  first text := coalesce(nullif(btrim(m->>'first_name'), ''), nullif(btrim(m->>'given_name'), ''),
                         nullif(split_part(full_name, ' ', 1), ''), '');
  last text := coalesce(nullif(btrim(m->>'last_name'), ''), nullif(btrim(m->>'family_name'), ''),
                        nullif(btrim(substr(full_name, length(split_part(full_name, ' ', 1)) + 1)), ''), '');
  digits text := nullif(regexp_replace(coalesce(new.phone, ''), '[^0-9]', '', 'g'), '');
  provider text := coalesce(to_jsonb(new) -> 'raw_app_meta_data' ->> 'provider', 'email');
  i signup_invites;
begin
  if coalesce(m->>'invite', '') ~ '^[0-9a-f]{64}$' then
    select * into i from signup_invites where token = m->>'invite' for update;
  elsif provider in ('google', 'facebook') and coalesce(new.email, '') <> '' then
    -- the provider has checked the address: an invitation made for that address counts
    select s.* into i from signup_invites s where s.email = new.email::citext and app.invite_state(s) = 'open' order by s.created_at desc limit 1 for update;
  end if;
  if i.id is not null and app.invite_state(i) <> 'open' then i := null; end if;
  if i.id is null and coalesce((select invite_only from signup_settings), true) then
    raise exception 'invitation_required' using errcode = '42501';
  end if;
  insert into profiles (id, email, phone, first_name, last_name, role, locale)
  values (new.id, nullif(new.email, ''), case when digits ~ '^[1-9][0-9]{6,14}$' then '+' || digits end, left(first, 80), left(last, 80),
          case when i.purpose = 'coach' then 'coach' else 'player' end::user_role, coalesce(i.locale, 'en'));
  if i.id is not null then update signup_invites set used_at = now(), used_by = new.id where id = i.id; end if;
  return new;
end $$;

-- the same person? digits only, the last eight (0401234567, +358 40 123 4567)
create or replace function app.phone_tail(p text) returns text language sql immutable as $$
  select case when char_length(regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g')) >= 8 then right(regexp_replace(p, '[^0-9]', '', 'g'), 8) end;
$$;

create or replace function public.account_check(p_profile uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare p profiles; u auth.users; i signup_invites; v_req uuid; v_name text; v jsonb;
begin
  if not app.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  select * into p from profiles where id = p_profile;
  if p.id is null then return null; end if;
  select * into u from auth.users where id = p_profile;
  select * into i from signup_invites where used_by = p_profile order by used_at desc limit 1;
  v_req := i.request_id;
  v_name := lower(btrim(p.first_name) || ' ' || btrim(p.last_name));
  v := jsonb_build_object(
    'email_confirmed', u.email_confirmed_at is not null, 'phone_confirmed', u.phone_confirmed_at is not null, 'last_sign_in', u.last_sign_in_at,
    'providers', (select coalesce(jsonb_agg(distinct d.provider), '[]'::jsonb) from auth.identities d where d.user_id = p_profile),
    'invite', case when i.id is not null then jsonb_build_object('purpose', i.purpose, 'at', i.created_at, 'email', i.email,
       'name', btrim(i.first_name || ' ' || i.last_name), 'by', (select btrim(b.first_name || ' ' || b.last_name) from profiles b where b.id = i.created_by)) end);
  return v || jsonb_build_object(
    'tryouts', (select coalesce(jsonb_agg(x.j order by x.at desc), '[]'::jsonb) from (
      select r.created_at as at, jsonb_build_object('id', r.id, 'at', r.created_at, 'status', r.status, 'name', r.first_name || ' ' || r.last_name, 'email', r.email, 'phone', r.phone,
        'born', r.date_of_birth, 'position', r.position, 'previous_team', r.previous_team, 'finland', r.lives_in_finland, 'tryout_on', r.tryout_on, 'note', r.internal_note,
        'match', case when r.id = v_req then 'invite' when r.email = p.email then 'email' when app.phone_tail(r.phone) = app.phone_tail(p.phone) then 'phone' else 'name' end) as j
      from tryout_requests r
      where r.id = v_req or r.email = p.email or app.phone_tail(r.phone) = app.phone_tail(p.phone)
         or (char_length(v_name) > 3 and lower(btrim(r.first_name) || ' ' || btrim(r.last_name)) = v_name)
      order by r.created_at desc limit 5) x));
end $$;
revoke all on function public.account_check(uuid) from public, anon;
grant execute on function public.account_check(uuid) to authenticated;

-- an email in the club's layout (as email_applicant, 0082)
create or replace function app.queue_plain_email(p_to text, p_locale text, p_subject text, p_body text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if to_regclass('public.email_outbox') is null or to_regproc('app.html_escape') is null then
    raise exception 'email: the club''s email sending (migration 0048) is not installed' using errcode = '0A000';
  end if;
  if char_length(btrim(coalesce(p_subject, ''))) not between 1 and 200 or char_length(btrim(coalesce(p_body, ''))) not between 1 and 4000 then
    raise exception 'subject 1–200, body 1–4000 characters' using errcode = '22023';
  end if;
  insert into email_outbox (kind, ref_id, profile_id, to_email, locale, subject, body_text, body_html)
  values ('applicant', gen_random_uuid(), null, p_to, p_locale, btrim(p_subject), btrim(p_body) || E'\n\n– Afro Foot Club',
    '<div dir="' || case when p_locale = 'ar' then 'rtl' else 'ltr' end || '" style="font-family:Figtree,Arial,sans-serif;font-size:15px;line-height:1.55;color:#101510;max-width:560px">'
    || '<div style="height:6px;background:linear-gradient(90deg,#3DAF2C,#EDF70F);border-radius:3px;margin-bottom:18px"></div>'
    || replace(app.html_escape(btrim(p_body)), E'\n', '<br>')
    || '<p style="color:#5D675F;font-size:13px">Afro Foot Club ry · www.afrofoot.club</p></div>');
end $$;
revoke all on function app.queue_plain_email(text, text, text, text) from public;

create or replace function public.email_signup_invite(p_invite uuid, p_subject text, p_body text) returns void
language plpgsql security definer set search_path = public as $$
declare i signup_invites;
begin
  if not app.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  select * into i from signup_invites where id = p_invite for update;
  if i.id is null or app.invite_state(i) <> 'open' then raise exception 'invitation not open' using errcode = 'P0002'; end if;
  if i.email is null then raise exception 'no email address' using errcode = '22023'; end if;
  if position(i.token in coalesce(p_body, '')) = 0 then raise exception 'the text has no link' using errcode = '22023'; end if;
  perform app.queue_plain_email(i.email::text, i.locale, p_subject, p_body);
  update signup_invites set sent_at = now() where id = i.id;
end $$;
revoke all on function public.email_signup_invite(uuid, text, text) from public, anon;
grant execute on function public.email_signup_invite(uuid, text, text) to authenticated;

-- only accounts that still wait for approval; delete_account (0067) keeps its own checks and its record of the removal
create or replace function public.decline_account(p_profile uuid, p_subject text default null, p_body text default null, p_locale text default 'en') returns void
language plpgsql security definer set search_path = public as $$
declare p profiles;
begin
  if not app.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  select * into p from profiles where id = p_profile for update;
  if p.id is null then raise exception 'account not found' using errcode = 'P0002'; end if;
  if p.status <> 'pending' then raise exception 'only an account waiting for approval can be declined' using errcode = '22023'; end if;
  if p_body is not null and p.email is not null then
    perform app.queue_plain_email(p.email::text, case when p_locale in ('en', 'fi', 'fr', 'ar') then p_locale else 'en' end, p_subject, p_body);
  end if;
  perform public.delete_account(p_profile);
end $$;
revoke all on function public.decline_account(uuid, text, text, text) from public, anon;
grant execute on function public.decline_account(uuid, text, text, text) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.151.0','feature','Accounts by invitation only','A new account now needs a personal sign-up link from an admin: Admin → People → Invitations, or the Welcome reply to a tryout applicant. Each waiting account has a details page with the invitation and any tryout request, and can be declined.','2026-12-26')
on conflict (version) do nothing;

-- ===== 20260101000134_birthdays.sql =====
-- 0134 Birthdays (release 0.152.0). Re-runnable.
--  * On a player's birthday every admin gets an email in the morning, and teammates, coaches and admins see a card in the
--    app where they can write a short greeting that the whole team reads. The player sees the greetings for a week.
--  * The card shows the name only: never the age or the birth year. A player can turn it off; for an under-18 it stays off
--    until an admin has noted that a parent or guardian agrees.
--  * Greetings are deleted after 400 days (app.queue_birthdays, daily).

create table if not exists birthday_cards (
  player_id uuid primary key references players(id) on delete cascade,
  hidden boolean not null default false,
  guardian_agreed_at timestamptz,
  guardian_agreed_by uuid references profiles(id) on delete set null
);
create table if not exists birthday_greetings (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references players(id) on delete cascade,
  on_date date not null,
  author_id uuid not null references profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 280),
  created_at timestamptz not null default clock_timestamp(),
  unique (player_id, on_date, author_id)
);
create index if not exists birthday_greetings_author on birthday_greetings (author_id);
-- read and written only through the functions below
alter table birthday_cards enable row level security;
alter table birthday_greetings enable row level security;
revoke all on birthday_cards, birthday_greetings from anon, authenticated;
drop trigger if exists audit on birthday_cards;
create trigger audit after insert or update or delete on birthday_cards for each row execute function app.audit('redact');
drop trigger if exists audit on birthday_greetings;
create trigger audit after insert or update or delete on birthday_greetings for each row execute function app.audit('redact');

create or replace function app.today() returns date language sql stable as $$ select (now() at time zone 'Europe/Helsinki')::date $$;
-- the birthday in a given year; 29 February is kept on the 28th when the year has no 29th
create or replace function app.birthday_in(p_born date, p_year int) returns date language sql immutable as $$
  select (make_date(extract(year from p_born)::int, 1, 1) + make_interval(years => p_year - extract(year from p_born)::int)
          + make_interval(months => extract(month from p_born)::int - 1))::date
         + least(extract(day from p_born)::int, extract(day from (make_date(p_year, extract(month from p_born)::int, 1) + interval '1 month - 1 day'))::int) - 1
$$;
-- the first birthday on or after a day
create or replace function app.next_birthday(p_born date, p_from date) returns date language sql immutable as $$
  select case when app.birthday_in(p_born, extract(year from p_from)::int) >= p_from then app.birthday_in(p_born, extract(year from p_from)::int)
              else app.birthday_in(p_born, extract(year from p_from)::int + 1) end
$$;

-- own helper: app.is_minor (0068, contracts of under-18s) is not installed in every database
create or replace function app.under_18(p_born date) returns boolean language sql stable as $$ select p_born > (app.today() - interval '18 years')::date $$;

-- players of the club now: on a team of the current season, or with an active account and not a former player
create or replace function app.is_club_player(p_player uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from team_players tp join team_seasons ts on ts.id = tp.team_season_id join seasons s on s.id = ts.season_id
                 where tp.player_id = p_player and tp.left_on is null and s.is_current)
      or exists (select 1 from players pl join profiles pr on pr.id = pl.profile_id
                 where pl.id = p_player and pr.status = 'active' and pr.role in ('player', 'player_coach') and pl.status not in ('inactive', 'alumni'))
$$;
create or replace function app.birthday_card_on(p_player uuid) returns boolean language sql stable security definer set search_path = public as $$
  select pl.date_of_birth is not null and not coalesce(c.hidden, false) and (not app.under_18(pl.date_of_birth) or c.guardian_agreed_at is not null)
  from players pl left join birthday_cards c on c.player_id = pl.id where pl.id = p_player
$$;
-- the same team this season, as a player or on its staff; admins see every card
create or replace function app.sees_birthday(p_player uuid) returns boolean language sql stable security definer set search_path = public as $$
  select app.is_active() and (p_player = app.my_player_id() or app.is_admin() or exists (
    select 1 from team_players tp join team_seasons ts on ts.id = tp.team_season_id join seasons s on s.id = ts.season_id
    where tp.player_id = p_player and tp.left_on is null and s.is_current and (
      exists (select 1 from team_players me where me.team_season_id = tp.team_season_id and me.player_id = app.my_player_id() and me.left_on is null)
      or exists (select 1 from team_staff st join staff_members sm on sm.id = st.staff_id where st.team_season_id = tp.team_season_id and sm.profile_id = auth.uid()))))
$$;
revoke all on function app.is_club_player(uuid), app.birthday_card_on(uuid), app.sees_birthday(uuid) from public;

-- the cards to show the signed-in person: birthdays today, and their own for a week
create or replace function public.birthday_cards_now() returns table (player_id uuid, first_name text, name text, on_date date, mine boolean, open boolean, my_text text, greetings jsonb)
language sql stable security definer set search_path = public as $$
  with me as (select app.my_player_id() as id, app.is_active() as ok, app.today() as today),
  b as (
    select pl.id, pl.first_name, pl.last_name, pl.id is not distinct from me.id as mine,
           app.next_birthday(pl.date_of_birth, case when pl.id is not distinct from me.id then me.today - 6 else me.today end) as d, me.today
    from players pl, me where me.ok and pl.date_of_birth is not null)
  select b.id, b.first_name, btrim(b.first_name || ' ' || b.last_name), b.d, b.mine, b.d = b.today and not b.mine,
    (select g.body from birthday_greetings g where g.player_id = b.id and g.on_date = b.d and g.author_id = auth.uid()),
    (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'by', coalesce(nullif(btrim(p.first_name || ' ' || p.last_name), ''), '–'), 'me', g.author_id = auth.uid(), 'text', g.body,
        'can_delete', g.author_id = auth.uid() or b.mine or app.is_admin()) order by g.created_at, g.id), '[]'::jsonb)
     from birthday_greetings g join profiles p on p.id = g.author_id where g.player_id = b.id and g.on_date = b.d)
  from b where b.d <= b.today and app.is_club_player(b.id) and app.birthday_card_on(b.id) and app.sees_birthday(b.id)
  order by b.mine desc, 3
$$;
revoke all on function public.birthday_cards_now() from public, anon;
grant execute on function public.birthday_cards_now() to authenticated;

-- one greeting per person and birthday, on the day itself; writing again replaces it
create or replace function public.greet_birthday(p_player uuid, p_body text) returns void language plpgsql security definer set search_path = public as $$
declare v_body text := btrim(regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g'));
begin
  if not exists (select 1 from birthday_cards_now() c where c.player_id = p_player and c.open) then raise exception 'no birthday card open' using errcode = '42501'; end if;
  if char_length(v_body) not between 1 and 280 then raise exception 'greeting: 1–280 characters' using errcode = '22023'; end if;
  insert into birthday_greetings (player_id, on_date, author_id, body) values (p_player, app.today(), auth.uid(), v_body)
  on conflict (player_id, on_date, author_id) do update set body = excluded.body;
end $$;
revoke all on function public.greet_birthday(uuid, text) from public, anon;
grant execute on function public.greet_birthday(uuid, text) to authenticated;

-- the writer, the birthday player and admins
create or replace function public.delete_birthday_greeting(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  delete from birthday_greetings g where g.id = p_id and app.is_active() and (g.author_id = auth.uid() or g.player_id = app.my_player_id() or app.is_admin());
  if not found then raise exception 'greeting not found' using errcode = 'P0002'; end if;
end $$;
revoke all on function public.delete_birthday_greeting(uuid) from public, anon;
grant execute on function public.delete_birthday_greeting(uuid) to authenticated;

-- the player's own switch (My profile); 'guardian': under 18 and nobody has noted the guardian's yes
create or replace function public.my_birthday_card() returns text language sql stable security definer set search_path = public as $$
  select case when pl.date_of_birth is null then null when c.hidden then 'off' when app.birthday_card_on(pl.id) then 'on' else 'guardian' end
  from players pl left join birthday_cards c on c.player_id = pl.id where pl.id = app.my_player_id() and app.is_active()
$$;
revoke all on function public.my_birthday_card() from public, anon;
grant execute on function public.my_birthday_card() to authenticated;
create or replace function public.set_my_birthday_card(p_on boolean) returns void language plpgsql security definer set search_path = public as $$
declare v uuid := app.my_player_id();
begin
  if v is null or not app.is_active() then raise exception 'no player record' using errcode = '42501'; end if;
  insert into birthday_cards (player_id, hidden) values (v, not p_on) on conflict (player_id) do update set hidden = excluded.hidden;
end $$;
revoke all on function public.set_my_birthday_card(boolean) from public, anon;
grant execute on function public.set_my_birthday_card(boolean) to authenticated;
create or replace function public.set_birthday_guardian(p_player uuid, p_agreed boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not app.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  insert into birthday_cards (player_id, guardian_agreed_at, guardian_agreed_by) values (p_player, case when p_agreed then now() end, case when p_agreed then auth.uid() end)
  on conflict (player_id) do update set guardian_agreed_at = excluded.guardian_agreed_at, guardian_agreed_by = excluded.guardian_agreed_by;
end $$;
revoke all on function public.set_birthday_guardian(uuid, boolean) from public, anon;
grant execute on function public.set_birthday_guardian(uuid, boolean) to authenticated;

create or replace function app.birthday_ref(p_player uuid, p_on date) returns uuid language sql immutable as $$ select md5(p_player::text || ':' || extract(year from p_on)::text)::uuid $$;

-- Admin → People → Birthdays: from three days ago (a late message is better than none) to p_days ahead
create or replace function public.birthdays_admin(p_days int default 60) returns table (player_id uuid, first_name text, name text, on_date date, minor boolean, card text, email text, phone text, locale text, wished_at timestamptz, greetings int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not app.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  return query
  select pl.id, pl.first_name, btrim(pl.first_name || ' ' || pl.last_name), n.d, app.under_18(pl.date_of_birth),
    case when c.hidden then 'off' when app.birthday_card_on(pl.id) then 'on' else 'guardian' end,
    pr.email::text, coalesce(pr.phone, pp.phone), coalesce(pr.locale, 'en'),
    (select o.created_at from email_outbox o where o.kind = 'birthday_wish' and o.ref_id = app.birthday_ref(pl.id, n.d) limit 1),
    (select count(*)::int from birthday_greetings g where g.player_id = pl.id and g.on_date = n.d)
  from players pl cross join lateral (select app.next_birthday(pl.date_of_birth, app.today() - 3) as d) n
  left join profiles pr on pr.id = pl.profile_id left join player_private pp on pp.player_id = pl.id left join birthday_cards c on c.player_id = pl.id
  where pl.date_of_birth is not null and n.d <= app.today() + least(greatest(coalesce(p_days, 60), 0), 366) and app.is_club_player(pl.id)
  order by n.d, 3;
end $$;
revoke all on function public.birthdays_admin(int) from public, anon;
grant execute on function public.birthdays_admin(int) to authenticated;

do $outer$ begin
  alter table email_templates drop constraint if exists email_templates_kind_check;
  alter table email_templates add constraint email_templates_kind_check check (kind in ('reminder_3d', 'reminder_last', 'reminder_now', 'approved', 'request_alert', 'label_game', 'duplicate_alert', 'invoice_new', 'invoice_due_3d', 'invoice_due_today', 'invoice_overdue', 'pitch_alert', 'event_signup', 'event_reminder', 'event_cancelled', 'event_restored', 'birthday_alert'));
  alter table email_outbox drop constraint if exists email_outbox_kind_check;
  alter table email_outbox add constraint email_outbox_kind_check check (kind in ('reminder_3d', 'reminder_last', 'reminder_now', 'approved', 'request_alert', 'duplicate_alert', 'applicant', 'invoice_new', 'invoice_due_3d', 'invoice_due_today', 'invoice_overdue', 'pitch_alert', 'event_signup', 'event_reminder', 'event_cancelled', 'event_restored', 'birthday_alert', 'birthday_wish'));
end $outer$;
insert into email_templates (kind, locale, subject, body, cta) values
 ('birthday_alert', 'en', 'Birthday today: {player}', E'Hi {name},\n\nIt is {player}''s birthday today. You can send a short message from the app.', 'Send a message'),
 ('birthday_alert', 'fi', 'Syntymäpäivä tänään: {player}', E'Hei {name},\n\n{player} täyttää tänään vuosia. Voit lähettää lyhyen viestin sovelluksesta.', 'Lähetä viesti'),
 ('birthday_alert', 'fr', 'Anniversaire aujourd’hui : {player}', E'Bonjour {name},\n\nC’est l’anniversaire de {player} aujourd’hui. Tu peux envoyer un petit message depuis l’application.', 'Envoyer un message'),
 ('birthday_alert', 'ar', 'عيد ميلاد اليوم: {player}', E'مرحبًا {name}،\n\nاليوم عيد ميلاد {player}. يمكنك إرسال رسالة قصيرة من التطبيق.', 'إرسال رسالة')
on conflict (kind, locale) do nothing;

-- 0133's helper, now with the kind and the reference (each email at most once per kind, reference and address)
drop function if exists app.queue_plain_email(text, text, text, text);
create or replace function app.queue_plain_email(p_to text, p_locale text, p_subject text, p_body text, p_kind text default 'applicant', p_ref uuid default gen_random_uuid()) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if to_regclass('public.email_outbox') is null or to_regproc('app.html_escape') is null then
    raise exception 'email: the club''s email sending (migration 0048) is not installed' using errcode = '0A000';
  end if;
  if char_length(btrim(coalesce(p_subject, ''))) not between 1 and 200 or char_length(btrim(coalesce(p_body, ''))) not between 1 and 4000 then
    raise exception 'subject 1–200, body 1–4000 characters' using errcode = '22023';
  end if;
  insert into email_outbox (kind, ref_id, profile_id, to_email, locale, subject, body_text, body_html)
  values (p_kind, p_ref, null, p_to, p_locale, btrim(p_subject), btrim(p_body) || E'\n\n– Afro Foot Club',
    '<div dir="' || case when p_locale = 'ar' then 'rtl' else 'ltr' end || '" style="font-family:Figtree,Arial,sans-serif;font-size:15px;line-height:1.55;color:#101510;max-width:560px">'
    || '<div style="height:6px;background:linear-gradient(90deg,#3DAF2C,#EDF70F);border-radius:3px;margin-bottom:18px"></div>'
    || replace(app.html_escape(btrim(p_body)), E'\n', '<br>')
    || '<p style="color:#5D675F;font-size:13px">Afro Foot Club ry · www.afrofoot.club</p></div>')
  on conflict (kind, ref_id, to_email) do nothing;
  return found;
end $$;
revoke all on function app.queue_plain_email(text, text, text, text, text, uuid) from public;

-- the club's own message to the player, once per birthday, from the day itself to three days after
create or replace function public.send_birthday_wish(p_player uuid, p_subject text, p_body text) returns void language plpgsql security definer set search_path = public as $$
declare b record;
begin
  if not app.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  select * into b from birthdays_admin(0) x where x.player_id = p_player;
  if b.player_id is null then raise exception 'no birthday now' using errcode = 'P0002'; end if;
  if b.email is null then raise exception 'no email address' using errcode = '22023'; end if;
  if not app.queue_plain_email(b.email, b.locale, p_subject, p_body, 'birthday_wish', app.birthday_ref(b.player_id, b.on_date)) then
    raise exception 'already sent' using errcode = '23505';
  end if;
end $$;
revoke all on function public.send_birthday_wish(uuid, text, text) from public, anon;
grant execute on function public.send_birthday_wish(uuid, text, text) to authenticated;

create or replace function app.queue_birthdays() returns int language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in select pl.id, btrim(pl.first_name || ' ' || pl.last_name) as player, a.email, a.locale, a.first_name
    from players pl join profiles a on a.role in ('super_admin', 'club_admin') and a.status = 'active' and a.email is not null and a.id is distinct from pl.profile_id
    where pl.date_of_birth is not null and app.next_birthday(pl.date_of_birth, app.today()) = app.today() and app.is_club_player(pl.id) loop
    if app.queue_email('birthday_alert', r.email::text, r.locale, jsonb_build_object('name', r.first_name, 'player', r.player), app.birthday_ref(r.id, app.today()), null,
         coalesce(app.email_setting('app_url'), 'https://app.afrofoot.club') || '/admin/birthdays') then n := n + 1; end if;
  end loop;
  delete from birthday_greetings where on_date < app.today() - 400;
  return n;
end $$;
revoke all on function app.queue_birthdays() from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('afrofoot-birthdays', '11 5 * * *', 'select app.queue_birthdays();');   -- 07:11 / 08:11 Helsinki
  end if;
exception when others then raise notice 'Could not schedule the birthday job (%).', sqlerrm;
end $$;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.152.0','feature','Birthdays','Admins get an email on the morning of a player''s birthday and can send a message from Admin → People → Birthdays. Teammates and coaches see a birthday card in the app and can write a short greeting that everyone in the team reads. The age is never shown; players can turn their card off, and for under-18s a guardian must agree first.','2026-12-26')
on conflict (version) do nothing;

-- ===== 20260101000135_page_texts_complete.sql =====
-- 0135 Page texts: every text on its page (release 0.153.0). Only the release note; re-runnable.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.153.0','fix','Page texts show every text','Admin → Website → Page texts now lists every text of a page, in the order it comes on the page, including the texts inside boxes. Before, some were only under Forms, and a long page stopped after 120 texts.','2026-12-26')
on conflict (version) do nothing;

-- ===== 20260101000136_page_texts_order.sql =====
-- 0136 Page texts in the order of the page (release 0.154.0). Only the release note; re-runnable.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.154.0','feature','Page texts follow the page','Admin → Website → Page texts now follows each page from top to bottom, in numbered parts with the headings of the page, and a list of the parts to jump to. The texts of a form are on the page the form is on.','2026-12-26')
on conflict (version) do nothing;

-- ===== 20260101000137_training_plans.sql =====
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

-- ===== 20260101000138_admin_training_ideas.sql =====
-- 0138 Training ideas for admins (release 0.155.1). Only the release note; re-runnable.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.155.1','fix','Training ideas for admins','Admin → Teams & events → Training ideas: admins see the page too, for every team. The saved plan shows on the page of the training (Events → the training → Edit).','2026-12-26')
on conflict (version) do nothing;

-- ===== 20260101000139_juniors_weekend.sql =====
-- 0139 Weekend in the juniors' example week (release 0.155.2). Only the release note; re-runnable.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.155.2','content','Weekend in the juniors'' example week','Juniors page, Twice a week: the example week shows Saturday and Sunday too, with a ball on one weekday and one weekend day.','2026-12-26')
on conflict (version) do nothing;

-- ===== 20260101000140_warmups_figures.sql =====
-- 0140 More warm-ups and players in the club's kit in Training ideas (release 0.156.0). Only the release note: saved plans
-- keep only the names of their exercises (0137), so nothing in the database changes. Re-runnable.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.156.0','feature','More warm-ups and players in our kit','Training ideas: nine warm-ups instead of one. Each theme starts with its own, and Swap shows the others. The drawings show running players in the club''s kit instead of circles with numbers.','2026-12-26')
on conflict (version) do nothing;

-- ===== 20260101000141_junior_trials_march_april.sql =====
-- 0141 The juniors' free trial sessions are in March and April (release 0.156.1). The default texts change in packages/i18n;
-- texts edited in Page texts (site_texts, 0108) replace those defaults, so the month is changed inside them too and the
-- rest of each edited text stays. Undo works as usual: the change is in the history. Re-runnable.
update site_texts set value = regexp_replace(regexp_replace(value, 'sessions in March(?! and April)', 'sessions in March and April', 'g'), 'the March trial', 'the March and April trial', 'g')
 where locale = 'en' and key in ('site.jr_gb2_v', 'site.jr_a3', 'site.ji_trial', 'site.jr_regLead') and value ~ 'sessions in March(?! and April)|the March trial';
update site_texts set value = replace(replace(replace(value, 'maaliskuun', 'maalis-huhtikuun'), 'Maaliskuun', 'Maalis-huhtikuun'), 'kokeilutreeneisttä', 'kokeilutreeneistä')
 where locale = 'fi' and key in ('site.jr_gb2_v', 'site.jr_a3', 'site.ji_trial', 'site.jr_regLead') and value ~ '[Mm]aaliskuun|kokeilutreeneisttä';
-- The timeline: only where the label is the month alone or the month and the year.
update site_texts set value = regexp_replace(btrim(value), '^March', 'March–April') where locale = 'en' and key in ('site.jr_step2', 'site.jr_step2_s') and btrim(value) ~ '^March( 2027)?$';
update site_texts set value = case key when 'site.jr_step2' then 'Maalis–huhtikuu 2027' else 'Maalis–huhti' end -- the short one has to fit beside the ball on a phone
 where locale = 'fi' and key in ('site.jr_step2', 'site.jr_step2_s') and btrim(value) ~ '^Maaliskuu( 2027)?$';
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.156.1','content','Juniors: free trials in March and April','The junior pages now say that the free trial sessions are in March and April 2027, in all four languages. Texts edited in Page texts keep their other changes.','2026-12-26')
on conflict (version) do nothing;

-- ===== 20260101000142_drill_full_view.sql =====
-- 0142 Full view for the exercises in Training ideas (release 0.157.0). Only the release note. Re-runnable.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.157.0','feature','See an exercise on the full screen','Training ideas and saved plans: Full view shows the moving picture as big as the screen, with the steps and what happens beside it. Turn the phone sideways for an even bigger picture. Close or Esc goes back.','2026-12-26')
on conflict (version) do nothing;

-- ===== 20260101000143_drill_next_in_full_view.sql =====
-- 0143 The next exercise inside the full view (release 0.158.0). Only the release note. Re-runnable.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.158.0','feature','Go through the whole training on the full screen','Training ideas and saved plans: the full view now has Next and Previous, so you can go from the warm-up to the last exercise without closing it.','2026-12-26')
on conflict (version) do nothing;

-- ===== 20260101000144_more_exercises.sql =====
-- 0144 More exercises and warm-ups (release 0.159.0). Only the release note. Re-runnable.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.159.0','feature','16 new exercises for training','Training ideas: eight new drills and eight new warm-ups, one of each for every theme. Tap Swap or Add an exercise to see them.','2026-12-27')
on conflict (version) do nothing;

-- ===== 20260101000145_training_downloads.sql =====
-- 0145 Trainings to download and play without internet (release 0.160.0). Only the release note. Re-runnable.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.160.0','feature','Training ideas without internet','Coaches can download a training or a single exercise to their phone and play it at the pitch without a connection. Tap Download in Training ideas or on a saved plan.','2026-12-27')
on conflict (version) do nothing;

-- ===== 20260101000146_plan_part_players.sql =====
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

-- ===== 20260101000147_contract_emails.sql =====
-- 0147 The player is told by email when a contract waits for their signature (release 0.162.0).
-- Every way of sending counts (Send to player, Send again, automatic contracts). In the player's language, through the
-- outbox of 0048. The email says only that a contract waits, never what is in it. Accounts that are not active get none.
-- Signed, declined or cancelled before the email left: it is dropped. A problem with the email never stops the sending.
-- Safe to run more than once.
do $outer$
begin
  alter table email_templates drop constraint if exists email_templates_kind_check;
  alter table email_templates add constraint email_templates_kind_check check (kind in ('reminder_3d', 'reminder_last', 'reminder_now', 'approved', 'request_alert', 'label_game', 'duplicate_alert', 'invoice_new', 'invoice_due_3d', 'invoice_due_today', 'invoice_overdue', 'pitch_alert', 'event_signup', 'event_reminder', 'event_cancelled', 'event_restored', 'birthday_alert', 'contract_sent'));
  alter table email_outbox drop constraint if exists email_outbox_kind_check;
  alter table email_outbox add constraint email_outbox_kind_check check (kind in ('reminder_3d', 'reminder_last', 'reminder_now', 'approved', 'request_alert', 'duplicate_alert', 'applicant', 'invoice_new', 'invoice_due_3d', 'invoice_due_today', 'invoice_overdue', 'pitch_alert', 'event_signup', 'event_reminder', 'event_cancelled', 'event_restored', 'birthday_alert', 'birthday_wish', 'contract_sent'));
end $outer$;
insert into email_templates (kind, locale, subject, body, cta) values
 ('contract_sent', 'en', 'Your player contract is ready to sign', E'Hi {name},\n\nYour player contract with Afro Foot Club is waiting for your signature. Sign in to the app, read it and sign it with your full name.\n\nIf you have questions, ask us before you sign.', 'Read and sign'),
 ('contract_sent', 'fi', 'Pelaajasopimuksesi odottaa allekirjoitusta', E'Hei {name},\n\nPelaajasopimuksesi Afro Foot Clubin kanssa odottaa allekirjoitustasi. Kirjaudu sovellukseen, lue sopimus ja allekirjoita se koko nimelläsi.\n\nJos sinulla on kysyttävää, kysy meiltä ennen allekirjoittamista.', 'Lue ja allekirjoita'),
 ('contract_sent', 'fr', 'Ton contrat de joueur est prêt à signer', E'Bonjour {name},\n\nTon contrat de joueur avec Afro Foot Club attend ta signature. Connecte-toi à l’app, lis-le et signe-le avec ton nom complet.\n\nSi tu as des questions, pose-les-nous avant de signer.', 'Lire et signer'),
 ('contract_sent', 'ar', 'عقد اللاعب الخاص بك جاهز للتوقيع', E'مرحبًا {name}،\n\nعقد اللاعب الخاص بك مع Afro Foot Club بانتظار توقيعك. سجّل الدخول إلى التطبيق واقرأ العقد ووقّعه باسمك الكامل.\n\nإذا كانت لديك أسئلة، فاسألنا قبل التوقيع.', 'اقرأ ووقّع')
on conflict (kind, locale) do nothing;

create or replace function app.tell_contract_sent() returns trigger language plpgsql security definer set search_path = public as $$
declare p record;
begin
  if new.status = 'sent' then
    select f.id, f.email::text as email, f.first_name, f.locale into p
      from players pl join profiles f on f.id = pl.profile_id where pl.id = new.player_id and f.status = 'active';
    if found then
      perform app.queue_email('contract_sent', p.email, p.locale, jsonb_build_object('name', coalesce(btrim(p.first_name), '')), new.id, p.id,
        coalesce(app.email_setting('app_url'), 'https://app.afrofoot.club') || '/me/contract/' || new.id);
    end if;
  else
    delete from email_outbox where kind = 'contract_sent' and ref_id = new.id and status = 'queued';
  end if;
  return new;
exception when others then
  raise warning 'contract email for % failed: %', new.id, sqlerrm;
  return new;
end $$;
revoke all on function app.tell_contract_sent() from public, anon, authenticated;
drop trigger if exists tell_contract_sent on player_contracts;
create trigger tell_contract_sent after update of status on player_contracts for each row
  when (old.status is distinct from new.status and 'sent' in (old.status::text, new.status::text)) execute function app.tell_contract_sent();

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.162.0','feature','Contracts: send again, and an email to the player','A declined or cancelled contract can be sent again with one button. The player gets an email when a contract waits for their signature. If the player already has another contract for the same dates, the page says so and links to it.','2026-12-28')
on conflict (version) do nothing;

-- ===== 20260101000148_cancel_invoice.sql =====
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

-- ===== 20260101000149_match_recordings.sql =====
-- 0149 Match recordings (release 0.164.0). When Veo Live streams a club game to the club's YouTube channel, the app finds
-- the video while the game is on (the 10-minute job) and keeps it on the game's page on the website, with no link to paste.
--  * match_recordings: a YouTube video of a Palloliitto game. A stream that broke off and was started again gives several
--    parts. "hidden" takes one off the website; it is then not added again by the job.
--  * record_match_video(video): for the app (service role). The game is the club game that is being played now: kick-off
--    at most 2 hours 30 minutes ago; with two, the one that started last. A video already saved is left as it is.
--  * The job calls the app also while such a game is on, not only when a social post is due.
--  * public_match_recordings: what the website shows (no hidden ones, only games of competitions shown publicly).
-- Safe to run more than once. Needs migrations 0104 and 0105.
create table if not exists match_recordings (
  youtube_id text primary key check (youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  match_external_id text not null references federation_matches(external_id) on delete cascade,
  hidden boolean not null default false,
  added_by uuid default auth.uid() references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists match_recordings_match on match_recordings (match_external_id, created_at);
alter table match_recordings enable row level security;
revoke all on match_recordings from anon;
drop policy if exists admin_all on match_recordings;
create policy admin_all on match_recordings for all to authenticated using (app.is_admin()) with check (app.is_admin());
drop policy if exists coach_all on match_recordings;
create policy coach_all on match_recordings for all to authenticated using (app.is_coach()) with check (app.is_coach());
drop trigger if exists touch on match_recordings;
create trigger touch before update on match_recordings for each row execute function app.touch_updated_at();
drop trigger if exists audit on match_recordings;
create trigger audit after insert or update or delete on match_recordings for each row execute function app.audit();

-- the club game that is being played now, for the club's YouTube channel; null when there is none
create or replace function app.match_on_now() returns text language sql stable security definer set search_path = public as $$
  select m.external_id from federation_matches m
    join federation_competitions c on c.external_id = m.competition_external_id and c.show_publicly
   where m.kickoff_at between now() - interval '150 minutes' and now()
     and coalesce(m.status, 'fixture') in ('fixture', 'played')
     and exists (select 1 from federation_teams t where t.is_club and t.external_id in (m.home_external_id, m.away_external_id))
     and exists (select 1 from site_settings where key = 'live' and value ->> 'youtube_channel' ~ '^UC[\w-]{22}$')
   order by m.kickoff_at desc limit 1
$$;
revoke all on function app.match_on_now() from public, anon, authenticated;

create or replace function public.match_on_now() returns text language sql stable security definer set search_path = public as $$ select app.match_on_now() $$;
revoke all on function public.match_on_now() from public, anon, authenticated;
grant execute on function public.match_on_now() to service_role;

-- Keeps the video that is live now as a recording of the game that is on. Returns the game, null when nothing was added.
create or replace function public.record_match_video(p_video text) returns text language plpgsql security definer set search_path = public as $$
declare v_game text := app.match_on_now();
begin
  if v_game is null then return null; end if;
  insert into match_recordings (youtube_id, match_external_id) values (p_video, v_game) on conflict (youtube_id) do nothing;
  return case when found then v_game end;
end $$;
revoke all on function public.record_match_video(text) from public, anon, authenticated;
grant execute on function public.record_match_video(text) to service_role;

create or replace view public_match_recordings as
select r.match_external_id, r.youtube_id, r.created_at
from match_recordings r
join federation_matches m on m.external_id = r.match_external_id
join federation_competitions c on c.external_id = m.competition_external_id and c.show_publicly
where not r.hidden and exists (select 1 from federation_teams t where t.is_club and t.external_id in (m.home_external_id, m.away_external_id));
grant select on public_match_recordings to anon, authenticated;

-- 0105 again: the job also calls the app while a club game is on
create or replace function app.ping_social_publisher() returns bigint language plpgsql security definer set search_path = public as $$
declare k text := app.vault_secret('cron_secret'); rid bigint;
begin
  begin perform public.queue_live_posts(); exception when others then raise notice 'LIVE posts not queued: %', sqlerrm; end;
  if k is null or to_regprocedure('net.http_get(text,jsonb,jsonb,integer)') is null then return null; end if;
  if app.match_on_now() is null
     and not exists (select 1 from social_posts where status in ('waiting', 'scheduled', 'posting') and post_at <= now() and post_at > now() - interval '3 days') then return null; end if;
  execute 'select net.http_get(url := $1, params := $2, headers := $3, timeout_milliseconds := 60000)' into rid
    using rtrim(coalesce(app.vault_secret('app_url'), 'https://app.afrofoot.club'), '/') || '/api/social/publish', '{}'::jsonb,
          jsonb_build_object('Authorization', 'Bearer ' || k);
  return rid;
end $$;
revoke all on function app.ping_social_publisher() from public, anon, authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.164.0','feature','Match recordings on the website','A club game streamed with Veo Live to the club''s YouTube channel stays on the game''s page on the website: the app finds the video during the game, with no link to paste. Admin or Coach → Palloliitto → Live streams lists the recordings, where one can be hidden, and a YouTube link can be added to a game that was not streamed.','2026-12-28')
on conflict (version) do nothing;

-- ===== 20260101000150_taso_streams.sql =====
-- 0150 Stream links from Palloliitto (release 0.165.0). Either team can add a stream link to a game in Palloliitto's Taso.
-- The sync keeps it with the game, so the game's page on the website can link to it: mostly the opponent's stream of an
-- away game. The club's own Veo link or recording always comes first (decided on the page).
--  * federation_matches.stream_url: an https address, written by the sync and, around kick-off, by the 10-minute job.
--  * federation_matches.stream_hidden: the address an admin or coach took off the website; another address shows again.
--  * matches_near_kickoff(): for the app (service role): club games from 90 minutes before kick-off to 2 h 30 min after.
--  * public_match_taso_streams: what the website reads.
-- Safe to run more than once. Needs migration 0149.
alter table federation_matches add column if not exists stream_url text;
alter table federation_matches add column if not exists stream_hidden text;
alter table federation_matches drop constraint if exists federation_matches_stream_url;
alter table federation_matches add constraint federation_matches_stream_url
  check (stream_url is null or (char_length(stream_url) <= 500 and stream_url ~ '^https://[^/\s"''<>@]+\.[^\s"''<>]+$'));

create or replace function app.matches_near_kickoff() returns setof text language sql stable security definer set search_path = public as $$
  select m.external_id from federation_matches m
    join federation_competitions c on c.external_id = m.competition_external_id and c.show_publicly
   where m.kickoff_at between now() - interval '150 minutes' and now() + interval '90 minutes'
     and coalesce(m.status, 'fixture') in ('fixture', 'played')
     and exists (select 1 from federation_teams t where t.is_club and t.external_id in (m.home_external_id, m.away_external_id))
   order by m.kickoff_at limit 4
$$;
revoke all on function app.matches_near_kickoff() from public, anon, authenticated;
create or replace function public.matches_near_kickoff() returns setof text language sql stable security definer set search_path = public as $$ select app.matches_near_kickoff() $$;
revoke all on function public.matches_near_kickoff() from public, anon, authenticated;
grant execute on function public.matches_near_kickoff() to service_role;

-- takes the link off the website, or shows it again: admins and coaches
create or replace function public.hide_taso_stream(p_match text, p_hidden boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not (app.is_admin() or app.is_coach()) then raise exception 'admins and coaches only' using errcode = '42501'; end if;
  update federation_matches set stream_hidden = case when p_hidden then stream_url end where external_id = p_match and stream_url is not null;
  if not found then raise exception 'no stream link on this game' using errcode = '22023'; end if;
end $$;
revoke all on function public.hide_taso_stream(text, boolean) from public, anon;
grant execute on function public.hide_taso_stream(text, boolean) to authenticated;

create or replace view public_match_taso_streams as
select m.external_id as match_external_id, m.stream_url as url
from federation_matches m
join federation_competitions c on c.external_id = m.competition_external_id and c.show_publicly
where m.stream_url is not null and m.stream_hidden is distinct from m.stream_url
  and exists (select 1 from federation_teams t where t.is_club and t.external_id in (m.home_external_id, m.away_external_id));
grant select on public_match_taso_streams to anon, authenticated;

-- 0149 again: the job calls the app also from 90 minutes before a club game
create or replace function app.ping_social_publisher() returns bigint language plpgsql security definer set search_path = public as $$
declare k text := app.vault_secret('cron_secret'); rid bigint;
begin
  begin perform public.queue_live_posts(); exception when others then raise notice 'LIVE posts not queued: %', sqlerrm; end;
  if k is null or to_regprocedure('net.http_get(text,jsonb,jsonb,integer)') is null then return null; end if;
  if not exists (select 1 from app.matches_near_kickoff())
     and not exists (select 1 from social_posts where status in ('waiting', 'scheduled', 'posting') and post_at <= now() and post_at > now() - interval '3 days') then return null; end if;
  execute 'select net.http_get(url := $1, params := $2, headers := $3, timeout_milliseconds := 60000)' into rid
    using rtrim(coalesce(app.vault_secret('app_url'), 'https://app.afrofoot.club'), '/') || '/api/social/publish', '{}'::jsonb,
          jsonb_build_object('Authorization', 'Bearer ' || k);
  return rid;
end $$;
revoke all on function app.ping_social_publisher() from public, anon, authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.165.0','feature','Opponents'' streams on the match pages','A stream link that a team adds to a game in Palloliitto''s Taso shows on the game''s page on the website as "Watch the stream", mostly for away games. The club''s own video always comes first. Checked every morning and every 10 minutes around kick-off. Admin or Coach → Palloliitto → Live streams: hide a wrong link.','2026-12-28')
on conflict (version) do nothing;

-- ===== 20260101000151_live_post_captions.sql =====
-- 0151 The "We're LIVE" posts without the red dot (release 0.166.0); on Instagram, where links in a post cannot be
-- tapped, with the short address afrofoot.club/live, which always opens the right game. The function of 0105 with new
-- captions; posts still waiting are changed too. Safe to run more than once. Needs migration 0105.
create or replace function app.queue_live_posts(p_site_url text default 'https://www.afrofoot.club') returns int
language plpgsql security definer set search_path = public as $$
declare
  v_on boolean := coalesce((select (value ->> 'on')::boolean from site_settings where key = 'live_posts'), false);
  v_channel boolean := coalesce((select value ->> 'youtube_channel' ~ '^UC[\w-]{22}$' from site_settings where key = 'live'), false);
  v_sp jsonb := coalesce((select value from site_settings where key = 'social_posting'), '{}');
  v_site text := rtrim(coalesce(nullif(p_site_url, ''), 'https://www.afrofoot.club'), '/');
  g record; v_p text; v_cap text; v_link text; n int := 0;
begin
  -- waiting LIVE posts of games that are no longer streamed, cancelled, or with the LIVE posts switched off
  update social_posts s set status = 'cancelled', error = 'Not posted: the game is no longer streamed, or LIVE posts are off.'
   where s.match_external_id is not null and s.status in ('waiting', 'scheduled')
     and (not v_on or not exists (
       select 1 from federation_matches m
        where m.external_id = s.match_external_id and m.kickoff_at is not null and coalesce(m.status, 'fixture') = 'fixture'
          and (v_channel or exists (select 1 from match_streams ms where ms.match_external_id = m.external_id))));
  if not v_on then return 0; end if;
  -- a kick-off that moved: the waiting post moves with it
  update social_posts s set post_at = m.kickoff_at
    from federation_matches m
   where m.external_id = s.match_external_id and s.status in ('waiting', 'scheduled') and s.post_at is distinct from m.kickoff_at;
  for g in
    select m.external_id, m.home_name, m.away_name, m.kickoff_at
      from federation_matches m
      join federation_competitions c on c.external_id = m.competition_external_id and c.show_publicly
     where m.kickoff_at between now() - interval '30 minutes' and now() + interval '2 days'
       and coalesce(m.status, 'fixture') = 'fixture'
       and exists (select 1 from federation_teams t where t.is_club and t.external_id in (m.home_external_id, m.away_external_id))
       and (v_channel or exists (select 1 from match_streams ms where ms.match_external_id = m.external_id))
  loop
    v_link := v_site || '/results/' || g.external_id;
    foreach v_p in array array['facebook', 'instagram', 'linkedin', 'x'] loop
      continue when coalesce((v_sp ->> v_p)::boolean, false) is not true;
      continue when exists (select 1 from social_posts where match_external_id = g.external_id and platform = v_p);
      v_cap := case v_p
        when 'instagram' then format(E'LIVE NOW: %s – %s\nWatch the game live: afrofoot.club/live (link in bio)\nKatso ottelu suorana: afrofoot.club/live (linkki biossa)\n#afrofootclub #football #jalkapallo', g.home_name, g.away_name)
        when 'x' then format(E'LIVE NOW: %s – %s\nWatch live / Katso suorana: %s\n#afrofootclub', left(g.home_name, 60), left(g.away_name, 60), v_link)
        else format(E'LIVE NOW: %s – %s\nWatch the game live / Katso ottelu suorana:\n%s\n#afrofootclub #football #jalkapallo', g.home_name, g.away_name, v_link) end;
      insert into social_posts (match_external_id, platform, caption, status, post_at)
      values (g.external_id, v_p, left(v_cap, 2200), 'waiting', g.kickoff_at);
      n := n + 1;
    end loop;
  end loop;
  return n;
end $$;
revoke all on function app.queue_live_posts(text) from public, anon, authenticated;

update social_posts set caption = case when platform = 'instagram'
    then replace(replace(replace(caption, '🔴 ', ''), 'live, link in bio.', 'live: afrofoot.club/live (link in bio)'), 'suorana, linkki biossa.', 'suorana: afrofoot.club/live (linkki biossa)')
    else replace(caption, '🔴 ', '') end
 where match_external_id is not null and status in ('waiting', 'scheduled') and caption like '🔴 LIVE NOW:%';

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.166.0','feature','New LIVE picture and afrofoot.club/live','The automatic "We''re LIVE" post has a new picture: both crests face to face, the league, the venue and the sponsor. afrofoot.club/live always opens the game that is on, or the next one: put it in the Instagram bio once. Admin → Website → Social media: see the picture, or download a tall one for stories.','2026-12-28')
on conflict (version) do nothing;

-- ===== 20260101000152_match_starters.sql =====
-- 0152 Match page: the club's own starting line-up on the website (release 0.167.0).
-- The line-ups (0098) stay closed to visitors; the view shows only the club's starters of public games: name, number,
-- goals and cards. Players hidden from the website (federation_players.hidden, players.website_hidden) are left out.

alter table federation_match_lineups add column if not exists shirt_number smallint check (shirt_number between 0 and 999);
comment on column federation_match_lineups.shirt_number is 'The number worn in this game (results service); null: the squad number is shown.';

drop view if exists public_match_starters;
create view public_match_starters as
select l.match_external_id, fp.display_name as player_name, coalesce(l.shirt_number, fp.shirt_number) as shirt_number, l.goalkeeper,
       (select count(*) from federation_match_events e where e.match_external_id = l.match_external_id and e.player_external_id = l.player_external_id and e.kind = 'goal')::int as goals,
       (select count(*) from federation_match_events e where e.match_external_id = l.match_external_id and e.player_external_id = l.player_external_id and e.kind = 'yellow')::int as yellow,
       (select count(*) from federation_match_events e where e.match_external_id = l.match_external_id and e.player_external_id = l.player_external_id and e.kind = 'red')::int as red
from federation_match_lineups l
join federation_matches m on m.external_id = l.match_external_id
join federation_competitions c on c.external_id = m.competition_external_id and c.show_publicly
join federation_teams t on t.external_id = l.team_external_id and t.is_club
join federation_players fp on fp.external_id = l.player_external_id
left join players p on p.id = fp.player_id
where l.started and not fp.hidden and not coalesce(p.website_hidden, false);
comment on view public_match_starters is 'Owner''s rights on purpose: the club''s starters of public games for the match page, hidden players left out.';
revoke all on public_match_starters from public, anon, authenticated;
grant select on public_match_starters to anon, authenticated;

-- read the played games with a line-up again, so the numbers are filled in (at most 40 games per run)
update federation_matches m set details_synced_at = null
 where m.details_synced_at is not null
   and exists (select 1 from federation_match_lineups l where l.match_external_id = m.external_id)
   and not exists (select 1 from federation_match_lineups l where l.match_external_id = m.external_id and l.shirt_number is not null)
   and not exists (select 1 from app_releases where version = '0.167.0');

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.167.0','feature','New match page on the website','A game''s page starts with both teams face to face like the LIVE posts: full crests, the score, the scorers and win, draw or loss. Below: the match events minute by minute and the club''s starting line-up with numbers, goals and cards. Players hidden from the website are not in the line-up.','2026-12-28')
on conflict (version) do nothing;

-- ===== 20260101000153_league_auto_update.sql =====
-- 0153 The league table updates by itself (release 0.168.0). Supabase asks the member app (/api/league/sync) at 11 past
-- the hour when an update is due: once every morning from 06:00, and after the club's games until the result is in.
-- A failed update is tried again an hour later. Needs the Vault secret "cron_secret" (like the LIVE posts, 0105).

alter table sync_runs add column if not exists note text;
comment on column sync_runs.note is 'What a successful run could not read (field names and counts, no personal data).';

create or replace function app.league_sync_due(p_now timestamptz default now()) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select (value ->> 'enabled')::boolean from site_settings where key = 'federation'), false)
    and not exists (select 1 from sync_runs where kind = 'federation' and started_at > p_now - interval '50 minutes' and started_at <= p_now)
    and (
      -- this morning's update has not worked yet
      ((p_now at time zone 'Europe/Helsinki')::time >= '06:00' and not exists (
        select 1 from sync_runs where kind = 'federation' and status = 'ok'
          and started_at >= (date_trunc('day', p_now at time zone 'Europe/Helsinki') + interval '6 hours') at time zone 'Europe/Helsinki'))
      -- a club game started 2 to 8 hours ago and its result is not in yet
      or exists (
        select 1 from federation_matches m join federation_teams t on t.external_id in (m.home_external_id, m.away_external_id) and t.is_club
         where m.status = 'fixture' and m.kickoff_at between p_now - interval '8 hours' and p_now - interval '2 hours'));
$$;
revoke all on function app.league_sync_due(timestamptz) from public, anon, authenticated;

create or replace function app.ping_league_sync(p_now timestamptz default now()) returns bigint
language plpgsql security definer set search_path = public as $$
declare k text := app.vault_secret('cron_secret'); rid bigint;
begin
  if k is null or to_regprocedure('net.http_get(text,jsonb,jsonb,integer)') is null then return null; end if;
  if not app.league_sync_due(p_now) then return null; end if;
  execute 'select net.http_get(url := $1, params := $2, headers := $3, timeout_milliseconds := 120000)' into rid
    using rtrim(coalesce(app.vault_secret('app_url'), 'https://app.afrofoot.club'), '/') || '/api/league/sync', '{}'::jsonb,
          jsonb_build_object('Authorization', 'Bearer ' || k);
  return rid;
end $$;
revoke all on function app.ping_league_sync(timestamptz) from public, anon, authenticated;

do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    if exists (select 1 from pg_available_extensions where name = 'pg_net') then create extension if not exists pg_net; end if;
    perform cron.schedule('afrofoot-league-sync', '11 * * * *', 'select app.ping_league_sync();');
  end if;
exception when others then raise notice 'Could not schedule the league update (%). Enable pg_cron and pg_net under Database > Extensions and run this file again.', sqlerrm;
end $$;

-- the service writes 0 for a player without a number: show none
create or replace view public_match_starters as
select l.match_external_id, fp.display_name as player_name, coalesce(l.shirt_number, nullif(fp.shirt_number, 0)) as shirt_number, l.goalkeeper,
       (select count(*) from federation_match_events e where e.match_external_id = l.match_external_id and e.player_external_id = l.player_external_id and e.kind = 'goal')::int as goals,
       (select count(*) from federation_match_events e where e.match_external_id = l.match_external_id and e.player_external_id = l.player_external_id and e.kind = 'yellow')::int as yellow,
       (select count(*) from federation_match_events e where e.match_external_id = l.match_external_id and e.player_external_id = l.player_external_id and e.kind = 'red')::int as red
from federation_match_lineups l
join federation_matches m on m.external_id = l.match_external_id
join federation_competitions c on c.external_id = m.competition_external_id and c.show_publicly
join federation_teams t on t.external_id = l.team_external_id and t.is_club
join federation_players fp on fp.external_id = l.player_external_id
left join players p on p.id = fp.player_id
where l.started and not fp.hidden and not coalesce(p.website_hidden, false);

-- read the line-ups without numbers once more
update federation_matches m set details_synced_at = null
 where m.details_synced_at is not null
   and exists (select 1 from federation_match_lineups l where l.match_external_id = m.external_id)
   and not exists (select 1 from federation_match_lineups l where l.match_external_id = m.external_id and l.shirt_number is not null)
   and not exists (select 1 from app_releases where version = '0.168.0');

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.168.0','feature','The league table updates by itself','The league table, results and line-ups from Palloliitto update every morning and a few hours after each of the club''s games, and a failed update is tried again an hour later. The admin home page says so if the updates stop. The button still works.','2026-12-29')
on conflict (version) do nothing;

-- ===== 20260101000154_place_photos.sql =====
-- 0154 Calendar page: a photo per saved place (release 0.169.0). The file is in the public-media bucket under
-- places/<place>/; admins upload it (storage policy of 0009) and only admins change the column.

alter table locations add column if not exists photo_path text;
alter table locations drop constraint if exists locations_photo_path_ok;
alter table locations add constraint locations_photo_path_ok check (photo_path is null or photo_path ~ ('^places/' || id::text || '/[0-9a-f-]{36}\.jpg$'));
comment on column locations.photo_path is 'Photo of the place in public-media, shown on the website''s calendar.';

create or replace function app.guard_place_photo() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.photo_path is distinct from (case when tg_op = 'UPDATE' then old.photo_path end) and auth.uid() is not null and not app.is_admin() then
    raise exception 'Only club admins change the photo of a place.' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function app.guard_place_photo() from public, anon, authenticated;
drop trigger if exists guard_place_photo on locations;
create trigger guard_place_photo before insert or update of photo_path on locations for each row execute function app.guard_place_photo();

-- the website's calendar (0034) with the kind of place and its photo
create or replace view public_schedule as
select m.id, m.event_type::text as event_type, null::text as kind, t.name as team_name, m.opponent as title, m.home_away, m.division,
       m.kickoff_at as starts_at, m.kickoff_at + interval '2 hours' as ends_at, m.status::text as status, m.goals_for, m.goals_against,
       l.name as venue, l.address as venue_address, l.city, l.maps_url, null::text as description, l.kind as venue_kind, l.photo_path as venue_photo
from matches m join team_seasons ts on ts.id = m.team_season_id and ts.is_public join teams t on t.id = ts.team_id
left join locations l on l.id = m.location_id
where m.status in ('scheduled','played','cancelled','postponed')
union all
select s.id, 'practice', null, t.name, s.title, null, null, s.starts_at, s.ends_at, s.status::text, null, null,
       l.name, l.address, l.city, l.maps_url, null, l.kind, l.photo_path
from training_sessions s join team_seasons ts on ts.id = s.team_season_id and ts.is_public join teams t on t.id = ts.team_id
left join locations l on l.id = s.location_id
where s.public
union all
select e.id, 'event', e.kind, t.name, e.title, null, null, e.starts_at, e.ends_at, e.status, null, null,
       l.name, l.address, l.city, l.maps_url, e.description, l.kind, l.photo_path
from club_events e left join team_seasons ts on ts.id = e.team_season_id left join teams t on t.id = ts.team_id
left join locations l on l.id = e.location_id
where e.public and (e.team_season_id is null or ts.is_public);
grant select on public_schedule to anon, authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.169.0','feature','New calendar page with venue photos and a map','The website''s calendar lists the events on one side and shows the chosen event''s place on the other: photo, map, directions and "Add to my calendar". On a phone the place opens inside the event. Admin → Places: add a photo to a place once, and every event there shows it; without a photo a drawing is shown. The Google map loads only when a visitor presses "Show map".','2026-12-29')
on conflict (version) do nothing;

-- ===== 20260101000155_monthly_quiz.sql =====
-- 0155 Quiz of the month (release 0.170.0). Re-runnable.
--  * From January 2027 every player with an account takes a quiz each month: 10 random questions (up to 2 about the club,
--    the rest Laws of the Game), 70 % right to pass, retakes with other questions until passed. Players under 10 are left out.
--  * Questions are drawn and marked here: the right answers reach the player only after the quiz is sent in.
--  * Admins see everybody's result and coaches their own players'. Nothing is blocked for a player who has not passed.
--  * An email when the quiz opens and one a week before the month ends (app.quiz_month_job, daily). Kept 400 days.

create table if not exists quiz_months (
  month date not null check (extract(day from month) = 1),
  player_id uuid not null references players(id) on delete cascade,
  attempts int not null default 0 check (attempts >= 0),
  best int check (best between 0 and total),
  total int check (total between 1 and 20),
  passed_at timestamptz,
  last_at timestamptz,
  opened_mail_at timestamptz,
  week_mail_at timestamptz,
  reminded_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (month, player_id)
);
create table if not exists quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  month date not null,
  player_id uuid not null,
  questions jsonb not null check (jsonb_typeof(questions) = 'array'),   -- as shown, with the right answers and later the picks
  started_at timestamptz not null default clock_timestamp(),
  finished_at timestamptz,
  score int,
  foreign key (month, player_id) references quiz_months (month, player_id) on delete cascade,
  check ((finished_at is null) = (score is null))
);
create unique index if not exists quiz_attempts_one_open on quiz_attempts (month, player_id) where finished_at is null;
create index if not exists quiz_attempts_player on quiz_attempts (player_id, started_at desc);
create index if not exists quiz_months_player on quiz_months (player_id);
-- read and written only through the functions below
alter table quiz_months enable row level security;
alter table quiz_attempts enable row level security;
revoke all on quiz_months, quiz_attempts from anon, authenticated;
drop trigger if exists audit on quiz_months;
create trigger audit after insert or update or delete on quiz_months for each row execute function app.audit('redact');

create or replace function app.quiz_month() returns date language sql stable as $$ select date_trunc('month', app.today())::date $$;
create or replace function app.quiz_month_end(p_month date) returns date language sql immutable as $$ select (p_month + interval '1 month - 1 day')::date $$;
create or replace function app.quiz_pass_mark(p_total int) returns int language sql immutable as $$ select ceil(p_total * 0.7)::int $$;
-- who takes it: players of the club with an active account, 10 years or older
create or replace function app.quiz_required(p_player uuid) returns boolean language sql stable security definer set search_path = public as $$
  select app.is_club_player(p_player) and exists (select 1 from players pl join profiles pr on pr.id = pl.profile_id
    where pl.id = p_player and pr.status = 'active' and pr.role::text in ('player', 'player_coach')
      and (pl.date_of_birth is null or pl.date_of_birth <= (app.today() - interval '10 years')::date))
$$;
-- whose results the signed-in person sees
create or replace function app.sees_quiz(p_player uuid) returns boolean language sql stable security definer set search_path = public as $$
  select app.is_active() and (app.is_admin() or app.coaches_player(p_player))
$$;
revoke all on function app.quiz_required(uuid), app.sees_quiz(uuid) from public, anon, authenticated;

-- up to three wrong numbers near the right one
create or replace function app.quiz_near(n int, p_min int, p_max int default 100000) returns jsonb language sql immutable as $$
  select to_jsonb(array_prepend(n::text, array(select x::text from unnest(array[n + 1, n - 1, n + 2, n - 2, n + 3]) with ordinality u(x, o) where x between p_min and p_max order by o limit 3)))
$$;
-- the club questions the live data can make (the same as in the practice quiz, apps/app/src/lib/quiz.ts); the right answer comes first
create or replace function app.quiz_club_pool() returns setof jsonb language plpgsql volatile security definer set search_path = public as $$
declare f jsonb := public.quiz_club_facts(); s jsonb := f -> 'scorers'; at int; best text; w jsonb := f -> 'biggest_win'; p jsonb := f -> 'position'; v jsonb; n int;
begin
  if jsonb_array_length(s) >= 3 and (s -> 0 ->> 'goals')::int > (s -> 1 ->> 'goals')::int and jsonb_typeof(f -> 'seasons') = 'array' then
    return next jsonb_build_object('id', 'club-top', 'club', 'top', 'options', (select jsonb_agg(x -> 'name' order by o) from jsonb_array_elements(s) with ordinality u(x, o) where o <= 4),
      'vars', jsonb_build_object('name', s -> 0 -> 'name', 'goals', s -> 0 -> 'goals', 'from', f -> 'seasons' ->> 0, 'to', f -> 'seasons' ->> 1));
  end if;
  select o::int, x into at, best from jsonb_array_elements_text(f -> 'ladder') with ordinality u(x, o) where (f -> 'leagues') ? x order by o limit 1;
  if best is not null then
    return next jsonb_build_object('id', 'club-level', 'club', 'level',
      'options', (select jsonb_agg(x order by o) from (select best as x, 0 as o union all (select x, o from jsonb_array_elements_text(f -> 'ladder') with ordinality u(x, o) where o between at - 2 and at + 2 and o <> at order by o limit 3)) y),
      'vars', jsonb_build_object('league', best, 'all', (select string_agg(x, ', ' order by o) from jsonb_array_elements_text(f -> 'ladder') with ordinality u(x, o) where (f -> 'leagues') ? x)));
  end if;
  if jsonb_typeof(f -> 'founded') = 'number' then
    n := (f ->> 'founded')::int;
    return next jsonb_build_object('id', 'club-founded', 'club', 'founded', 'options', to_jsonb(array[n, n - 2, n + 1, n - 1]::text[]), 'vars', jsonb_build_object('year', n::text));
  end if;
  if jsonb_typeof(w) = 'object' then
    select jsonb_agg(x) into v from (select x from jsonb_array_elements_text(f -> 'opponents') x where x <> w ->> 'opponent' order by random() limit 3) y;
    if jsonb_array_length(v) >= 2 then
      return next jsonb_build_object('id', 'club-win', 'club', 'win', 'options', jsonb_build_array(w -> 'opponent') || v,
        'vars', jsonb_build_object('opponent', w -> 'opponent', 'gf', w ->> 'gf', 'ga', w ->> 'ga', 'season', w ->> 'season'));
    end if;
  end if;
  if jsonb_typeof(p) = 'object' and (p ->> 'teams')::int >= 3 then
    return next jsonb_build_object('id', 'club-position', 'club', 'position', 'options', app.quiz_near((p ->> 'position')::int, 1, (p ->> 'teams')::int),
      'vars', jsonb_build_object('position', p ->> 'position', 'teams', p ->> 'teams', 'league', coalesce(p ->> 'category', ''), 'season', p ->> 'season'));
  end if;
  if coalesce((f ->> 'first_league_season')::int, 0) > 0 then
    n := (f ->> 'first_league_season')::int;
    return next jsonb_build_object('id', 'club-first', 'club', 'first', 'options', app.quiz_near(n, coalesce((f ->> 'founded')::int, 0)), 'vars', jsonb_build_object('year', n::text));
  end if;
  if coalesce((f ->> 'cup_seasons')::int, 0) > 0 then
    n := (f ->> 'cup_seasons')::int;
    return next jsonb_build_object('id', 'club-cups', 'club', 'cups', 'options', app.quiz_near(n, 0), 'vars', jsonb_build_object('count', n));
  end if;
end $$;
-- the options in random order; "answer" says where the first one went
create or replace function app.quiz_shuffle(q jsonb) returns jsonb language sql volatile as $$
  select q || jsonb_build_object('options', jsonb_agg(x order by r), 'answer', (array_agg(r order by o))[1] - 1)
  from (select x, o, row_number() over (order by random()) as r from (select x, case when o - 1 = coalesce((q ->> 'answer')::int, 0) then 0 else o end as o from jsonb_array_elements(q -> 'options') with ordinality u(x, o)) a) b
$$;
revoke all on function app.quiz_near(int, int, int), app.quiz_club_pool(), app.quiz_shuffle(jsonb) from public, anon, authenticated;

-- the signed-in player's quiz of this month: null when they have none
create or replace function public.my_month_quiz() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v uuid := app.my_player_id(); m date := app.quiz_month(); r quiz_months; o quiz_attempts; l quiz_attempts;
begin
  if v is null or not app.is_active() or m < date '2027-01-01' then return null; end if;
  select * into r from quiz_months where month = m and player_id = v;
  -- somebody who joined in the last days of a month starts with the next one
  if r.player_id is null and (not app.quiz_required(v) or extract(day from app.today()) > 21) then return null; end if;
  select * into o from quiz_attempts where month = m and player_id = v and finished_at is null;
  select * into l from quiz_attempts where month = m and player_id = v and finished_at is not null order by finished_at desc limit 1;
  return jsonb_build_object('month', m, 'closes', app.quiz_month_end(m), 'attempts', coalesce(r.attempts, 0), 'best', r.best, 'total', r.total, 'passed', r.passed_at is not null,
    'open', case when o.id is not null then jsonb_build_object('id', o.id, 'questions', (select jsonb_agg(q - 'answer' - 'x' - 'src' order by n) from jsonb_array_elements(o.questions) with ordinality u(q, n))) end,
    'last', case when l.id is not null then jsonb_build_object('score', l.score, 'total', jsonb_array_length(l.questions), 'passed', l.score >= app.quiz_pass_mark(jsonb_array_length(l.questions)), 'questions', l.questions) end);
end $$;

-- draws a new quiz, or keeps the one already open (no re-rolling)
create or replace function public.start_month_quiz() returns void language plpgsql security definer set search_path = public as $$
declare v uuid := app.my_player_id(); m date := app.quiz_month(); r quiz_months; v_size constant int := 10; v_club jsonb; v_rules jsonb; v_all jsonb; seen text[];
begin
  if public.my_month_quiz() is null then raise exception 'no quiz for this player' using errcode = '42501'; end if;
  insert into quiz_months (month, player_id) values (m, v) on conflict do nothing;
  select * into r from quiz_months where month = m and player_id = v for update;
  if r.passed_at is not null then raise exception 'already passed' using errcode = '23505'; end if;
  if exists (select 1 from quiz_attempts where month = m and player_id = v and finished_at is null) then return; end if;
  -- questions this player has not had, or had least often, come first
  select coalesce(array_agg(q ->> 'id'), '{}') into seen from quiz_attempts a, jsonb_array_elements(a.questions) q where a.player_id = v;
  select coalesce(jsonb_agg(q), '[]') into v_club from (select q from app.quiz_club_pool() q order by cardinality(array_positions(seen, q ->> 'id')), random() limit 2) x;
  select coalesce(jsonb_agg(q), '[]') into v_rules from (
    select jsonb_build_object('id', id, 'topic', topic, 'q', question, 'options', options, 'answer', answer, 'x', explain, 'src', source) as q
    from quiz_questions where active order by cardinality(array_positions(seen, id::text)), random() limit v_size - jsonb_array_length(v_club)) x;
  select jsonb_agg(app.quiz_shuffle(q) order by random()) into v_all from jsonb_array_elements(v_club || v_rules) q;
  if coalesce(jsonb_array_length(v_all), 0) < v_size then raise exception 'not enough questions' using errcode = 'P0002'; end if;
  insert into quiz_attempts (month, player_id, questions) values (m, v, v_all);
end $$;

-- marks the quiz: one pick (0 = the first option) for every question
create or replace function public.submit_month_quiz(p_attempt uuid, p_picks int[]) returns boolean language plpgsql security definer set search_path = public as $$
declare v uuid := app.my_player_id(); m date := app.quiz_month(); a quiz_attempts; n int; s int; ok boolean;
begin
  if v is null or not app.is_active() then raise exception 'players only' using errcode = '42501'; end if;
  select * into a from quiz_attempts where id = p_attempt and player_id = v and month = m and finished_at is null for update;
  if a.id is null then raise exception 'no open quiz' using errcode = 'P0002'; end if;
  n := jsonb_array_length(a.questions);
  if coalesce(array_length(p_picks, 1), 0) <> n or array_ndims(p_picks) <> 1 or array_lower(p_picks, 1) <> 1
     or exists (select 1 from jsonb_array_elements(a.questions) with ordinality u(q, i) where p_picks[i] is null or p_picks[i] not between 0 and jsonb_array_length(q -> 'options') - 1) then
    raise exception 'answer every question' using errcode = '22023';
  end if;
  select count(*) filter (where (q ->> 'answer')::int = p_picks[i]), jsonb_agg(q || jsonb_build_object('picked', p_picks[i]) order by i) into s, a.questions
    from jsonb_array_elements(a.questions) with ordinality u(q, i);
  ok := s >= app.quiz_pass_mark(n);
  update quiz_attempts set questions = a.questions, score = s, finished_at = clock_timestamp() where id = a.id;
  update quiz_months set attempts = attempts + 1, best = greatest(coalesce(best, 0), s), total = n, last_at = clock_timestamp(), passed_at = case when ok then clock_timestamp() end
    where month = m and player_id = v;
  return ok;
end $$;

-- results: admins see every player, coaches their own players
create or replace function public.quiz_month_results(p_month date) returns table (player_id uuid, name text, teams text[], state text, best int, total int, attempts int, passed_at timestamptz, last_at timestamptz, reminded_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (app.is_active() and (app.is_admin() or app.is_coach())) then raise exception 'admins and coaches only' using errcode = '42501'; end if;
  return query
  select r.player_id, btrim(pl.first_name || ' ' || pl.last_name),
    array(select distinct t.name::text from team_players tp join team_seasons ts on ts.id = tp.team_season_id join seasons s on s.id = ts.season_id join teams t on t.id = ts.team_id
          where tp.player_id = r.player_id and tp.left_on is null and s.is_current and (app.is_admin() or app.coaches_ts(ts.id)) order by 1),
    case when r.passed_at is not null then 'passed' when r.attempts > 0 then 'retake' else 'todo' end, r.best, r.total, r.attempts, r.passed_at, r.last_at, greatest(r.reminded_at, r.week_mail_at)
  from quiz_months r join players pl on pl.id = r.player_id
  where r.month = p_month and app.sees_quiz(r.player_id) and (r.month < app.quiz_month() or r.attempts > 0 or app.quiz_required(r.player_id))
  order by 2;
end $$;
create or replace function public.quiz_month_list() returns setof date language sql stable security definer set search_path = public as $$
  select distinct r.month from quiz_months r where app.is_active() and (app.is_admin() or app.is_coach()) order by 1 desc
$$;
-- the questions answered wrong most often in a month
create or replace function public.quiz_month_hard(p_month date) returns table (question jsonb, asked int, wrong int) language plpgsql stable security definer set search_path = public as $$
begin
  if not (app.is_active() and (app.is_admin() or app.is_coach())) then raise exception 'admins and coaches only' using errcode = '42501'; end if;
  return query
  select (array_agg(q - 'picked' - 'options' - 'answer' - 'x' || jsonb_build_object('right', q -> 'options' -> (q ->> 'answer')::int) order by a.finished_at desc))[1], count(*)::int, (count(*) filter (where q -> 'picked' <> q -> 'answer'))::int
  from quiz_attempts a, jsonb_array_elements(a.questions) q
  where a.month = p_month and a.finished_at is not null and app.sees_quiz(a.player_id)
  group by q ->> 'id' having count(*) filter (where q -> 'picked' <> q -> 'answer') > 0
  order by (count(*) filter (where q -> 'picked' <> q -> 'answer'))::numeric / count(*) desc, 3 desc, q ->> 'id' limit 10;
end $$;

-- ---------- emails ----------
do $outer$ begin
  alter table email_templates drop constraint if exists email_templates_kind_check;
  alter table email_templates add constraint email_templates_kind_check check (kind in ('reminder_3d', 'reminder_last', 'reminder_now', 'approved', 'request_alert', 'label_game', 'duplicate_alert', 'invoice_new', 'invoice_due_3d', 'invoice_due_today', 'invoice_overdue', 'pitch_alert', 'event_signup', 'event_reminder', 'event_cancelled', 'event_restored', 'birthday_alert', 'contract_sent', 'quiz_open', 'quiz_reminder'));
  alter table email_outbox drop constraint if exists email_outbox_kind_check;
  alter table email_outbox add constraint email_outbox_kind_check check (kind in ('reminder_3d', 'reminder_last', 'reminder_now', 'approved', 'request_alert', 'duplicate_alert', 'applicant', 'invoice_new', 'invoice_due_3d', 'invoice_due_today', 'invoice_overdue', 'pitch_alert', 'event_signup', 'event_reminder', 'event_cancelled', 'event_restored', 'birthday_alert', 'birthday_wish', 'contract_sent', 'quiz_open', 'quiz_reminder'));
end $outer$;
insert into email_templates (kind, locale, subject, body, cta) values
 ('quiz_open', 'en', 'Quiz of the month is open', E'Hi {name},\n\nThis month''s football quiz is open: 10 questions about the rules and the club. You need 70% right to pass, and you can try again if you do not make it.\n\nTake it by {closes}.', 'Take the quiz'),
 ('quiz_open', 'fi', 'Kuukauden visa on auki', E'Hei {name},\n\nTämän kuukauden jalkapallovisa on auki: 10 kysymystä säännöistä ja seurasta. Läpäisyyn tarvitset 70 % oikein, ja voit yrittää uudelleen, jos se ei onnistu heti.\n\nTee visa viimeistään {closes}.', 'Tee visa'),
 ('quiz_open', 'fr', 'Le quiz du mois est ouvert', E'Bonjour {name},\n\nLe quiz foot du mois est ouvert : 10 questions sur les règles et le club. Il faut 70 % de bonnes réponses pour réussir, et tu peux recommencer si besoin.\n\nÀ faire au plus tard le {closes}.', 'Faire le quiz'),
 ('quiz_open', 'ar', 'مسابقة الشهر متاحة الآن', E'مرحبًا {name}،\n\nمسابقة كرة القدم لهذا الشهر متاحة: 10 أسئلة عن القوانين والنادي. تحتاج إلى 70% من الإجابات الصحيحة للنجاح، ويمكنك المحاولة مرة أخرى إن لم تنجح.\n\nآخر موعد: {closes}.', 'ابدأ المسابقة'),
 ('quiz_reminder', 'en', 'Reminder: quiz of the month', E'Hi {name},\n\nYou have not passed this month''s football quiz yet. It has 10 questions and you need 70% right.\n\nThe last day is {closes}.', 'Take the quiz'),
 ('quiz_reminder', 'fi', 'Muistutus: kuukauden visa', E'Hei {name},\n\nEt ole vielä läpäissyt tämän kuukauden jalkapallovisaa. Siinä on 10 kysymystä, ja tarvitset 70 % oikein.\n\nViimeinen päivä on {closes}.', 'Tee visa'),
 ('quiz_reminder', 'fr', 'Rappel : quiz du mois', E'Bonjour {name},\n\nTu n’as pas encore réussi le quiz foot du mois. Il compte 10 questions et il faut 70 % de bonnes réponses.\n\nDernier jour : {closes}.', 'Faire le quiz'),
 ('quiz_reminder', 'ar', 'تذكير: مسابقة الشهر', E'مرحبًا {name}،\n\nلم تنجح بعد في مسابقة كرة القدم لهذا الشهر. فيها 10 أسئلة وتحتاج إلى 70% من الإجابات الصحيحة.\n\nآخر يوم: {closes}.', 'ابدأ المسابقة')
on conflict (kind, locale) do nothing;

-- one email to a player who has not passed; false without an address or when the player wants no reminders or cannot sign in
create or replace function app.quiz_mail(p_kind text, p_month date, p_player uuid, p_tag text) returns boolean language plpgsql security definer set search_path = public as $$
declare a record;
begin
  select pr.id, pr.email::text as email, pr.locale, pr.first_name into a from players pl join profiles pr on pr.id = pl.profile_id
    where pl.id = p_player and pr.status = 'active' and pr.email is not null and pr.reminder_emails and not app.player_blocked(pr.id);
  if a.id is null then return false; end if;
  return app.queue_email(p_kind, a.email, a.locale, jsonb_build_object('name', a.first_name, 'closes', to_char(app.quiz_month_end(p_month), 'FMDD.FMMM.YYYY')),
    md5('quiz:' || p_player::text || ':' || p_month::text || ':' || p_tag)::uuid, a.id, coalesce(app.email_setting('app_url'), 'https://app.afrofoot.club') || '/me/quiz');
end $$;

-- a reminder by an admin or the player's coach, at most once a day each; without a player: to everybody they see who has not passed
create or replace function public.remind_month_quiz(p_player uuid default null) returns int language plpgsql security definer set search_path = public as $$
declare r record; n int := 0; m date := app.quiz_month();
begin
  if not (app.is_active() and (app.is_admin() or app.is_coach())) then raise exception 'admins and coaches only' using errcode = '42501'; end if;
  for r in select q.player_id from quiz_months q where q.month = m and q.passed_at is null and (p_player is null or q.player_id = p_player) and app.sees_quiz(q.player_id) and app.quiz_required(q.player_id)
      and coalesce((greatest(q.reminded_at, q.week_mail_at, q.opened_mail_at) at time zone 'Europe/Helsinki')::date < app.today(), true) loop
    if app.quiz_mail('quiz_reminder', m, r.player_id, 'by-hand-' || app.today()::text) then
      update quiz_months set reminded_at = now() where month = m and player_id = r.player_id;
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;

-- daily: this month's players, the opening email, the reminder in the last week
create or replace function app.quiz_month_job() returns int language plpgsql security definer set search_path = public as $$
declare r record; n int := 0; m date := app.quiz_month(); v_day int := extract(day from app.today())::int;
begin
  delete from quiz_months where month < app.today() - 400;
  if m < date '2027-01-01' then return 0; end if;
  if v_day <= 21 then
    insert into quiz_months (month, player_id) select m, pl.id from players pl where app.quiz_required(pl.id) on conflict do nothing;
  end if;
  for r in select q.* from quiz_months q where q.month = m and q.passed_at is null and app.quiz_required(q.player_id) loop
    if r.opened_mail_at is null and v_day <= 21 then
      if app.quiz_mail('quiz_open', m, r.player_id, 'open') then n := n + 1; end if;
      update quiz_months set opened_mail_at = now() where month = m and player_id = r.player_id;
    elsif r.week_mail_at is null and app.today() >= app.quiz_month_end(m) - 7 then
      if app.quiz_mail('quiz_reminder', m, r.player_id, 'week') then n := n + 1; end if;
      update quiz_months set week_mail_at = now() where month = m and player_id = r.player_id;
    end if;
  end loop;
  return n;
end $$;
revoke all on function app.quiz_mail(text, date, uuid, text), app.quiz_month_job() from public, anon, authenticated;
revoke all on function public.my_month_quiz(), public.start_month_quiz(), public.submit_month_quiz(uuid, int[]), public.quiz_month_results(date), public.quiz_month_list(), public.quiz_month_hard(date), public.remind_month_quiz(uuid) from public, anon;
grant execute on function public.my_month_quiz(), public.start_month_quiz(), public.submit_month_quiz(uuid, int[]), public.quiz_month_results(date), public.quiz_month_list(), public.quiz_month_hard(date), public.remind_month_quiz(uuid) to authenticated;
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('afrofoot-month-quiz', '21 6 * * *', 'select app.quiz_month_job();');   -- 08:21 / 09:21 Helsinki
  end if;
exception when others then raise notice 'Could not schedule the quiz job (%).', sqlerrm;
end $$;

-- 40 more questions, checked against the IFAB Laws of the Game 2026/27 (theifab.com); one that is there already is not added again
insert into quiz_questions (topic, question, options, answer, explain, source)
select v.topic, v.question::jsonb, v.options::jsonb, v.answer, v.explain::jsonb, v.source from (values
('rules', '{"en": "How many players may a team have on the pitch when the match starts?", "fi": "Montako pelaajaa joukkueella saa olla enintään kentällä ottelun alkaessa?", "fr": "Combien de joueurs une équipe peut-elle avoir au maximum sur le terrain au début du match ?", "ar": "كم لاعبًا كحد أقصى يمكن أن يكون للفريق في الملعب عند بداية المباراة؟"}', '[{"en": "11", "fi": "11", "fr": "11", "ar": "11"}, {"en": "10", "fi": "10", "fr": "10", "ar": "10"}, {"en": "12", "fi": "12", "fr": "12", "ar": "12"}, {"en": "9", "fi": "9", "fr": "9", "ar": "9"}]', 0, '{"en": "At most eleven, and one of them must be the goalkeeper.", "fi": "Enintään yksitoista, ja yhden heistä on oltava maalivahti.", "fr": "Onze au maximum, dont un gardien.", "ar": "أحد عشر لاعبًا كحد أقصى، أحدهم حارس المرمى."}', 'IFAB Laws of the Game 2026/27, Law 3'),
('rules', '{"en": "May an outfield player change places with the goalkeeper during a match?", "fi": "Saako kenttäpelaaja vaihtaa paikkaa maalivahdin kanssa ottelun aikana?", "fr": "Un joueur de champ peut-il échanger sa place avec le gardien pendant le match ?", "ar": "هل يمكن للاعب ميدان أن يتبادل مكانه مع حارس المرمى أثناء المباراة؟"}', '[{"en": "Yes, at a stoppage and after telling the referee", "fi": "Kyllä, pelikatkolla ja kun erotuomarille on kerrottu", "fr": "Oui, lors d’un arrêt de jeu et après avoir prévenu l’arbitre", "ar": "نعم، عند توقف اللعب وبعد إبلاغ الحكم"}, {"en": "Yes, at any time without telling anyone", "fi": "Kyllä, milloin tahansa kenellekään kertomatta", "fr": "Oui, à tout moment sans prévenir personne", "ar": "نعم، في أي وقت دون إبلاغ أحد"}, {"en": "Only at half-time", "fi": "Vain puoliajalla", "fr": "Seulement à la mi-temps", "ar": "بين الشوطين فقط"}, {"en": "No, never", "fi": "Ei koskaan", "fr": "Non, jamais", "ar": "لا، أبدًا"}]', 0, '{"en": "The referee must know before the change, and it is made during a stoppage in play.", "fi": "Erotuomarin on tiedettävä vaihdosta etukäteen, ja se tehdään pelikatkolla.", "fr": "L’arbitre doit être informé avant, et le changement se fait lors d’un arrêt de jeu.", "ar": "يجب إبلاغ الحكم قبل التبديل، ويتم ذلك أثناء توقف اللعب."}', 'IFAB Laws of the Game 2026/27, Law 3'),
('rules', '{"en": "Where does a substitute enter the pitch?", "fi": "Mistä vaihtopelaaja tulee kentälle?", "fr": "Par où un remplaçant entre-t-il sur le terrain ?", "ar": "من أين يدخل البديل إلى الملعب؟"}', '[{"en": "At the halfway line", "fi": "Keskiviivan kohdalta", "fr": "Au niveau de la ligne médiane", "ar": "عند خط المنتصف"}, {"en": "Behind the goal", "fi": "Maalin takaa", "fr": "Derrière le but", "ar": "من خلف المرمى"}, {"en": "At the corner flag", "fi": "Kulmalipun kohdalta", "fr": "Au poteau de corner", "ar": "عند راية الركنية"}, {"en": "Anywhere", "fi": "Mistä tahansa", "fr": "N’importe où", "ar": "من أي مكان"}]', 0, '{"en": "At the halfway line, during a stoppage, after the other player has left and the referee has signalled.", "fi": "Keskiviivan kohdalta pelikatkolla, kun vaihdettava pelaaja on poistunut ja erotuomari antanut merkin.", "fr": "À la ligne médiane, pendant un arrêt de jeu, une fois le joueur remplacé sorti et le signal de l’arbitre donné.", "ar": "عند خط المنتصف أثناء توقف اللعب، بعد خروج اللاعب المستبدل وإشارة الحكم."}', 'IFAB Laws of the Game 2026/27, Law 3'),
('rules', '{"en": "How quickly must a player being substituted leave the pitch?", "fi": "Kuinka nopeasti vaihdettavan pelaajan on poistuttava kentältä?", "fr": "En combien de temps un joueur remplacé doit-il quitter le terrain ?", "ar": "ما المدة التي يجب أن يغادر خلالها اللاعب المستبدل الملعب؟"}', '[{"en": "Within 10 seconds", "fi": "10 sekunnissa", "fr": "En 10 secondes", "ar": "خلال 10 ثوانٍ"}, {"en": "Within 30 seconds", "fi": "30 sekunnissa", "fr": "En 30 secondes", "ar": "خلال 30 ثانية"}, {"en": "Within a minute", "fi": "Minuutissa", "fr": "En une minute", "ar": "خلال دقيقة"}, {"en": "There is no limit", "fi": "Aikarajaa ei ole", "fr": "Il n’y a pas de limite", "ar": "لا يوجد حد زمني"}]', 0, '{"en": "New in 2026/27: ten seconds from the board or the referee’s signal, unless safety or an injury prevents it.", "fi": "Uutta kaudella 2026/27: kymmenen sekuntia taulun tai erotuomarin merkin jälkeen, ellei turvallisuus tai loukkaantuminen estä.", "fr": "Nouveau en 2026/27 : dix secondes après le panneau ou le signal de l’arbitre, sauf sécurité ou blessure.", "ar": "جديد في 2026/27: عشر ثوانٍ من ظهور اللوحة أو إشارة الحكم، إلا لأسباب السلامة أو الإصابة."}', 'IFAB Laws of the Game 2026/27, Law 3'),
('rules', '{"en": "A player gets a red card during the match. May a substitute replace them?", "fi": "Pelaaja saa punaisen kortin ottelun aikana. Saako vaihtopelaaja tulla tilalle?", "fr": "Un joueur reçoit un carton rouge pendant le match. Peut-on le remplacer ?", "ar": "تلقى لاعب بطاقة حمراء أثناء المباراة. هل يمكن استبداله؟"}', '[{"en": "No, the team plays on with one fewer", "fi": "Ei, joukkue jatkaa yhdellä pelaajalla vähemmän", "fr": "Non, l’équipe continue à un de moins", "ar": "لا، يكمل الفريق بلاعب أقل"}, {"en": "Yes, straight away", "fi": "Kyllä, heti", "fr": "Oui, tout de suite", "ar": "نعم، فورًا"}, {"en": "Yes, after 10 minutes", "fi": "Kyllä, 10 minuutin kuluttua", "fr": "Oui, après 10 minutes", "ar": "نعم، بعد 10 دقائق"}, {"en": "Yes, at half-time", "fi": "Kyllä, puoliajalla", "fr": "Oui, à la mi-temps", "ar": "نعم، بين الشوطين"}]', 0, '{"en": "A player sent off after kick-off cannot be replaced.", "fi": "Aloituspotkun jälkeen ulosajettua pelaajaa ei voi korvata.", "fr": "Un joueur exclu après le coup d’envoi ne peut pas être remplacé.", "ar": "لا يمكن استبدال لاعب طُرد بعد ركلة البداية."}', 'IFAB Laws of the Game 2026/27, Law 3'),
('rules', '{"en": "What must the team captain wear?", "fi": "Mitä joukkueen kapteenin on pidettävä?", "fr": "Que doit porter le capitaine ?", "ar": "ماذا يجب أن يرتدي قائد الفريق؟"}', '[{"en": "An armband", "fi": "Käsivarsinauha", "fr": "Un brassard", "ar": "شارة على الذراع"}, {"en": "A different shirt", "fi": "Erilainen paita", "fr": "Un maillot différent", "ar": "قميص مختلف"}, {"en": "Shirt number 10", "fi": "Pelinumero 10", "fr": "Le numéro 10", "ar": "القميص رقم 10"}, {"en": "White boots", "fi": "Valkoiset kengät", "fr": "Des chaussures blanches", "ar": "حذاء أبيض"}]', 0, '{"en": "Each team has a captain on the pitch who wears an identifying armband.", "fi": "Joukkueella on kentällä kapteeni, jonka tunnistaa käsivarsinauhasta.", "fr": "Chaque équipe a sur le terrain un capitaine reconnaissable à son brassard.", "ar": "لكل فريق قائد في الملعب يُعرف بشارة الذراع."}', 'IFAB Laws of the Game 2026/27, Law 3'),
('rules', '{"en": "Which of these must every player wear?", "fi": "Mikä näistä on pakollinen jokaiselle pelaajalle?", "fr": "Lequel de ces équipements est obligatoire pour tous ?", "ar": "أي من هذه إلزامي لكل لاعب؟"}', '[{"en": "Shin guards", "fi": "Säärisuojat", "fr": "Les protège-tibias", "ar": "واقي الساق"}, {"en": "Gloves", "fi": "Käsineet", "fr": "Les gants", "ar": "القفازات"}, {"en": "A headband", "fi": "Otsanauha", "fr": "Un bandeau", "ar": "عصابة الرأس"}, {"en": "An undershirt", "fi": "Aluspaita", "fr": "Un sous-maillot", "ar": "قميص داخلي"}]', 0, '{"en": "Compulsory: shirt with sleeves, shorts, socks, shin guards and footwear.", "fi": "Pakolliset: hihallinen paita, shortsit, sukat, säärisuojat ja jalkineet.", "fr": "Obligatoires : maillot à manches, short, chaussettes, protège-tibias et chaussures.", "ar": "الإلزامي: قميص بأكمام وسروال قصير وجوارب وواقي ساق وحذاء."}', 'IFAB Laws of the Game 2026/27, Law 4'),
('rules', '{"en": "May you play with a ring or earring if it is covered with tape?", "fi": "Saako sormuksen tai korvakorun kanssa pelata, jos sen teippaa?", "fr": "Peut-on jouer avec une bague ou une boucle d’oreille couverte de ruban adhésif ?", "ar": "هل يمكن اللعب بخاتم أو قرط مغطى بشريط لاصق؟"}', '[{"en": "No, jewellery must be taken off", "fi": "Ei, korut on otettava pois", "fr": "Non, les bijoux doivent être retirés", "ar": "لا، يجب خلع المجوهرات"}, {"en": "Yes, always", "fi": "Kyllä, aina", "fr": "Oui, toujours", "ar": "نعم، دائمًا"}, {"en": "Yes, if the captain agrees", "fi": "Kyllä, jos kapteeni suostuu", "fr": "Oui, si le capitaine est d’accord", "ar": "نعم، إذا وافق القائد"}, {"en": "Only the goalkeeper may", "fi": "Vain maalivahti saa", "fr": "Seulement le gardien", "ar": "حارس المرمى فقط"}]', 0, '{"en": "All jewellery is forbidden, and covering it with tape is not allowed.", "fi": "Kaikki korut ovat kiellettyjä, eikä niiden teippaaminen riitä.", "fr": "Tous les bijoux sont interdits, même couverts de ruban adhésif.", "ar": "كل المجوهرات ممنوعة، ولا يُسمح بتغطيتها بشريط لاصق."}', 'IFAB Laws of the Game 2026/27, Law 4'),
('rules', '{"en": "What colour must the goalkeeper’s kit be?", "fi": "Minkä värinen maalivahdin peliasun on oltava?", "fr": "De quelle couleur doit être la tenue du gardien ?", "ar": "ما اللون الذي يجب أن يكون عليه زي حارس المرمى؟"}', '[{"en": "Different from the other players and the referees", "fi": "Eri värinen kuin muilla pelaajilla ja erotuomareilla", "fr": "Différente des autres joueurs et des arbitres", "ar": "مختلف عن بقية اللاعبين والحكام"}, {"en": "The same as the team", "fi": "Sama kuin joukkueella", "fr": "La même que son équipe", "ar": "مثل لون فريقه"}, {"en": "Always yellow", "fi": "Aina keltainen", "fr": "Toujours jaune", "ar": "أصفر دائمًا"}, {"en": "Always black", "fi": "Aina musta", "fr": "Toujours noire", "ar": "أسود دائمًا"}]', 0, '{"en": "The goalkeeper must be easy to tell apart from everyone else.", "fi": "Maalivahdin on erotuttava selvästi kaikista muista.", "fr": "Le gardien doit se distinguer de tous les autres.", "ar": "يجب تمييز الحارس بسهولة عن الجميع."}', 'IFAB Laws of the Game 2026/27, Law 4'),
('rules', '{"en": "How long may the half-time break be at most?", "fi": "Kuinka pitkä puoliaika saa enintään olla?", "fr": "Combien de temps la mi-temps peut-elle durer au maximum ?", "ar": "ما أقصى مدة للاستراحة بين الشوطين؟"}', '[{"en": "15 minutes", "fi": "15 minuuttia", "fr": "15 minutes", "ar": "15 دقيقة"}, {"en": "10 minutes", "fi": "10 minuuttia", "fr": "10 minutes", "ar": "10 دقائق"}, {"en": "20 minutes", "fi": "20 minuuttia", "fr": "20 minutes", "ar": "20 دقيقة"}, {"en": "5 minutes", "fi": "5 minuuttia", "fr": "5 minutes", "ar": "5 دقائق"}]', 0, '{"en": "The break may not be longer than 15 minutes.", "fi": "Tauko saa kestää enintään 15 minuuttia.", "fr": "La pause ne peut pas dépasser 15 minutes.", "ar": "لا يجوز أن تتجاوز الاستراحة 15 دقيقة."}', 'IFAB Laws of the Game 2026/27, Law 7'),
('rules', '{"en": "What does the team that wins the coin toss choose?", "fi": "Mitä kolikonheiton voittanut joukkue saa valita?", "fr": "Que choisit l’équipe qui gagne le tirage au sort ?", "ar": "ماذا يختار الفريق الفائز بالقرعة؟"}', '[{"en": "Which goal to attack first, or to take the kick-off", "fi": "Kumpaan maaliin hyökkää ensin, tai aloituspotkun", "fr": "Le but à attaquer d’abord, ou le coup d’envoi", "ar": "المرمى الذي يهاجمه أولًا أو تنفيذ ركلة البداية"}, {"en": "Only which goal to attack", "fi": "Vain kumpaan maaliin hyökkää", "fr": "Seulement le but à attaquer", "ar": "المرمى الذي يهاجمه فقط"}, {"en": "Only the kick-off", "fi": "Vain aloituspotkun", "fr": "Seulement le coup d’envoi", "ar": "ركلة البداية فقط"}, {"en": "The match ball", "fi": "Ottelupallon", "fr": "Le ballon du match", "ar": "كرة المباراة"}]', 0, '{"en": "The winner picks one, and the opponents get the other.", "fi": "Voittaja valitsee toisen, ja vastustaja saa toisen.", "fr": "Le gagnant choisit l’un, l’adversaire obtient l’autre.", "ar": "يختار الفائز أحدهما ويحصل الخصم على الآخر."}', 'IFAB Laws of the Game 2026/27, Law 8'),
('rules', '{"en": "Where must the players be at kick-off, except the one taking it?", "fi": "Missä pelaajien on oltava aloituspotkussa, potkaisijaa lukuun ottamatta?", "fr": "Où doivent être les joueurs au coup d’envoi, sauf celui qui le donne ?", "ar": "أين يجب أن يكون اللاعبون عند ركلة البداية ما عدا منفذها؟"}', '[{"en": "In their own half", "fi": "Omalla kenttäpuoliskollaan", "fr": "Dans leur propre moitié de terrain", "ar": "في نصف ملعبهم"}, {"en": "Anywhere", "fi": "Missä tahansa", "fr": "N’importe où", "ar": "في أي مكان"}, {"en": "In the centre circle", "fi": "Keskiympyrässä", "fr": "Dans le rond central", "ar": "في دائرة المنتصف"}, {"en": "Outside the pitch", "fi": "Kentän ulkopuolella", "fr": "Hors du terrain", "ar": "خارج الملعب"}]', 0, '{"en": "Everyone else stays in their own half, and the opponents at least 9.15 m from the ball.", "fi": "Muut ovat omalla puoliskollaan, ja vastustajat vähintään 9,15 metrin päässä pallosta.", "fr": "Tous les autres restent dans leur moitié, les adversaires à au moins 9,15 m du ballon.", "ar": "يبقى الجميع في نصف ملعبهم، والخصوم على بعد 9.15 م على الأقل من الكرة."}', 'IFAB Laws of the Game 2026/27, Law 8'),
('rules', '{"en": "At a dropped ball, how far away must all the other players be?", "fi": "Kuinka kaukana muiden pelaajien on oltava pudotuspallossa?", "fr": "Lors d’une balle à terre, à quelle distance doivent être les autres joueurs ?", "ar": "عند إسقاط الكرة، كم يجب أن يبتعد بقية اللاعبين؟"}', '[{"en": "4 m", "fi": "4 m", "fr": "4 m", "ar": "4 م"}, {"en": "2 m", "fi": "2 m", "fr": "2 m", "ar": "2 م"}, {"en": "9.15 m", "fi": "9,15 m", "fr": "9,15 m", "ar": "9.15 م"}, {"en": "1 m", "fi": "1 m", "fr": "1 m", "ar": "1 م"}]', 0, '{"en": "All other players stay at least 4 m away until the ball touches the ground.", "fi": "Muut pelaajat ovat vähintään 4 metrin päässä, kunnes pallo koskettaa maata.", "fr": "Les autres joueurs restent à au moins 4 m jusqu’à ce que le ballon touche le sol.", "ar": "يبقى بقية اللاعبين على بعد 4 أمتار على الأقل حتى تلمس الكرة الأرض."}', 'IFAB Laws of the Game 2026/27, Law 8'),
('rules', '{"en": "The ball rolls along on the touchline. Is it out?", "fi": "Pallo vierii sivurajan päällä. Onko se ulkona?", "fr": "Le ballon roule sur la ligne de touche. Est-il sorti ?", "ar": "تتدحرج الكرة على خط التماس. هل خرجت؟"}', '[{"en": "No, play goes on", "fi": "Ei, peli jatkuu", "fr": "Non, le jeu continue", "ar": "لا، يستمر اللعب"}, {"en": "Yes, throw-in", "fi": "Kyllä, rajaheitto", "fr": "Oui, touche", "ar": "نعم، رمية تماس"}, {"en": "Yes, dropped ball", "fi": "Kyllä, pudotuspallo", "fr": "Oui, balle à terre", "ar": "نعم، إسقاط الكرة"}, {"en": "Only if a player stops", "fi": "Vain jos pelaaja pysähtyy", "fr": "Seulement si un joueur s’arrête", "ar": "فقط إذا توقف لاعب"}]', 0, '{"en": "The ball is out only when all of it has crossed the line, on the ground or in the air.", "fi": "Pallo on ulkona vasta, kun se on kokonaan ylittänyt rajan maassa tai ilmassa.", "fr": "Le ballon n’est sorti que s’il a entièrement franchi la ligne, au sol ou en l’air.", "ar": "لا تخرج الكرة إلا إذا تجاوزت الخط بالكامل على الأرض أو في الهواء."}', 'IFAB Laws of the Game 2026/27, Law 9'),
('rules', '{"en": "The ball hits the corner flagpost and stays on the pitch. What happens?", "fi": "Pallo osuu kulmalipputankoon ja jää kentälle. Mitä tapahtuu?", "fr": "Le ballon touche le poteau de corner et reste sur le terrain. Que se passe-t-il ?", "ar": "ترتطم الكرة براية الركنية وتبقى في الملعب. ماذا يحدث؟"}', '[{"en": "Play goes on", "fi": "Peli jatkuu", "fr": "Le jeu continue", "ar": "يستمر اللعب"}, {"en": "A corner kick", "fi": "Kulmapotku", "fr": "Un corner", "ar": "ركلة ركنية"}, {"en": "A throw-in", "fi": "Rajaheitto", "fr": "Une touche", "ar": "رمية تماس"}, {"en": "A dropped ball", "fi": "Pudotuspallo", "fr": "Une balle à terre", "ar": "إسقاط الكرة"}]', 0, '{"en": "The ball is in play when it rebounds off a post, the crossbar or a corner flagpost and stays on the pitch.", "fi": "Pallo on pelissä, kun se kimpoaa tolpasta, poikkipuusta tai kulmalipputangosta ja jää kentälle.", "fr": "Le ballon reste en jeu s’il rebondit sur un poteau, la barre ou un poteau de corner et reste sur le terrain.", "ar": "تبقى الكرة في اللعب إذا ارتدت من القائم أو العارضة أو راية الركنية وبقيت في الملعب."}', 'IFAB Laws of the Game 2026/27, Law 9'),
('rules', '{"en": "How many kicks does each team take at first in a penalty shoot-out?", "fi": "Montako potkua kumpikin joukkue saa aluksi rangaistuspotkukilpailussa?", "fr": "Combien de tirs chaque équipe a-t-elle d’abord lors d’une séance de tirs au but ?", "ar": "كم ركلة ينفذ كل فريق في البداية في ركلات الترجيح؟"}', '[{"en": "5", "fi": "5", "fr": "5", "ar": "5"}, {"en": "3", "fi": "3", "fr": "3", "ar": "3"}, {"en": "4", "fi": "4", "fr": "4", "ar": "4"}, {"en": "11", "fi": "11", "fr": "11", "ar": "11"}]', 0, '{"en": "Five each. If the score is still level, the kicks go on until one team has scored one more after the same number of kicks.", "fi": "Viisi. Jos tilanne on tasan, jatketaan, kunnes toinen on tehnyt yhden maalin enemmän samalla potkumäärällä.", "fr": "Cinq chacune. En cas d’égalité, on continue jusqu’à ce qu’une équipe ait un but de plus après le même nombre de tirs.", "ar": "خمس لكل فريق. وإذا استمر التعادل تستمر الركلات حتى يتقدم فريق بهدف بعد العدد نفسه من الركلات."}', 'IFAB Laws of the Game 2026/27, Law 10'),
('rules', '{"en": "An attacker gets the ball directly from a goal kick in an offside position. Is it an offence?", "fi": "Hyökkääjä saa pallon suoraan maalipotkusta paitsioasemassa. Onko se rike?", "fr": "Un attaquant en position de hors-jeu reçoit le ballon directement d’un coup de pied de but. Est-ce une faute ?", "ar": "تلقى مهاجم الكرة مباشرة من ركلة مرمى وهو في موقف تسلل. هل هي مخالفة؟"}', '[{"en": "No", "fi": "Ei", "fr": "Non", "ar": "لا"}, {"en": "Yes", "fi": "Kyllä", "fr": "Oui", "ar": "نعم"}, {"en": "Only in the penalty area", "fi": "Vain rangaistusalueella", "fr": "Seulement dans la surface de réparation", "ar": "فقط داخل منطقة الجزاء"}, {"en": "Only in the first half", "fi": "Vain ensimmäisellä puoliajalla", "fr": "Seulement en première mi-temps", "ar": "فقط في الشوط الأول"}]', 0, '{"en": "There is no offside directly from a goal kick, a throw-in or a corner kick.", "fi": "Suoraan maalipotkusta, rajaheitosta tai kulmapotkusta ei ole paitsiota.", "fr": "Pas de hors-jeu directement sur un coup de pied de but, une touche ou un corner.", "ar": "لا تسلل مباشرة من ركلة مرمى أو رمية تماس أو ركلة ركنية."}', 'IFAB Laws of the Game 2026/27, Law 11'),
('rules', '{"en": "What does the referee give for offside?", "fi": "Mitä erotuomari tuomitsee paitsiosta?", "fr": "Que siffle l’arbitre pour un hors-jeu ?", "ar": "ماذا يحتسب الحكم عند التسلل؟"}', '[{"en": "An indirect free kick to the opponents", "fi": "Epäsuora vapaapotku vastustajalle", "fr": "Un coup franc indirect pour l’adversaire", "ar": "ركلة حرة غير مباشرة للخصم"}, {"en": "A direct free kick to the opponents", "fi": "Suora vapaapotku vastustajalle", "fr": "Un coup franc direct pour l’adversaire", "ar": "ركلة حرة مباشرة للخصم"}, {"en": "A dropped ball", "fi": "Pudotuspallo", "fr": "Une balle à terre", "ar": "إسقاط الكرة"}, {"en": "A goal kick", "fi": "Maalipotku", "fr": "Un coup de pied de but", "ar": "ركلة مرمى"}]', 0, '{"en": "An indirect free kick where the offence happened.", "fi": "Epäsuora vapaapotku paikasta, jossa rike tapahtui.", "fr": "Un coup franc indirect à l’endroit de l’infraction.", "ar": "ركلة حرة غير مباشرة من مكان المخالفة."}', 'IFAB Laws of the Game 2026/27, Law 11'),
('rules', '{"en": "Which parts of the body do not count when judging offside?", "fi": "Mitä kehon osia ei lasketa mukaan paitsiota arvioitaessa?", "fr": "Quelles parties du corps ne comptent pas pour juger un hors-jeu ?", "ar": "أي أجزاء الجسم لا تُحتسب عند الحكم على التسلل؟"}', '[{"en": "Hands and arms", "fi": "Kädet ja käsivarret", "fr": "Les mains et les bras", "ar": "اليدان والذراعان"}, {"en": "Feet", "fi": "Jalkaterät", "fr": "Les pieds", "ar": "القدمان"}, {"en": "The head", "fi": "Pää", "fr": "La tête", "ar": "الرأس"}, {"en": "Knees", "fi": "Polvet", "fr": "Les genoux", "ar": "الركبتان"}]', 0, '{"en": "Hands and arms are not considered, the goalkeeper’s included.", "fi": "Käsiä ja käsivarsia ei lasketa, ei myöskään maalivahdin.", "fr": "Les mains et les bras ne comptent pas, ceux du gardien non plus.", "ar": "لا تُحتسب اليدان والذراعان، بما في ذلك للحارس."}', 'IFAB Laws of the Game 2026/27, Law 11'),
('rules', '{"en": "A player stands in an offside position but does not take part in play. What happens?", "fi": "Pelaaja on paitsioasemassa mutta ei osallistu peliin. Mitä tapahtuu?", "fr": "Un joueur est en position de hors-jeu mais ne participe pas au jeu. Que se passe-t-il ?", "ar": "لاعب في موقف تسلل لكنه لا يشارك في اللعب. ماذا يحدث؟"}', '[{"en": "Play goes on", "fi": "Peli jatkuu", "fr": "Le jeu continue", "ar": "يستمر اللعب"}, {"en": "An indirect free kick to the opponents", "fi": "Epäsuora vapaapotku vastustajalle", "fr": "Un coup franc indirect pour l’adversaire", "ar": "ركلة حرة غير مباشرة للخصم"}, {"en": "A yellow card", "fi": "Keltainen kortti", "fr": "Un carton jaune", "ar": "بطاقة صفراء"}, {"en": "A dropped ball", "fi": "Pudotuspallo", "fr": "Une balle à terre", "ar": "إسقاط الكرة"}]', 0, '{"en": "Being in an offside position is not an offence by itself; the player must become involved in play.", "fi": "Paitsioasema ei yksin ole rike; pelaajan on osallistuttava peliin.", "fr": "Être en position de hors-jeu n’est pas une faute en soi ; il faut participer au jeu.", "ar": "موقف التسلل ليس مخالفة بحد ذاته، بل يجب أن يشارك اللاعب في اللعب."}', 'IFAB Laws of the Game 2026/27, Law 11'),
('rules', '{"en": "The goalkeeper deliberately handles the ball outside their own penalty area. What is given?", "fi": "Maalivahti koskee palloon tahallaan kädellä oman rangaistusalueensa ulkopuolella. Mitä tuomitaan?", "fr": "Le gardien touche volontairement le ballon de la main hors de sa surface. Que siffle-t-on ?", "ar": "لمس حارس المرمى الكرة بيده عمدًا خارج منطقة جزائه. ماذا يُحتسب؟"}', '[{"en": "A direct free kick to the opponents", "fi": "Suora vapaapotku vastustajalle", "fr": "Un coup franc direct pour l’adversaire", "ar": "ركلة حرة مباشرة للخصم"}, {"en": "An indirect free kick to the opponents", "fi": "Epäsuora vapaapotku vastustajalle", "fr": "Un coup franc indirect pour l’adversaire", "ar": "ركلة حرة غير مباشرة للخصم"}, {"en": "A corner kick to the opponents", "fi": "Kulmapotku vastustajalle", "fr": "Un corner pour l’adversaire", "ar": "ركلة ركنية للخصم"}, {"en": "Nothing, goalkeepers may", "fi": "Ei mitään, maalivahti saa", "fr": "Rien, le gardien a le droit", "ar": "لا شيء، يحق للحارس ذلك"}]', 0, '{"en": "Outside the penalty area the goalkeeper has the same handball rules as everyone else.", "fi": "Rangaistusalueen ulkopuolella maalivahtia koskevat samat käsisäännöt kuin muita.", "fr": "Hors de sa surface, le gardien suit les mêmes règles que les autres pour les mains.", "ar": "خارج منطقة الجزاء تنطبق على الحارس قواعد لمسة اليد نفسها كبقية اللاعبين."}', 'IFAB Laws of the Game 2026/27, Law 12'),
('rules', '{"en": "A teammate throws the ball to the goalkeeper from a throw-in, and the goalkeeper picks it up. What is given?", "fi": "Joukkuekaveri heittää rajaheiton maalivahdille, joka ottaa pallon käsiinsä. Mitä tuomitaan?", "fr": "Un coéquipier fait une touche vers son gardien, qui prend le ballon à la main. Que siffle-t-on ?", "ar": "رمى لاعب رمية تماس إلى حارس فريقه فأمسكها بيديه. ماذا يُحتسب؟"}', '[{"en": "An indirect free kick to the opponents", "fi": "Epäsuora vapaapotku vastustajalle", "fr": "Un coup franc indirect pour l’adversaire", "ar": "ركلة حرة غير مباشرة للخصم"}, {"en": "A penalty kick", "fi": "Rangaistuspotku", "fr": "Un penalty", "ar": "ركلة جزاء"}, {"en": "Nothing, play goes on", "fi": "Ei mitään, peli jatkuu", "fr": "Rien, le jeu continue", "ar": "لا شيء، يستمر اللعب"}, {"en": "A corner kick to the opponents", "fi": "Kulmapotku vastustajalle", "fr": "Un corner pour l’adversaire", "ar": "ركلة ركنية للخصم"}]', 0, '{"en": "The goalkeeper may not handle a ball received directly from a teammate’s throw-in.", "fi": "Maalivahti ei saa ottaa käsiinsä palloa suoraan joukkuekaverin rajaheitosta.", "fr": "Le gardien ne peut pas prendre à la main un ballon venant directement de la touche d’un coéquipier.", "ar": "لا يجوز للحارس لمس الكرة بيده إذا وصلته مباشرة من رمية تماس من زميله."}', 'IFAB Laws of the Game 2026/27, Law 12'),
('rules', '{"en": "A player dives and pretends to have been fouled. What does the referee show?", "fi": "Pelaaja filmaa ja esittää tulleensa rikotuksi. Mitä erotuomari näyttää?", "fr": "Un joueur plonge et fait semblant d’avoir subi une faute. Que montre l’arbitre ?", "ar": "يسقط لاعب متظاهرًا بأنه تعرض لخطأ. ماذا يُظهر الحكم؟"}', '[{"en": "A yellow card", "fi": "Keltainen kortti", "fr": "Un carton jaune", "ar": "بطاقة صفراء"}, {"en": "A red card", "fi": "Punainen kortti", "fr": "Un carton rouge", "ar": "بطاقة حمراء"}, {"en": "Only a talking-to", "fi": "Vain puhuttelu", "fr": "Seulement une remarque", "ar": "تنبيه شفهي فقط"}, {"en": "Nothing", "fi": "Ei mitään", "fr": "Rien", "ar": "لا شيء"}]', 0, '{"en": "Trying to deceive the referee (simulation) is unsporting behaviour: a caution.", "fi": "Erotuomarin harhauttaminen (filmaaminen) on epäurheilijamaista käytöstä: varoitus.", "fr": "Tromper l’arbitre (simulation) est un comportement antisportif : avertissement.", "ar": "محاولة خداع الحكم (التظاهر) سلوك غير رياضي: إنذار."}', 'IFAB Laws of the Game 2026/27, Law 12'),
('rules', '{"en": "The referee has stopped play and a player boots the ball away to waste time. What is the sanction?", "fi": "Peli on poikki, ja pelaaja potkaisee pallon kauas viivyttääkseen. Mikä on rangaistus?", "fr": "Le jeu est arrêté et un joueur dégage le ballon au loin pour gagner du temps. Quelle sanction ?", "ar": "أوقف الحكم اللعب فأبعد لاعب الكرة لإضاعة الوقت. ما العقوبة؟"}', '[{"en": "A yellow card", "fi": "Keltainen kortti", "fr": "Un carton jaune", "ar": "بطاقة صفراء"}, {"en": "A red card", "fi": "Punainen kortti", "fr": "Un carton rouge", "ar": "بطاقة حمراء"}, {"en": "A penalty kick", "fi": "Rangaistuspotku", "fr": "Un penalty", "ar": "ركلة جزاء"}, {"en": "Ten minutes off the pitch", "fi": "Kymmenen minuuttia kentän laidalla", "fr": "Dix minutes hors du terrain", "ar": "عشر دقائق خارج الملعب"}]', 0, '{"en": "Delaying the restart of play is a caution.", "fi": "Pelin aloittamisen viivyttämisestä saa varoituksen.", "fr": "Retarder la reprise du jeu vaut un avertissement.", "ar": "تأخير استئناف اللعب يستوجب إنذارًا."}', 'IFAB Laws of the Game 2026/27, Law 12'),
('rules', '{"en": "A tackle endangers an opponent’s safety or uses excessive force. What is the card?", "fi": "Taklaus vaarantaa vastustajan turvallisuuden tai on liian voimakas. Mikä kortti?", "fr": "Un tacle met en danger un adversaire ou emploie une force excessive. Quel carton ?", "ar": "تدخل يعرّض سلامة الخصم للخطر أو يستخدم قوة مفرطة. ما البطاقة؟"}', '[{"en": "A red card", "fi": "Punainen kortti", "fr": "Un carton rouge", "ar": "بطاقة حمراء"}, {"en": "A yellow card", "fi": "Keltainen kortti", "fr": "Un carton jaune", "ar": "بطاقة صفراء"}, {"en": "No card", "fi": "Ei korttia", "fr": "Aucun carton", "ar": "لا بطاقة"}, {"en": "Two yellow cards", "fi": "Kaksi keltaista korttia", "fr": "Deux cartons jaunes", "ar": "بطاقتان صفراوان"}]', 0, '{"en": "It is serious foul play, and the player is sent off.", "fi": "Se on vakava rikkomus, ja pelaaja ajetaan ulos.", "fr": "C’est une faute grossière : le joueur est exclu.", "ar": "هذا لعب عنيف، ويُطرد اللاعب."}', 'IFAB Laws of the Game 2026/27, Law 12'),
('rules', '{"en": "A defender trying to win the ball fouls an attacker with a clear chance in the penalty area. What is given?", "fi": "Puolustaja tavoittelee palloa mutta rikkoo hyökkääjää selvässä maalipaikassa rangaistusalueella. Mitä tuomitaan?", "fr": "En jouant le ballon, un défenseur fait faute sur un attaquant qui a une occasion nette dans la surface. Que décide l’arbitre ?", "ar": "حاول مدافع لعب الكرة فارتكب خطأ على مهاجم في فرصة محققة داخل منطقة الجزاء. ما القرار؟"}', '[{"en": "Penalty kick and yellow card", "fi": "Rangaistuspotku ja keltainen kortti", "fr": "Penalty et carton jaune", "ar": "ركلة جزاء وبطاقة صفراء"}, {"en": "Penalty kick and red card", "fi": "Rangaistuspotku ja punainen kortti", "fr": "Penalty et carton rouge", "ar": "ركلة جزاء وبطاقة حمراء"}, {"en": "Red card only", "fi": "Vain punainen kortti", "fr": "Carton rouge seulement", "ar": "بطاقة حمراء فقط"}, {"en": "Indirect free kick", "fi": "Epäsuora vapaapotku", "fr": "Coup franc indirect", "ar": "ركلة حرة غير مباشرة"}]', 0, '{"en": "When a penalty is given and the defender tried to play the ball, the card is yellow. Holding or pushing would be red.", "fi": "Kun tuomitaan rangaistuspotku ja puolustaja yritti pelata palloa, kortti on keltainen. Kiinnipitämisestä tai työntämisestä tulisi punainen.", "fr": "S’il y a penalty et que le défenseur jouait le ballon, c’est jaune. Tenir ou pousser vaudrait un rouge.", "ar": "إذا احتُسبت ركلة جزاء وكان المدافع يحاول لعب الكرة فالبطاقة صفراء، أما المسك أو الدفع فبطاقة حمراء."}', 'IFAB Laws of the Game 2026/27, Law 12'),
('rules', '{"en": "A direct free kick goes straight into the opponents’ goal. What is given?", "fi": "Suora vapaapotku menee suoraan vastustajan maaliin. Mitä tuomitaan?", "fr": "Un coup franc direct entre directement dans le but adverse. Que décide l’arbitre ?", "ar": "دخلت ركلة حرة مباشرة مرمى الخصم مباشرة. ما القرار؟"}', '[{"en": "A goal", "fi": "Maali", "fr": "Un but", "ar": "هدف"}, {"en": "A goal kick", "fi": "Maalipotku", "fr": "Un coup de pied de but", "ar": "ركلة مرمى"}, {"en": "It is retaken", "fi": "Se uusitaan", "fr": "Il est à refaire", "ar": "تُعاد"}, {"en": "A dropped ball", "fi": "Pudotuspallo", "fr": "Une balle à terre", "ar": "إسقاط الكرة"}]', 0, '{"en": "You can score straight from a direct free kick; from an indirect one somebody else must touch the ball first.", "fi": "Suorasta vapaapotkusta voi tehdä maalin suoraan; epäsuorassa jonkun muun on koskettava palloon ensin.", "fr": "On peut marquer directement sur coup franc direct ; sur un indirect, un autre joueur doit d’abord toucher le ballon.", "ar": "يمكن التسجيل مباشرة من ركلة حرة مباشرة، أما غير المباشرة فيجب أن يلمس الكرة لاعب آخر أولًا."}', 'IFAB Laws of the Game 2026/27, Law 13'),
('rules', '{"en": "A free kick goes straight into the kicker’s own goal. What is given?", "fi": "Vapaapotku menee suoraan potkaisijan omaan maaliin. Mitä tuomitaan?", "fr": "Un coup franc entre directement dans le but du tireur. Que décide l’arbitre ?", "ar": "دخلت ركلة حرة مباشرة في مرمى فريق منفذها. ما القرار؟"}', '[{"en": "A corner kick to the opponents", "fi": "Kulmapotku vastustajalle", "fr": "Un corner pour l’adversaire", "ar": "ركلة ركنية للخصم"}, {"en": "A goal", "fi": "Maali", "fr": "Un but", "ar": "هدف"}, {"en": "It is retaken", "fi": "Se uusitaan", "fr": "Il est à refaire", "ar": "تُعاد"}, {"en": "A goal kick", "fi": "Maalipotku", "fr": "Un coup de pied de but", "ar": "ركلة مرمى"}]', 0, '{"en": "No own goal can be scored directly from a free kick: the opponents get a corner kick.", "fi": "Vapaapotkusta ei voi tehdä suoraan omaa maalia: vastustaja saa kulmapotkun.", "fr": "On ne peut pas marquer contre son camp directement sur coup franc : corner pour l’adversaire.", "ar": "لا يُحتسب هدف ذاتي مباشرة من ركلة حرة: ركلة ركنية للخصم."}', 'IFAB Laws of the Game 2026/27, Law 13'),
('rules', '{"en": "How does the referee show that a free kick is indirect?", "fi": "Miten erotuomari näyttää, että vapaapotku on epäsuora?", "fr": "Comment l’arbitre indique-t-il un coup franc indirect ?", "ar": "كيف يشير الحكم إلى أن الركلة الحرة غير مباشرة؟"}', '[{"en": "One arm raised above the head", "fi": "Käsi ylhäällä pään yläpuolella", "fr": "Un bras levé au-dessus de la tête", "ar": "يرفع ذراعه فوق رأسه"}, {"en": "Two whistles", "fi": "Kaksi vihellystä", "fr": "Deux coups de sifflet", "ar": "صافرتان"}, {"en": "Pointing at the ground", "fi": "Osoittaa maahan", "fr": "Il montre le sol", "ar": "يشير إلى الأرض"}, {"en": "Both arms out to the sides", "fi": "Kädet levällään sivuilla", "fr": "Les deux bras écartés", "ar": "يمد ذراعيه إلى الجانبين"}]', 0, '{"en": "The arm stays up until the ball touches another player or goes out of play.", "fi": "Käsi pysyy ylhäällä, kunnes pallo koskettaa toista pelaajaa tai menee pois pelistä.", "fr": "Le bras reste levé jusqu’à ce que le ballon touche un autre joueur ou sorte du jeu.", "ar": "تبقى الذراع مرفوعة حتى تلمس الكرة لاعبًا آخر أو تخرج من اللعب."}', 'IFAB Laws of the Game 2026/27, Law 13'),
('rules', '{"en": "A defender trips an attacker inside the defender’s own penalty area. What is given?", "fi": "Puolustaja kampittaa hyökkääjän omalla rangaistusalueellaan. Mitä tuomitaan?", "fr": "Un défenseur fait tomber un attaquant dans sa propre surface. Que siffle l’arbitre ?", "ar": "عرقل مدافع مهاجمًا داخل منطقة جزائه. ماذا يُحتسب؟"}', '[{"en": "A penalty kick", "fi": "Rangaistuspotku", "fr": "Un penalty", "ar": "ركلة جزاء"}, {"en": "An indirect free kick to the opponents", "fi": "Epäsuora vapaapotku vastustajalle", "fr": "Un coup franc indirect pour l’adversaire", "ar": "ركلة حرة غير مباشرة للخصم"}, {"en": "A corner kick to the opponents", "fi": "Kulmapotku vastustajalle", "fr": "Un corner pour l’adversaire", "ar": "ركلة ركنية للخصم"}, {"en": "A dropped ball", "fi": "Pudotuspallo", "fr": "Une balle à terre", "ar": "إسقاط الكرة"}]', 0, '{"en": "A direct free kick offence inside your own penalty area gives a penalty kick.", "fi": "Suoraan vapaapotkuun johtava rike omalla rangaistusalueella tuo rangaistuspotkun.", "fr": "Une faute passible d’un coup franc direct dans sa propre surface donne un penalty.", "ar": "المخالفة التي تستوجب ركلة حرة مباشرة داخل منطقة جزائك تصبح ركلة جزاء."}', 'IFAB Laws of the Game 2026/27, Law 14'),
('rules', '{"en": "Where must the other players be at a penalty kick?", "fi": "Missä muiden pelaajien on oltava rangaistuspotkussa?", "fr": "Où doivent être les autres joueurs lors d’un penalty ?", "ar": "أين يجب أن يكون بقية اللاعبين عند ركلة الجزاء؟"}', '[{"en": "Outside the penalty area and behind the ball", "fi": "Rangaistusalueen ulkopuolella ja pallon takana", "fr": "Hors de la surface et derrière le ballon", "ar": "خارج منطقة الجزاء وخلف الكرة"}, {"en": "On the goal line", "fi": "Maaliviivalla", "fr": "Sur la ligne de but", "ar": "على خط المرمى"}, {"en": "In their own half", "fi": "Omalla kenttäpuoliskollaan", "fr": "Dans leur moitié de terrain", "ar": "في نصف ملعبهم"}, {"en": "Anywhere", "fi": "Missä tahansa", "fr": "N’importe où", "ar": "في أي مكان"}]', 0, '{"en": "On the pitch, outside the penalty area, behind the penalty mark and at least 9.15 m from it.", "fi": "Kentällä, rangaistusalueen ulkopuolella, pilkun takana ja vähintään 9,15 metrin päässä siitä.", "fr": "Sur le terrain, hors de la surface, derrière le point de penalty et à au moins 9,15 m.", "ar": "داخل الملعب، خارج منطقة الجزاء، خلف نقطة الجزاء وعلى بعد 9.15 م منها على الأقل."}', 'IFAB Laws of the Game 2026/27, Law 14'),
('rules', '{"en": "How must a throw-in be thrown?", "fi": "Miten rajaheitto heitetään?", "fr": "Comment doit-on faire une touche ?", "ar": "كيف تُنفذ رمية التماس؟"}', '[{"en": "With both hands, from behind and over the head", "fi": "Molemmin käsin, pään takaa ja yli", "fr": "À deux mains, de derrière et par-dessus la tête", "ar": "بكلتا اليدين من خلف الرأس وفوقه"}, {"en": "With one hand", "fi": "Yhdellä kädellä", "fr": "D’une main", "ar": "بيد واحدة"}, {"en": "From the chest", "fi": "Rinnan korkeudelta", "fr": "Depuis la poitrine", "ar": "من مستوى الصدر"}, {"en": "In any way", "fi": "Miten tahansa", "fr": "Comme on veut", "ar": "بأي طريقة"}]', 0, '{"en": "Both hands, from behind and over the head, facing the pitch.", "fi": "Molemmin käsin, pään takaa ja yli, kasvot kenttään päin.", "fr": "Les deux mains, de derrière et par-dessus la tête, face au terrain.", "ar": "بكلتا اليدين من خلف الرأس وفوقه مع مواجهة الملعب."}', 'IFAB Laws of the Game 2026/27, Law 15'),
('rules', '{"en": "How far from the throw-in spot must opponents stand?", "fi": "Kuinka kaukana heittopaikasta vastustajien on oltava rajaheitossa?", "fr": "À quelle distance de la touche doivent se tenir les adversaires ?", "ar": "كم يجب أن يبتعد الخصوم عن مكان رمية التماس؟"}', '[{"en": "2 m", "fi": "2 m", "fr": "2 m", "ar": "2 م"}, {"en": "1 m", "fi": "1 m", "fr": "1 m", "ar": "1 م"}, {"en": "5 m", "fi": "5 m", "fr": "5 m", "ar": "5 م"}, {"en": "9.15 m", "fi": "9,15 m", "fr": "9,15 m", "ar": "9.15 م"}]', 0, '{"en": "At least 2 m from the point on the touchline where the throw is taken.", "fi": "Vähintään 2 metrin päässä sivurajan kohdasta, josta heitto tehdään.", "fr": "À au moins 2 m du point de la ligne où la touche est faite.", "ar": "على بعد مترين على الأقل من نقطة تنفيذ الرمية على خط التماس."}', 'IFAB Laws of the Game 2026/27, Law 15'),
('rules', '{"en": "A throw-in is taken the wrong way. What happens?", "fi": "Rajaheitto heitetään väärin. Mitä tapahtuu?", "fr": "Une touche est mal exécutée. Que se passe-t-il ?", "ar": "نُفذت رمية التماس بطريقة خاطئة. ماذا يحدث؟"}', '[{"en": "A throw-in to the opponents", "fi": "Rajaheitto vastustajalle", "fr": "Une touche pour l’adversaire", "ar": "رمية تماس للخصم"}, {"en": "An indirect free kick to the opponents", "fi": "Epäsuora vapaapotku vastustajalle", "fr": "Un coup franc indirect pour l’adversaire", "ar": "ركلة حرة غير مباشرة للخصم"}, {"en": "The same team throws again", "fi": "Sama joukkue heittää uudelleen", "fr": "La même équipe recommence", "ar": "يعيد الفريق نفسه الرمية"}, {"en": "Play goes on", "fi": "Peli jatkuu", "fr": "Le jeu continue", "ar": "يستمر اللعب"}]', 0, '{"en": "The other team takes the throw-in.", "fi": "Rajaheitto siirtyy vastustajalle.", "fr": "La touche revient à l’autre équipe.", "ar": "تنتقل رمية التماس إلى الفريق الآخر."}', 'IFAB Laws of the Game 2026/27, Law 15'),
('rules', '{"en": "A team wastes time at a throw-in and the referee’s 5-second countdown runs out. What happens?", "fi": "Joukkue viivyttää rajaheittoa ja erotuomarin viiden sekunnin laskenta päättyy. Mitä tapahtuu?", "fr": "Une équipe traîne pour une touche et le décompte de 5 secondes de l’arbitre s’achève. Que se passe-t-il ?", "ar": "يؤخر فريق رمية التماس وينتهي عد الحكم لخمس ثوانٍ. ماذا يحدث؟"}', '[{"en": "A throw-in to the opponents", "fi": "Rajaheitto vastustajalle", "fr": "Une touche pour l’adversaire", "ar": "رمية تماس للخصم"}, {"en": "An indirect free kick to the opponents", "fi": "Epäsuora vapaapotku vastustajalle", "fr": "Un coup franc indirect pour l’adversaire", "ar": "ركلة حرة غير مباشرة للخصم"}, {"en": "Nothing, they may still throw", "fi": "Ei mitään, heiton saa vielä tehdä", "fr": "Rien, elle peut encore jouer", "ar": "لا شيء، ما زال بإمكانهم الرمي"}, {"en": "A penalty kick", "fi": "Rangaistuspotku", "fr": "Un penalty", "ar": "ركلة جزاء"}]', 0, '{"en": "New in 2026/27: after the countdown the throw-in goes to the opponents.", "fi": "Uutta kaudella 2026/27: laskennan jälkeen rajaheitto siirtyy vastustajalle.", "fr": "Nouveau en 2026/27 : après le décompte, la touche passe à l’adversaire.", "ar": "جديد في 2026/27: بعد انتهاء العد تنتقل الرمية إلى الخصم."}', 'IFAB Laws of the Game 2026/27, Law 15'),
('rules', '{"en": "Where is the ball placed for a goal kick?", "fi": "Mihin pallo asetetaan maalipotkussa?", "fr": "Où place-t-on le ballon pour un coup de pied de but ?", "ar": "أين توضع الكرة عند ركلة المرمى؟"}', '[{"en": "Anywhere in the goal area", "fi": "Mihin tahansa maalialueella", "fr": "N’importe où dans la surface de but", "ar": "في أي مكان داخل منطقة المرمى"}, {"en": "On the penalty mark", "fi": "Rangaistuspotkupisteelle", "fr": "Sur le point de penalty", "ar": "على نقطة الجزاء"}, {"en": "On the goal line", "fi": "Maaliviivalle", "fr": "Sur la ligne de but", "ar": "على خط المرمى"}, {"en": "On the edge of the penalty area", "fi": "Rangaistusalueen rajalle", "fr": "À la limite de la surface de réparation", "ar": "على حدود منطقة الجزاء"}]', 0, '{"en": "The ball lies still at any point in the goal area, the small box.", "fi": "Pallo on paikallaan missä tahansa maalialueella eli pienemmällä alueella.", "fr": "Le ballon est immobile, n’importe où dans la petite surface.", "ar": "تكون الكرة ثابتة في أي نقطة داخل منطقة المرمى الصغيرة."}', 'IFAB Laws of the Game 2026/27, Law 16'),
('rules', '{"en": "Where must opponents be at a goal kick until the ball is in play?", "fi": "Missä vastustajien on oltava maalipotkussa, kunnes pallo on pelissä?", "fr": "Où doivent être les adversaires lors d’un coup de pied de but, avant que le ballon soit en jeu ?", "ar": "أين يجب أن يكون الخصوم عند ركلة المرمى حتى تصبح الكرة في اللعب؟"}', '[{"en": "Outside the penalty area", "fi": "Rangaistusalueen ulkopuolella", "fr": "Hors de la surface de réparation", "ar": "خارج منطقة الجزاء"}, {"en": "In their own half", "fi": "Omalla kenttäpuoliskollaan", "fr": "Dans leur moitié de terrain", "ar": "في نصف ملعبهم"}, {"en": "Outside the goal area only", "fi": "Vain maalialueen ulkopuolella", "fr": "Hors de la petite surface seulement", "ar": "خارج منطقة المرمى فقط"}, {"en": "Anywhere", "fi": "Missä tahansa", "fr": "N’importe où", "ar": "في أي مكان"}]', 0, '{"en": "Opponents stay outside the penalty area until the ball is kicked and clearly moves.", "fi": "Vastustajat pysyvät rangaistusalueen ulkopuolella, kunnes pallo on potkaistu ja selvästi liikkuu.", "fr": "Les adversaires restent hors de la surface jusqu’à ce que le ballon soit botté et bouge nettement.", "ar": "يبقى الخصوم خارج منطقة الجزاء حتى تُركل الكرة وتتحرك بوضوح."}', 'IFAB Laws of the Game 2026/27, Law 16'),
('rules', '{"en": "A team delays a goal kick and the referee’s 5-second countdown runs out. What happens?", "fi": "Joukkue viivyttää maalipotkua ja erotuomarin viiden sekunnin laskenta päättyy. Mitä tapahtuu?", "fr": "Une équipe retarde un coup de pied de but et le décompte de 5 secondes s’achève. Que se passe-t-il ?", "ar": "يؤخر فريق ركلة المرمى وينتهي عد الحكم لخمس ثوانٍ. ماذا يحدث؟"}', '[{"en": "A corner kick to the opponents", "fi": "Kulmapotku vastustajalle", "fr": "Un corner pour l’adversaire", "ar": "ركلة ركنية للخصم"}, {"en": "An indirect free kick to the opponents", "fi": "Epäsuora vapaapotku vastustajalle", "fr": "Un coup franc indirect pour l’adversaire", "ar": "ركلة حرة غير مباشرة للخصم"}, {"en": "A penalty kick", "fi": "Rangaistuspotku", "fr": "Un penalty", "ar": "ركلة جزاء"}, {"en": "A dropped ball", "fi": "Pudotuspallo", "fr": "Une balle à terre", "ar": "إسقاط الكرة"}]', 0, '{"en": "New in 2026/27: after the countdown the opponents get a corner kick.", "fi": "Uutta kaudella 2026/27: laskennan jälkeen vastustaja saa kulmapotkun.", "fr": "Nouveau en 2026/27 : après le décompte, corner pour l’adversaire.", "ar": "جديد في 2026/27: بعد انتهاء العد يحصل الخصم على ركلة ركنية."}', 'IFAB Laws of the Game 2026/27, Law 16'),
('rules', '{"en": "How far must opponents stay from the corner arc at a corner kick?", "fi": "Kuinka kaukana kulmakaaresta vastustajien on oltava kulmapotkussa?", "fr": "À quelle distance de l’arc de coin doivent rester les adversaires sur un corner ?", "ar": "كم يجب أن يبتعد الخصوم عن قوس الركنية عند الركلة الركنية؟"}', '[{"en": "9.15 m", "fi": "9,15 m", "fr": "9,15 m", "ar": "9.15 م"}, {"en": "5 m", "fi": "5 m", "fr": "5 m", "ar": "5 م"}, {"en": "2 m", "fi": "2 m", "fr": "2 m", "ar": "2 م"}, {"en": "11 m", "fi": "11 m", "fr": "11 m", "ar": "11 م"}]', 0, '{"en": "At least 9.15 m (10 yards) until the ball is in play.", "fi": "Vähintään 9,15 metriä, kunnes pallo on pelissä.", "fr": "Au moins 9,15 m jusqu’à ce que le ballon soit en jeu.", "ar": "9.15 م على الأقل حتى تصبح الكرة في اللعب."}', 'IFAB Laws of the Game 2026/27, Law 17'),
('rules', '{"en": "How high is the crossbar of a full-size goal?", "fi": "Kuinka korkealla täysikokoisen maalin poikkipuu on?", "fr": "À quelle hauteur est la barre d’un but de taille normale ?", "ar": "كم ارتفاع عارضة المرمى بالحجم الكامل؟"}', '[{"en": "2.44 m", "fi": "2,44 m", "fr": "2,44 m", "ar": "2.44 م"}, {"en": "2.00 m", "fi": "2,00 m", "fr": "2,00 m", "ar": "2.00 م"}, {"en": "2.75 m", "fi": "2,75 m", "fr": "2,75 m", "ar": "2.75 م"}, {"en": "3.00 m", "fi": "3,00 m", "fr": "3,00 m", "ar": "3.00 م"}]', 0, '{"en": "2.44 m (8 feet) from the ground to the lower edge of the crossbar.", "fi": "2,44 metriä maasta poikkipuun alareunaan.", "fr": "2,44 m du sol au bord inférieur de la barre.", "ar": "2.44 م من الأرض إلى الحافة السفلى للعارضة."}', 'IFAB Laws of the Game 2026/27, Law 1')
) v (topic, question, options, answer, explain, source)
where not exists (select 1 from quiz_questions q where q.question ->> 'en' = v.question::jsonb ->> 'en');

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.170.0','feature','Quiz of the month','From 1 January 2027 every player takes a quiz once a month: 10 random questions, 70 % to pass, retakes until passed. Players see it on their home page and get an email when it opens and a reminder in the last week. Admins (Quiz → Results) and coaches see who has passed, scores, attempts and the hardest questions, and can send a reminder. 40 new questions on the Laws of the Game.','2026-12-29')
on conflict (version) do nothing;

-- ===== 20260101000156_invoices_earlier.sql =====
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

-- ===== 20260101000157_invoice_on_signing.sql =====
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

-- ===== 20260101000158_girls_page.sql =====
-- 0158: release 0.173.0, "Girls in the game": the website's side page of the juniors. No change to the data.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.173.0','feature','Girls in the game','Website: a side page of the juniors, /juniors/girls, for partners, for women who invite, support and coach, and for families. The juniors page stays as it was, with one line that leads to it.','2026-12-29')
on conflict (version) do nothing;

-- ===== 20260101000159_girls_message.sql =====
-- 0159: release 0.174.0, a new message on the girls' page. No change to the data.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.174.0','content','Give a girl a place in the team','Website: the page /juniors/girls opens with a new message, with one text for families and one for partners.','2026-12-29')
on conflict (version) do nothing;

-- ===== 20260101000160_girls_lively.sql =====
-- 0160: release 0.175.0, the girls' page in the look of the juniors page. No change to the data.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.175.0','design','Girls'' page with moving figures','Website: the page /juniors/girls has the look of the juniors page, with girls and icons that move when they come into view or are tapped.','2026-12-29')
on conflict (version) do nothing;

-- ===== 20260101000161_girls_one_team.sql =====
-- 0161: release 0.176.0, "All girls, one team" on the girls' page. No change to the data.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.176.0','design','Girls'' page: all girls, one team','Website: the page /juniors/girls says that girls with an immigrant background are especially invited and that every girl is welcome. New open design without boxes.','2026-12-29')
on conflict (version) do nothing;

-- ===== 20260101000162_girls_one_opening.sql =====
-- 0162: release 0.177.0, the girls' page opens with "All girls, one team". No change to the data.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.177.0','design','Girls'' page: one opening','Website: the yellow top of the page /juniors/girls is gone; the page opens with "All girls, one team".','2026-12-29')
on conflict (version) do nothing;

-- ===== 20260101000163_girls_titles.sql =====
-- 0163: release 0.178.0, titles and picture buttons on the girls' page. No change to the data.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.178.0','design','Girls'' page: new titles and picture buttons','Website: on the page /juniors/girls the texts for families and partners begin with a question and its answer, and the buttons have a football, a glove or a whistle that moves.','2026-12-29')
on conflict (version) do nothing;

-- ===== 20260101000164_girls_short_opening.sql =====
-- 0164: release 0.179.0, a shorter opening on the girls' page. No change to the data.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.179.0','design','Girls'' page: shorter opening','Website: the page /juniors/girls opens with the headline and the girls only.','2026-12-29')
on conflict (version) do nothing;

-- ===== 20260101000165_girls_role_models.sql =====
-- 0165: release 0.180.0, young women as role models on the girls' page. No change to the data.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.180.0','content','Girls'' page: young women as role models','Website: the page /juniors/girls says that most of the coaches are young women who are role models for the girls.','2026-12-29')
on conflict (version) do nothing;

-- ===== 20260101000166_girls_finnish_woman.sql =====
-- 0166: release 0.180.1, a Finnish woman among the women on the girls' page. No change to the data.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.180.1','design','Girls'' page: a Finnish woman among the role models','Website: the support person in the pictures of the page /juniors/girls is a Finnish woman.','2026-12-29')
on conflict (version) do nothing;

-- ===== 20260101000167_kids_boots_hands.sql =====
-- 0167: release 0.181.0, boots, socks and hands for the children in the juniors' drawings. No change to the data.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.181.0','design','Junior pages: boots, socks and hands','Website: the children in the drawings on the junior pages have football boots, long socks and hands with fingers.','2026-12-30')
on conflict (version) do nothing;

-- ===== 20260101000168_girls_green_kit.sql =====
-- 0168: release 0.181.1, the green kit on the girls' page. No change to the data.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.181.1','design','Girls'' page: yellow and green kits','Website: two of the five girls on the page /juniors/girls wear the green kit.','2026-12-30')
on conflict (version) do nothing;

-- ===== 20260101000169_junior_link_pictures.sql =====
-- 0169: release 0.181.2, new pictures in link previews of the junior pages. No change to the data.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.181.2','design','Junior pages: new pictures in link previews','Website: a shared link to the junior pages shows the children with boots and hands, and the girls'' page has its own picture.','2026-12-30')
on conflict (version) do nothing;

-- ===== 20260101000170_girls_one_title.sql =====
-- 0170: release 0.181.3, one title for families and one for partners on the girls' page. No change to the data.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.181.3','design','Girls'' page: one title each for families and partners','Website: on the page /juniors/girls the free trial and the price of a season are small tags beside the buttons.','2026-12-30')
on conflict (version) do nothing;

-- ===== 20260101000171_match_squad.sql =====
-- 0171 Match page: the club's whole squad of a game, starters and substitutes (release 0.182.0).
-- Takes the place of public_match_starters (0152, 0153). Players hidden from the website (federation_players.hidden,
-- players.website_hidden) and players not in our list are rows without a name, number or position.
drop view if exists public_match_starters;
drop view if exists public_match_squad;
create view public_match_squad as
select l.match_external_id, l.started, l.goalkeeper and v.shown as goalkeeper, case when v.shown then fp.display_name end as player_name,
       case when v.shown then coalesce(l.shirt_number, nullif(fp.shirt_number, 0)) end as shirt_number
from federation_match_lineups l
join federation_matches m on m.external_id = l.match_external_id
join federation_competitions c on c.external_id = m.competition_external_id and c.show_publicly
join federation_teams t on t.external_id = l.team_external_id and t.is_club
left join federation_players fp on fp.external_id = l.player_external_id
left join players p on p.id = fp.player_id
cross join lateral (select fp.external_id is not null and not fp.hidden and not coalesce(p.website_hidden, false) as shown) v;
comment on view public_match_squad is 'Owner''s rights on purpose: the club''s squad in public games for the match page; hidden players without name, number or position.';
revoke all on public_match_squad from public, anon, authenticated;
grant select on public_match_squad to anon, authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.182.0','feature','Match page: the whole squad','Website: a game''s page shows the club''s whole squad, starters and substitutes, as a team sheet with numbers and names. Players hidden from the website are only counted.','2026-12-30')
on conflict (version) do nothing;

-- ===== 20260101000172_announce_number_picture.sql =====
-- 0172: release 0.183.0, shirt number and picture upload on Player announcement. No change to the data.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.183.0','feature','Player announcement: shirt number and picture upload','Admin: type the shirt number when the one on record is wrong, and upload a picture on the page itself; it goes straight onto the poster and is saved in the Media library.','2026-12-31')
on conflict (version) do nothing;

-- ===== 20260101000173_keeper_numbers.sql =====
-- 0173: goalkeeper numbers (1 and 16) can be asked for only by goalkeepers (position or second position). Release 0.184.0.
-- Coaches and admins can still give any number. Requests already open stay open and are flagged for the coach.
-- Safe to run more than once.
create or replace function app.keeper_numbers() returns int[] language sql immutable as $$ select array[1, 16] $$;

create or replace function public.request_shirt_number(p_ts uuid, p_number int, p_note text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_player uuid := app.my_player_id(); v_id uuid; v_missing text[];
begin
  if v_player is null or not app.is_active() then raise exception 'members only' using errcode = '42501'; end if;
  if not exists (select 1 from team_players where team_season_id = p_ts and player_id = v_player and left_on is null) then raise exception 'not your team' using errcode = '42501'; end if;
  -- 0079: the contract and the code of conduct come first
  v_missing := app.shirt_paperwork_missing(v_player);
  if 'contract' = any (v_missing) then raise exception 'paperwork: sign your contract before asking for a shirt number' using errcode = '42501'; end if;
  if 'conduct' = any (v_missing) then raise exception 'paperwork: agree to the code of conduct before asking for a shirt number' using errcode = '42501'; end if;
  if p_number is null or not (p_number = any (app.shirt_set())) then raise exception 'not one of the club''s numbers' using errcode = '22023'; end if;
  -- 0173: goalkeeper numbers are for goalkeepers
  if p_number = any (app.keeper_numbers()) and not exists (select 1 from players where id = v_player and 'goalkeeper' in (position, secondary_position)) then
    raise exception 'goalkeeper number' using errcode = '22023';
  end if;
  if exists (select 1 from team_players where team_season_id = p_ts and jersey_number = p_number and left_on is null) then raise exception 'number taken' using errcode = '23505'; end if;
  update jersey_requests set status = 'withdrawn', decided_at = now() where team_season_id = p_ts and player_id = v_player and status = 'pending';
  insert into jersey_requests (team_season_id, player_id, number, note) values (p_ts, v_player, p_number, nullif(trim(p_note), '')) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.request_shirt_number(uuid, int, text) from public, anon;
grant execute on function public.request_shirt_number(uuid, int, text) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.184.0','feature','Goalkeeper shirt numbers','Shirt numbers 1 and 16 are for goalkeepers. A player in another position who picks one is told so and cannot send the request; an open request like that is marked for the coach and the club.','2026-12-31')
on conflict (version) do nothing;

-- ===== 20260101000174_fees_pause_signups.sql =====
-- 0174 Overdue fees no longer block signing in; they pause signing up. Release 0.185.0.
--  * Everybody can sign in and use the app (calendar, invoices, contract, quiz…), also with overdue fees.
--  * While fees are overdue past the grace period (app.player_blocked, the same rule and exemption as before) a player
--    cannot say "I'm in" or "Maybe" to a training or game, sign up for a club event or take a task. "Can't come" always
--    works, an answer given earlier stays, and coaches and admins can still answer for a player.
--  * The emails about invoices say so; players with overdue fees get the quiz emails too, as they can take it now.
-- Safe to run more than once.

create or replace function app.is_active() returns boolean language sql stable security definer set search_path = public as
$$ select app.role() is not null $$;

-- the Supabase Auth hook stays switched on in the dashboard; it lets everybody through
create or replace function public.custom_access_token_hook(event jsonb) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  return event;
end $$;

-- for the player's own pages: is signing up paused for me?
create or replace function public.my_fee_hold() returns boolean language sql stable security definer set search_path = public as $$ select app.player_blocked(auth.uid()) $$;
revoke all on function public.my_fee_hold() from public, anon;
grant execute on function public.my_fee_hold() to authenticated;

-- a player's own answer to a training or game
create or replace function app.fee_hold_reply() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if ((new.availability = 'yes' and old.availability <> 'yes') or (new.availability = 'maybe' and old.availability not in ('yes', 'maybe')))
     and new.player_id = app.my_player_id() and app.player_blocked(auth.uid()) then
    raise exception 'fees overdue' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function app.fee_hold_reply() from public, anon, authenticated;
drop trigger if exists fee_hold on session_attendance;
create trigger fee_hold before update on session_attendance for each row execute function app.fee_hold_reply();
drop trigger if exists fee_hold on match_availability;
create trigger fee_hold before update on match_availability for each row execute function app.fee_hold_reply();

-- a member's own sign-up for a club event
create or replace function app.fee_hold_signup() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.answer = 'yes' and (tg_op = 'INSERT' or old.answer <> 'yes') and new.profile_id = auth.uid() and app.player_blocked(auth.uid()) then
    raise exception 'fees overdue' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function app.fee_hold_signup() from public, anon, authenticated;
drop trigger if exists fee_hold on event_signups;
create trigger fee_hold before insert or update on event_signups for each row execute function app.fee_hold_signup();

-- taking a task (as in 0062, with the fee check)
create or replace function public.claim_event_task(p_task uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_player uuid := app.my_player_id(); k event_tasks; v_start timestamptz;
begin
  if v_player is null or not app.is_active() then raise exception 'members only' using errcode = '42501'; end if;
  if app.player_blocked(auth.uid()) then raise exception 'fees overdue' using errcode = '42501'; end if;   -- 0174
  select * into k from event_tasks where id = p_task for update;
  if k.id is null or not app.in_team_now(app.task_ts(k.match_id, k.session_id)) then raise exception 'not your team' using errcode = '42501'; end if;
  select coalesce((select kickoff_at from matches where id = k.match_id), (select starts_at from training_sessions where id = k.session_id)) into v_start;
  if v_start <= now() then raise exception 'the event has started' using errcode = '22023'; end if;
  if k.player_id is not null then raise exception 'already taken' using errcode = '23505'; end if;
  update event_tasks set player_id = v_player where id = p_task;
end $$;
revoke all on function public.claim_event_task(uuid) from public, anon;
grant execute on function public.claim_event_task(uuid) to authenticated;

-- the quiz emails (as in 0155, without the fee check)
create or replace function app.quiz_mail(p_kind text, p_month date, p_player uuid, p_tag text) returns boolean language plpgsql security definer set search_path = public as $$
declare a record;
begin
  select pr.id, pr.email::text as email, pr.locale, pr.first_name into a from players pl join profiles pr on pr.id = pl.profile_id
    where pl.id = p_player and pr.status = 'active' and pr.email is not null and pr.reminder_emails;
  if a.id is null then return false; end if;
  return app.queue_email(p_kind, a.email, a.locale, jsonb_build_object('name', a.first_name, 'closes', to_char(app.quiz_month_end(p_month), 'FMDD.FMMM.YYYY')),
    md5('quiz:' || p_player::text || ':' || p_month::text || ':' || p_tag)::uuid, a.id, coalesce(app.email_setting('app_url'), 'https://app.afrofoot.club') || '/me/quiz');
end $$;

update email_templates set body = replace(body, 'Please pay it today: from tomorrow, signing in to the club app is paused until it is paid.', 'Please pay it today. If it stays unpaid, you cannot sign up for trainings, games and events until it is paid.') where kind = 'invoice_due_today' and locale = 'en';
update email_templates set body = replace(body, 'Maksathan sen tänään: huomisesta alkaen kirjautuminen seuran sovellukseen on estetty, kunnes lasku on maksettu.', 'Maksathan sen tänään. Jos lasku jää maksamatta, et voi ilmoittautua harjoituksiin, otteluihin etkä tapahtumiin ennen kuin se on maksettu.') where kind = 'invoice_due_today' and locale = 'fi';
update email_templates set body = replace(body, 'Merci de la payer aujourd’hui : à partir de demain, la connexion à l’application du club est suspendue jusqu’au paiement.', 'Merci de la payer aujourd’hui. Si elle reste impayée, tu ne pourras plus t’inscrire aux entraînements, aux matchs et aux évènements avant de l’avoir payée.') where kind = 'invoice_due_today' and locale = 'fr';
update email_templates set body = replace(body, 'يرجى دفعها اليوم: ابتداءً من الغد يتوقف تسجيل الدخول إلى تطبيق النادي حتى يتم الدفع.', 'يرجى دفعها اليوم. إذا بقيت غير مدفوعة، فلن تتمكن من التسجيل في التدريبات والمباريات والفعاليات حتى يتم الدفع.') where kind = 'invoice_due_today' and locale = 'ar';
update email_templates set body = replace(body, ' and is not paid yet, so signing in to the club app is paused.', ' and is not paid yet. If it stays unpaid, you cannot sign up for trainings, games and events until it is paid.') where kind = 'invoice_overdue' and locale = 'en';
update email_templates set body = replace(body, 'You can still pay it on the club website (Membership page) with your email address; access comes back as soon as it is paid.', 'You can pay it in the club app or on the club website (Membership page) with your email address.') where kind = 'invoice_overdue' and locale = 'en';
update email_templates set body = replace(body, ' eikä sitä ole vielä maksettu, joten kirjautuminen seuran sovellukseen on estetty.', ' eikä sitä ole vielä maksettu. Jos lasku jää maksamatta, et voi ilmoittautua harjoituksiin, otteluihin etkä tapahtumiin ennen kuin se on maksettu.') where kind = 'invoice_overdue' and locale = 'fi';
update email_templates set body = replace(body, 'Voit maksaa sen seuran verkkosivuilla (Jäsenyys-sivu) sähköpostiosoitteellasi; pääsy palaa heti, kun lasku on maksettu.', 'Voit maksaa sen seuran sovelluksessa tai verkkosivuilla (Jäsenyys-sivu) sähköpostiosoitteellasi.') where kind = 'invoice_overdue' and locale = 'fi';
update email_templates set body = replace(body, ' et n’est pas encore payée : la connexion à l’application du club est suspendue.', ' et n’est pas encore payée. Si elle reste impayée, tu ne pourras plus t’inscrire aux entraînements, aux matchs et aux évènements avant de l’avoir payée.') where kind = 'invoice_overdue' and locale = 'fr';
update email_templates set body = replace(body, 'Tu peux toujours la payer sur le site du club (page Adhésion) avec ton adresse e-mail ; l’accès revient dès le paiement.', 'Tu peux la payer dans l’application du club ou sur son site (page Adhésion) avec ton adresse e-mail.') where kind = 'invoice_overdue' and locale = 'fr';
update email_templates set body = replace(body, ' ولم تُدفع بعد، لذلك توقف تسجيل الدخول إلى تطبيق النادي.', ' ولم تُدفع بعد. إذا بقيت غير مدفوعة، فلن تتمكن من التسجيل في التدريبات والمباريات والفعاليات حتى يتم الدفع.') where kind = 'invoice_overdue' and locale = 'ar';
update email_templates set body = replace(body, 'لا يزال بإمكانك دفعها على موقع النادي (صفحة العضوية) باستخدام بريدك الإلكتروني؛ يعود الوصول فور الدفع.', 'يمكنك دفعها في تطبيق النادي أو على موقعه (صفحة العضوية) باستخدام بريدك الإلكتروني.') where kind = 'invoice_overdue' and locale = 'ar';

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.185.0','feature','Overdue fees pause sign-ups, not signing in','Players with overdue fees can sign in again. Until they pay (or an admin allows it) they cannot say "I''m in" or "Maybe" to trainings and games, sign up for events or take tasks. "Can''t come" always works. The player portal is called myAfroFoot in every language.','2026-12-31')
on conflict (version) do nothing;

-- ===== 20260101000175_new_year_2027.sql =====
-- 0175 New Year greeting 2027 (release 0.185.1).
--  * A published news article in the four languages with the New Year picture (apps/web/public/news/happy-new-year-2027/poster.jpg).
--  * One post each for Facebook, Instagram, LinkedIn and X with the poster (apps/app/public/posters/social/new-year-2027.jpg), due at
--    midnight in Helsinki when the year changes, or 20 minutes after this runs if that is later (the new app must be live first).
--    The publisher sends them on the platforms that are switched on. None from 4 January, none where the article already has a post.
-- Safe to run more than once; an article already there, also one edited in the app, is left as it is. An empty database gets none.
insert into news_posts (slug, title, excerpt, body_md, cover_path, status, published_at, translations)
select 'happy-new-year-2027', 'Happy New Year 2027 from Afro Foot Club', 'To our players, families, staff and supporters: thank you for 2026. Let’s play 2027 together.',
  'Happy New Year from Afro Foot Club! Two shirts, one year: 20 and 27. To our players, families, staff and supporters: thank you for 2026. Let’s play 2027 together.

## Players

Thank you for every training and every match. A new season is a new start: come fit, come on time and bring the best out of the teammate next to you.

## Juniors and families

In spring 2027 our junior groups start for children aged 6 to 9. We look forward to meeting you by the pitch.

## Coaches and staff

Thank you for the evenings, the planning and the patience. The club grows because of you.

## Supporters

Thank you for every cheer. In 2027 we play the league and the Suomen Cup, and we want you with us.

**Afro Foot Club, where the world plays as one, and grows as one**',
  '/news/happy-new-year-2027/poster.jpg', 'published', now(),
  '{"fi": {"title": "Hyvää uutta vuotta 2027 Afro Foot Clubilta", "excerpt": "Pelaajille, perheille, toimihenkilöille ja kannattajille: kiitos vuodesta 2026. Pelataan vuosi 2027 yhdessä.", "body_md": "Hyvää uutta vuotta Afro Foot Clubilta! Kaksi paitaa, yksi vuosi: 20 ja 27. Pelaajille, perheille, toimihenkilöille ja kannattajille: kiitos vuodesta 2026. Pelataan vuosi 2027 yhdessä.\n\n## Pelaajat\n\nKiitos jokaisesta harjoituksesta ja jokaisesta ottelusta. Uusi kausi on uusi alku: tule kunnossa, tule ajoissa ja auta vieressäsi pelaavaa joukkuekaveria onnistumaan.\n\n## Juniorit ja perheet\n\nKeväällä 2027 alkavat junioriryhmämme 6–9-vuotiaille lapsille. Odotamme innolla, että tapaamme teidät kentän laidalla.\n\n## Valmentajat ja toimihenkilöt\n\nKiitos illoista, suunnittelusta ja kärsivällisyydestä. Seura kasvaa teidän ansiostanne.\n\n## Kannattajat\n\nKiitos jokaisesta kannustuksesta. Vuonna 2027 pelaamme sarjaa ja Suomen Cupia, ja haluamme teidät mukaan.\n\n**Afro Foot Club, missä maailma pelaa yhtenä ja kasvaa yhtenä**"}, "fr": {"title": "Bonne année 2027 de la part d’Afro Foot Club", "excerpt": "À nos joueurs, familles, staff et supporters : merci pour 2026. Jouons 2027 ensemble.", "body_md": "Bonne année de la part d’Afro Foot Club ! Deux maillots, une année : 20 et 27. À nos joueurs, familles, staff et supporters : merci pour 2026. Jouons 2027 ensemble.\n\n## Joueurs\n\nMerci pour chaque entraînement et chaque match. Une nouvelle saison est un nouveau départ : venez en forme, venez à l’heure et aidez le coéquipier à côté de vous à donner le meilleur.\n\n## Juniors et familles\n\nAu printemps 2027, nos groupes juniors commencent pour les enfants de 6 à 9 ans. Nous avons hâte de vous rencontrer au bord du terrain.\n\n## Entraîneurs et staff\n\nMerci pour les soirées, la préparation et la patience. Le club grandit grâce à vous.\n\n## Supporters\n\nMerci pour chaque encouragement. En 2027, nous jouons le championnat et la Suomen Cup, et nous voulons vous avoir avec nous.\n\n**Afro Foot Club, where the world plays as one, and grows as one**"}, "ar": {"title": "سنة جديدة سعيدة 2027 من Afro Foot Club", "excerpt": "إلى لاعبينا وعائلاتهم وجهازنا ومشجعينا: شكرًا لكم على عام 2026. لنلعب 2027 معًا.", "body_md": "سنة جديدة سعيدة من Afro Foot Club! قميصان وعام واحد: 20 و27. إلى لاعبينا وعائلاتهم وجهازنا ومشجعينا: شكرًا لكم على عام 2026. لنلعب 2027 معًا.\n\n## اللاعبون\n\nشكرًا لكم على كل تدريب وكل مباراة. الموسم الجديد بداية جديدة: احضروا بلياقة جيدة وفي الموعد، وساعدوا زميلكم على تقديم أفضل ما لديه.\n\n## الناشئون والعائلات\n\nفي ربيع 2027 تبدأ مجموعات الناشئين للأطفال من 6 إلى 9 سنوات. نتطلع إلى لقائكم بجانب الملعب.\n\n## المدربون وأعضاء الجهاز\n\nشكرًا لكم على الأمسيات والتحضير والصبر. النادي ينمو بفضلكم.\n\n## المشجعون\n\nشكرًا لكم على كل هتاف. في 2027 نلعب في الدوري وفي كأس فنلندا (Suomen Cup)، ونريدكم معنا.\n\n**Afro Foot Club، حيث يلعب العالم كفريق واحد، وينمو كفريق واحد**"}}'::jsonb
where exists (select 1 from news_posts)
on conflict (slug) do nothing;

insert into social_posts (news_post_id, platform, caption, status, post_at, image_path)
select n.id, c.platform, c.caption, 'waiting', greatest(timestamptz '2027-01-01 00:00 Europe/Helsinki', now() + interval '20 minutes'), 'social/new-year-2027.jpg'
from news_posts n
cross join lateral (
  select 'Hyvää uutta vuotta Afro Foot Clubilta! Kaksi paitaa, yksi vuosi: 20 ja 27. Pelaajille, perheille, toimihenkilöille ja kannattajille: kiitos vuodesta 2026. Pelataan vuosi 2027 yhdessä.' as fi,
         'Happy New Year from Afro Foot Club! Two shirts, one year: 20 and 27. To our players, families, staff and supporters: thank you for 2026. Let’s play 2027 together.' as en,
         'Afro Foot Club, where the world plays as one, and grows as one.' as slogan,
         'https://www.afrofoot.club/news/happy-new-year-2027' as link
) t
cross join lateral (values
  ('facebook', concat_ws(E'\n\n', t.fi, t.en, t.slogan, t.link)),
  ('linkedin', concat_ws(E'\n\n', t.fi, t.en, t.slogan, t.link)),
  ('instagram', concat_ws(E'\n\n', t.fi, t.en, t.slogan, 'Linkki biossa / Link in bio', '#AfroFootClub #WhereTheWorldPlaysAsOne #HyvääUuttaVuotta #HappyNewYear #Helsinki')),
  ('x', concat_ws(E'\n\n', 'Hyvää uutta vuotta 2027! Happy New Year!', t.slogan, t.link, '#AfroFootClub'))
) c(platform, caption)
where n.slug = 'happy-new-year-2027' and n.status = 'published'
  and now() < timestamptz '2027-01-04 00:00 Europe/Helsinki'
  and not exists (select 1 from social_posts s where s.news_post_id = n.id and s.platform = c.platform);

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.185.1','content','New Year greeting 2027','A New Year article in four languages, and the New Year poster on the connected social media platforms at midnight.','2026-12-31')
on conflict (version) do nothing;

-- ===== seed.sql =====
-- Reference data only (no fake people, no demo content).
insert into evaluation_criteria (name, category, sort_order) values
 ('First touch','technical',10),('Passing','technical',20),('Shooting','technical',30),('Dribbling','technical',40),
 ('Positioning','tactical',50),('Decision making','tactical',60),('Pressing and recovery','tactical',70),
 ('Speed','physical',80),('Stamina','physical',90),('Strength','physical',100),
 ('Focus','mental',110),('Confidence','mental',120),
 ('Punctuality','attitude',130),('Teamwork','attitude',140),('Respect and fair play','attitude',150)
on conflict (name) do nothing;
insert into site_settings (key, value, is_public) values
 ('club', '{"name":"Afro Foot Club","legal_name":"Afro Foot Club ry","tagline":"Where the world plays as one, and grows as one","founded":2020,"country":"Finland","fifa_id":"149PZFE"}', true),
 ('contact', '{"email":"info@afrofoot.club","phone":"+358 50 477 3030","contact_person":"Sefako Yao, GM"}', true),
 ('social', '{"facebook":"https://www.facebook.com/afrofootclub","twitter":"https://x.com/AfroFootClub","instagram":"https://www.instagram.com/afrofootfc/"}', true),
 ('locale', '{"timezone":"Europe/Helsinki","currency":"EUR","languages":["en","fi","fr"]}', true)
on conflict (key) do nothing;
