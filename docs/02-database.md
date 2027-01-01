# Database

PostgreSQL 15 (Supabase). UUID primary keys everywhere. 25 migrations in `supabase/migrations`, applied in order.
| File | Content |
|---|---|
| 0001 | enums, `app` schema, updated_at helper |
| 0002 | profiles, seasons, teams, team_seasons, locations, players (+private, medical), staff, rosters |
| 0003 | training programs, sessions, attendance |
| 0004 | competitions, matches, availability, squads, player stats |
| 0005 | evaluations, goals, membership plans, memberships, payments, expenses |
| 0006 | CMS, requests, announcements, notifications, audit_log |
| 0007 | role helpers, column guards, profile guard, signup trigger, roster automation, publish_announcement, audit triggers |
| 0008 | RLS (enabled on every public table; default deny) + grants |
| 0009 | public/roster views, finance_summary, storage buckets + policies |
| 0011 | federation mirror: competitions, teams, matches, standings, players, player stats, sync_runs, public standings/fixtures views |
| 0010 | translations (fi/fr) on CMS, staff, announcements, plans, criteria; locale on request forms; `app.localized()` |

## Design rules
- **History:** a team in a season is `team_seasons`; rosters, sessions, matches hang off it with `ON DELETE RESTRICT`, so past seasons cannot be wiped.
- **Integrity:** CHECKs for dates, scores, amounts, ratings; unique jersey per roster and per match squad; one membership per player per season; one current season.
- **Automation:** attendance/availability rows are generated from the roster by triggers (players only ever UPDATE their own response).
- **Audit:** `audit_log` is append-only (no grants to API roles); 24 tables audited; private tables log column names only.
- **Privileges:** `anon` has no table access except SELECT on published CMS tables and INSERT on the two request forms; everything else goes through RLS.

## Supabase advisor: "Security Definer View" (known, intended)
The Supabase Security Advisor lists the `public_*` views, `my_payments` and `team_roster` as **Security Definer View** (critical). This is deliberate; **do not switch them to `security_invoker`**.
- The tables stay closed to `anon` / `authenticated` (RLS default-deny). Each view is a narrow window that reads with its owner's rights, lists only safe columns and filters the rows itself: hidden players, players who removed themselves from the website, private team seasons, unpublished content.
- `my_payments` returns only the caller's own payments (`app.my_player_id()`); `team_roster` only rows of the caller's teams (admin, the team's coaches or players). Neither is readable by `anon`.
- With `security_invoker` the views would need the tables themselves opened to the API roles, with row and column rules on every table: a single forgotten column (birth date, e-mail, phone, payments) would then be readable directly.
- Guard: `supabase/tests/F7_view_guard.sql` fails when an owner-rights view is added or opened to the API outside the approved list, or when a visitor-readable view gains a private column (opt-in exceptions: `public_staff.public_email` / `public_phone`, `public_players.nationality` with consent). A new public view: add it to that list only after checking its columns and filters, and give it its own test.

## Testing
`sh supabase/tests/run_tests.sh` builds a scratch database (with a minimal Supabase stub), applies all migrations and runs 100+ assertions:
role isolation, team isolation, column-level guards, privilege-escalation attempts, public exposure, audit privacy, integrity constraints.
Phase 1 result: **124 / 124 passing** on PostgreSQL 16.

## Deploying (automatic since the database workflow)

- **Pull requests** that touch `supabase/` run the full database test suite on a fresh Postgres 16 (`.github/workflows/database.yml`, job `test`). Red means do not merge.
- **Merging to `main`** runs the tests again, then `supabase/deploy.sh` applies, in order, every migration the production database does not have yet. Each migration runs in **one transaction** together with its row in `supabase_migrations.schema_migrations` (the table the Supabase CLI uses): it is applied completely or not at all. A failed migration stops the run and turns the workflow red; nothing after it is applied. The API schema cache is reloaded at the end (`notify pgrst`).
- **Secret:** `SUPABASE_DB_URL` (GitHub → repository Settings → Secrets and variables → Actions). Use the **Session pooler** connection string from Supabase → Connect, with the database password filled in; GitHub runners have no IPv6, so the direct `db.<ref>.supabase.co` address does not work. Without the secret the deploy step is skipped with a notice, and the SQL can still be pasted by hand (`supabase/paste`).
- **One-time catch-up** (before adding the secret, because the updates up to 0092 were pasted by hand). Run this in the Supabase SQL editor:

  ```sql
  create schema if not exists supabase_migrations;
  create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);
  alter table supabase_migrations.schema_migrations enable row level security;
  revoke all on schema supabase_migrations from anon, authenticated;
  insert into supabase_migrations.schema_migrations (version)
  select '20260101' || lpad(n::text, 6, '0') from generate_series(1, 92) n
  on conflict (version) do nothing;
  ```

  Until this is done, `deploy.sh` refuses to run on a database that already has the club's tables, so 0001 can never run twice.
- **By hand:** `SUPABASE_DB_URL='…' sh supabase/deploy.sh --dry-run` lists what would run; drop `--dry-run` to apply.
- **Writing migrations:** keep them safe to run inside a transaction. No `create index concurrently`, no `vacuum`, and do not use a value added with `alter type … add value` in the same migration. Prefer `if not exists` and `create or replace`, so that a migration already pasted by hand can run again harmlessly.

## Known limits / follow-ups
- Coaches are trusted for their own teams' rows (every change audited); finer column limits can be added if needed.
- Rate limiting of public forms is not a database concern: add Vercel/Cloudflare rate limit + CAPTCHA (Phase 7).
- `supabase gen types` output is added once the Supabase project exists.

## Migration 0012 — lineups, live events, Arabic
- `formations` (8 reference formations, 11 pitch slots each), `matches.formation / live_state / live_started_at`, `match_squad.slot / captain`.
- `app.check_squad`: roster players only, max 11 starters and 12 substitutes, one captain, one player per slot, locked for coaches after kickoff (admins can still correct).
- `match_events` (goal, assist, penalty, own goal, cards, substitution, injury, note, kickoff/half-time/full-time). Coaches of the team insert and **void** events (never delete); admins can correct finished matches. Triggers recompute the score, live state, match status and per-player statistics (`match_player_stats`) after every change.
- Public views `public_match_events` and `public_lineups`: players who did not consent appear as "Player #shirt"; injuries, notes and voided events never appear.
- Arabic (`ar`) allowed in translations and in locale columns. 169 automated checks pass.

## Migration 0013 — tryouts and billing
- `tryout_requests`: public insert only (anon), admin read/manage, coaches excluded. Under-18 requires guardian name and phone; link restricted to `https://tulospalvelu.palloliitto.fi/…`; one open request per email + birth date; applicants cannot set review fields; audit redacted to column names. View `tryout_requests_admin` adds age.
- Billing: plan periods month / quarter / season / year / one_off; payment methods cash, bank_transfer, mobilepay, card, invoice, other. Wire transfers and invoices get a Finnish reference number automatically; invoices also get a number. MobilePay payments carry `provider_ref` (unique) and `checkout_url`; `payment_events` stores webhooks idempotently and is unreadable to every client role.

## Migration 0014 — schedule, ratings, MVP, profile
- `training_schedules` (weekly template) + `generate_training_sessions(schedule, until)`: idempotent, Europe/Helsinki times, max 120 days ahead; allowed for admins, the team's coaches and the server job. Attendance lists are seeded by the existing trigger.
- `player_ratings` (1–10, category, note): administrators only; coaches and players cannot read them.
- MVP: `matches.completed_at` is stamped when a match becomes played. `mvp_votes`: only squad players, one vote each, not for themselves, changeable until 24 h after the match. Counts are invisible until then (`mvp_result()` for the team and staff, `public_mvp` for the website). `send_mvp_reminders()` (scheduled job) notifies squad players who have not voted: right after the match and 12 h later.
- Player profile: `players.profile_completed_at` can be set only with a photo, date of birth, position and phone. Photo path must be an image inside the owner's folder; the bucket accepts JPEG/PNG/WebP up to 5 MB.
- Tryouts: date of birth, position, phone, e-mail and names are mandatory; age is always computed from the date of birth.

## Migration 0015 — locations, event types, enrolment
- `locations` gain kind, address, coordinates, map link (https only), directions, parking, public-transport notes. Unique name per city. Admins manage all; coaches can save new locations and edit their own; every member can read them (route guide for players). The app builds Google/Apple Maps links from the coordinates.
- `matches.event_type` (game / friendly) and `division`: a game requires a division, a friendly does not. Practices stay in `training_sessions`. View `team_schedule` merges practices, games and friendlies for coaches, admins and players (team-scoped by RLS).
- `public_fixtures` now exposes event type, division, venue address and route link.
- `player_enrolments`: public insert, admin-only read; terms and privacy acceptance mandatory; guardian required under 18; one open enrolment per e-mail + birth date; preferred plan and payment method (MobilePay / wire / invoice). `public_membership_plans` lists active plans for the form. `approve_enrolment()` (admins only, once) creates the prospect player and its private contact record; the server then e-mails the invitation to create the account and profile (photo required).

## 0016 Versions and revisions
- `app_releases`: release log (semver unique). Admins read, only super admin writes, audited. View `public_app_version` exposes only the latest version number for the footer.
- `content_revisions`: automatic snapshot of every real change to `pages` and `news_posts` (no-op saves ignored), with changed fields, optional note (`set_config('app.change_note', ...)`), author, time. Admin read only; no client writes.
- `public.restore_revision(id, note)`: admin only; writes the old content back as a NEW revision and sets it to draft. History is never rewritten.
- Release process: bump `VERSION`, add a `CHANGELOG.md` entry and an `app_releases` row (super admin) for each deployment.

## 0017 Membership fees
Plans `Monthly` 20 EUR, `Quarterly` 60 EUR, `Yearly` 240 EUR (upserted by name; edit in the admin app, not in code). Shown publicly through `public_membership_plans`.

## 0018 Release 0.11.0
Release-log entry only (no schema change).

## 0019 Fees, invoices, sponsor packages
- `federation_fees`: Palloliitto license/insurance info per season and age band; public read, admin write, `verified` flag (seed values for 2026 are indicative, unverified).
- `invoice_requests`: public insert only (one open request per email + plan), admin read/update, audited with redaction.
- `payments.provider` / `payment_events.provider` now allow `paytrail` (credentials only in server env, webhook handling same idempotent pattern as MobilePay).
- `sponsor_packages`: public read, admin write. `contact_messages.company` for sponsor enquiries (topic `partnership`).


## 0020–0022 notes
- 0020/0021: release rows and insurance price rows (all `verified=false` until checked against Palloliitto).
- 0022 – fee status and sign-in block: `fee_policy` (singleton: enabled, grace_days), `players.fee_exempt_until/reason`, `app.player_blocked()`, `app.is_active()` now false for blocked players, views/functions `my_payments`, `my_payment_summary()`, `fee_overview()`, `set_fee_exemption()`.
- **Sign-in block (no longer needed since 0174, the hook lets everybody in):** in Supabase Dashboard → Authentication → Hooks, enable "Custom Access Token" and point it to `public.custom_access_token_hook` (local: already in `supabase/config.toml`). A blocked player receives error `membership_fees_overdue` (403). Because blocked players cannot sign in, payment must stay possible from the public Membership page (MobilePay/Paytrail/invoice form).

- 0023 – `lineup_templates`: saved formations with positions, bench, captain, arrows and private `coach_notes`; RLS: admins and the team's coaches only (players and anon have no access); audited. Player availability (late/injured/away) in the preview is sample data; in production it comes from `match_availability` and injury records.
- 0024 – phone numbers must be international (`+` and 7–15 digits after removing spaces, dashes and brackets) on profiles, player_private, join_requests, tryout_requests, player_enrolments and invoice_requests. Constraints are `NOT VALID`: they apply to new and edited rows. After cleaning existing data run `alter table … validate constraint …_e164`.
- 0025 – `player_enrolments.nationality` must be a two-letter ISO country code (`NOT VALID`: applies to new and edited rows).

## 0099 Event sign-ups and tryout dates
- `club_events`: kind `tryout`; `signup_open`, `signup_closes_at` (at the latest the end), `signup_limit` (1–1000).
- `event_signups`: a member's answer (`source` member, yes / no, own profile) or a website sign-up (name, email, optional E.164 phone). One per member and one per email per event. RLS: `admin_all`, `coach_read` (team events they coach), `own_read` / `own_insert` / `own_update`; anon has no access. Trigger `app.guard_event_signup` refuses closed, full and tryout events and moving a row; audited with `redact`.
- `tryout_requests.event_id`: the tryout date applied for; `app.check_tryout_event` requires an open public tryout for non-admins. Places taken (`app.event_taken`) = yes answers + applications not declined or archived.
- `public_open_events` (owner rights, approved in `F7_view_guard`): public events open for sign-up with places left; `public.sign_up_for_event` is the only website write (answers `ok` again for a repeated email).
- Emails `event_signup` (confirmation) and `event_reminder` (day before, to yes answers and accepted applicants of a tryout date); pg_cron job `afrofoot-event-reminders`.

## 0100 Player pass
- `public.player_pass(p_player uuid default null)` (security definer, authenticated only): without an id the caller's own player record, with an id any player's for an admin (a non-admin only their own). Returns name, position, photo path, joined date, nationality, the TASO ID (`federation_players.external_id` of the linked record), this season's team and shirt number, and whether the record has an account. Players still cannot read `federation_players`. The card is drawn by `/api/pass` (app).

## 0101 The player's FA ID
- `players.fa_id`: the player's number in TASO, Palloliitto's registration system (digits, 5–10; unique). It is not `federation_players.external_id`, which is the results service's own player id. Set by admins only (players' own updates are limited by `app.restrict_columns`, which does not list it); audited.
- `public.player_pass` returns `fa_id` in place of the results-service id (the function was dropped and created again, because its columns changed).

## 0102 Remove a social post
- `social_posts.status` may be `removed` (only from `posted`), with `removed_at`, `removed_by` and `removed_how` (`platform`: deleted by the app on Facebook / X / LinkedIn; `by_hand`: deleted by an admin in Instagram or TikTok). A check keeps the three in step with the status.
- `public.mark_social_removed(p_id, p_how, p_unpublish)`: admins only (app.is_admin). It uses the one-transaction switch of `mark_social_posted` (0081), so `app.guard_social_post` still refuses every other change. With `p_unpublish` the news article goes back to draft.
- `social_posts_one_per_platform` ignores cancelled and removed posts, so a corrected post can be queued again.

## 0103 The pass photo's framing
- `players.photo_zoom` (100–200), `photo_x` / `photo_y` (focus point, 0–100), `photo_opacity` (30–100), `photo_vivid` (0–100), `photo_tone` (`natural` | `green` | `mono`); empty = the defaults (the face found automatically, full opacity, a light colour boost).
- The player may change them on their own record: the `restrict_cols` trigger lists them with the other self-editable fields (0073). Admins change any. The FA ID stays admin-only.

## 0104 Veo live streams
- `match_streams`: `match_external_id` (a Palloliitto game, `federation_matches.external_id`, cascade) and `url` (https on veo.co, no quotes or tags, at most 500 characters). RLS: `admin_all`, `coach_all` (the results service has no team owner, so coaches may set any club game). Audited.
- `public_match_streams` (owner rights, anon and authenticated): the link of club games in competitions shown on the website; approved in `F7_view_guard`.


## 0105 "We're LIVE" posts
- `social_posts.news_post_id` may now be empty; new `match_external_id` (a Palloliitto game, cascade). Check `social_posts_subject`: exactly one of the two. Unique `social_posts_one_live_per_platform` (game, platform) for posts that are not cancelled or removed.
- Site setting `live_posts` (`{"on": true}`, not public).
- `app.queue_live_posts(site_url)` (security definer; `public.queue_live_posts(site_url)` for the service role only): for public club games kicking off in the next two days that are streamed (their own `match_streams` link, or the YouTube channel in setting `live`), one waiting post per switched-on platform (`social_posting`) at kick-off. It never queues a game and platform again once a post exists (an admin's Cancel sticks), moves waiting posts when the kick-off moves, and cancels waiting posts when the game is no longer streamed, no longer a fixture, or the switch is off.
- `app.ping_social_publisher()` (the 10-minute job) runs the queue first. The app sends a LIVE post at kick-off for a Veo link; for the YouTube channel only once the channel is really live (it waits, then gives up an hour after kick-off).
- Tests: `F21_live_posts`.

## 0106 Answer rows for players added back
- Trigger `roster_backfill` on `team_players` now runs `after insert or update of left_on, team_season_id` (it was insert only), so a reopened or moved roster row gets the answer rows of the team's upcoming scheduled trainings and games.
- New triggers `seed_attendance_moved` (training_sessions) and `seed_availability_moved` (matches): when an event moves to another team season, its players get answer rows; the old answers stay.
- Once: missing `session_attendance` / `match_availability` rows are inserted for every current team member and upcoming scheduled event.
- Tests: `F22_rejoin_replies`.

## 0107 Junior interest
- `junior_interest`: `child_first_name` (1–60), `child_birth_year` (2014–2023), `child_gender` (girl | boy | null), `guardian_name` (2–120), `guardian_email`, `guardian_phone` (+country code), `contact_language` (fi, en, fr, ar, sv, other), `wants_trial`, `can_help`, `message` (≤ 1000), `privacy_accepted` (must be true), `source` (utm_source, `[a-z0-9_.-]{1,40}`), `locale`, `robot_nonce` (unique), `status` (new, contacted, registered, declined), `notes` (≤ 1000, admins), `reviewed_by`.
- One open entry (new or contacted) per guardian email, child's first name and birth year (`junior_interest_one_open`).
- RLS: `public_insert` for anon and authenticated (status new, no admin fields); `admin_all`. Audited with `app.audit('redact')`.
- `app.email_on_request` now also alerts the club for `junior_interest` (kind "junior interest", the child's first name and birth year, link to /admin/juniors).
- Tests: `F23_junior_interest`.

## 0108 Page texts
- `site_texts` (locale, key) → `value`: a website text edited in Admin → Website → Page texts, laid over the default in packages/i18n by the website (`apps/web/src/lib/site-texts.ts`, cached for 60 s). The key is `site.*`, `nav.*`, `events.*` or `privacyPolicy.*`; the value is 1–4000 characters of plain text (only the `<s>` tag allowed). RLS: `public_read` for everyone, `publishers_write` for `app.can_publish()`. Audited.
- `site_text_history`: every insert, change and delete of a text (old and new value, null = the default), by whom. Written only by the trigger `app.log_site_text`; readable by publishers.
- Tests: `F24_site_texts`.

## 0109 Squad cards: assists, market value
- `players.market_value_eur` (0–100 000 000), `market_value_public`, `open_to_offers`: only admins change them (triggers `guard_market`, `guard_market_insert`).
- `match_player_stats.edited_at`: set when a person changes goals or assists (trigger `stamp_edit`); `app.finalize_match_stats` keeps goals and assists of edited rows (and marks its own run with the setting `app.recompute`, so it never stamps). Fix: clean_sheet is false, not null, for a squad player without a position.
- `public_squad` adds `assists` (sum of the linked player's `match_player_stats.assists` in the year of the shown league season; null when not linked), `market_value` (only when public) and `open_to_offers`.
- Tests: `F25_squad_cards`.

## 0110 Player cards
- `federation_players.website_photo` (`squad/<player>/<uuid>.jpg` in public-media) with `website_photo_agreed_at`: the public picture on the website's player card, only by admins and never without the time the player's agreement was confirmed (check `federation_players_website_photo`). The sync never writes them.
- `public_squad` adds `photo`, `all_games` and `all_goals` (league and cup), `minutes` and `clean_sheets` (goalkeepers), the last two only when the club's records cover at least as many games as Palloliitto counts. Yellow and red cards are deliberately not in the view.
- Tests: `F26_player_cards`.

## 0111 Turn an event into a training
- `public.event_to_training(…)`: in one step creates a `training_sessions` row with the event's id and the details from the edit form, moves members' `event_signups` to `session_attendance` and `coach_replies` from kind `event` to `practice`, and removes the `club_events` row. Admins, and coaches of both the event's and the new team; refused (55000) when the event has website sign-ups or tryout applications.
- Tests: `F27_event_to_training`.

## 0112 Emails when something is cancelled
- Trigger `tell_cancelled` (function `app.tell_cancelled`) on `training_sessions`, `matches` and `club_events` when the status changes to or from `cancelled` before the start: queues `event_cancelled` or, for those already told, `event_restored` in `email_outbox`. After each round the other kind's rows get a new `ref_id`, so a second cancellation is sent too. An error only raises a warning; the cancellation is saved.
- Tests: `F28_cancel_emails`.

## 0113 Pitch watch period
- `pitch_watch_settings`: `weeks_ahead` 1–26; `search_from`, `search_to` (both or neither, less than 182 days apart) replace it when set. Trigger `search_changed` clears `pitch_watches.last_scanned_at` when what is searched changes, so the next check alerts nobody.
- Tests: `F29_pitch_period`.

## 0114 Pitch watch schedule
- pg_cron job `afrofoot-pitch-watch` (`7,37 * * * *`) runs `app.ping_pitch_watch()`: asks `/api/pitches/scan` through pg_net between 06:00 and 23:00 Helsinki time while the watch is on. Needs the Vault secret `cron_secret` = `CRON_SECRET` in Vercel (also used by the social media job, 0071).
- `public.pitch_job_problem()` (admins): `no_key`, `no_job`, `bad_key`, `not_ready`, `stale` or null.
- Tests: `F30_pitch_schedule`.

## 0115 Tryout applicants in trainings
- `app.tryout_guests()` lists which accepted tryout applicants belong at which overlapping training (same team, or for a whole-club tryout the same place; no adults in a `junior` team). `app.sync_tryout_guests()` adds and removes them in `event_guests` (`auto = true`), run by the statement triggers `tryout_guests` on `tryout_requests`, `club_events` and `training_sessions`. An error only raises a warning.
- `event_guest_removed`: applicants staff took off a training, so they are not put back. No access except through the functions.
- `app.tell_cancelled` (0112) skips `auto` guests.
- Admins on a team's staff (`team_staff`) answer in `coach_replies` through the existing `admin_all` policy; the app checks the team and the start.
- Tests: `F31_tryout_guests`.

## 0116 Cancellation emails for staff who said yes
- `app.tell_cancelled` also emails people whose `coach_replies` answer to the event is yes or maybe: admins may answer for whole-club events and teams they are not on the staff of.
- Tests: `F32_staff_attend`.

## 0117 Christmas greeting 2026
- Adds the published article `merry-christmas-2026` to `news_posts` once. No schema change.

## 0118 Christmas greeting on social media
- `social_posts.image_path` also accepts `social/<name>.jpg`: a picture in `apps/app/public/posters/social/`.
- Queues one post per platform for `merry-christmas-2026` (once, not after Christmas) and completes the slogan in the article.

## 0119 Two junior age groups
- Release note only. The groups are texts and `JUNIOR_GROUPS` in `apps/web/src/lib/schemas.ts`; `junior_interest` still stores the birth year.

## 0120 Juniors page in two pages
- Release note only. Texts of both pages are under Juniors in Admin → Website → Page texts.

## 0121 Girl or boy on the juniors form
- Release note only. `junior_interest.child_gender` stays null for "prefer not to say".

## 0122 Lower hero on the juniors page
- Release note only.

## 0123 Junior team set
- Release note only.

## 0124 Junior team kit on the parents page
- Release note only.

## 0125 The drawn children wear the junior kit
- Release note only.

## 0126 Sharing picture with the junior kits
- Release note only.

## 0127 Three junior groups
- Release note only. The group follows from `child_birth_year` and `child_gender` in `junior_interest`; it is not stored.

## 0128 Page texts for the communications people
- Release note only. `site_texts` and `site_text_history` already allowed them (`app.can_publish`).

## 0129 Simpler juniors page
- Release note only.

## 0130 Shorter junior interest form
- Release note only.

## 0131 Edit the website from the home page
- Release note only.

## 0132 Page texts: save all
- Release note only.

## 0133 Accounts by invitation only
- `signup_invites`: personal sign-up links (`token` 64 hex characters, `purpose` player / coach / helper, name, email, language, `request_id` of a tryout request, 14 days, `used_at`, `used_by`). Admins only (RLS). Cancelling an unused one deletes it.
- `app.handle_new_user()` raises `invitation_required` for a new `auth.users` row without a valid `invite` in its metadata. For Google and Facebook, which carry no link, an open invitation for the same (provider-checked) email counts. A link used by an account that never confirmed its email or phone can be used again. This also stops "Add user" in the Supabase dashboard: invite the person in the app instead.
- `signup_settings.invite_only` (default true) is the emergency switch: `update signup_settings set invite_only = false;` in the SQL editor opens sign-up again.
- `signup_invite(token)` (public): the state of a link, and the name and email to fill in only while it is open.
- `account_check(profile)` (admins): confirmations, sign-in methods, the invitation and matching tryout requests. `email_signup_invite(…)` and `decline_account(…)` (admins; only pending accounts, through `delete_account`).

## 0134 Birthdays
- `birthday_cards`: a player's own switch (`hidden`) and the guardian's yes for an under-18 (`guardian_agreed_at`, `guardian_agreed_by`). `birthday_greetings`: one per writer, player and birthday, 1–280 characters. Neither can be read or written directly; only through the functions.
- `birthday_cards_now()`: today's cards of the signed-in person's teams this season (admins: all), and their own for a week. Returns the name and day, never the birth date. `greet_birthday()`, `delete_birthday_greeting()`, `my_birthday_card()`, `set_my_birthday_card()`.
- Admins: `birthdays_admin(days)`, `set_birthday_guardian()`, `send_birthday_wish()` (outbox kind `birthday_wish`, once per birthday).
- `app.queue_birthdays()` runs daily at 05:11 UTC (`afrofoot-birthdays`): emails the admins (`birthday_alert`) and deletes greetings older than 400 days. 29 February is kept on the 28th in common years.

## 0135 Page texts complete
- Release note only. The page of each website text comes from `packages/i18n/src/site-pages.json` (page → texts in page order), made by `pnpm texts:pages`.

## 0136 Page texts order
- Release note only. The order and parts of a page come from `packages/i18n/src/site-order.json` (`pnpm texts:order`, reads the built website), combined with the code by `pnpm texts:pages`.

## 0137 Training plans
- `training_plans`: one plan per training session (`theme`, `players` 6–30, `parts` = 1–8 × `{id, min}`, minutes in steps of 5). Goes with the session. The team's coaches and admins read and write (RLS); players do not see it.
- `parts[].id` names an exercise in `apps/app/src/lib/drills.ts` (positions of players and ball) with its texts in the i18n namespace `drills`. The app leaves out ids it does not know. `app.valid_plan_parts(jsonb)` checks the shape.

## 0138 Training ideas for admins
- Release note only. Admins already had access to `training_plans` (0137).

## 0139 Weekend in the juniors' example week
- Release note only.

## 0140 More warm-ups and players in our kit
- Release note only. New exercise ids `warm_*` in `apps/app/src/lib/drills.ts`; plans saved before keep `warmup` (now “Run and strength”).

## 0141 Juniors: free trials in March and April
- Changes the month inside edited texts (`site_texts`, keys `site.jr_gb2_v`, `jr_a3`, `ji_trial`, `jr_regLead`, `jr_step2`, `jr_step2_s`), because they replace the defaults in `packages/i18n`.

## 0142 Full view for exercises
- Release note only.

## 0143 The next exercise inside the full view
- Release note only.

## 0144 More exercises and warm-ups
- Release note only. New exercise ids in `apps/app/src/lib/drills.ts`.

## 0145 Trainings to download
- Release note only. Downloads are kept in the coach's browser, not in the database.

## 0146 Players per side in an exercise
- `app.valid_plan_parts` accepts two optional numbers in a part: `a` (our team, 1–11) and `b` (opponents, 0–11), both or neither. Limits per exercise: `sideLimits` in `apps/app/src/lib/drills.ts`.

## 0147 Email when a contract waits for a signature
- Trigger `tell_contract_sent` on `player_contracts` queues the email kind `contract_sent` (one per contract) when the status becomes `sent`; leaving `sent` drops an email that has not gone out. Nothing from the contract is in the email.

## 0148 Cancel an invoice
- `payment_status` has the value `cancelled`; `payments.cancelled_at`, `cancel_reason`. `cancel_invoice(payment, reason, stop, never_paid)` and `reopen_invoice(payment)`, admins only. Count what is owed with `status in ('pending','failed')`, never with `status <> 'paid'`.

## 0149 Match recordings
- `match_recordings` (YouTube video id, Palloliitto game, `hidden`); admins and coaches. `record_match_video(video)` (service role) adds the video that is live now to the club game being played (`app.match_on_now()`). The website reads `public_match_recordings`. `app.ping_social_publisher()` also calls the app while a game is on.

## 0150 Stream links from Taso
- `federation_matches.stream_url` (https, from the results service) and `stream_hidden` (the address taken off the website, `hide_taso_stream(match, hidden)`, admins and coaches). The website reads `public_match_taso_streams`. `app.matches_near_kickoff()` lists the games the 10-minute job checks.

## 0151 Captions of the LIVE posts
- `app.queue_live_posts` (0105) with captions without the red dot; Instagram's names `afrofoot.club/live`. Waiting posts are changed too. Test: `F41_live_captions`.

## 0152 Starting line-up on the match page
- `federation_match_lineups.shirt_number`: the number worn in that game. The website reads `public_match_starters`: the club's starters of public games with number, goals and cards; no bench, no other team, no player hidden from the website. The page shows it from seven names up. Test: `F42_match_starters`.

## 0153 The league table updates by itself
- pg_cron `afrofoot-league-sync` runs `app.ping_league_sync()` at 11 past every hour; it asks the member app's `/api/league/sync` when `app.league_sync_due()`: each morning from 06:00 Helsinki until one run is ok, and 2 to 8 hours after a club game's kick-off until the result is in. The app project needs `CRON_SECRET`, `TORNEOPAL_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY`; the Vault needs `cron_secret`. `sync_runs.note`: what a run could not read. Test: `F43_league_auto_update`.

## 0154 Photos of places
- `locations.photo_path`: a JPEG in `public-media` under `places/<place id>/`, set by admins only (trigger `guard_place_photo`). `public_schedule` ends with `venue_kind` and `venue_photo`. The website's `/api/calendar/<id>` gives one public event as an `.ics` file. Test: `F44_place_photos`.

## 0155 Quiz of the month
- `quiz_months` (one row per player and month) and `quiz_attempts` (the questions as shown, the picks, the score), read and written only through functions. `start_month_quiz` draws 10 questions (up to 2 from the club's data, least seen first) and keeps an open quiz; `my_month_quiz` returns it without the right answers; `submit_month_quiz` marks it (70 % passes).
- `quiz_month_results`, `quiz_month_hard`, `quiz_month_list`, `remind_month_quiz`: admins for everybody, coaches for their own players. Players under 10 are left out. First month: January 2027.
- Job `afrofoot-month-quiz` (`app.quiz_month_job`, daily 06:21 UTC): adds the month's players until the 21st, sends `quiz_open` and, in the last week, `quiz_reminder`; deletes after 400 days. Test: `F45_month_quiz`.

## 0156 Invoices sent earlier
- `app.invoice_dates`: an invoice is due in the month it covers; when the invoice day is later than the due day (now 24 and 10) it is made in the month before. Replaces the rule of 0060.
- `invoices_ready()` (admins): the invoices the next run makes, with the rules of `app.generate_due_invoices`.

## 0157 Invoice as soon as a player signs
- `membership_plans.for_new_players` (at most one). Triggers `invoice_on_signing` (player_contracts) and `invoice_on_conduct` (conduct_consents) call `app.invoice_signed_player`: puts the player on that plan and invoices what is due. Not for under 18s, players free of fees, or anyone with a plan. A failure never blocks signing.
- `players_without_plan()`, `add_to_plan(players, plan, month)`, `set_new_player_plan(plan)`: admins. `app.generate_due_invoices(date, player)` is the generator for one player. Test: `F46_invoice_on_signing`.

## 0158 Girls in the game
- Only the release row; the page /juniors/girls has no data of its own.

## 0159 Give a girl a place in the team
- Only the release row.

## 0160 Girls' page with moving figures
- Only the release row.

## 0161 Girls' page: all girls, one team
- Only the release row.

## 0162 Girls' page: one opening
- Only the release row.

## 0163 Girls' page: titles and picture buttons
- Only the release row.

## 0164 Girls' page: shorter opening
- Only the release row.

## 0165 Girls' page: young women as role models
- Only the release row.

## 0166 Girls' page: a Finnish woman among the role models
- Only the release row.

## 0167 Junior pages: boots, socks and hands
- Only the release row.

## 0168 Girls' page: yellow and green kits
- Only the release row.

## 0169 Junior pages: new pictures in link previews
- Only the release row.

## 0170 Girls' page: one title each for families and partners
- Only the release row.

## 0171 Match page: the whole squad
- `public_match_squad` takes the place of `public_match_starters`: starters and substitutes of the club in public games (`started`). Hidden players, and players not in `federation_players`, are rows without a name, number or position.

## 0172 Player announcement: shirt number and picture upload
- Only the release row.

## 0173 Goalkeeper shirt numbers
- `app.keeper_numbers()` = 1 and 16. `request_shirt_number()` refuses them ("goalkeeper number") unless the player's position or second position is goalkeeper. Staff can still give any number.

## 0174 Overdue fees pause sign-ups, not signing in
- `app.player_blocked()` (rule, grace period and exemption unchanged) no longer affects `app.is_active()` or `custom_access_token_hook()`, which now lets everybody in. The hook can stay switched on in the dashboard.
- Triggers `fee_hold` on `session_attendance`, `match_availability` and `event_signups`, and a check in `claim_event_task()`, refuse a player's own new "yes" or "maybe" with "fees overdue" (42501). "No" is always allowed. `my_fee_hold()` tells the player's own pages.

## 0175 New Year greeting 2027
- Adds the published article `happy-new-year-2027` once and queues one post per platform for it, due at midnight Helsinki time on 1 January 2027 (none from 4 January). No schema change.
