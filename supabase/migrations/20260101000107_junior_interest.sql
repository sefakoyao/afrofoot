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
