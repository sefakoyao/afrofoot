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
