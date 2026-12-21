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
