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
