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
