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
