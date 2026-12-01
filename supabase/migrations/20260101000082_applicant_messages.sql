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
