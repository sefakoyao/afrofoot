# Changelog

Format: [Semantic Versioning](https://semver.org). The same history lives in the database table `app_releases`
(shown to admins in the app) and every edit of a website page or news post is kept in `content_revisions`.

## Unreleased – New Year greeting 2027 (branch claude/new-year-2027, release 0.185.1, migration 0175)
- News: "Happy New Year 2027 from Afro Foot Club" in all four languages, with a picture of the club's two kits numbered 20 and 27.
- The New Year poster is queued for Facebook, Instagram, LinkedIn and X for midnight on 1 January, on the platforms that are switched on. It can be stopped in Admin → Website → Social media.

## Unreleased – Overdue fees pause sign-ups, not signing in (branch claude/fees-no-signin-block, release 0.185.0, migration 0174)
- Players with overdue fees can sign in and use the app. Until the fees are paid (or an admin allows it) they cannot say "I'm in" or "Maybe" to trainings and games, sign up for club events or take tasks; a yellow notice on the home page says so with a button to pay.
- "Can't come" always works, earlier answers stay, and coaches and admins can still answer for a player.
- Invoice emails, the Membership tab, Sign-in help and the finance notes say the same in all four languages.
- The player portal is called myAfroFoot in every language.

## Unreleased – Goalkeeper shirt numbers (branch claude/keeper-numbers, release 0.184.0, migration 0173)
- Numbers 1 and 16 are yellow in the number grid. A player who is not a goalkeeper is told they are goalkeeper numbers when picking one, and cannot send the request (checked in the database too).
- Coaches and admins see a flag on an open request for 1 or 16 from another position; they can still give any number.

## Unreleased – Player announcement: shirt number and picture upload (branch claude/announce-number-photo, release 0.183.0, migration 0172)
- New signing, contract extension and farewell: type the shirt number when the one on record is wrong (0 leaves it out). It is emptied when another player is chosen.
- All kinds, tryout too: upload a picture beside the picture choices. It is put on the poster at once and saved in the media library for the chosen player. The tryout's separate upload under the preview is gone.

## Unreleased – Match page: the whole squad (branch claude/match-squad, release 0.182.0, migration 0171)
- "Squad" instead of "Starting XI": a small dark team sheet with numbers and last names, the starters and beside them the substitutes.
- Players hidden from the website are only counted ("+ 2 other club players").

## Unreleased – Girls' page: one title each for families and partners (branch claude/girls-one-title, release 0.181.3, migration 0170)
- The question is the only title. The free trial and the price of a season are small yellow tags beside the buttons, and the text for families no longer repeats the free trial.

## Unreleased – Junior pages: new pictures in link previews (branch claude/junior-link-pictures, release 0.181.2, migration 0169)
- A shared link to the junior page or the parents' page shows the children with boots, socks and hands. The girls' page has its own picture with the five girls. New file names, because apps keep a preview by its address; the old file stays for links already shared.

## Unreleased – Girls' page: yellow and green kits (branch claude/girls-green-kit, release 0.181.1, migration 0168)
- Two of the five girls wear the green kit, so the picture shows both of the club's junior kits.

## Unreleased – Junior pages: boots, socks and hands (branch claude/kids-boots-hands, release 0.181.0, migration 0167)
- The children in the drawings have football boots in different colours, long socks and hands with fingers. The goalkeeper keeps the gloves.

## Unreleased – Girls' page: a Finnish woman among the role models (branch claude/girls-finnish-woman, release 0.180.1, migration 0166)
- The support person in the pictures is a Finnish woman with a blond bun; the girl beside her has dark hair.

## Unreleased – Girls' page: young women as role models (branch claude/girls-role-models, release 0.180.0, migration 0165)
- The part about the women says that most of the coaches are young women who are role models for the girls, and begins with the coach. The text for families says the same.

## Unreleased – Girls' page: shorter opening (branch claude/girls-short-opening, release 0.179.0, migration 0164)
- The page opens with the headline "All girls, one team" and the five girls. The text and the start month beside the headline are gone.

## Unreleased – Girls' page: titles and picture buttons (branch claude/girls-titles, release 0.178.0, migration 0163)
- The texts for families and partners begin with a question and its answer on a yellow strip: trying is free, one season is EUR 280. The buttons have a large football, glove or whistle that moves.

## Unreleased – Girls' page: one opening (branch claude/girls-no-hero, release 0.177.0, migration 0162)
- The yellow top of the girls' page is gone, because the part below it said the same. The page opens with "All girls, one team" and the five girls.

## Unreleased – Girls' page: all girls, one team (branch claude/girls-one-team, release 0.176.0, migration 0161)
- The girls' page says that girls with an immigrant background are especially invited and that every girl is welcome in one multicultural team. Five girls greet in the site's languages. The page has no boxes any more: texts stand on the page and on hills in the club's colours, and the two shares of the LIITU report are one sentence.

## Unreleased – Girls' page with moving figures (branch claude/girls-lively, release 0.175.0, migration 0160)
- The girls' page has the look of the juniors page: pitch, white cards, and girls and icons that move when they come into view or are tapped. The visitor invites a girl in from the sideline, passes the ball through the four steps, and sees the group as twelve shirts.

## Unreleased – Give a girl a place in the team (branch claude/girls-message, release 0.174.0, migration 0159)
- The girls' page opens with a new message, "Give a girl a place in the team", with one text and button for families and one for partners.

## Unreleased – Girls in the game (branch claude/girls-page, release 0.173.0, migration 0158)
- Website: new side page /juniors/girls for partners, for women who invite, support and coach, and for families, in four languages.
- Its buttons open the contact page with the message started, or the juniors' form. The juniors page is unchanged but for one line at the end that leads to the new page; the footer has a link too.
- Admin → Website → Page texts lists the new page's texts under Juniors.

## Unreleased – Invoice as soon as a player signs (branch claude/invoice-on-signing, release 0.172.0, migration 0157)
- A player who signs their contract is put on the plan for new players (EUR 20 a month) and invoiced at once.
- Finance → Invoices lists signed players who are not on a plan, to add them all in one go.

## Unreleased – Invoices sent earlier (branch claude/invoices-earlier, release 0.171.0, migration 0156)
- Monthly invoices are made on the 24th of the month before (was the 1st) and due on the 10th.
- Finance → Invoices lists who gets an invoice in the next run, with a button to stop automatic invoices for a player.

## Unreleased – Quiz of the month (branch claude/monthly-quiz, release 0.170.0, migration 0155)
- Every player takes a quiz once a month from January 2027: 10 random questions, 70 % to pass, retakes with new questions. On the player's home page until passed; emails when it opens and in the last week.
- Admin → Quiz → Results and Coach → Quiz: who has passed, scores, tries, hardest questions, reminders, earlier months.
- 40 new questions in four languages, checked against the IFAB Laws of the Game 2026/27.
- Fixed: Admin → Places shows its message after a photo is saved, removed or refused.

## Unreleased – New calendar page (branch claude/calendar-design, release 0.169.0, migration 0154)
- Calendar on the website: events on the left, the chosen event's place on the right (photo, map, directions, "Add to my calendar"); on a phone the place opens inside the event. A low green top instead of the large black one.
- Admin → Places: a photo per place, used by every event there. Without a photo a drawn hall or pitch is shown.
- The Google map loads only after "Show map"; the privacy policy says so.

## Unreleased – The league table updates by itself (branch claude/league-auto-update, release 0.168.0, migration 0153)
- League table, results and line-ups from Palloliitto update every morning and after each of the club's games; a failed update is tried again an hour later. Admin home says when the updates have stopped for over a day.
- Match page: the number worn in the game is found under other field names too; a player without a number shows a dash, not 0. If no numbers come, Admin home shows which fields did.

## Unreleased – New match page (branch claude/match-page-design, release 0.167.0, migration 0152)
- A game's page on the website starts with both teams face to face, like the LIVE posts: the club's side green, full crests (no longer cropped), the score, the scorers with minutes, and win, draw or loss. Before the game the kick-off time stands in place of the score; during it a LIVE sign.
- Match events: minutes down the middle, home left, away right, half-time marked, the score after each goal. The drawn football instead of the emoji.
- The club's starting line-up with the numbers worn in that game, goals and cards. Players hidden from the website are left out; the other team's line-up is not stored.
- Buttons jump to the events, the line-up and the game's facts.

## Unreleased – New LIVE picture and afrofoot.club/live (branch claude/live-post-design, release 0.166.0, migration 0151)
- The automatic "We're LIVE" post has a new picture: both crests face to face (the club's side green), league or cup beside Palloliitto's logo, venue, main sponsor and the short address. A team without a crest in Palloliitto gets its initials. Also tall, for stories: Admin → Website → Social media.
- `www.afrofoot.club/live` opens the game that is on, else the next one or the latest recording.
- Suomen Cup games show the cup's own logo on the picture.
- Cup games (Suomen Cup): recognised by the competition's name too, and marked LIVE 40 minutes longer for extra time and penalties.
- The captions have no emoji; Instagram's names afrofoot.club/live.

## Unreleased – Opponents' streams from Taso (branch claude/taso-stream-links, release 0.165.0, migration 0150)
- A stream link that either team adds to a game in Palloliitto's Taso shows on the game's page on the website: "Watch the stream", with the site it opens, marked LIVE around kick-off. The club's own Veo link or recording comes first; at home so does the club's YouTube channel.
- Read with the daily sync and, from 90 minutes before kick-off until 2½ hours after, every 10 minutes (needs `TORNEOPAL_API_KEY` in the app's Vercel project).
- Admin or Coach → Palloliitto → Live streams: the link is listed under its game, with Hide / Show again.

## Unreleased – Match recordings, automatically (branch claude/match-recordings, release 0.164.0, migration 0149)
- A club game streamed with Veo Live to the club's YouTube channel stays on the game's page on the website. The app finds the video while the game is on (checked every 10 minutes) and keeps it: no link to paste. A stream that was started again gives "Part 1", "Part 2".
- Admin or Coach → Palloliitto → Live streams: the list of recordings, each can be hidden or shown again. The box of a game also accepts a YouTube link, for a game that was not streamed; it lists the games of the last 14 days.
- The channel's own "live" check now also reads the video's id (`lib/youtube.ts`, `channelLive`).

## Unreleased – Cancel an invoice (branch claude/cancel-invoice, release 0.163.0, migration 0148)
- Admin → Invoices: "Cancel invoice" with a reason, and optionally "Stop automatic invoices" for that player. "Open again" undoes it.
- A cancelled invoice keeps its number and PDF (marked CANCELLED), can be found with the status filter, and no longer counts as owed or overdue anywhere. If a payment is recorded on it, the admin confirms that the money never arrived and the payment is removed. Not possible for MobilePay payments.

## Unreleased – Contracts: send again, and an email to the player (branch claude/contract-send-again, release 0.162.0, migration 0147)
- Declined and cancelled contracts have a "Send again" button: a new contract with the same text and dates, sent at once. The old one stays as a record.
- The player gets an email in their language when a contract waits for their signature (also for automatic contracts).
- A draft, declined or cancelled contract shows when the player already has another contract for the same dates, with a link and what to do.
- The list says "Declined on", "Cancelled on" or "Terminated" instead of "waiting for the player".

## Unreleased – Choose the number of players in a drill (branch claude/training-drill-players, release 0.161.0, migration 0146)
- Drills: how many play for our team and how many against, chosen separately (up to two more a side than the original, fewer where the exercise still works). The moving picture, the number of groups, who takes turns and the size of a marked area follow. Saved with the plan and with a download.
- On a saved plan and in Downloads the number can be changed on the spot, without changing the saved plan.
- Exercise texts no longer name a fixed number of players ("Five against two" is now "Keep the ball in a circle").

## Unreleased – Training ideas without internet (branch claude/training-offline, release 0.160.0, migration 0145)
- Download: a whole training (from Training ideas or a saved plan) or a single exercise. It plays without a connection, with the moving pictures and the full view.
- Downloads page (`/downloads`), linked from Training ideas. Without internet, opening any page of the app leads there.
- Only the exercises and the training's name are kept on the device (`lib/downloads.ts`, `public/sw.js`); no other page of the app is. Signing out removes them, being signed out for inactivity does not.

## Unreleased – More exercises and warm-ups (branch claude/training-more-drills, release 0.159.0, migration 0144)
- Training ideas: 16 new exercises in four languages, 51 in all. Each theme has one more drill (press the back pass, find the middle, behind the defence, quick free kick, the keeper starts it, slow them down, defend the corner, over the press) and one more warm-up (on the signal, handball, around the cones and shoot, football bowling, relay with the ball, catch the tail, keep it in the air, along the back line).
- The suggested trainings are the same as before; the new ones are under Swap and Add an exercise.

## Unreleased – The next exercise inside the full view (branch claude/drill-next-in-full-view, release 0.158.0, migration 0143)
- The full view shows which exercise of the training is open ("2 / 5") and has Next, with its name, and Previous. Page Down and Page Up do the same on a keyboard. After closing, the page shows the exercise you were on.

## Unreleased – Full view for exercises (branch claude/drill-full-view, release 0.157.0, migration 0142)
- Training ideas and saved plans: "Full view" opens the moving picture on the whole screen, with the text, Play/Pause and the steps. It goes on from the same step. Sideways on a phone and on a computer the text is beside the picture. Close, Esc and the arrow keys work.

## Unreleased – Juniors: free trials in March and April (branch claude/junior-trials-march-april, release 0.156.1, migration 0141)
- The junior pages, the timeline, the answer about fees and the sign-up form say that the free trial sessions are in March and April, like the new poster. Four languages.
- Texts already edited in Page texts get the new months and keep the rest of the edits. One spelling mistake in the Finnish form text is fixed.

## Unreleased – More warm-ups and players in our kit (branch claude/training-warmups-juniors, release 0.156.0, migration 0140)
- Training ideas had one warm-up for every theme. Now there are nine: each theme starts with its own, and Swap on the warm-up shows the others.
- The drawings show players in the club's yellow kit (goalkeeper in white with gloves, opponents in black) who run, instead of circles with numbers. The numbers stay on the shirts, because the instructions use them. After a goal our players cheer.
- The football of the juniors page is now shared (`@afrofoot/ui/football`).

## Unreleased – Weekend in the juniors' example week (branch claude/juniors-weekend-days, release 0.155.2, migration 0139)
- Juniors page → The juniors at a glance → Twice a week: the week shows Monday to Sunday, with a ball on one weekday and one weekend day, like the text next to it. In Arabic the week runs from right to left.
- French and Arabic now also say one weekday evening and one weekend morning, as English and Finnish already did on the live page.

## Unreleased – Training ideas for admins (branch claude/admin-training-ideas, release 0.155.1, migration 0138)
- Admins have Training ideas in their own menu (Teams & events) and plan the trainings of every team. The saved plan shows on the training's page under Events.

## Unreleased – Training ideas for coaches (branch claude/training-planner, release 0.155.0, migration 0137)
- Coach area → Training ideas: eight themes (high pressing, keep the ball, score goals, free kicks, counter-attack, defend together, corners, build from the back) with three exercises each, in all four languages.
- A theme gives a full training: warm-up, exercise, game with the theme, free game, cool-down. It fits the length of the training and the number of players (starts from who said yes) and says how many groups to make and how big the area is.
- Moving drawings: each arrow grows in the direction of the run or the pass, then players and ball follow it, step by step with one short text. Pause, choose a step, or read it still when the device asks for less motion.
- The coach changes minutes, swaps, adds, moves and removes parts, and saves the plan to an upcoming training. The training page shows it. Only the coaches of the team and admins can read it.
- Our own exercises and drawings, with a link to the FIFA Training Centre.

## Unreleased – Shorter "Info for parents" (branch claude/parents-info-lead, release 0.154.1)
- The line under "Info for parents" is gone, on the junior page and on the page for parents. The boxes and buttons below already say what is there.

## Unreleased – Page texts in the order of the page (branch claude/editor-page-order, release 0.154.0, migration 0136)
- Admin → Website → Page texts follows each page from top to bottom, in numbered parts with the page's own headings, and a list of the parts to jump to. A part with unsaved changes shows how many.
- The order is read from the website itself (`pnpm texts:order`, then `pnpm texts:pages`). Messages that show only sometimes come next to the texts they belong to; the menu, the footer and the texts for search engines have their own parts.
- The texts of a form are now on the page the form is on. The group Forms keeps only what all forms share.

## Unreleased – Page texts show every text (branch claude/editor-all-texts, release 0.153.0, migration 0135)
- Every page lists all of its texts in page order, including the boxes of the junior page (104 of them were only under Forms). A text used on several pages is listed on each.
- A page is no longer cut off after 120 texts. The search treats straight and curly quotes, dashes and line breaks as the same.
- Pages with a form point to the group Forms for the form's own texts.

## Unreleased – Birthdays (branch claude/birthdays, release 0.152.0, migration 0134)
- Admins get an email on the morning of a player's birthday. Admin → People → Birthdays: a ready message in the player's language to edit and send by email (once per birthday) or WhatsApp, and the next 90 days. The admin home page lists the next two weeks.
- On the day, teammates, coaches and admins see a birthday card on their home page and can write one short greeting each, which the whole team reads. The birthday player reads them for a week.
- The card never shows the age or birth year. Players turn it off in My profile. For under-18s it stays off until an admin notes that a parent or guardian agrees. The writer, the birthday player and admins can delete a greeting; all are deleted after 400 days.
- The birth date question and the privacy policy explain this use.
- **Fix before it went live:** the update has its own under-18 check (`app.under_18`), because the live database does not have migration 0068 (`app.is_minor`).

## Unreleased – Accounts by invitation only (branch claude/invite-only-signup, release 0.151.0, migration 0133)
- A new account needs a personal sign-up link from an admin. The link works once, for 14 days. The database refuses every other new account, also through Google, Facebook or Supabase's own sign-up address. Members who already have an account sign in as before.
- Admin → People → Invitations: make a link for a player, a coach or a helper, copy it, send it by WhatsApp or email in the person's language, renew it or cancel it.
- Requests → Tryouts: the Welcome reply now carries the applicant's own link, made with one button.
- Members: "See details" on a waiting account shows how it was made, who invited the person and any tryout request with the same email, phone number or name. Accounts nobody invited are marked.
- Decline deletes a waiting account, with an optional short message that links to the tryout form.
- The sign-in and sign-up pages send people without an invitation to the tryout form.

## Unreleased – Page texts: one button saves every change (branch claude/save-all-texts, release 0.150.0, migration 0132)
- A bar at the bottom of Page texts counts the unsaved changes and saves them all at once, without loading the page again or losing your place. The Save button on every text is gone.
- Only the changed languages are sent. A text with a mistake stays unsaved, with the reason next to it; the others are saved.
- Reset and Undo no longer load the page again either. Leaving with unsaved changes asks first; a reload or the automatic sign-out keeps them in the tab.

## Unreleased – "Edit the website" on the home page (branch claude/editor-home-link, release 0.149.0, migration 0131)
- The communications people see "Edit the website" at the top of their home page (player and coach): one button for every page, straight to its texts, and News and Suggestions.
- "Edit website" in the black top bar on every page (a pencil on phones) and in the account menu; both open Page texts.
- `canPublish` (lib/auth) asks the database once per page view.

## Unreleased – Shorter junior interest form (branch claude/junior-form-simpler, release 0.148.2, migration 0130)
- "Who wants to play?": the two help lines (birth years and ages, own groups at ages 8–9) are gone. "Your child's group" still appears once the birth year and girl or boy are picked.

## Unreleased – Simpler juniors page (branch claude/junior-page-simpler, release 0.148.1, migration 0129)
- Top of the page: title, one line, start and one button. The paragraph and the "Free trial sessions" button are gone (the trials are still under "How it starts").
- "Ages 6–9": the three groups with their birth years; no game formats and no birth year buttons (the interest form shows the child's group).
- "Football for girls and boys": the heading and its paragraph are gone, the four points stay. "Bring a friend" is for every child, also in the picture.
- The tag "Plan for 2027 – details may still change" is gone from both junior pages.

## Unreleased – Page texts for the communications people (branch claude/text-editor-access, release 0.148.0, migration 0128)
- The communications people (Admin → Website → Suggestions → Communications people) have "Page texts" in their Website pages (`/content/texts`): every text of the website, in the four languages, with search, reset, history and undo. Same component as the admins' page (`PageTexts`).
- `requirePublisher` guards the actions: admins with their authenticator code, or a communications person. The database already checked the same (`app.can_publish`).
- New tests: a communications person edits, resets and reads the history, and sees no other member, junior family or invoice.

## Unreleased – Three junior groups (branch claude/junior-three-groups, release 0.147.0, migration 0127)
- Ages 6–7 play together (girls and boys); at ages 8–9 girls and boys have their own groups. The juniors page says so everywhere: the lead, "The group at a glance" (three cards), "Football for girls and boys" and the questions from parents, in all four languages.
- The interest form shows the child's group as soon as the birth year and girl or boy are picked. "Prefer not to say" at ages 8–9: the club asks the family.
- Admin → Junior interest counts the children per group, and every entry shows its group; yellow means "ask which group".

## Unreleased – Sharing picture with the junior kits (branch claude/share-juniors-kit, release 0.146.2, migration 0126)
- The picture shown when someone shares a junior page (`share-juniors.jpg`) has the children in the junior kits, like the page.

## Unreleased – The drawn children wear the junior kit (branch claude/junior-kids-kit, release 0.146.1, migration 0125)
- The four children in the drawings on the junior pages wear the real junior kits: two in the home kit, one in the away kit, and the girl in the headscarf is the goalkeeper, number 1, with gloves. Same faces, hair and poses. New file `JuniorKids.tsx`; every drawing uses it.

## Unreleased – The junior team kit on the parents page (branch claude/junior-kit-viewer, release 0.146.0, migration 0124)
- New part "Our team kit" on `/juniors/parents`: the four junior kits (home, away, goalkeeper home and away). A tap, a sideways drag or a button turns the kit round, and children can try a name on the back. In all four languages.
- The name is only drawn in the visitor's browser (`JuniorKitViewer`): it is not sent, saved or put in the address. Letters only, 12 at most; a long name gets smaller letters.
- Pictures: `apps/web/public/images/kits`, front and back of each kit without a name, and one glove for each goalkeeper kit.

## Unreleased – Junior team set: shirt, shorts and socks (branch claude/junior-kit-set, release 0.145.3, migration 0123)
- "What your child needs": families buy the team shirt, shorts and socks from the club, and boots, a size 3 ball and a drinking bottle from sports shops. Six things to pack instead of five; the shorts are new and the socks moved to the club. The answers under "Questions from parents" say the same, in all four languages.

## Unreleased – Lower hero on the juniors page (branch claude/juniors-hero, release 0.145.2, migration 0122)
- The introduction is shorter, in all four languages, and on computers and tablets it stands on the yellow to the right, above the children. Before, it ran from the yellow onto the green. The top section is lower, and the green has a fixed height so the text stays on the yellow on wide screens too.

## Unreleased – Girl or boy on the juniors form (branch claude/junior-form-gender, release 0.145.1, migration 0121)
- "Register your interest": nothing is chosen beforehand under "Girl or boy", and parents choose girl, boy or prefer not to say before going on. Before, "Prefer not to say" was already chosen, so the club could not see how many girls are coming.

## Unreleased – Info for parents (branch claude/juniors-parents-page, release 0.145.0, migration 0120)
- The juniors page was about 13 phone screens. It is now two pages: Juniors (the groups, why us, girls and boys, safety, how it starts, the form) and Info for parents, `/juniors/parents` (what the child needs, phones, questions, get involved). Tabs on both pages lead to the other one.
- `/juniors` keeps its address, so posters and QR codes work; older links to a moved part, such as `/juniors#faq`, land on the link to it. "The kit is not included in the fees" is also shown on the first page.
- The ad a family came from (`utm_source`) is kept when they move between the two pages.
- Footer: the club's current slogan instead of "One team, no borders, pure football". It is read from the homepage headline. The four player guides (PDF) carry it too.

## Unreleased – Two junior age groups (branch claude/juniors-two-age-groups, release 0.144.0, migration 0119)
- Juniors page: two groups instead of one, ages 6–7 (born 2020–2021, games 3 against 3) and ages 8–9 (born 2018–2019, games 5 against 5), training side by side at the same time and place. Tapping a birth year shows the child's group. Game formats follow Palloliitto's 2027 formats.
- The introduction, the girls and boys text, the parents' questions, the registration form and the note in Admin → People → Junior interest name the two groups, in all four languages. Fees, place, times and the birth years accepted are unchanged.

## Unreleased – Christmas greeting on social media (branch claude/christmas-slogan, release 0.143.2, migration 0118)
- The Christmas greeting is queued for Facebook, Instagram, LinkedIn and X with the Christmas poster, and goes out about 20 minutes after the release on the platforms that are switched on. It can be stopped in Admin → Website → Social media.
- The article and the poster carry the slogan in full: "Afro Foot Club, where the world plays as one, and grows as one".
- A social post can use a ready-made picture that is part of the app.

## Unreleased – Christmas greeting (branch claude/christmas, release 0.143.1, migration 0117)
- News: "Merry Christmas from Afro Foot Club", for players, staff members and supporters, in all four languages, with the Christmas poster as its picture.
- An article's text is now shown in the reader's language when it has a translation; before, only the title and introduction were.

## Unreleased – Admins and coaches answer on the Events page (branch claude/staff-attend, release 0.143.0, migration 0116)
- Events: every upcoming card, and the page of an event, has "Will you be there?" with I'm in / Maybe / Can't for yourself, and names the coaches and staff who are coming. Admins can answer for every event, whole-club ones and tryouts included, without being on a team's staff; coaches for the teams they coach.
- "Add an attendee" also lists coaches and admins. In Replies they are shown as coaches and staff, not counted with the players.
- The Admin home page asks about whole-club events too.
- Coaches and admins who said they are coming, or maybe, get the email when that event is cancelled.

## Unreleased – Tryout players join the training, admins on a team's staff (branch claude/tryout-attendees, release 0.142.0, migration 0115)
- When a tryout and a training are at the same time, the tryout's accepted applicants are added to the training as attendees. It follows changes on both sides. A tryout of a team reaches that team's trainings; a whole-club tryout reaches trainings at the same place; adults never go to a junior training. Someone staff took off is not put back, and people added by hand stay.
- Added this way, applicants get no email about a cancelled training: the tryout tells them itself.
- Admins can be added to a team's coaches and staff (Admin → Teams). They then get "Will you be there?" for the team's trainings, games and events on the Admin home page, like the coaches. Before, only players and coaches were asked.
- Adding someone who is already on the website's staff page without an account links that record instead of making a second one.

## Unreleased – Pitch watch checks run by themselves (branch claude/pitch-schedule, release 0.141.0, migration 0114)
- The automatic pitch checks had never run: the GitHub workflow that should start them had no `CRON_SECRET` and skipped every time. The database now asks the app every 30 minutes, 06:00–23:00 Helsinki time (pg_cron and pg_net, Vault secret `cron_secret`), like the social media job. The workflow is removed.
- Pitch watch and the Admin home page show a warning with the reason when the automatic checks are not working.

## Unreleased – Pitch watch: search further or between two dates (branch claude/pitch-period, release 0.140.0, migration 0113)
- "Weeks ahead" goes up to 26 weeks (was 12), or search between two dates of your own, at most 26 weeks apart. The page shows the days being searched and says when the period is over.
- Long searches are asked from the city in parts of at most 12 weeks.
- After changing the period, hours or shortest time, the next check fills the list without an email about every time in it.
- Tests: the invoice reminder test no longer fails between midnight and 02:00 Helsinki time (it counted UTC days).

## Unreleased – The team is told when something is cancelled (branch claude/cancel-notify, release 0.139.0, migration 0112)
- Cancelling a training, game or event that has not started emails everyone expected, in their own language: the team's players and coaches (not the person who cancelled), guests, people who signed up and a tryout's applicants. A whole-club event without sign-up goes to every active member.
- Restoring it tells those who already got the email that it is back on; emails not sent yet are dropped.
- Cancelling now asks first, on every cancel button.

## Unreleased – Turn an event into a training (branch claude/event-to-training, release 0.138.0, migration 0111)
- Events → Edit: "Type of event" now offers Training. Saving moves the event to the team's trainings with its title, date, times, meeting time and point, place and text; answers from players and coaches come along, and every player of the team can reply.
- Admins can change any event, coaches the events of their own teams. A whole-club event needs a team first. An event with website sign-ups or tryout applications stays an event, with a clear message.
- A training's text over 200 characters now gets its own message instead of a general one.

## Unreleased – Yearly membership fee on the Join page (branch claude/fee-month-or-year, release 0.137.3, no migration)
- The Join page said €260 a year; it is €240 (12 × €20), like everywhere else. Unchanged: €20 a month, €60 a quarter. All four languages.

## Unreleased – Junior kit: what families buy, and where (branch claude/junior-kit-buy, release 0.137.2, no migration)
- Corrected: the club does not give the junior kit and it is not in the fees. The section is now "What your child needs": the team jersey set is bought from the club, and boots, socks, a size 3 football and a drinking bottle from a sports shop.
- The answers about the fees and what to bring say the same, in all four languages.

## Unreleased – Drinking bottle and a child's backpack in the junior kit (branch claude/junior-kit-bottle, release 0.137.1, no migration)
- The junior kit has a fifth thing: a drinking bottle. The answers about the fees and what to bring follow, in all four languages.
- The sports bag in the drawing is now a child's backpack with a lion; the bottle goes in its side pocket.

## Unreleased – Every child's kit on the juniors page (branch claude/junior-kit, release 0.137.0, no migration)
- New section "Your child's kit": team jersey, football boots, football socks and a size 3 football, one of each per child. Children tap the things to pack the kit bag. In all four languages.
- The kit is included in the annual fee: said in the section and in the answer about the fees.
- The answer to "What should my child bring?" follows: own shorts, shin guards, indoor shoes and water bottle.

## Unreleased – Staff changes show on the website at once (branch claude/instant-staff, release 0.136.0, no migration)
- Adding, editing, showing, hiding, archiving or restoring a staff member in the app now rebuilds the website's Staff pages right away, in every language. Before, the site handed out its stored copy for up to a minute and one more visit. The same for a coach who edits their own staff profile.
- The website accepts the request (`POST /api/refresh`) only from a signed-in, active admin or staff member; no new setting. If the website does not answer, the save still works and the page updates by itself as before.

## Unreleased – Junior fees for 2027 (branch claude/junior-fees, release 0.135.0, no migration)
- **Juniors page:** the planned fee is €100 a year plus €25 a month for every age, with 25% off the annual fee for the second child in the family (€75; the monthly fee stays €25). In Finnish the annual fee is called vuosijäsenmaksu. It replaces €25–30 and €35–40 a month by age. The fee picture lets parents tap first or second child; the FAQ answer follows. Four languages.

## Unreleased – "Backed by" and the main sponsor on every poster (branch claude/backed-by, release 0.134.0, no migration)
- **All posters** (Starting XI, new signing, contract extension, farewell, open tryouts) show BACKED BY and the main sponsor's logo on a white card. The logo comes from Admin → Website → Sponsors: the main sponsor of the poster's year, or the latest one before.
- "Backed by" replaces "Presented by" (Starting XI) and "Main partner 2027" (new signing and extension).
- Another sponsor, or none, can be chosen for each poster. The Starting XI poster can still use a logo uploaded there.

## Unreleased – "Valitse" in empty form choices (branch claude/form-choose, release 0.133.2, no migration)
- **Join page forms (tryout and player enrolment):** an empty choice for nationality or position says "Valitse" (Choose, Choisir, اختر) instead of "Ei ketään" (None, Aucun, لا أحد).

## Unreleased – The tryout poster's QR code opens the English form (branch claude/tryout-english, release 0.133.1, no migration)
- **Open tryout poster:** the QR code now opens the application form in English on every phone, like the poster. Before, the site chose the phone's language, so a Finnish phone got the Finnish form. The written links (afrofoot.club/tryout and /try) still follow the visitor's language.
- **Finnish wording:** "Hae pelaajakokeisiin" is now "Hae tryoutiin", and the other texts with that word follow (menu, FAQ, consent line, requests).

## Unreleased – A tryout poster that says football, and short links (branch claude/tryout-football, release 0.133.0, no migration)
- **Open tryout poster (app, Admin → Website → Player announcement → Tryout):** new design "Kick-off": FOOTBALL PLAYERS WANTED, OPEN TRYOUTS in large leaning letters with a football as the O, the photo in a slanted window, the day in large figures. Post, square and story, in the same four colour choices; green is now the first one. All fields work as before.
- **Short links:** afrofoot.club/tryout and afrofoot.club/try open the tryout form directly (also /fi, /fr and /ar). New posters show the first one.
- The suggested article title says "Open football tryouts".

## Unreleased – A real football and a yellow and green hero on the juniors page (branch claude/junior-football, release 0.132.0, no migration)
- **Juniors page:** every football in the drawings is now one well-drawn ball (black pentagons, white panels, curved seams), the same as on the printed junior posters. It replaces the simple circle with one black shape.
- **Hero in the posters' colours:** yellow sky and green pitch.
- The picture shown when the juniors page is shared has the same ball and colours.

## Unreleased – YouTube in the footer (branch phase2/youtube-icon, release 0.131.1, no migration)
- **Website footer:** the icon of the club's YouTube channel (@AfroFootClub) next to the other social media; search engines get the link too.

## Unreleased – The news page as a front page (branch phase2/news-front-page, release 0.131.0, no migration)
- **News page:** the newest story opens the page, with its poster, title and intro; the others follow as tall posters, four in a row (two on a phone). The whole card is the link. Pictures are never cropped: a wide photo stands on a blurred copy of itself.
- **Pages:** page 1 shows 9 posts, the next ones 8 each, so the rows are full.
- Hashtags at the end of the newest story's intro are not shown there; the article keeps them.

## Unreleased – New pictures in link previews and a sharper home page photo (branch phase2/share-pictures, release 0.130.0, no migration)
- **Sharing a link** (WhatsApp, Messages, Facebook, LinkedIn, X): the juniors page shows the drawn children, every other page the current team photo, both with the club's crest. News articles still show their own cover.
- **The old photo is gone** from the website; news posts without a cover use the current team photo. The old addresses lead to the new picture.
- **Home page:** the team photo is sharper: prepared larger and gently sharpened from the club's file, with lighter compression, and in the right size for phones.

## Unreleased – Juniors: livelier "Why Afro Foot Club" and "Girls and boys play together" (branch phase2/junior-lively, release 0.129.0, no migration)
- **Juniors page:** both sections have the look of "Phones away, football on": children on the pitch, a button (cheer, pass the ball) and a drawn icon for each point. The icons move once when they come into view, and again when touched; nothing moves for visitors who prefer reduced motion. The texts are the same.

## Unreleased – Juniors: "Phones away, football on" (branch phase2/junior-screen-free, release 0.128.0, no migration)
- **Juniors page:** a new block above the registration. A button puts the phone to sleep in the bag; beside it are four rules (phones in the bag, play and talk together, messages to parents, ask before photos), with a link to the Olympic Committee's recommendations.
- **Questions from parents:** two new ones, about bringing a phone and filming at training.

## Unreleased – Home page: the better team photo (branch phase2/hero-photo, release 0.127.1, no migration)
- The hero uses the sharper team photo; 0.127.0 went out with the first one. New file name, so no one keeps the old picture from a cache.

## Unreleased – Home page: team photo as the hero, line under the slogan removed (branch phase2/remove-hero-line, release 0.127.0, no migration)
- **Hero:** the team photo is the background, with the whole team visible and the text below the faces; the side picture and the moving lines are gone. On phones the photo is on top and the text under it. The page no longer moves when the slides change.
- The line "A no-nation, no-color team: …" is gone from the home page, in all four languages.

## Unreleased – News: green background, no emojis (branch phase2/news-background, release 0.126.0, no migration)
- **News cards:** a poster stands on the club's green background instead of a blurred copy of itself (home page and News page).
- **Articles on the website** show no emojis, and "fancy" letters pasted from social media become ordinary letters (`apps/web/src/lib/plain-post.ts`). Saved articles and social media posts are unchanged. The writing assistant no longer puts emojis in website articles.
- **Article page:** the opening of a poster article is no longer printed twice.
- **Typeface:** the website always ends up in the club's font; before, a slow first visit stayed in a look-alike.

## Unreleased – New slogan, social icons, Palloliitto players under People (branch phase2/slogan-footer, release 0.125.0, no migration)
- **Slogan** on the home page: "Where the world plays as one, and grows as one" (also in Finnish and Arabic; the French page keeps the English slogan, as before).
- **Footer:** Facebook, Instagram, LinkedIn, TikTok and X as round icons without names (the name is read out by screen readers and shows on hover).
- **Admin menu:** Palloliitto players moved from Teams & events to People. Its address is the same.

## Unreleased – Bigger player cards with a picture (branch phase2/player-cards, release 0.124.0, migration 0110)
- **Meet the squad** (Team page): bigger cards, four in a row at most (three on a tablet, one on a phone), with the shirt number on the player's picture and games, goals and assists below.
- Pointing at a card, tapping it or pressing Enter opens **more stats**: minutes, goals per game (clean sheets for goalkeepers), all-time games and goals. A number the club does not have is left out; minutes and clean sheets show only when every game Palloliitto counts is recorded in the app.
- **No yellow or red cards** in the squad: opponents could use them against the team. They are not in the website's squad data either.
- **Website picture** (Admin → Palloliitto players): an admin adds, changes or removes each player's public picture, after ticking that the player (a guardian for an under-18) agreed. It is separate from the private profile photo. Without one the card shows the club shirt.
- A player whom Palloliitto lists with number 0 has no number on the card and comes last.

## Unreleased – Livelier juniors page (branch phase2/juniors-lively, release 0.123.0, no migration)
- **The group at a glance:** five pictures to tap and a big scene that changes. Parents can tap their child's birth year, winter or summer for the venue, and the age for the planned fee. The week with two training evenings is marked as an example, as the days are not decided.
- **How it starts:** a pitch where the ball is passed from step 1 to step 4 towards the goal (mirrored in Arabic).
- **Get involved:** four shirts on a pitch, one per job (coach, helper, clothes, equipment). Tapping one shows the job, and its button opens the contact page with the message filled in, still editable; only the job's number travels in the address.
- Moves stop for visitors who asked their device for less motion.

## Unreleased – Juniors form: clearer heading for the parent's step (branch phase2/juniors-fixes, release 0.122.2, no migration)
- Register your interest, step 2: "How do we reach you?" is now "Parent or guardian's details" (all four languages).
- The language question is now "Preferred language", with only the website's languages: Finnish, English, French and Arabic. Entries already received stay as they are.

## Unreleased – Juniors: only ages 6–9, and no prices under Get involved (branch phase2/juniors-fixes, release 0.122.1, no migration)
- Register your interest takes only the group's birth years, 2018–2021 ("Other year" is gone); the server refuses other years too. Entries already received stay as they are.
- The question about 5- and 10-year-olds now points to the contact page instead of the form.
- No black panels on the page: "Why Afro Foot Club" and the monthly fee card are now in light and bright club colours.
- **Get involved** has no sponsor amounts any more: four ways to help (coach, help at sessions, football clothes, equipment) and a **Contact us** button.

## Unreleased – Register your interest in three steps, and juniors page fixes (branch phase2/juniors-fixes, release 0.122.0, no migration)
- **Register your interest** (Juniors page) is now three small steps: the child, the parent, sending.
  - A club shirt on top gets the child's name and birth year as they are filled in, and a ball rolls to the goal.
  - Birth year, girl or boy and language are big buttons to tap; "Other year" opens the rest (2014–2023).
  - Each step says what is missing before going on; going back loses nothing.
  - After sending: "Goal!", with **Add another child**, which keeps the parent's own details.
  - The same details are collected as before, with the same robot check.
- **Privacy policy** (all four languages): covers the junior interest form: what it collects, why (consent), and how long it is kept (12 months when it does not lead to membership). Deleting is by hand, as for the other periods (RUNNING).
- Juniors form: "Read the privacy policy" opens in a new tab, so the parent keeps what was typed.
- Changing the language keeps the address's query, so the ad's `utm_source` is still stored with the entry.
- Website forms: fields next to each other line up when only one has a hint.
- French: the "!" of the juniors headline stays on the line of the last word.

## Unreleased – Kid-friendly juniors page (branch phase2/juniors-kids, release 0.121.1, no migration)
- afrofoot.club/juniors gets the "Sunny pitch" design, made for children as much as parents:
  - **Hero:** a bright pitch under a yellow sun with four drawn children in the club's green and yellow kit (two girls, one with braids and one in a headscarf, and two boys). The same kit for girls and boys, no pink and blue split.
  - **Headline:** "Let's play football!" (in all four languages), with bigger, friendlier buttons.
  - **The group at a glance:** bright cards in the club colours.
  - **How it starts:** numbered steps on a pale green band.
- The form, safety, help and questions stay as they were. The button arrow now points the right way in Arabic.

## Unreleased – Squad cards, assists and market value (branch phase2/squad-cards, release 0.121.0, migration 0109)
- Website → team page → **Meet the squad**: a card per player in the club's poster style.
  - Position tag, first name and surname, the shirt number large behind, then games and goals (Palloliitto) and **assists** (the club's own game records).
  - The position filter shows only positions the squad has.
- **Goals and assists after the game**: the coach's game page, and Admin → Events → Recent games → the game, have a table with one row per player.
  - Typed-in numbers are kept when the match statistics are recalculated from the events; the website counts the assists of the season.
- **Market value and "Open to offers"** (Admin → Palloliitto → Squad, linked players, admins only).
  - The value is shown on the website only when "Show the value on the website" is ticked, rounded (€25k).
  - "Open to offers" adds a tag and a "Contact the club about this player" link.
- Fix: a squad player without a position made the match statistics fail to compute.
- Database: migration 0109, test `F25_squad_cards` (22 checks).

## Unreleased – New signing poster in the contract extension design, with colour choice (branch phase2/signing-poster, release 0.120.1, no migration)
- Admin → Website → Player announcement → **New signing** now uses the Contract extension design:
  - the photo fills the whole poster, with "WELCOME TO AFRO FOOT" on the tilted band and the name on the band under it;
  - the contract year (or the coming season) in the tab at the top right;
  - shirt number, position and country as chips, "Joins from … · contract until …", the message, and the sponsor's card (automatic, chosen or none);
  - the dark shade slider, as on the extension.
- **Colours**: New signing and Contract extension can use the Tryout poster's four schemes (yellow, green, white, night). Green, the original look, is the default.
- Farewell and Tryout posters are unchanged.

## Unreleased – Edit the website's texts in the admin (branch phase2/page-texts, release 0.120.0, migration 0108)
- Admin → Website → **Page texts**: every text the website shows (727 texts, in English, Finnish, French and Arabic side by side), by page or form group (Home, Menu/footer/search, Juniors, Membership, Join, Forms, Men's team, Women, Calendar, Game pages, News, Sponsors, Staff, Contact, Privacy).
  - **Search** in every language at once, to find a word or a misspelling.
  - **Save** changes one text. The website shows it within about a minute, with no deploy; every website page is now refreshed at most once a minute.
  - **Reset to original**, a list of **changed texts**, and the **latest changes** with **Undo**.
  - **Safeguards:** placeholders such as {count} and the half-time tag must stay; plain text only; a broken {plural} message is refused, naming the language. All four languages are checked before anything is saved.
- The texts in packages/i18n stay the defaults; saved texts are laid over them. Which page a text is on comes from `packages/i18n/src/site-pages.json`, made from the website's code by `pnpm texts:pages` (run it after adding website texts).
- Database: migration 0108 (`site_texts`, readable by everyone, written by admins and the communications people; `site_text_history`, written only by its trigger), test `F24_site_texts` (24 checks).

## Unreleased – The juniors page is public, with a form for parents (branch phase2/juniors-public, release 0.119.0, migration 0107)
- afrofoot.club/juniors now shows the new junior section to everyone (girls and boys aged 6–9 in Myllypuro, from April 2027). The preview banner shows only in preview mode.
- New **Register your interest** form on the page, in all four languages. It asks for:
  - the child's first name, birth year (2014–2023, the group is 2018–2021) and, optionally, girl or boy;
  - the guardian's name, email, phone (with country code) and the language to contact them in;
  - whether they want the trial dates or could help.
  - It has the robot check and a privacy consent. There is no account and no payment, and sending the same child again answers like a success.
- The ad's `utm_source` (for example `?utm_source=facebook`) is stored with each entry, so the club sees which ads bring families.
- Admin → People → **Junior interest** (with a badge for new entries):
  - totals, by birth year, girls and boys, trial and helper counts, and sources;
  - each family's contact details with tel and WhatsApp links;
  - status (new, contacted, registered, declined) and an admin note;
  - **Copy emails** for the trial invitation.
- Each new entry emails the club (request alert, without the family's contact details).
- Database: migration 0107 (`junior_interest`, RLS: visitors insert only, admins all; audited with personal data redacted), test `F23_junior_interest` (23 checks).

## Unreleased – Players added back to a team can answer its trainings (branch phase2/rejoin-replies, release 0.118.2, migration 0106)
- Fix: a player who had left a team, or whose record was archived and restored, and was then added back saw the team's trainings and games but had no "I'm in / Maybe / Can't" buttons. Adding someone back reopens their old team row, and the answer rows of upcoming events were only made for new rows. They are now made when a row is reopened too, and when an event moves to another team.
- The migration gives every current team member the answer rows they are missing for upcoming trainings and games, so the players affected so far can answer at once.
- A player who left a team (or an archived record) no longer sees that team's coming events on Home and in the calendar; past events stay.
- Home card: "Who's coming" no longer runs into "See names" on a narrow phone.
- Database: migration 0106, test `F22_rejoin_replies` (10 checks).

## Unreleased – Payment QR code with every payment detail (branch phase2/pay-qr, release 0.118.1, no migration)
- The Finnish bank barcode (54 digits) has no room for the recipient's name. Invoices now also carry the **payment QR code** (the European EPC QR code that Finnish banking apps scan): recipient's name, IBAN, BIC, amount, reference number and the due date.
- Invoice PDFs (membership and other invoices): the QR code fills the empty box of the transfer slip while something is due, with "Scan with your banking app". A paid invoice keeps the QR link to the player's page.
- The player's payment box: the QR code next to each open invoice, and **Copy all payment details** (recipient, IBAN, BIC, amount, reference, due date and bank barcode as text).
- Both are built from the billing details each time, so they always show the current account.

## Unreleased – "We're LIVE" posts at kick-off (branch phase2/live-post, release 0.118.0, migration 0105)
- When a club game is streamed (its own Veo link, or the club's YouTube channel), the app posts **🔴 LIVE NOW: Afro Foot Club – Opponent** at kick-off to the social media accounts switched on for automatic posting (Facebook, Instagram, LinkedIn, X), with the link to the game's page on the website and a LIVE picture in the club's colours. Bilingual caption (English / Finnish); Instagram says "link in bio".
- With the YouTube channel the app first checks that the channel is really live and waits until it is; if no stream starts within an hour of kick-off, nothing is posted.
- The posts are queued up to two days ahead and listed under Website → Social media (with the game and a LIVE badge), where they can be posted now or cancelled. A cancelled one is not queued again; a moved kick-off moves the post.
- Admin → Palloliitto → Live streams: **Post "We're LIVE" on social media at kick-off** (on by default), with the platforms it posts to. Switching it off cancels the waiting posts.
- Database: migration 0105, test `F21_live_posts` (32 checks).

## Unreleased – Live games from the club's YouTube channel, automatically (branch phase2/youtube-live, release 0.117.2, no migration)
- Veo has no public API or embed for its live streams, but Veo Live can stream to the club's YouTube channel. Admin → Palloliitto → Live streams now has **Club YouTube channel (automatic)**: save the channel once (its @handle, address or id).
- From then on every club game's page on the website shows the channel without a link per game:
  - its **live stream plays** from 30 minutes before kick-off until 2½ hours after, with the LIVE badge;
  - in the week before the game, "Live from kick-off" with a button to the channel;
  - for two days after the game, **Watch the recording on YouTube**.
- A Veo link saved on one game still replaces the channel for that game.
- Saved as the public site setting `live` (`youtube_channel`); an @handle is looked up on YouTube once when saving.
- Texts in en / fi / fr / ar.

## Unreleased – Home page: "Get involved" with football drawings (branch phase2/home-involved, release 0.117.1, no migration)
- The three cards (Training schedule, Membership, Become a partner) are now all light (white, black text), with green icons and green buttons, instead of black, green and yellow.
- Each card has a large football line drawing in its lower half, in grey with green touches: a tactics board with players, a run and a pass; the club shirt with number 10; a goal with its net and a ball on its way in. The drawings stay under the text, so it stays readable.
- On hover the drawing lifts a little, gets darker, and the card's border turns green. The tactics board and the goal are mirrored in Arabic; the shirt is not, so its number reads correctly.

## Unreleased – Veo live streams on the website (branch phase2/veo-live, release 0.117.0, migration 0104)
- **Admin or Coach → Palloliitto → Live streams (Veo):** the club's games from 3 days ago to 5 weeks ahead (from the Palloliitto results service), each with a box for its Veo link. Paste Veo's **embed code** (the whole `<iframe …>` is fine; its address is kept) or a **share link**. Only https veo.co addresses are accepted. Remove the stream with one click.
- **Website, the game's page (/results/…):** a stream section under the scoreboard.
  - The **Veo player** in the page for an embed link; a **Watch live on Veo** button for a share link.
  - **LIVE** (red badge) from 30 minutes before kick-off until 2½ hours after; "Live from kick-off" before that; "Watch the game" (the recording) afterwards.
- Migration 0104: `match_streams` (one Veo link per Palloliitto game; admins and coaches; audited); view `public_match_streams` (club games of competitions shown on the website, the link only). Tests: `F20_match_streams.sql`; `F7_view_guard` approves the view.
- Texts in en / fi / fr / ar.

## Unreleased – Adjust the photo on the pass and the tryout poster (branch phase2/photo-adjust, release 0.116.0, migration 0103)
- **Player pass:** an **Adjust photo** panel under the pass, for the player on their profile and for admins on the player's pass page.
  - Drag the photo on the card to move it (or use the arrow keys).
  - **Size (zoom)**, **Opacity** and **Colour boost**.
  - **Colour:** natural, club green or black and white.
  - The preview is the real card with the values being tried; Save keeps them; "Back to automatic" finds the face again.
- **Tryout poster:** the background photo gets the announcement posters' **drag-to-move and zoom**, plus **Photo opacity** and **Colour boost**, next to the existing scheme, tone, effect and shade.
- Fix: the poster pages no longer fail when they open with a photo already chosen (the drag overlay read the form while the page was drawn on the server).
- Migration 0103: `players.photo_zoom`, `photo_x`, `photo_y`, `photo_opacity`, `photo_vivid`, `photo_tone` (limits checked). Players may set them on their own record (restrict_columns), admins on any. Tests: `F19_pass_photo_frame.sql`.
- Texts in en / fi / fr / ar.

## Unreleased – Remove a social post (branch phase2/remove-post, release 0.115.0, migration 0102)
- Admin → Website → Social media: a post that already went out has **Remove this post…**.
  - **Facebook, X, LinkedIn:** the app deletes the post on the platform with the club's connection, then marks it removed. If the platform refuses (e.g. it was already deleted there), nothing changes; the admin can delete it by hand and tick "I have deleted it by hand".
  - **Instagram, TikTok:** these do not let apps delete posts. The panel links to the post; the admin deletes it in the app, ticks "I have deleted it", and marks it removed.
  - Optionally **take the news article off the website** at the same time (back to draft in Website → News).
- A removed post stays in the list as **Removed**, with when, by whom and how; its View link is hidden. The corrected post can go out again on the same platform.
- Migration 0102: `social_posts` status `removed` with `removed_at`, `removed_by`, `removed_how`; `public.mark_social_removed` (admins with the two-step sign-in, only a posted post); the one-post-per-article-and-platform rule ignores removed posts. Tests: `F18_remove_social_post.sql`.
- Texts in en / fi / fr / ar.

## Unreleased – Tryout poster: choose the season and the pitch (branch phase2/poster-season, release 0.114.2, no migration)
- **Season:** a new Season choice on the tryout poster (last, coming or next season, or none). It is shown after "New players wanted" and is the coming season by default (2027 now). Before, the year came from the tryout date, so a December tryout said 2026.
- **Pitch:** a Pitch list of the club's saved places (Teams & events → Places). Choosing one fills the place and address on the poster, and the tryout date saved when publishing gets that place, with its map link on the calendar and the website. "Another place" keeps the typed place as before.
- Texts in en / fi / fr / ar.

## Unreleased – Player pass: season 2027, ACTIVE tag, club phone (branch phase2/pass-footer, release 0.114.1, no migration)
- The season on the pass is the coming one from October on (now **Season 2027**), the same rule as the posters.
- An **ACTIVE** tag (green, with a check mark) after the season when the player's record is active.
- The club's phone number after #afrofootclub in the footer, read from the club's contact settings (the same number as on the website).

## Unreleased – Remember this device for admins; the FA ID on the player pass (branch phase2/remember-device, release 0.114.0, migration 0101)
- **Fix: the player pass showed the wrong ID.** It showed the player's id in the Palloliitto results service (e.g. 1236462), not the FA ID the club uses: the player's number in TASO, Palloliitto's registration system (e.g. 35318892), which the results service does not send. The FA ID is now kept on the player record (`players.fa_id`, migration 0101) and the pass, its QR code and the Player records chip show it.
- **Admins add the FA ID** in Player records (a box on each record) or on the player's pass page, copied from TASO → Joukkue → Pelaajat. Digits only (5–10), one record per number; players cannot change it.
- The pass image is no longer cached and its address carries the FA ID, so a phone never shows a card with an older number.
- The card's ID panel: the **Suomen Palloliitto crest** before the FA ID on the same line, the number smaller, and "Suomen Palloliitto · Football Association of Finland" under it.
- **Photos for the pass:** a player without a photo sees "Add your photo to the pass", which opens the photo upload on their profile. Admins can add or change a player's photo on the player's pass page (Player records → Pass); records without an app account cannot have a photo yet, and the page says so.
- Two-step sign-in: a new **Remember this device for 7 days** option under the 6-digit code. On that phone or computer the admin stays signed in for 7 days without the code, also after being away (the inactivity sign-out is skipped for that confirmed session). Signing out, or the 7 days passing, forgets the device; then the next sign-in asks for the code again.
- How it works: the confirmed session is kept (the database still only gives admin rights to a session confirmed with the code); the device is marked with an httpOnly cookie naming the account and the end time, signed with HMAC-SHA-256 (`TRUSTED_DEVICE_SECRET`, else the existing `SIGNUP_CHECK_SECRET`). A cookie for another account, a changed one, or one on a session not confirmed with the code does not count and is removed.
- Texts in en / fi / fr / ar.

## Unreleased – Player pass with the FA ID (branch phase2/player-pass, release 0.113.0, migration 0100)
- **My player pass** at the top of each player's profile (Me tab): a phone-sized card with the club tab and crest, the player's photo, shirt number, first name and surname, position, team, nationality and season, and a white panel with the **player's FA ID** (Palloliitto, from the TASO integration) in large type and as a QR code, plus "Member since". Without an FA ID link the card says "Coming soon".
- **Save to phone** downloads the card as a PNG; **Full size** opens it; the ID can be copied for forms.
- **Admins:** Player records show an FA ID chip and a **Pass** button; the player's pass page shows the same card and ID (with a link to Palloliitto players when it is not linked yet).
- Migration 0100: `public.player_pass(player)`: a player's own pass (players cannot read `federation_players` itself), any player's for admins; no birth date, contact details or fees. Tests: `F17_player_pass.sql`.
- Texts in en / fi / fr / ar (the card itself is in English, like the posters).

## Unreleased – Edit trainings and games from Events (branch phase2/edit-sport-events, release 0.112.0, no migration)
- Admin or Coach → Events → ⋯ → **Edit** now also opens trainings and games, on the same Edit page as other events.
- Training: title, date, start and end, meeting time and point, place, focus, shown on the website or not.
- Game: league game or friendly, opponent, home / away, division, date and kick-off, meeting time and point, place. The meeting time (when left as it was), warm-up and briefing move with the kick-off; a postponed game with a new date is scheduled again.
- **Cancel / Restore** for trainings and games on the Edit page. A completed training or a played game is not changed there. The team stays the same (the players' replies belong to it); the line-up, protocol and result stay on the game's own page.
- A coach edits the trainings and games of their own teams (the same rules as before in the database).
- Texts in en / fi / fr / ar.

## Unreleased – Edit events, sign-ups and tryout invitations (branch phase2/event-signups, release 0.111.0, migration 0099)
- **Edit an event after publishing it:** Admin or Coach → Events → ⋯ → **Edit** (or click the title) opens the event: who it is for, type, title, date and times, meeting time and point, place (saved or new), details, shown on the website or not. Changing the date moves a multi-day or past-midnight end along with it. A coach edits their own teams' events.
- **Sign-up for events:** tick **Open for sign-up** on an event, with an optional closing time and number of places. Members answer **I'm in / Can't make it** on their calendar page; a public event gets a sign-up page on the website (Calendar → Open for sign-up) with the robot check and a confirmation email. The event page in the app lists who signed up (members, website, tryout applicants); admins can remove a sign-up. Cards show "n/limit signed up". Everyone who said yes gets a reminder email the day before.
- **Tryout dates:** a new event type, Tryout. Its sign-up is the tryout application: the website's Join page lists the open tryout dates with places left, and `/join?tryout=<id>` chooses that date and opens the form. A full or closed date is refused.
- **Tryout poster:** "OPEN TRYOUTS" in Figtree Black, like the contract extension poster. Choose a **tryout date** to fill date, time and place, or publish with your own details and the date is saved as a new tryout, open for applications. A **QR code** ("Scan to apply") opens that date's application form; the place gets its own line next to it.
- **Accept and invite / Decline:** in Requests → Tryouts, the invitation is filled with the date, time and place of the tryout date applied for. **Accept and email the invitation** (or sending it on WhatsApp) marks the applicant accepted and links the tryout date, so they get the reminder the day before; sending the decline text marks the application declined. For under-18s, **WhatsApp the guardian** opens a chat with the guardian too. WhatsApp opens with the message ready to send; it is not sent automatically.
- Migration 0099: `club_events` kind `tryout`, `signup_open`, `signup_closes_at`, `signup_limit`; table `event_signups` (RLS: admins all, the team's coaches read, members their own answer while open, no direct website writes); `tryout_requests.event_id` with a check that the date is an open public tryout; view `public_open_events` (places left, no names); `public.sign_up_for_event`; emails `event_signup` and `event_reminder` in en / fi / fr / ar; daily reminder job at 15:07 UTC. Tests: `F16_event_signups.sql`.
- Texts in en / fi / fr / ar.

## Unreleased – Stats on the contract extension poster (branch phase2/poster-stats, release 0.110.0, migration 0098)
- Contract extension poster: a row of figures above the chips. A player shows **games, goals and assists**; a goalkeeper (chosen as Goalkeeper, or a player whose position is goalkeeper) shows **games and clean sheets** (and seasons over a career). Staff posters show no figures.
- New option **Stats on the poster**: Last season (default), At the club (all seasons), or None.
- Figures come from the Palloliitto results service (league and cup) when the player is linked to it, else from the club's own match records (played games in the squad, goals, assists, clean sheets when started in goal). Nothing is shown without games.
- Migration 0098: `federation_match_lineups`, the club's line-up of each synced game (player id, started, in goal; admin and coach read only), filled by the sync from the game details. All stored games are read again once to fill it.
- Texts in en / fi / fr / ar.

## Unreleased – Announcements: dark shade, one font, player / goalkeeper / staff (branch phase2/announce-roles, release 0.109.0, no migration)
- Contract extension poster: new **Dark shade** slider (0–100, default 100) sets how dark the shade over the photo is; below 85 the message gets a soft shadow so it stays readable.
- One font on the contract extension poster: the "STAYING AT AFRO FOOT" band now uses Figtree 900, like the tab and the names.
- New signing and Contract extension: **Who** choice (Player / Goalkeeper / Staff). Goalkeeper shows GOALKEEPER as the position; Staff picks an active staff member, shows their title (or their role) and uses a staff message. Farewell and Tryout are unchanged.
- With Staff chosen, the form says "Photo" and "staff member’s first name" instead of the player labels.
- Texts in en / fi / fr / ar.

## Unreleased – Drag the photo on the poster preview (branch phase2/photo-drag, release 0.108.0, no migration)

- Player announcement (New signing, Contract extension, Farewell): move the player photo by dragging it on the preview.
  - While dragging, the photo itself is shown where it will sit; on release the poster is drawn again.
  - Scroll on the photo (or use the slider) to zoom, 100–200 %. Arrow keys move it in 5 % steps. "Reset framing" goes back to top centre.
  - Replaces the five fixed positions (top, centre, bottom, left, right), which could not move a photo that has no spare room in that direction.
  - Choosing another photo starts from the default framing.
- The crop is computed the same way in the browser and the poster renderer (lib/photo-frame.ts): the photo covers its frame and the focus point (`px`, `py`, 0–100 %) says what is cut away. Older links with `pos` still work.

## Unreleased – Media library (branch phase2/media-library, release 0.107.0, migration 0097)

- New page Admin → Website → Media: the club's pictures for announcements.
  - Upload up to 8 pictures at once. They are shrunk in the browser and re-encoded on the server (no metadata, longest side ≤ 2000 px); cut-out PNGs keep their transparency.
  - Mark each picture for New signing, Contract extension, Farewell and/or Tryout; optionally link a player and add a note. Change or delete later.
  - Filter by announcement kind, or show pictures not marked yet.
- Player announcement offers, for each kind, only the pictures marked for it; the chosen player's pictures come first. The tryout background lists the pictures marked for tryouts.
- The earlier matchday poster uploads are carried over: player photos for all four kinds, background photos for tryouts. New player and background uploads on the Matchday poster page are added to the library too.
- Migration 0097: table `media_items` (admins only by RLS, checks on path, kinds, note; audit trail) and the carry-over. DB test `F14_media_library.sql`.
- Server action uploads accept up to 4 MB per request.

## Unreleased – Contract extension poster, photo framing (branch phase2/announce-extension, release 0.106.0, no migration)

- Player announcement has a new kind, **Contract extension**, for players staying with the club, with its own design.
  - The photo fills the whole poster. A tilted green band reads "STAYING AT AFRO FOOT", with the name on a black band.
  - "CONTRACT UNTIL <year>" sits in a yellow tab at the top right (from the new "New contract until" field; "CONTRACT EXTENDED" without one).
  - Chips for shirt, position and "SINCE <first season>"; default message "{name} is an Afro Foot player for the next season!".
    `{name}` becomes the first name, in any poster message.
  - Sponsor spot: the logo on a white card, labelled "MAIN PARTNER <contract year>".
    - Automatic by default: the main sponsor of the contract year (Admin → Website → Sponsors), else the latest earlier main sponsor.
    - The admin can pick another sponsor or none.
  - Publish starts from "<Name> stays at Afro Foot Club". The database stores it as a new-signing poster (no migration).
- Player photo framing on New signing, Contract extension and Farewell:
  - position: top (default), centre, bottom, left, right;
  - zoom: 100–200 %.
  - Done server-side with sharp, so photos no longer need cropping before upload. Photos with transparency stay PNG.

## Unreleased – Merging closes a duplicate contract (branch phase2/merge-contracts, release 0.105.0, migration 0096)

- Merge accounts no longer stops with "Both accounts have a live contract for the same dates. Cancel one of them first".
  - The contract furthest along stays: active first, then signed by the player, then sent; on a tie, the kept account's.
  - The other contract is closed:
    - sent or signed by the player: cancelled;
    - active: ended on the merge day, with the reason written down.
  - Texts and signatures are not changed. Contracts for other dates simply move.
- The merge page explains this before merging and says afterwards how many contracts were cancelled.
- Migration 0096: new `app.settle_contract_overlaps`, called by `merge_accounts` (re-declared from 0095). Tests: `F13_merge_contracts.sql`.

## Unreleased – Merged accounts keep both ways to sign in (branch phase2/merge-logins, release 0.104.0, migration 0095)

- Admin → People → Merge accounts: the account kept now takes over the other account's ways to sign in.
  - Email address, with its password.
  - Phone number (code by text message).
  - Google or Facebook link.
  - A player who signed up twice (once with an email, once with a phone) signs in either way after the merge. Before, the other login was deleted.
- An email or phone number the kept account already has stays. If the other account had a different one, it cannot be added (a login has one of each), and the page says so after merging.
- After merging, the page shows how the person can now sign in.
- Accounts with different names and no shared email or phone (a nickname, a second first name) can now be merged once the admin confirms it is the same person. A red warning is shown, and the merge log records "confirmed: …".
- Migration 0095:
  - new `app.carry_logins`, used only by `merge_accounts`;
  - `merge_accounts` re-declared from 0078 with these changes;
  - `app.guard_profiles` allows the profile email to change during a merge only.
  - Tests: `F12_merge_logins.sql`. `E3_merge_by_name.sql` is updated for the new rule. The test stub of Supabase Auth now has its login columns.
- Checked against a real local Supabase Auth server in both directions (email account kept, phone account kept): email + password and phone + code both sign in to the kept account.

## Unreleased – Pitch watch (branch phase2/pitch-watch, release 0.103.0, migration 0094)

- New page Admin → Teams & events → Pitch watch ("Kenttävahti"), built from the Kenttävahti script.
  - Every 30 minutes (about 06–23 Helsinki time) the app checks the City of Helsinki football calendar (liikuntakauppa.hel.fi) for the watched pitches.
  - It lists the free times within the chosen days and hours, plus the club quota times marked "jaetaan myöhemmin", each with a link to the city's calendar.
  - Admins add pitches from the city's own list, pause or remove them, set one time window per weekday, the shortest free time and the weeks ahead, and press Check now.
- Alerts: one email per check that finds new times, to the admins ticked under "Who is told" (new email kind `pitch_alert`, en/fi/fr/ar). No alert on a pitch's first check.
  - SMS is built in (GatewayAPI) but stays off until `GATEWAYAPI_TOKEN` is set in Vercel.
- Fix compared with the original script: the city fills empty calendar hours with invisible "Fake Event" entries (type 9999999). The script counted them as busy, so it never found a free time. They now count as free; checked against the city's public calendar.
- Migration 0094: `pitch_watch_settings`, `pitch_watches` (Myllypuro Pallomylly whole / a / b and tekonurmikenttä 4 as defaults), `pitch_slots`, `pitch_alert_recipients`.
  - Admins only (RLS), audited, with checks on the time windows.
  - `record_pitch_scan` and `record_pitch_scan_failure` are callable by the server (service role) only. A pitch the city did not answer for keeps its times, so a hiccup sends no false alerts.
  - Tests: `supabase/tests/F11_pitch_watch.sql`.
- New route `/api/pitches/scan` (Bearer `CRON_SECRET`) and workflow `.github/workflows/pitch-watch.yml`, which needs the repository secret `CRON_SECRET` (same value as in Vercel). Without it the run is skipped.

## Unreleased – Database updates applied automatically on merge (branch phase2/db-autodeploy, no app release, no migration)

- New GitHub workflow `.github/workflows/database.yml`. On every pull request that touches `supabase/`, it runs the full database test suite on a fresh Postgres 16.
- On a merge to `main`, it runs the tests again, then `supabase/deploy.sh` applies the migrations production does not have yet.
  - Updates run in order, each in one transaction together with its bookkeeping row (`supabase_migrations.schema_migrations`).
  - The API schema cache is reloaded at the end.
  - A failed update stops the run and leaves nothing half-applied.
- It needs the GitHub secret `SUPABASE_DB_URL` (the Session pooler connection string). Without it, the deploy step is skipped and pasting by hand still works.
- A guard refuses to run on a database that has the club's tables but no record of applied updates. In that case, run the one-time catch-up SQL in docs/02-database.md (Deploying).
## Unreleased – MobilePay and finding an invoice by its number (branch phase2/mobilepay, release 0.102.0, migration 0093)

- **Payment page (`/pay`, no sign-in needed):** a new **Find your invoice** box finds one invoice by its invoice number (2026-00012) or reference number, spaces ignored. It shows the amount still owed, the reference, the due date and the bank barcode, each with a copy button, but never a name. It also says when an invoice is already paid or not found. Players whose sign-in is blocked for overdue fees can use it too.
- **Pay with MobilePay** (Vipps MobilePay ePayment API, web redirect, EUR): a button on the found invoice and on each open invoice in **My membership**. MobilePay asks for what is still owed. When the player comes back, the app reads the payment from MobilePay, captures it, and records it on the invoice like an admin's "payment received" (note `MobilePay <reference>`), so the invoice is **marked paid automatically**. A cancelled or expired payment changes nothing and offers **Try again**.
- **Webhook** `/api/pay/mobilepay`: MobilePay reports changes, also when the player closes the browser before coming back. The body is only a hint: the state is always read back from MobilePay before anything is recorded. With `MOBILEPAY_WEBHOOK_SECRET` set, the HMAC signature must also match. Each event is logged once (`payment_events`).
- If an invoice was paid meanwhile (for example by bank transfer), the MobilePay payment is flagged **Refund needed** and is not counted twice.
- **Admin → Invoices → MobilePay:** test or live mode, which settings this deployment sees (names only), **Register the webhook** (its secret is shown once), and the latest MobilePay payments with their state.
- Settings (Vercel, app project): `MOBILEPAY_CLIENT_ID`, `MOBILEPAY_CLIENT_SECRET`, `MOBILEPAY_SUBSCRIPTION_KEY`, `MOBILEPAY_MSN`, `MOBILEPAY_ENV` (`test` or `production`), optional `MOBILEPAY_WEBHOOK_SECRET`. Without them, the MobilePay buttons stay hidden.
- Migration 0093: `online_payments` (written only by the server; admins can read it), `lookup_invoice` (public), `begin_online_payment`, `mark_online_payment` and `settle_online_payment` (server only). Database tests F10.

## Unreleased – Receipts for expenses (branch phase2/receipts, release 0.101.0, migration 0092)

- **Admin → Finance → Expenses → Add from a receipt:** upload a receipt or invoice (PDF, JPG, PNG or WebP, up to 10 MB; on a phone, a photo). The app reads the date, who was paid, the total, the VAT, a short English description and a suggested category (Claude, needs `ANTHROPIC_API_KEY`, the same key as the content assistant). The admin checks and corrects the fields, then saves; **Discard** deletes the upload. Without the key, the fields are filled in by hand and the receipt is still kept.
- The expense is booked in the season its date falls in and counts in the **Finance overview** (actual costs per category) like any expense.
- Receipts are stored in the private, admins-only bucket `private-docs` (`receipts/<uuid>.pdf|jpg`); photos are turned upright, resized and kept as JPEG. The file type is checked from its content. Each expense with a receipt shows a **Receipt** button that opens it (admins only); deleting the expense deletes its receipt. The same receipt cannot be booked twice.
- Expenses get **Paid to** (vendor) and **VAT included**. New cost category **Administration** (registry and bank fees, accounting, software, postage), also in the season budget.
- Migration 0092; database tests F9.

## Unreleased – Player announcement: colour boost (branch phase2/announce-vivid, release 0.100.1, no migration)

- **Admin → Website → Player announcement (New signing, Thank you):** a new **Colour boost** slider (0–100, default 50) makes the player photo more saturated and contrasty on the dark poster, so it no longer looks pale. The photo is processed on the server before it goes into the poster; 0 keeps it as uploaded. The farewell poster no longer turns the photo partly grey. Applies to the preview, the download and Publish.

## Unreleased – Who's coming; Events as agenda cards (branch phase2/events-agenda, release 0.100.0, migration 0091)

- **Players, calendar:** a "Who's coming" box under each upcoming training and game: the teammates who are in (initials), and on tap every name by answer (coming, maybe, can't come) plus how many have not replied yet. Names and answers only: notes stay with the coaches. Only the team's current players see it (function `event_teammates`, migration 0091); without the migration the reply counts show as before.
- **Admin and coach, Events:** the list is now agenda cards grouped by day: a coloured stripe (training green, game yellow, other events black), the time in large type, the place and team, a replies bar ("10 in · 2 out · 6 no reply · 18 invited") and the buttons Replies, Open and Remind. The ⋯ menu keeps Open on the map and Cancel / Restore. On a phone "Add an event" is a floating button.
- **Replies sheet:** a bottom sheet on a phone (side panel on a computer) with filter chips (All / In / Out / No reply), a player search and one-tap In / Out per player, saved in place without reloading (tap again to clear). Notes show here for staff. Add an attendee as before.
- **Remind:** emails the team's players who have not replied (new email type `reminder_now` in en/fi/fr/ar, with a link to the event). At most once per player per event, so pressing it again sends nothing twice; never to players who turned reminders off or are blocked by fees. Admins and the team's coaches only (function `remind_no_replies`).
- Database tests: F8 (who sees what, no notes, other teams and anon get nothing, reminders restricted and not duplicated).

## Unreleased – Main menu with icons (branch phase2/menu-icons, release 0.99.0, no migration)

- **Website, main menu (computer and phone):** every link has an icon in a green chip (it fills green on hover) above its short description, and each menu ends with a green call to action: Teams → "Apply for a tryout", Matches → "Join the club", Club → "Become a partner", Join us → "Become a member". Same look in the drop-downs and in the phone's full-screen menu; keyboard (arrow keys, Home/End, Esc) and Arabic right-to-left work as before. Icons are decorative (hidden from screen readers).

## Unreleased – Team page: top three of the season; icons on the team pills, standings and results (branch phase2/season-top3, release 0.98.3, no migration)

- **Website, Team page:** a new "Top scorers · season {year}" card with the club's top three of the current season (or of the last one between seasons), league and cup goals and games, above the all-time top scorers. Players level on goals share the rank and the medal. Uses the view of migration 0090; without it, the current squad's league goals.
- **Website, Team page:** the Men / Women / Juniors pills have an icon in a round chip: a player kicking a ball, the same player with a ponytail, and a smaller player with a bigger ball (green chip on the selected team).
- **Website, home page and Team page:** the same round icon chips on the card headings (Standings: podium, Latest results: scoreboard, Top scorers of the season: football, All-time top scorers: trophy) and in the corner of the key numbers (Position, Points, Form, Top scorer, Honours).

## Unreleased – Database view guard (branch phase2/view-guard, release 0.98.2, no migration)

- **Database tests:** new `F7_view_guard.sql`. It fails when a view that reads tables with its owner's rights (Supabase advisor: "Security Definer View") is added or opened to the API outside the approved list, when a view visitors can read gains a private column (birth date, e-mail, phone, guardian, notes, ids of accounts…), or when visitors can read the private tables directly. Also the first test of `public_team_records` (league games of public team seasons only).
- **Docs:** `docs/02-database.md` explains why the advisor's "Security Definer View" warnings are intended and must not be "fixed" with `security_invoker`.
- No change to the website, the app or the database.

## Unreleased – Top scorer of the season (branch phase2/season-scorer, release 0.98.1, migration 0090)

- **Website, home page and Team page:** the "Top scorer" key number now shows the top scorer of the current season (or of the last season between seasons), league and cup goals together, with the season: "Aleksi Virta · season 2026". Players level on goals are shown together. The all-time top three stay on the Team page.
- **Database (0090):** view `public_season_top_scorers` (the club's top three of the latest season with a public league or cup goal; hidden players and players who removed themselves never listed). Tests `F6_season_top_scorer.sql`. Without the migration the website uses the current squad's league goals.

## Unreleased – Home page layout: news, "Get involved", standings (branch phase2/home-layout, release 0.98.0, no migration)

- **Website, home page, news ("magazine"):** the newest story is large (poster or photo, "Latest" badge, bigger title and text); the next two sit beside it as smaller horizontal cards with a "Read more" link. On a phone they stack.
- **Website, home page, "Get involved":** Training schedule, Membership and Become a partner are now bold panels (black, club green, gold) with their own button: "See times", "Become a member", "Partner with us". The training panel still shows only when the member app address is set.
- **Website, home page, standings ("club snapshot"):** four key numbers first (position, points with the win/draw/loss record, form of the last 5 games, all-time top scorer); then a short league table (the leader and the rows around Afro Foot Club, "Show all teams" opens the rest) beside the latest results; "Full table and stats" links to the Team page. The full top-three scorers list stays on the Team page.
- Arrows on "All news" and "Full table and stats" point the right way in Arabic. New texts in en / fi / fr / ar.

## Unreleased – Lion background (branch phase2/lion-background, release 0.97.0, no migration)

- **Website and app:** the background now shows the lion from the club crest, very faint in club green and half off the edge of the screen (the right edge; the left in Arabic), fixed while scrolling. It replaces the website's grass stripes (the soft green light stays) and the app's faint pitch lines. Decorative only: no clicks, hidden from screen readers, left out in high-contrast mode and when printing. The sign-in screens keep their own dark background.

## Unreleased – One "database update needed" message (branch phase2/sponsors-banner, release 0.96.1, no migration)

- **App, Admin → Website → Sponsors, Awards and Staff page:** when the database update is missing, the page showed the same message twice (after a failed save and on the page itself). It now shows it once.

## Unreleased – Sponsors from the app, main sponsor beside the next match (branch phase2/main-sponsor, release 0.96.0, migration 0089)

- **App, Admin → Website → Sponsors:** add, edit, show/hide and delete sponsors: logo (PNG, transparency kept, trimmed, max 800 × 400 px), name, level (main / official / partner), main partner year, website (https only), description (+ Finnish), order.
- **Website, home page:** the next-match card keeps the match (or "Fixtures coming soon") on the left and shows this year's main partner on the right: "Main partner {year}" badge, logo linked to their website, "Visit website" link. The partner strip reads the sponsors from the app (plus Palloliitto).
- **Website, Sponsors page:** reads the sponsors from the app; the main partner gets a large card with logo, description and a "Visit website" button. The sample note and the sample partners (Musine, Dosmar) are gone.
- **Database (0089):** `sponsors.main_year`, one active main sponsor per year, checks on name, description, logo path, order and year. Tests `F5_sponsors_admin.sql`.

## Unreleased – Team page redesign (branch phase2/team-redesign, release 0.95.0, no migration)

- **Website, Team page:** new "season dashboard" layout. Black header with Men / Women · soon / Juniors · soon, the men's league and season; four key numbers (position, form of the last 5 games, all-time top scorer, number of awards, the last on a gold card linking to the awards); then one board with the standings on white beside the latest results and the top scorers; a compact squad grid; and the awards as a photo gallery on white (the featured award as a large tile, the others in a grid, year on a gold badge, one photo credit line). Cards hide when there is no data.
- Standings split into reusable cards (`TableCard`, `ResultsCard`, `OutcomeBadge`); the home page looks the same.

## White top scorers card (release 0.94.1, included in 0.95.0)

- **Website, Team page:** the "All-time top scorers" card now has a white background (border, logo band on top, heading in club green); medals gold, light grey and black.

## Unreleased – Awards on the Team page (branch phase2/awards, release 0.94.0, migration 0088)

- **Website, Team page:** new Awards section (`/team#awards`), a dark "trophy cabinet" band between the results and the squad. The newest featured award is shown large (photo, gold year badge, name, who awarded it, photo credit); the others are grouped by year, newest first, as photo cards. Hidden when there are no awards. All four languages; Finnish names and descriptions when given.
- **App, Admin → Website → Awards:** add, edit, show/hide and delete awards: name (+ Finnish), type (club / player / team), year, winner, awarded by, description (+ Finnish), photo credit, order, featured. Photos keep their whole shape (no crop), are shrunk in the browser and re-encoded on the server (max 1600 px, no metadata).
- **Database (0088):** table `club_awards` (admins only, checks mirrored in zod, audit trail) and view `public_awards` for the website. Tests `F4_club_awards.sql`.

## Unreleased – Staff page (branch phase2/staff-page, release 0.93.0, migration 0087)

- **Website → Club → Staff** (`/staff`, in the menu and sitemap): board, coaches and team staff as big portraits (four across on a computer, two on a phone) with name and title below. Each person opens their own page (`/staff/<id>`) with a large photo, title, full description and email/phone buttons (only when filled in), with its own page title and structured data. Titles and descriptions in English with optional Finnish; English text reads correctly on the Arabic page.
- **Admin → Website → Staff page**: add people, set role, order and visibility, link an account, upload a photo (shrunk in the browser, stored as an 800 px JPEG without metadata), show/hide, archive/restore.
- **Coach → My staff profile**: a staff member with a linked account updates their own title, description, photo and public contact details; name, role, order and visibility stay with admins.
- Migration 0087: `staff_members.public_email`, `public_phone` with checks (country code, email format, title length, photo path); guard so staff change only their own texts, photo and contacts; `public_staff` adds the public contacts; storage rule for the staff member's own photo folder. Tests F3.

## Unreleased – Invoice language for every invoice (branch phase2/invoice-language, release 0.92.1, migration 0086)

- **Player invoices** can now be printed in Finnish as well as English: the PDF opens in the viewer's language (Finnish for Finnish users, otherwise English), and "EN · FI" links next to each PDF (Admin → Invoices, My membership) download either language.
- **Other invoices**: the invoice language is chosen on the new-invoice form (it follows the customer's language until changed), can be switched later with the EN/FI toggle in the list, and any PDF can be downloaded in either language.
- PDF fix: the totals block is measured, so a long label such as "Maksettava yhteensä" never runs into its amount.
- Migration 0086: an other invoice's language can be changed (nothing else); `create_other_invoice` takes `p_language`. Tests F2. The app also works before 0086 (the contact's language is used).

## Unreleased – Other invoices: contacts and invoice models (branch phase2/other-invoices, release 0.92.0, migration 0085)

- **Admin → Finance → Other invoices**, for sponsors, partners and other customers (player fees stay under Invoices). Three tabs:
  - **Invoices**: totals (unpaid, overdue, paid this year); new invoice from a contact and an optional model (fills the first line, price, VAT and due date from the payment terms), up to 5 lines, live total; an invoice already sent outside the app can be recorded with its own number and reference; PDF; mark paid (with date), unpaid, or cancel.
  - **Contacts**: businesses, associations and individuals with address, Business ID, VAT ID, email, phone (+country code) and invoice language (English or Finnish); edit, archive, restore; "Invoice" starts a new invoice for that contact.
  - **Models**: saved invoice models (line text, note, unit price, VAT %, days to pay); edit, archive, restore.
- PDF in the layout of the sponsorship invoice (logo with the club name, BILL TO, bank transfer form and barcode when unpaid, PAID/CANCELLED stamp), English or Finnish.
- Migration 0085: `billing_contacts`, `invoice_models`, `other_invoices`, `other_invoice_lines`; RLS admin only; invoices are immutable except the status; numbering `YYYYMM-n` with Finnish reference; audit trail. Tests F1.
- Texts in en/fi/fr/ar.

## Unreleased – Google Search Console verification (branch `phase2/google-verify`, release 0.91.3, no database change)
- `apps/web/public/google046237173f44938a.html`: Google's verification file for the URL-prefix property https://www.afrofoot.club/ (HTML file method). Keep it: Google checks it again from time to time.

## Unreleased – Facebook app id on the website (branch `phase2/fb-app-id`, release 0.91.2, no database change)
- Every page has `<meta property="fb:app_id">` with the club's Facebook app (public id 1167800902567286, or `NEXT_PUBLIC_FB_APP_ID`), which Facebook's sharing debugger asks for.

## Unreleased – website speed and SEO (branch `phase2/seo-speed`, release 0.91.1, no database change)
- **Faster News on phones:** news covers and published posters from Supabase Storage now go through Next's image optimiser (resized for the screen, AVIF/WebP; e.g. a 190 KB poster becomes about 15 KB), the blurred backdrop is a tiny copy, and the first card loads at once. Lighthouse on a phone (local build): News 78 → 95, largest content 5.8 s → 2.9 s. Article pages use the optimiser too.
- **No layout shift on the home page:** the club fonts no longer swap in late (display "optional" with metric-matched fallbacks), so the hero buttons stay put (layout shift 0.129 → 0).
- **Social media profiles:** links in the footer and `sameAs` in the club's structured data, so search engines connect the site with the club's profiles. Facebook now; more without a code change in `NEXT_PUBLIC_SOCIAL_LINKS` (comma-separated https links, website project on Vercel).

## Unreleased – player records; leave players out of a group invoice (branch `phase2/player-records`, release 0.91.0, migration 0084)
- **Invoice a group:** every player in the preview has a tick box; untick one (e.g. a test player) to leave them out. The heading, total and button follow the ticks; the server invoices only the ticked players and still refuses if the list changed since the preview.
- **Admin → People → Player records:** every player record, with or without an app account, with views Active, Possible duplicates (the same name twice), No app account and Archived, and a search.
  - **Archive:** the record leaves every current team list and becomes inactive; its history (games, invoices, contracts) stays. Archived players get no group invoices, reminders or line-ups. **Restore** makes it active again.
  - **Delete:** only for a record without an app account and without history (its team-list rows and private details go too). Records with an account: Merge accounts (offered when both same-name records have an account) or Delete account.

## Unreleased – invoice emails and reminders (branch `phase2/invoice-emails`, release 0.90.0, migration 0083)
- **New invoice email:** when an invoice is created (by hand, automatic invoicing, a balance invoice or Invoice a group), the player gets an email in their language with the title, amount, due date and invoice number, and a "Pay in the app" button.
- **Reminders while unpaid** (the amount still owed): 3 days before the due date, on the due day ("from tomorrow sign-in is paused"), and the day after (with the link to pay on the website's Membership page, where paying stays possible). Queued by a daily job at 08:15 Helsinki time; each email at most once per invoice.
- Only to approved accounts with an email address, never to players exempt from fees; sent whatever the reply-reminder setting. Needs the club's email sending (0048) and the Resend key.

## Unreleased – invoice a group (branch `phase2/group-invoice`, release 0.89.0, no database change)
- **Admin → Invoices → Invoice a group:** the same invoice (text, amount, due date) for every player on a current team list whose app account is approved, e.g. "Membership fee – December 2026", €20, due 10 December. Defaults to next month's fee due on the 10th.
- **Preview first:** who gets an invoice (with the total) and who is skipped and why: no app account, account not approved, exempt from fees on the due date, or already invoiced for that month. A skipped player with the same name as one on the list is flagged as a possible duplicate (link to Merge accounts).
- **Then create**, after ticking that the list was checked: each player gets their own invoice (number, reference, PDF) through the existing balance invoices (0055). If the list changed since the preview, nothing is created and the new list is shown; running it again never invoices anyone twice for the same month.

## Unreleased – reply to try-out applicants; tryouts only for players living in Finland (branch `phase2/applicant-messages`, release 0.88.0, migration 0082)
- **Admin → Requests → Tryouts → Reply:** email an applicant from the app with a ready text in their language (Invitation with date, time and place; Waiting list; Not this time; Welcome with the sign-up link; or your own), edited before sending. It goes out from the club's address through the email outbox (0048, Resend). **Open WhatsApp** opens a chat with the applicant's number and the same message.
- **History** on each applicant: every email (with its sending status) and WhatsApp chat started from the app, with the time and the admin. Writing to a new applicant sets it to "In review".
- **Website try-out form:** a yellow note that tryouts are only for players who already live in Finland and that the club cannot help with visas, and a required "I live in Finland" box (checked by the website and the database). Admins see the answer, and a warning when the phone number is not Finnish.

## Unreleased – Publish follows the chosen player or game (branch `phase2/publish-sample`, release 0.87.2, no database change)
- **Fix:** on Player announcement (and Matchday poster), Publish kept saying "Choose a real player or game" after a real player was chosen, because the preview changes without a page load and Publish only knew the choice the page was opened with. Publish now updates after every change in the poster form: the publish form appears for a real player or game, with the suggested title and text for that player or game (and the note comes back for the sample).

## Unreleased – Instagram found more reliably (branch `phase2/instagram-check`, release 0.87.1, no database change)
- **Fix:** Instagram showed "No Instagram professional account is linked" although it was linked to the Page. The app now reads both ways Meta reports the account (as the Page's business account, or as connected in the Page settings), retries with the Page's own token (Meta hides the account from a token without instagram_basic), and uses `META_IG_USER_ID` when it is set on Vercel, showing Meta's reason if that account cannot be reached.
- The "not linked" message now says how to check it in Graph API Explorer.

## Unreleased – post to TikTok by hand (branch `phase2/tiktok-helper`, release 0.87.0, migration 0081)
- **Admin → Website → Social media:** each waiting TikTok post shows a helper: the tall picture (1080 × 1920) to download, the caption to copy, a link to TikTok, and "Mark as posted" with the link to the TikTok post. Automatic TikTok posting follows once TikTok approves the club's developer app.
- The database lets only admins mark a post as posted by hand (`mark_social_posted`, https links only); the app's own lock on sent posts stays.
- The tall branded picture uses a larger headline.

## Unreleased – junior pages, preview for admins (branch `phase2/juniors-preview`, release 0.86.0, migration 0080)
- **Website → Juniors (preview only):** the new junior section from the Myllypuro project plan: girls and boys aged 6–9 from April 2027, the group at a glance (ages, place, times, planned fees, languages), why Afro Foot Club, girls and boys together, child safety, how it starts (registration, free trials in March, training from April), helping as a coach or parent, three partner packages, and parents' questions. In en/fi/fr/ar. The plan's internal parts (budget, paid roles, risks, targets, board decisions) are not on the website.
- **Not public:** visitors still see the current short juniors page. Admins open the new section from **Admin → Website → Preview pages** (a preview pass valid 8 hours, Next.js draft mode, a "Preview" banner with Leave preview, never indexed).

## Unreleased – shirt numbers after the paperwork (branch `phase2/shirt-paperwork`, release 0.85.0, migration 0079)
- **My profile → Shirt number:** a player asks for a number only after signing their contract (signed by them and not ended) and agreeing to the current code of conduct. Until then the card lists what is missing, with links to the contract and the code of conduct, instead of the number form.
- The database checks it too (`request_shirt_number`), so a request sent any other way is refused. A new code of conduct version asks again. Coaches and admins can still give a number directly.

## Unreleased – merge accounts setup script (branch `phase2/merge-setup`, release 0.84.1, no new migration)
- **Fix:** Merge accounts said "needs migration 0078" when 0078 was installed but the earlier merge updates (0065, 0067) were not. It now says which part is missing.
- **`supabase/paste/merge-0065-0067-0078.sql`:** one script that installs 0065, 0067 and 0078 together on a database that has none of them (safe to run more than once).

## Unreleased – merge accounts with the same name; contract warnings (branch `phase2/merge-by-name`, release 0.84.0, migration 0078)
- **Admin → People → Merge accounts:** two accounts of one person that share no email or phone but have the same name (spaces and letter case ignored) can now be merged, after confirming with the person that both are theirs. Such pairs are listed under "Possible duplicates" as "Same name". The database re-checks the names; the merge log records "name: …".
- **Contracts move with a merge**, also sent and signed ones (before, a sent contract stopped the merge). Their text, dates and signatures stay as they were; the contract lock is lifted only inside the merge, for admins.
- **Admin → Contracts:** drafts and sent contracts whose player has never signed in with that account are marked "Never signed in" (the player cannot see the contract), and a "Same name: merge" link opens the comparison with the other account. The contract page says the same with a link.
- The merge page keeps by default the account that has been signed in to.

## Unreleased – players can sign their contract on a database without the under-18 update (branch `phase2/sign-fallback`, release 0.83.3, no database change)
- **Fix:** players with a saved birth date were stopped with "Tell us whether you are under 18" when signing, because the live database does not have the under-18 contracts update (migration 0068) and the signing step asked it for the player's age. The app now works the age out from the saved birth date: adults sign as before.
- **Under 18 on such a database:** instead of a form that cannot be saved, the contract page says the club must finish a setup step first (a parent or guardian signature needs migration 0068). Their contract waits.

## Unreleased – squad planner: full pitch, own half, player card (branch `phase2/squad-pitch`, release 0.83.2, no database change)
- **Full pitch** in real proportions (68 × 105 m): touch and goal lines, halfway line, centre circle and spot, penalty and goal areas, goals, penalty spots and arcs, corner arcs.
- **The team in its own half:** every formation is drawn in the bottom half, evenly spaced from the halfway line to the goalkeeper; the top half is marked "Opponent's half". Back-ups sit side by side (+ B1 / + B2) under the starter.
- **Position menu** stays inside its box (long names shortened) and opens into the empty half.
- **Player card:** click a name on the pitch, the ⓘ in the list or a name under "On the pitch": positions, age, applicant and previous club, outlook (changeable; contract shown), training attendance and Palloliitto numbers, fit for the position with the reasons, where they stand with buttons to move them or take them off, and a note for the plan (saved with it). Only admins and the team's coaches see it.

## Unreleased – two-step sign-in page fits small phones (branch `phase2/mfa-layout`, release 0.83.1, no database change)
- **Fix:** on small phones the code box was wider than the screen and pushed the text and the Confirm button past the card. The card now always fits the screen and the code box shrinks with it (the same for the other signed-out pages' card).
- **Layout:** centred heading with the email, numbered steps (1–3) with the QR code in step 2, a larger centred code box, a full-width Confirm button, and the explanation and Sign out under a divider.

## Unreleased – sign players in and add attendees (branch `phase2/event-attendees`, release 0.83.0, migration 0077)
- **Admin and Coach → Events:** the reply list of a training or game has **In / Out** for every player, so staff answer for players who cannot use the app (also after the start; players still cannot change their reply once it starts).
- **Add an attendee:** a try-out or join applicant or a walk-in by name (a guest of that event, signed in, shown under "Signed in" and counted as "+n guests"), or a club player who was not invited (an ordinary reply, signed in). × takes a guest off.
- Admins for every team, coaches for their own teams; players never see guests; guests are audited without their names.
- **Migration 0077 (run it once in the SQL Editor):** `event_guests` with RLS for admins and the team's coaches, `app.guest_team`, audit. 18 new database tests. Answering for players needed no change (0029 already lets staff correct replies).

## Unreleased – squad planner: place menus, role colours (branch `phase2/squad-menus`, release 0.82.1, no database change)
- **Menu on each place:** tap a position marker to choose the Starter, Back-up 1 and Back-up 2 from lists (players who fit the place first, ranked; then other players; "Nobody" empties it). Escape or × closes it. Dragging and tap-to-place still work.
- **One place per player:** a placed player leaves the player list, the menus and the suggestions; placing them elsewhere moves them; emptying a spot brings them back. Their outlook stays editable under "On the pitch".
- **Colours by role:** starter black, back-up 1 yellow, back-up 2 white; the outlook is the dot before the name. Legend under the pitch.
- **Analysis** moved to the bottom of the page, full width, with its points in two columns.

## Unreleased – squad planner (branch `phase2/squad-planner`, release 0.82.0, migration 0076)
- **Admin and Coach → Teams & events → Squad planner:** choose the team, the season (next season by default) and a formation (11 v 11 to 5 v 5). Every place gets a starter and two back-ups (drag, or tap a player and then a place); a player starts in one place only.
- **Outlook per player** for the season: confirmed, likely, unsure, leaving; a signed contract covering the season counts as confirmed by itself. Try-out and join applicants are targets.
- **What we need** per line (confirmed against starters and a back-up each, two keepers), **warnings** (keepers, empty places, no back-up, unsure starters, contracts ending, age, players without an outlook, players leaving) and **the best candidates** for the chosen place with the reasons (position, outlook, training attendance, Palloliitto games and goals, age).
- **Analyse the squad:** the AI assistant (same key as the content assistant) writes strengths, gaps, what to do and risks; it gets player codes and numbers only, no names or contact details.
- Admins plan every team, coaches the teams they coach; players never see plans. Saved in one step; changes in the audit trail.
- **Migration 0076 (run it once in the SQL Editor):** `squad_plans`, `squad_plan_slots`, `squad_plan_players`, `app.plans_team`, `public.can_plan_team`, `public.save_squad_plan`. 19 new database tests.

## Unreleased – two-step sign-in for admins (branch `phase2/admin-mfa`, release 0.81.0, migration 0075)
- **Admins** (club admins and super admins) confirm every sign-in with a 6-digit code from an authenticator app (Supabase Auth TOTP). The first time, the two-step screen shows a QR code (or a key to type) and asks for a first code; after that only the code.
- **Enforced:** admin pages send to the two-step screen until the code is given; admin-only actions and picture routes check it (`isVerifiedAdmin`); and the database counts admin rights only on a confirmed session (migration 0075).
- **Lost phone:** a super admin resets an admin's two-step sign-in in Admin → Members → ⋯ (kept in the audit trail); they set it up again at the next sign-in.
- Players and coaches sign in as before.
- **Migration 0075 (run it in the SQL Editor after the deploy):** `app.mfa_ok()`; `app.is_admin()` and `app.is_super()` require the token's `aal2` when token claims are present (service role, migrations and tests unchanged). 11 new database tests.

## Unreleased – visitor statistics, speed and social media tracking (branch `phase2/analytics`, release 0.80.0, no database change)
- **Statistics:** Vercel Web Analytics on the app too (the website already had it): page views, visitors, top pages, where visitors come from, countries, devices. No cookies, no personal data; ids in addresses (a contract, a player, a game) are counted as ":id" and only campaign tags are kept from a link's query.
- **Speed:** Vercel Speed Insights on the website and the app: real loading speed from visitors' own devices (Core Web Vitals), page by page.
- **Social media impact:** links to the club's site in social posts get campaign tags when they are sent (utm_source = the platform, utm_medium = social, utm_campaign = the article), so the statistics show the visits each platform and each post brought.
- To switch on: Vercel → each project (website and app) → Analytics → Enable, and Speed Insights → Enable.

## Unreleased – publish posters to the website and social media (branch `phase2/publish-posters`, release 0.79.0, migration 0074)
- **Publish** under the poster preview on Admin → Website → Matchday poster and Player announcement (new signing, farewell, open tryout), for admins and communications people: the article's title and text (started from the poster's details), the platforms (Facebook, Instagram, LinkedIn, X; switched-on ones ticked), optional texts per platform, now or later.
- **Website:** a news article with the poster as its picture; the article shows the whole poster, the News list shows it uncropped.
- **Social media:** a post per chosen platform with the poster itself as the picture (not the headline card), sent now or at the chosen time by the 10-minute job; listed on Admin → Website → Social media. A story-size poster is published in the portrait size.
- **Open tryouts** also go on the public club calendar.
- If publishing fails, nothing is published and the form keeps its choices. The sample player or game cannot be published.
- **Migration 0074 (run it once in the SQL Editor):** `social_posts.image_path` (the published poster, cannot be changed by people), `public.publish_poster` (publishers only: article, posts and tryout event in one go). Needs 0071. 18 new database tests.

## Unreleased – open tryout poster (branch `phase2/tryout-poster`, release 0.78.0, no database change)
- **Admin → Website → Player announcement → Tryout:** a poster for open tryouts. The admin types the date (calendar), start and end time, place and address, who it is for, what to bring, how to sign up and the message (empty lines use an example, "-" leaves one out). Portrait, story and square, live preview and download.
- **Design:** the title OPEN TRYOUTS in Nevera, a details bar with DATE · TIME · PLACE, FOR and BRING, the message and a sign-up button; the club band and crest as on the other posters.
- **Colours:** Yellow (default), Green, White or Night (the dark Matchday style), all in the club colours.
- **Background:** a floodlit pitch with a realistic 3D football, or the club's own photo, uploaded on the page (or on the Matchday poster page), in natural colours, club green or black and white, with the Matchday poster's effects (wave, ribbons, stripes, dots), strength and shade. The ball can be shown or hidden.

## Unreleased – birth date pop-up stays until saved; admin form removed (branch `phase2/birth-required`, release 0.77.1, no new database change)
- **Pop-up until saved:** the "When were you born?" pop-up has no Later any more, cannot be closed with Escape or a click outside, and comes back on every page until the birth date is saved (player area, and the coach area for player-coaches).
- **Honest message:** "already saved" only when the database says so. When the database cannot save it yet (migration 0073 not installed), the player reads "Saving birth dates is not switched on yet" and may close the pop-up for now, so nobody is locked out.
- **Admin → Members:** the birth date field is removed from the ⋯ menu; the No DOB and U18 tags and the No birth date filter stay. Player texts now say "contact the club" when a saved date is wrong (the database still lets an admin correct it with SQL).

## Unreleased – players enter their birth date; contract year from 1 December (branch `phase2/birth-self`, release 0.77.0, migration 0073)
- **Players set their own birth date, once:** a pop-up at sign-in ("When were you born?", Later until the next sign-in) for players and player-coaches without one, an entry field on the profile, and on the contract page before signing. It decides whether a parent or guardian signs the contract with them. After that only an admin corrects it (Admin → Members → ⋯ → Birth date).
- **The contract needs it:** the signing form appears once a birth date is saved; the "Are you under 18?" answer is gone.
- **Contract year:** new contracts (admin form and automatic ones) run one year from 1 December to 30 November by default; from January to September the default start is the 1 December that began the current contract year.
- **Migration 0073 (run it once in the SQL Editor):** players may set `date_of_birth` only while none is saved (1940 to 5 years ago), admins may correct it (audited), and a contract cannot be signed by the player without a saved birth date. Works on a database without contracts. 17 new database tests; the older contract tests now give their players a birth date.

## Unreleased – birth dates: correct them, see who is missing one (branch `phase2/contract-age`, release 0.76.0, no database change)
- **Why:** the contract asks for a parent or guardian when the saved birth date makes the player under 18 (migration 0068). An adult with a wrong birth date could not sign alone, and the app had no place to correct it.
- **Admin → Members:** a **"No DOB"** tag on players without a birth date (with a new **No birth date** filter), a yellow **"U18"** tag on players counted as under 18 (the saved date on hover), and **⋯ → Birth date** to correct it (calendar, 1940 to 5 years ago, checked on the server; old and new date kept in the audit trail).
- **Contract (under 18):** the player sees their saved birth date and is told to ask an admin if it is wrong.
- **Profile → Details:** the birth date is shown (read-only) with "Wrong? Ask an admin to correct it." Players still cannot change it themselves (database rule).

## Unreleased – Events page redesign (branch `phase2/events-modern`, release 0.75.0, no database change)
- **Admin and Coach → Events:** upcoming trainings, games and other events now come first, in one list by date (Today, Tomorrow, Next 7 days, Later), in the Members page's layout: tiles (next 7 days, trainings, games, other events) and filters (type, cancelled, team) on top, then a table with a date block, type, time, place (Google Maps), team and the players' replies (in / out / no reply; a click shows the names and notes).
- A **⋯ menu** on each row: open the training or game (coaches) or the team page (admins), open in Google Maps, cancel or restore an event.
- **+ Add an event** is a button at the top; the form sits under the list. Saved places are shown as small cards with a map button. On phones the tiles fit in one row.

## Unreleased – sign-in reminder for contracts and the Code of Conduct (branch `phase2/sign-reminder`, release 0.74.0, no database change)
- **Pop-up when a player signs in** with paperwork still to do: "Please sign as soon as possible", listing the player contract waiting for their signature (**Sign the contract**) and/or the Code of Conduct not yet agreed (**Read and agree**). **Remind me later** (or Escape) closes it until the next sign-in; it never shows on the contract or Code of Conduct page itself. The small banners on the player pages stay until it is done.
- **Player-coaches** get it in the coach area too (their player contract and the Code of Conduct); coaches who have not agreed to the Code of Conduct get the Code of Conduct item.
- **Fix:** a player's own contracts are read without the under-18 columns on a database without migration 0068, so the contract reminder (banner and pop-up) also works there.

## Unreleased – coaches sign in and out (branch `phase2/coach-replies`, release 0.73.0, migration 0072)
- **Coach home → "Will you be there?":** the next three weeks of trainings, games and team events of the teams the coach coaches, each with **I'm in / Maybe / Can't** (like the players' buttons), saved in place, and how many of the team's coaches are in.
- Answers close when the event starts or if it is cancelled; admins can still correct them. The team's other coaches and the admins see the answers; players and other teams' coaches do not.
- **Migration 0072 (run it once in the SQL Editor):** table `coach_replies` with rules (own answer only, own teams only, before the start), the answer time set by the database, and the audit trail. It uses only early database functions, so it installs even where later updates are missing; team events are answerable once club events (0034) are installed. 20 new database tests.

## Unreleased – Members: more room for names (branch `phase2/members-wider-names`, release 0.72.1, no database change)
- **Admin → Members:** the Role and Joined columns are gone on every screen size; the role and "joined 18 Nov" sit on a line under the email instead. Status, Paperwork and the actions column are a little narrower, so the member column is wider (about 360 px instead of 120–230 px) and names and emails are readable.

## Unreleased – Members page redesign (branch `phase2/members-redesign`, release 0.72.0, no database change)
- **Admin → Members**, a cleaner page that fits the screen without sideways scrolling:
  - **Four tiles** for the whole club: waiting for approval, active members, Code of Conduct missing, fees overdue (amount and players). Each one filters the list.
  - **One search box and quick filters:** All, Players, Coaches, Admins, Pending, Paperwork missing (players without an active contract, without the Code of Conduct, or with fees overdue), with counts. Older links (?role=, ?status=, ?conduct=missing) still work.
  - **Short tags** for the paperwork, with a key above the list and the full wording on hover: CTR ✓ 10/2028 · CTR: player · CTR: sign · CTR: draft · No CTR; CoC ✓ 21 Nov · No CoC; Paid · Unpaid €40 · Overdue €40 · No inv. (translated abbreviations in Finnish, French and Arabic).
  - **Rows:** initials, name and email (the role and join date move into that line until the screen is very wide), status, paperwork; **Approve** stays visible (for a player with a team choice in a small menu), the rest is in a **⋯** menu: suspend or reactivate, change role, sign-in help.
  - **On a phone** each member is a card.
  - The separate "waiting for approval" panel is gone: pending members are in the list with Approve, and the Pending tile and filter find them.

## Unreleased – Members: contract, Code of Conduct and fees at a glance (branch `phase2/members-paperwork`, release 0.71.0, no database change)
- **Admin → Members:** a **Paperwork** column for players, with three chips:
  - **Contract:** until (date) · countersign · waiting for the player · draft · expired · ended · no contract. Opens that contract, or Contracts for the player.
  - **Code of Conduct:** ✓ with the date agreed, or missing (opens the list of everyone missing).
  - **Fees:** paid · unpaid (open amount) · overdue (amount past due) · no invoices; partly paid invoices count only what is left. Opens the player's invoices.
- Replaces the separate "Invoices" link and the red "Code of Conduct not agreed" badge under the name. A part the database does not have yet (e.g. contracts before migration 0030) is left out.

## Unreleased – green top scorers and results, on the home page too (branch `phase2/team-green-cards`, release 0.70.1, no database change)
- **Website → Team and home page:** the All-time top scorers card and the Latest results header are club green instead of black, with black text (white text is not readable on the club green); the third-place medal is black so it shows on green. The league table keeps its black header.
- **Home page:** the All-time top scorers now also show there, above the latest results, as on the Team page (shared component `components/TopScorers.tsx`).

## Unreleased – standings on the Team page (branch `phase2/team-standings`, release 0.70.0, no database change)
- **Website → Team:** a Standings section after the three team cards, as on the home page: the latest results and the league table (Palloliitto's when synced: e.g. "Season 2026 · final table", the club's row highlighted).
- **All-time top scorers** now sit above the latest results in that section (before: in a corner of the squad). The squad uses the full width.
- The home page is unchanged; both pages share one standings component (`components/Standings.tsx`, data in `lib/league.ts`).

## Unreleased – farewell posters with Palloliitto numbers (branch `phase2/farewell-palloliitto`, release 0.69.0, no database change)
- **Admin → Website → Player announcement → Farewell:** when the player is linked to their Palloliitto entry (Admin → Palloliitto players), the seasons, games and goals come from Palloliitto: the official league and cup games the nightly sync stores (first to last season, total games, total goals). The poster then says "Official league and cup games · Palloliitto". Players who are not linked keep the app's own numbers (which also count friendlies).
- **Former players from Palloliitto only:** players who never had an app account but played official games for the club can be chosen too ("From Palloliitto only" in the list). Players hidden by the club are never listed or drawn.
- The page explains where the numbers come from.

## Unreleased – player names on posters follow the website's rule (branch `phase2/announce-players`, release 0.68.1, no database change)
- **Admin → Website → Player announcement:** the player list now follows the club website's rule: every player, current or former, except those who removed themselves from the website (My profile → On the club website; migration 0042). Before, it only listed players with the older "shown publicly" consent, which nothing in the app sets any more, so the list held only the sample player. A database without 0042 still uses the older consent.
- When there is no player to choose, the page says so and points to People.
- **Matchday poster:** player names follow the same rule. Before, only players with the older consent were named, so in production posters showed positions ("MIDFIELDER") instead of names. Players hidden from the website still show only their shirt number and position. The note under the preview says so.

## Unreleased – player announcement posters (branch `phase2/player-announcement`, release 0.68.0, no database change)
- **Admin → Website → Player announcement** (new): a poster to welcome a new player (**New signing**) or to thank one who leaves (**Farewell**), in the matchday poster's style (club tab, crest, title in Nevera, the rest in Figtree), in portrait, story and square.
  - Choose the player: only players who agreed to be shown publicly (the website's rule); a sample player to try the designs.
  - **New signing:** first name, surname, shirt number, position and nationality from the club's data; previous club and contract end typed by the admin (optional).
  - **Farewell:** seasons at the club, games (squads of played games), goals (not voided) and shirt number from the club's records.
  - **Editable message** on both; left empty it uses the default line ("Welcome to the club! We can’t wait to see you on the pitch." / "Thank you for the shared memories.").
  - The player photo comes from the photos uploaded on the Matchday poster page; a preview-only placeholder until one is chosen. Live preview and download.
- Admins only: coaches cannot open the page or make these posters.

## Unreleased – matchday poster: three new line-up styles and a new banner (branch `phase2/poster-list-styles`, release 0.67.0, no database change)
- **Admin → Website → Matchday poster:** six layouts to choose from (List, **Broadcast**, **Big numbers**, **Shirts**, Cards, Pitch):
  - **Broadcast** (TV graphics): a slanted number tab (gold for the goalkeeper), the name on a dark bar, the position (GK / DF / MF / FW), a gap between the lines.
  - **Big numbers:** large shirt numbers in their own column (gold for the goalkeeper), a thin bar, the name; small headings Goalkeeper / Defence / Midfield / Attack.
  - **Shirts:** a small football shirt with the number (green with a yellow collar; gold for the goalkeeper), the name; the same headings.
  - All three keep the captain's yellow "C" and work in portrait, story and square.
- **Featured player photo** beside List, Broadcast, Big numbers and Shirts. While none is chosen, the preview shows a "Player photo" placeholder; the downloaded poster leaves the space empty. Cards and Pitch have no room for one: the page now says so when they are chosen. With no photo uploaded yet, the page links to the upload form (coaches without the right are told an admin uploads them).
- **Uploads:** when Supabase Storage refuses an image, the page says so (instead of "Something went wrong").
- **New top banner on every layout:** a thin green-to-yellow line and a slanted tab with "AFRO FOOT CLUB" (no stars; replaces the full-width star band).
- **Title in Nevera** (STARTING XI / LINE UP / MATCHDAY); everything else stays in Figtree, so names with ä, ö or é show correctly.
- **Licence:** Nevera's free download is for personal use only. Buy the commercial licence (circlefont.com/product/nevera) before club posters made with it are published.

## Unreleased – posting to Facebook, Instagram, LinkedIn and X (branch `phase2/social-publish`, release 0.66.0, migration 0071)
Content assistant, step 2: the posts queued when an article is approved now go out by themselves.
- **Admin → Website → Social media:**
  - **Connections:** the Facebook Page, Instagram account, LinkedIn page and X account the server keys reach (or what is missing), **Post automatically** on / off per platform, and whether the 10-minute job is set up. A warning two weeks before the LinkedIn key expires (60 days). TikTok: coming later, its posts keep waiting.
  - **Posts:** every queued post with its state: waiting, posting, posted (with **View the post**), failed (with Meta's reason, **Retry** and **Post now**) or cancelled.
- Facebook gets a photo post with the caption; Instagram the picture and the caption; LinkedIn an image post on the club page; X the picture with a post of at most 280 characters (link included). The picture is the club's branded card (headline, and the score for a match report) as a 1080 × 1080 JPEG.
- Supabase calls the app every 10 minutes (pg_cron, Vault secret `cron_secret`); Vercel also runs the job once a day. Posts more than 3 days late are only sent with Post now.
- **Review page and News:** LinkedIn and X captions next to the others, drafted by Claude for new suggestions (older ones start from the Facebook text, and the headline with the link for X). The X caption is checked against 280 characters.
- **Safety:** each post is claimed in the database before it is sent, so it goes out once even when two runs overlap; a run that stops half-way marks the post failed instead of sending it again. Only the app marks a post sent. The keys are Vercel settings (`META_…`, `LINKEDIN_…`, `X_…`), never stored in the database or shown.
- **Migration 0071 (run it once in the SQL Editor):** posting states, LinkedIn and X, the claim functions, the 10-minute job and the on/off setting (`social_posting`, off by default). 37 new database tests. Setup steps: docs/RUNNING.md §3ab.

## Unreleased – saved places page, brought up to date (branch `phase2/saved-places-v2`, release 0.65.0, migration 0039)
Replaces pull request #54 (written for release 0.27.0), merged with today's code.
- **Places** for admins and coaches, under Teams & events (in "More" on a phone):
  - add a pitch, hall or gym once, then choose it in any training, game or event form
  - edit any saved place: name, type, address, postal code, city, Google Maps link, how to find it, public transport, parking, and notes for coaches
- Players see **How to get there** under the place in their calendar; coaches' notes stay hidden from them.
- **Admins** also hide or show a place, and delete one that nothing uses. The database refuses to delete a place in use.
- **Database (0039):**
  - coaches and player-coaches may edit every saved place; only admins hide or show one
  - who added a place can't be changed
  - length checks on the text fields
  - safe to run more than once, and works before the player-coach update (0045)
- The player home still opens on a database without these place details.

## Unreleased – contract list fixed and clearer (branch `phase2/contracts-list`, release 0.64.4, no database change)
- **Fixed:** on a database without the under-18 update (0068), the contract list, the contract pages (admin, coach, player) and the PDF came back empty, because they asked for the new columns. They now read contracts without those columns there (`readContracts`).
- **Admin → Contracts:**
  - clicking a box (to countersign, waiting for the player, active, drafts) jumps to the list filtered on it; the box stays highlighted, with the count and "Show all"
  - each contract is a row with the player, contract, term and what happened when (sent, signed by the player, signed by both)
  - each row has **Countersign** (for contracts the player signed) or **Open**, and **PDF** for every sent or signed contract

## Unreleased – coach permissions: everyone who coaches (branch `phase2/perm-player-coach`, release 0.64.3, no database change)
- The Coach permissions page now lists coaches and player-coaches whatever their status (waiting or suspended accounts show it). It reads them without naming the Player-coach role, so the list also appears on a database installed before 0045.
- **"Coaching, but with the role Player":** members on a team's staff this season whose role is still Player are listed with a **Make player-coach** button. They keep everything as players and get the coach pages, and their rights can then be ticked. A database without the Player-coach role (before 0045) says so.

## Unreleased – coach permissions: show the cause (branch `phase2/perm-diagnose`, release 0.64.2, no database change)
- When the coach permissions table can't be read, the notice now also shows the database's own error and which Supabase project the app uses (the first part of its public address), so a script run in another project, or a missing table, is spotted at once.

## Unreleased – coach permissions on older databases (branch `phase2/perm-older-db`, release 0.64.1, migration 0070 corrected)
- Migration 0070 failed on a database installed before 0045 (`function app.is_coach() does not exist`). `app.coach_may` now checks the role with `app.role()` (0007), and the opponents part is skipped where the opponents list (0061) isn't installed. Tested on a database built only up to migration 0044.
- The permission check on roles also works before 0045 (no 'player_coach' role value yet).
- Coach permissions page: when the database part isn't installed it says so (instead of "Try again"), and saving errors name the cause (not installed, not a coach, not allowed, database missing earlier updates).
- `supabase/paste/check-missing.sql`: lists the database updates a database is missing (read only).

## Unreleased – coach permissions (branch `phase2/coach-permissions`, release 0.64.0, migration 0070)
- **Admin → People → Coach permissions:** one row per coach and player-coach, with the teams they coach this season and a checkbox for each right. Save per coach. Each right reaches only the coach's own teams, and nothing is on until ticked.
  - **Contracts:** see their players' contracts and PDF (read only). Before, every coach saw them (0031); now only with this right.
  - **Fees:** see their players' invoices (paid, open, overdue, amount and next due date), read only.
  - **Opponents:** add, correct and hide names in the opponents list.
  - **Poster photos:** upload and remove photos and sponsor logos for the matchday poster.
- **Coaches:** granted rights add **Contracts** and **Fees** pages to their Teams & events menu, the add/rename form on Opponents, and the upload section on the Matchday poster.
- **Database (0070):**
  - the `coach_permissions` table: admins write it, the coach reads their own, coaches only, audited
  - `app.coach_may(right)`
  - new rules for contracts, payments, memberships, opponents and poster storage
  - parts for tables that aren't installed are skipped
- The poster upload now also keeps the chosen effect, strength and darkness.
- Tests: 16 database checks (`tests/D4_coach_permissions.sql`). The contract and match-day tests now grant the contracts right first.

## Unreleased – app layout A (branch `phase2/app-layout-a`, release 0.63.0, migration 0069)
- **New frame for the Player, Coach and Admin areas:**
  - a slim black top bar with the crest, the area name and an account menu (your initials): name and role, My account, the other area for player-coaches, website, language, sign out
  - **on phones, a menu bar at the bottom of the screen**:
    - Player: Home, Fees, Season, Quiz, Me
    - Coach: Home, Events, Line-ups, Tasks, More
    - Admin: Home, People, Events, Money, More
  - "More" opens a sheet with the whole area menu and its badges
  - wide screens keep the sidebar
- **Player home:**
  - the next training or game as a black card with **I'm in / Maybe / Can't** in one tap, the reply deadline, and how many teammates are in, out or waiting (counts only)
  - a week strip, and "Coming up" with the next events (a yellow "Reply" when you haven't answered)
  - "Maybe" is now also offered in the calendar
- **Coach attendance:**
  - a ring with today's count, and one row per player with their answer and one-tap ✓ / L / ✕ / E marks
  - **"All 'yes' present"** marks the players who said they're in; Save stays at the bottom, above the menu bar
- **Admin home:**
  - four tiles to tap: active members, overdue fees (amount and players), contracts to countersign, new requests
  - a "Needs your attention" list: approvals, duplicate accounts, contracts, Code of Conduct, shirt requests, email set-up
  - quick actions: event, invoice, contract, poster
- Database (0069): `event_reply_counts(ids)` returns in / out / maybe / waiting counts, without names, for events of the caller's own teams.
- Tests: 5 database checks (`tests/D3_reply_counts.sql`).

## Unreleased – contracts of players under 18 (branch `phase2/minor-contracts`, release 0.62.0, migration 0068)
- **Players under 18 sign with a parent or guardian.**
  - **Who counts as under 18:** a player under 18 on the day of signing, by their birth date. Without a birth date, the player answers "Are you under 18?".
  - **On the signing page,** the player sees a yellow note and a "Parent or guardian" section: full name, relation (mother, father or guardian), phone with country code, optional email, and the parent or guardian's signature (they type their own full name). It's prefilled from the player's emergency contact when that is a parent or guardian.
  - **What's refused:** signing without them, a phone without country code, the player as their own guardian, a signature that doesn't match the name, and a minor claiming to be an adult (the birth date decides).
- **Admins:**
  - an "Under 18" badge in the contract list, both before signing (by birth date) and after
  - a yellow notice on the contract page, and the guardian's name, relation, phone and email under the signatures
  - countersigning is blocked until a parent or guardian has signed
- **Signatures and PDF:** a third signature block, "Parent or guardian", with its own signature ID, in the app and in the contract PDF. The PDF explains that the parent or guardian signed together with the player.
- **Database (0068):**
  - guardian columns on `player_contracts` with checks; a minor's signed contract must carry the guardian's signature
  - `sign_contract(…, minor, guardian name, relation, phone, email, signature)`; the old two-argument form now works for adults only
  - `my_minor_status()`, `minor_players()` (admins), `app.is_minor`
  - the `guard_guardian` trigger: guardian details can't be edited afterwards, and there's no countersigning before the guardian signs
  - the script stops with a clear message if player contracts (0030) aren't installed
- **New signature handwriting:** Mrs Saint Delafield (SIL Open Font License) replaces Great Vibes for every typed-name signature, in the app (signing preview and signature blocks) and in the contract PDF (embedded).
  - Signatures now shrink to fit their box instead of being cut off, and in the PDF they sit higher on the line, so their long tails don't touch the printed name.
  - Which names are drawn in handwriting now follows the font's own character list. Names with letters the font lacks (for example ğ, ş, č) or in other scripts are shown in the normal bold font.
- Tests: 21 database checks (`tests/D2_minor_contracts.sql`).

## Unreleased – merge and delete on older databases (branches `phase2/merge-missing-tables` and `phase2/merge-no-email`, releases 0.61.1–0.61.2, migration 0067 corrected)
- Migration 0067 failed on a database without the player-contracts table (`relation "player_contracts" does not exist`) or the email outbox (`relation "email_templates" does not exist`). It now works on any installed version: a table or column that isn't there is skipped.
  - New helpers `app.has_column`, `app.has_rows` and `app.repoint`.
  - `merge_accounts` (0065) is replaced by a version built on them. It also finds every "done by" column from the database itself instead of a fixed list.
- The duplicate-alert email is installed only where the email outbox (0048) exists; elsewhere that part is skipped with a notice.
- Tests: 3 more database checks (merge and history check without the contracts table).

## Unreleased – duplicate accounts (branch `phase2/duplicate-accounts`, release 0.61.0, migration 0067)
- **Delete a duplicate:** on Admin → People → Merge accounts, after comparing two accounts, an account with **no history** can be deleted. No history means no team, games, trainings, invoices, contracts, shirt numbers or tasks; typically a second account made by mistake.
  - It needs a "this is a duplicate" tick.
  - An account with history can't be deleted, only merged, so nothing is lost.
  - Same rules as merging: admins only, an administrator's account only by a super admin, and never your own.
  - Deletions are listed with the merges.
- **Alert to the club:** when a new account shares an email or phone number with an existing one (for example someone signs up again with their phone after using their email), the request-alert address gets an email linking to Merge accounts. Adding a phone number to an account triggers the same check.
- **Sign-up page:** a yellow note: one account per person; sign in (or use "Forgot password") instead of creating a second account. The form still never tells whether an account exists.
- Database (0067):
  - `delete_account(profile)`, `account_deletable(profile)` and `app.account_has_history`
  - `account_merges.action` ('merge' or 'delete')
  - the `duplicate_alert` email and its trigger
- Tests: 14 database checks (`tests/D1_duplicate_accounts.sql`).

## Unreleased – coaches see applicants; one profile page (branch `phase2/coach-requests-profile`, release 0.60.0, migration 0066)
- **Coach → Teams & events → Applicants** (read only): tryout requests and team enrolments from the website, for coaches and player-coaches.
  - **What coaches see:** name, age, position, previous team, Palloliitto link, phone and email (tap to call or write), guardian, nationality, membership plan, the message, the status and the tryout date.
  - **Filters:** All, Tryouts or Team enrolments; open ones by default, or declined and archived too. The menu shows how many are new.
  - **What stays with admins:** the home address, payment choice, consents and internal notes. Admins still set the status and tryout date (Admin → Requests).
  - **Database (0066):** `coach_requests(p_all)` returns only those fields to coaches and admins. The tables themselves stay admins-only.
- **One profile page** for coaches and player-coaches, the same from the name in the header (`/account`) and the player area's Profile tab (`/me/profile`).
  - **What's on it:** sign-in and role, name, phone and language, then (for players and player-coaches) every player detail: sport details, shirt number, photo, website listing, email reminders, contact and emergency details. The password is at the end.
  - **Saving:** each choice returns to the page it was made on.
- Fixed: the email-reminders box on the player profile showed text keys instead of text.
- Tests: 10 database checks (`tests/C9_coach_requests.sql`).

## Unreleased – merge accounts (branch `phase2/merge-accounts`, release 0.59.0, migration 0065)
- **Admin → People → Merge accounts**: when one person has two accounts (for example signed up once with an email and once with a phone number), an admin merges them into one.
  - **Finding them:** "Possible duplicates" lists accounts that share an email or phone number, on the account or in the player's contact details. Spaces and case are ignored. The menu shows how many pairs there are, and any two accounts can also be picked by hand.
  - **Comparing:** both accounts side by side (email, phone, role, status, created, last sign-in, and teams, game replies, trainings, invoices and unpaid ones, contracts, coached teams). The admin chooses the one to keep. By default that's an active account with more history, and never their own account as the one removed.
  - **Merging:** the admin ticks "same person" and merges. Teams, game replies, trainings, line-ups, stats, invoices and payments, season memberships, contracts, shirt-number requests, tasks, votes, consents, notifications and the sign-in log all move to the kept account, along with every "done by" mark.
    - Where both have the same thing (the same game, training, team or season), the kept account's version stays, and the other membership's invoices move onto the kept membership.
    - Empty details of the kept account are filled from the other one.
    - The removed login is deleted.
    - Recent merges are listed on the page.
- Database: `merge_accounts(keep, remove)` and `duplicate_accounts()`, plus the `account_merges` log (admins read it; only the function writes it; audited).
  - Only admins can merge, and only a super admin can merge an administrator's account.
  - The two accounts must share an email or phone number, and an admin cannot merge away their own account.
- Tests: 22 database checks (`tests/C8_merge_accounts.sql`). B8 now uses the Helsinki date, so it no longer fails after 22:00 UTC.

## Unreleased – coach menus (branch `phase2/coach-menus`, release 0.58.0, no database change)
- The Coach area menu gains two sections, each for the teams the coach is assigned to this season:
  - **Teams & events**:
    - **Events**: club events and the coach's teams' events, trainings and games with the players' replies. Coaches can add any of these for one of their teams (no whole-club option).
    - **Line-ups** (new page): games from last week to two months ahead, with starters, substitutes, "yes" replies and whether players can see the line-up. Links to the line-up builder and to the poster.
    - **Tasks**: who does what at the next two weeks' games and trainings (open tasks highlighted), the club's task types, and adding a new type. Renaming and hiding types stays with admins.
    - **Shirt numbers**: approve or decline requests, free numbers, and who wears which number. The club's set of numbers stays with admins.
    - **Opponents**: the names in use, read only.
    - **Palloliitto players**: numbers, goals, website status and linked player, read only.
  - **Website → Matchday poster**: the poster for the coach's own teams' games. Coaches pick from the uploaded photos and logos; uploading stays with admins. The image route refuses other teams' games.
- Admin and coach pages share one view each (`components/staff/*`); the admin pages are unchanged.
- The "add a training or game" form on Events now also works for coaches, for their own teams. The database already allowed it (RLS sessions_write / matches_write).
- New menu icons: line-up and picture (the admin Matchday poster also uses the picture icon).

## Unreleased – lighter poster, separate background darkness (branch `phase2/poster-brightness`, release 0.57.1, no database change)
- **Effect strength** now says what it does: it changes only the effect (wave, ribbons, stripes, dots), never the photo or the background.
- New **Background darkness** slider (0–90 %, default 35 %): the dark layer over the background photo, the fade behind the player list and the footer. It was fixed at about 85 % before, which made the whole poster too dark.
- Lighter **Night** and **Pitch** backgrounds; the featured player photo's dark edges follow the darkness setting.

## Unreleased – poster effects and faster preview (branch `phase2/poster-effects`, release 0.57.0, no database change)
- **Effect** choice:
  - football wave (the original)
  - ribbons
  - kit stripes (the shirt's yellow stripes)
  - kit dots (the shirt's dots)
  - none
- **Effect strength** slider (0–100 %, default 60 = the original look).
- **Live preview:** the poster updates as soon as a choice changes. There is no Show button and no page reload; a "Making the poster…" sign shows while it renders. The address and uploads keep the current choices.
- **Faster:**
  - shirt-number shields drawn as shapes instead of 11 separate images
  - no blurred text shadow (a dark fade behind the list instead)
  - images (team photo, crest, uploads) kept in server memory after the first use
  - a smaller team photo
  - identical previews remembered by the browser for a minute
  The list layout went from about 3 s to under 1 s.

## Unreleased – sample game for the matchday poster (branch `phase2/poster-sample`, release 0.56.1, no database change)
- Admin → Website → Matchday poster: **Sample game (preview only)** in the game list, chosen automatically when no game has a lineup yet.
  - It uses invented players (4-3-3, captain, bench) against "Example City FC", next Saturday 18:00.
  - Nothing is stored, so players never see it (not in calendars or anywhere else).
  - Its posters carry a "SAMPLE" tag.

## Unreleased – matchday poster (branch `phase2/xi-poster`, release 0.56.0, no database change)
- **Admin → Website → Matchday poster:** the Starting XI of a game as an image for social media, in the crest's style:
  - black background with the crest's green-to-yellow band and four stars
  - a **football wave** (football panels and ribbons in the club colours) across the picture
  - crest-shaped shirt-number shields
- **Choices:**
  - **Layout:** list (with a featured player photo), cards, or pitch
  - **Size:** portrait 1080×1350, story 1080×1920, or square 1080×1080
  - **Title:** STARTING XI, LINE UP, or MATCHDAY
  - **Background:** night, pitch, the team photo, or an upload
  - **Featured player photo**
  - **Presented by** sponsor logo
  Then preview and **Download PNG**.
- Photos are cropped to fill their frame; the crest and sponsor logos keep their proportions inside their space.
- Uploads (background, sponsor logo, player photo; JPG or PNG up to 8 MB) go to the club's public images (`public-media/posters/<kind>/`, admins only) and can be removed.
- Players' names appear only for players shown publicly (the website rule); for others the shirt number and position.
- Admins only (the image route refuses everyone else). Figtree Black is embedded like the invoice fonts.

## Unreleased – content assistant settings check (branch `phase2/content-env-status`, release 0.55.1, no database change)
- Admin → Website → Suggestions shows admins which of the content assistant's server settings this deployment sees: `ANTHROPIC_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY` and `CRON_SECRET`, as "set", "missing" or "looks wrong", never the values. It also shows the Vercel environment (production / preview) and the commit.
- The Claude key is read when each request runs and trimmed, so spaces pasted around it no longer matter.

## Unreleased – content assistant, step 1 (branch `phase2/content-assistant`, migration 0064, release 0.55.0)
- **Admin → Website → Suggestions:**
  - Twice a day (scheduled job) or with **Find new topics now**, the app finds topics in the club's data: match reports, previews, new public events, new players (only players shown publicly), new sponsors, and a monthly recap on the 1st–5th.
  - Claude drafts each one: the website article in English, Finnish, French and Arabic, plus Facebook, Instagram and TikTok posts (Finnish + English), and a list of things to check. Only facts from the app are sent, and they are shown on the page.
- **Review page:**
  - Edit every text, see previews of the three posts with the club's branded picture, untick platforms and choose the posting time ("best time" suggested).
  - **Approve and publish** puts the article on the website and queues the posts; **Reject** with a reason.
  - Posts wait ("waiting for the connection") until Facebook, Instagram and TikTok are connected in step 2.
- **News:** list of all articles; write and edit articles by hand in four languages, publish, and share on social media.
- **Communications people:** admins name members who can review, approve and write news (a "Website" button appears for them). Posting time: best time (recommended) or a fixed time.
- **Server settings:**
  - `ANTHROPIC_API_KEY` (drafting)
  - `SUPABASE_SERVICE_ROLE_KEY` and `CRON_SECRET` (the scheduled job only; `vercel.json` crons)
- Security: suggestions, posts and editors are behind RLS (`app.can_publish`); the topic finder runs in the database for approvers or the service role only. Audited.
- 23 database checks, 27 browser checks (Claude's API replaced by a local stand-in in tests); the menu and coach suites pass.

## Unreleased – past-season invoices (branch `phase2/past-season-billing`, migration 0063, release 0.54.0)
- **Admin → Finance → Past seasons** (opens on the latest past season; any season can be chosen):
  - **Bill a season afterwards:** first and last month (e.g. January–October 2025, up to 24 months), monthly fee, text on each line, invoice date, due date, and the players. Search, select all or none; players who were in a team that season are ticked first. A running total shows "players × months × fee" before sending.
  - Each player gets **one invoice with a line per month** (invoice number, reference number, PDF, bank barcode). A player already billed for any of those months is skipped, so nobody is billed twice.
  - **Totals:** invoiced, paid, still owed, and how many paid in full.
  - **The list:** per player the months, invoiced, paid, still owed and status (paid, part paid, overdue, open). Tick several and **Mark selected as paid** on a date; part payments are recorded on the Invoices page as before.
- Players see these invoices under Membership → My payments, can pay them, and they count in Finance → Balances.
- 14 database checks, 11 browser checks; the invoice, finance and payment suites pass.

## Unreleased – game-day and training tasks, menu icons (branch `phase2/event-tasks`, migration 0062, release 0.53.0)
- **Tasks on games and training** (the coach's game and training pages, new "Tasks" section):
  - Tap a task to add it: 10 built in, each with an icon (balls, water, first-aid kit, wash the kit, bibs, cones, driving/carpool, referee, photos, fruit and snacks). The same task can be added twice (two drivers).
  - Give each task to a player (saved as soon as a name is chosen) or leave it **open**; remove with ×.
  - **+ New task:** a name and one of 16 icons. It joins the club's list for every coach.
- **Players** see their events' tasks in the calendar: their own in yellow ("You"), others with the teammate's name, open ones with **I'll do it**; **I can't do it** gives a task back. Nothing changes once the event has started.
- **Admin → Teams & events → Tasks:** the club's task list, how often each is used, add / rename / change icon / hide.
- **Menu icons** in the Admin, Coach and Player menus (and the Player tabs).
- Security: a team's tasks are seen by its players, coaches and admins; changed by its coaches and admins; players only take open tasks and give back their own (database functions). Audited.
- 25 database checks, 18 browser checks; the menu and coach suites pass.

## Unreleased – opponents list (branch `phase2/opponents`, migration 0061, release 0.52.0)
- **Booking a game or friendly** (Admin → Events, and the coach's team page): the opponent is picked from the club's list (A–Z), or **+ Add a new opponent** opens a name field. A new name joins the list when the game is saved, so it can be picked next time.
- **Admin → Teams & events → Opponents:** add, correct (rename), hide or show again; search; how many games were booked against each. Games already booked keep the name they were booked with.
- Loaded with the club's 84 opponents, plus every opponent already booked. Names are unique whatever the letter case.
- Security: coaches and admins read the list; only admins change it (coaches add names only by booking a game). Changes are audited.
- 15 database checks, 18 browser checks.

## Unreleased – monthly invoice schedule (branch `phase2/invoice-schedule`, migration 0060, release 0.51.0)
- **Automatic invoices are dated the 1st of the month and due on the 10th.** Both days are set in Admin → Invoices → Club billing details ("Invoice date" and "Due date", 1–28). They replace "Send invoice … days before the period".
  - Invoices are made on the invoice date itself (the nightly job), no longer 14 days early.
  - An invoice that can only be made later in the month (e.g. the contract was signed on the 15th) is dated that day and due 7 days later, never in the past.
  - "Payment terms (days)" now only applies to invoices made by hand.
- **When invoices start** (Admin → Invoices → Memberships):
  - **From each player's contract:** every membership without invoices starts in the month the player's contract starts (e.g. January 2027).
  - **From one month for everyone:** the same start month for every membership of the season without invoices.
  - **Per player:** a month picker and **Change** on each membership row.
  - Each row shows the next invoice ("January 2027 · dated 1 Jan 2027, due 10 Jan 2027") and the contract status: before the contract, not signed yet, or no contract.
  - New memberships take a first invoiced **month** instead of a date.
- Unchanged: nothing is invoiced before the player has signed their contract and agreed to the Code of Conduct (0036).
- 18 database checks (new `C3_invoice_schedule.sql`; `20_invoices.sql` updated to the new dates), 12 browser checks; the earlier invoice, finance and payment suites pass.

## Unreleased – sign-up message when email confirmation is off (branch `phase2/signup-no-confirm`, release 0.50.2)
- With Supabase "Confirm email" turned off, email sign-up now says "**Account created!** The club now checks and approves it…" instead of asking the person to open an email link that is never sent. With it on, nothing changes.
- Background: sign-ups timed out (504) because Supabase could not send the confirmation email; "Confirm email" was turned off as a workaround until the SMTP settings work. Accounts still wait for an admin's approval.

## Unreleased – shirt number errors in the logs (branch `phase2/release-errors`, release 0.50.1)
- When the database refuses a shirt-number action (request, withdraw, approve/decline, **release**), the reason (error code and message, no personal data) is written to the server logs (Vercel → Logs, search `[shirts]`), so "Something went wrong" can be traced.

## Unreleased – the club's shirt numbers, releasing numbers (branch `phase2/shirt-set`, migration 0059, release 0.50.0)
- **Admin → Shirt numbers → The club's numbers:** set the numbers the club has shirts for, as ranges and single numbers (e.g. `1-39` or `1-25, 30, 99`). Until set, every number 1–99 counts.
  - Players only see and ask for these numbers.
  - Coaches and admins can only give these (approving a request, or on the admin team page, where a clear message is shown).
  - A number already worn outside the list stays until released, and is flagged "not in the club's numbers".
- **Release:** every number given out has a **Release** button. The player has no number afterwards, and it's free again if it's one of the club's numbers. Admins, or the team's coach (never for themselves). Audited.
- 17 database checks, 9 browser checks.

## Unreleased – new robot check design (branch `phase2/robot-design`, release 0.49.0, no database change)
- **The robot check is a card,** on the website's contact and sponsor forms **and on the app's sign-up page** (shared component `@afrofoot/ui/robot-check-card`):
  - a shield badge and "**Quick check** · Tap the [whistle]" (the request shown as a pill)
  - white rounded tiles with a soft shadow (6 in a row, 3 × 2 on phones, mirrored in Arabic)
  - the picked tile gets a green ring and a ✓; a wrong answer shows a red ring and a new set
  - a **New pictures** button and a one-line note "This keeps spam robots out. No cookies, no tracking."
- **Clearer whistle icon** (the old one looked like sunglasses).
- Same security as before: signed challenge, time window, one message per solved check on the website, honeypot.

## Unreleased – robot check on the contact form, sign-out after inactivity (branch `phase2/idle-signout`, migration 0058, release 0.48.0)
- **Website contact and sponsor forms:** the football robot check from sign-up ("Tap the whistle").
  - A fresh set of pictures is fetched when the form appears and after every failed send.
  - Answers that come too fast (scripts) or too late are refused.
  - A solved check sends **one** message: its one-time nonce is stored, and a replay is dropped.
  - The hidden honeypot field stays.
  - What was typed is kept when a send fails (e.g. a wrong picture).
  - Needs `ROBOT_CHECK_SECRET` on the website's Vercel project.
- **Member app: sign-out after 60 minutes without activity** (tapping, typing, scrolling; any tab counts; background refreshes such as the live match console don't).
  - Two minutes before, a dialog offers "Stay signed in" or "Sign out now".
  - The server checks it too: a session whose last activity is older than the limit is signed out on its next request. A laptop left open or a closed tab is covered.
  - After signing in again the person returns to the page they were on, and the login page explains why.
  - Adjustable with `NEXT_PUBLIC_SESSION_IDLE_MINUTES`.
- The robot check now lives in `@afrofoot/ui` (shared by the app and the website).
- 4 database checks, 19 browser checks.

## Unreleased – shirt number requests (branch `phase2/shirt-numbers`, migration 0057, release 0.47.0)
- **Player → My profile → Shirt number** (each team of the current season):
  - the number they wear
  - a grid of 1–99 with free, taken (with the teammate's name) and already requested (dot)
  - pick a free number, add an optional message, send. One open request per team; a new one replaces it, and it can be withdrawn.
  - the decision is shown afterwards
- **Coach → team page → Shirt numbers:** open requests with **Approve / Decline** (optional note), the free numbers as ranges, and the full grid.
- **Admin → Teams & events → Shirt numbers** (menu badge = open requests):
  - per season, all open requests (approve/decline)
  - for every team: the free numbers ("2–7, 9–22, 24–99"), who wears which number, and the grid
- **Approving** sets the player's squad number, so it's no longer free. A previous number becomes free again, and other requests for the same number are declined. Nobody can approve their own request (a player-coach).
- 27 database checks, 17 browser checks.

## Unreleased – part payments (branch `phase2/partial-payments`, migration 0056, release 0.46.0)
- **Admin → Finance → Invoices → Payments** on every unpaid invoice: record what the player actually paid (amount, date, optional note), e.g. €10 of a €20 invoice.
  - The rest stays owed. The row shows **Partly paid** and "€10.00 paid · €10.00 left".
  - **Mark paid** now records the rest in one click ("Mark paid (€10.00)").
  - Each payment received is listed and can be **deleted** if recorded by mistake; a paid invoice then opens again.
  - Invoices become paid automatically when the payments reach the amount.
- **What is owed is amount − paid everywhere:**
  - the invoice list totals
  - Finance → Player balances and Overview (collected includes part payments)
  - Sign-in help
  - the player's summary, balance breakdown, invoice cards (paid / still to pay, with a bar and the payments received) and "How to pay"
- **Invoice PDF:** after a part payment it shows the invoice total, "Paid so far" and "Amount still due". The payment slip and bank barcode use the amount still due.
- An overdue invoice still blocks sign-in after the grace period until it is paid in full (or the player is exempted).
- Invoices paid before this release count as fully paid.
- 23 database checks, 14 browser checks.

## Unreleased – menus in sections that open and close (branch `phase2/nav-groups`, release 0.45.0, no database change)
- **Admin menu in sections:**
  - **Overview**
  - **People:** Requests, Members, Sign-in help, Contracts
  - **Teams & events:** Teams, Events, Palloliitto players
  - **Finance:** Overview, Player balances, Invoices, Expenses
  - **Club:** Quiz, Audit log
- **Coach menu:** Overview, **My teams** (one item per team) and Code of Conduct.
- **Each section opens and closes** with its heading. Only the section holding the current page is open; opening another one closes it.
  - A closed section shows the total of its badges, e.g. new requests and members waiting.
  - Works with the keyboard and screen readers (`aria-expanded`).
  - On phones the tab row scrolls so the opened section is on screen.
- 17 browser checks.

## Unreleased – balance invoices (branch `phase2/balance-invoices`, migration 0055, release 0.44.0)
- **Admin → Finance → Invoices → New balance invoices:** choose a player and a due date, then fill in up to 6 rows. Each row has a **season**, a **description** (e.g. "Balance 2024", "Player licence 2026") and an **amount** typed in by hand.
  - Each row becomes **its own invoice** with its own number, reference, PDF and bank barcode.
  - The invoice list names them (e.g. "Balance 2024" under the player).
  - **Finance → Player balances** has a "+ Invoice" link per player that opens the form with the player already chosen.
- **The invoice's season** (new `payments.season_id`) decides which season it counts in on the Finance pages, before the membership and the due date.
- **Player → Membership:**
  - "What makes up your balance": each unpaid item with its season, due date and amount, and the **total balance**.
  - Invoice cards show their title and season.
  - "How to pay" lists every open invoice separately.
- 20 database checks, 13 browser checks.

## Unreleased – Finance (branch `phase2/finance`, migration 0054, release 0.43.0)
- **Admin menu → Finance group:** Overview, Player balances, Invoices (moved here) and Expenses.
- **Finance → Overview, per season** (season picker):
  - **Income from player invoices:** projected total, collected (with a progress bar), outstanding (of which overdue), and still to invoice. The last one means the invoices the automatic invoicing will issue for active memberships before the season ends.
  - A month-by-month table.
  - **Costs:** a budget and the actual spending per category (team fees, field booking, kits, league fees, licences, other), with how much is left and a used bar. Over budget is shown in red with the words "Over budget".
  - **Result:** expected for the season (projected income − the budget, or the spending if higher) and so far (collected − spent).
- **Finance → Player balances:**
  - For each player of the season: invoiced, paid, open, overdue, the balance unpaid from any season, and the oldest unpaid due date.
  - Owing players first, with totals and a link to the player's invoices.
- **Finance → Expenses:** record what the club spends (date, category, amount, description), filtered by category, with delete.
- 22 database checks, 26 browser checks.

## Unreleased – past-due amounts on invoices (branch `phase2/past-due`, migration 0053, release 0.42.0)
- **Admin → Invoices → "+ Past due"** on every unpaid invoice: add an amount still owed from an earlier season, typed in by hand (e.g. 60 or 60,50; EUR 0.01–5000), with its own description.
  - The description defaults to "Unpaid balance from season <previous season>".
  - It becomes a separate line on the invoice. The total, the PDF, the bank barcode and the player's Membership tab all follow.
  - The list shows "incl. €60.50 past due" under the amount.
  - **Remove** takes the line off again while the invoice is unpaid. Paid invoices can't change.
  - Both changes go through database functions, so the line and the total always change together, and both are in the audit log.
- 19 database checks, 12 browser checks.

## Unreleased – club signatory and contract footer (branch `phase2/contract-signatory`, migration 0052, release 0.41.0)
- **Admin → Contracts → settings → Who signs for the club:** the signatory's name and title (e.g. "General Manager").
  - When an admin countersigns, the club's signature uses that name and title: drawn, printed and with its signature ID, on the page and in the PDF.
  - The admin who clicked is still recorded (`club_signed_by`, audit log).
  - With no signatory set, the admin's own name is used, as before.
  - Signed contracts keep their signature when the setting changes later.
- **Countersign box:** shows exactly how the club's signature will look, with a link to change the signatory.
- **Contract PDF on two pages:**
  - compact header: logo, club, title and a green rule
  - a facts box with the player, term, length and contract number
  - tighter spacing; the signatures are kept together on page 2
  - the text size steps down from 10 to 8.5 pt only when needed to stay on two pages (a 30% longer text still fits); a much longer text keeps 8.5 pt and continues on page 3
- **Contract PDF footer on every page:** the club's legal name, address, business ID, email, phone and website (from Admin → Invoices → Club billing details), plus the page number.
- 10 database checks, 9 browser checks.

## Unreleased – e-signature look on contracts (branch `phase2/esign-look`, release 0.40.0, no database change)
- **Signatures drawn from the typed names** of both parties in a handwriting font (Great Vibes, SIL Open Font License, Latin letters incl. Finnish and French accents), on the contract page and in the PDF. Arabic-script names use the normal bold font.
- **Live preview while signing:** "Your signature will look like this" under the name field on the player's contract page; admins see their own club signature above **Countersign**.
- **Each signature shows** the signature over a line, the printed name, "Signed electronically" with the date and time, and a **Signature ID** (AF-XXXX-XXXX-XXXX, derived from the contract, party, name, time and text fingerprint), the same on the page and in the PDF.
- PDF: the club column is titled "For <club legal name>", plus a note on how the signatures were made. The SHA-256 fingerprint is kept.
- 13 browser checks.

## Unreleased – sign-in log (branch `phase2/signin-log`, migration 0051, release 0.39.0)
- **Admin → Sign-in help → Sign-in log**, for today, 7, 30 or 90 days:
  - tiles for successful sign-ins (and how many members), failed sign-ins, reset emails sent, and reset emails **not** sent
  - **why sign-ins failed:** wrong email or password, email not confirmed, waiting for approval, suspended, overdue fees, too many attempts, technical error
  - **having trouble:** members with 2+ failures, or a reset email that could not be sent, and no successful sign-in since, each with a **Help →** link
  - **latest attempts**, filtered by all, failed, successful or password resets; a mistyped address shows as "No account with this email"
  - a red warning with the fix when Supabase could not send password-reset emails (custom SMTP missing)
- **Per member** in Sign-in help: their recent attempts and, where Supabase keeps it, the Supabase Auth log (sign-ins, reset emails requested, password changes).
- Logged from the password sign-in, Google/Facebook, email links, the Forgot password page and the admin's "Send password link". Passwords are never logged. Only admins read the log; it is kept 90 days (nightly clean-up).
- **Fix:** the Forgot password page no longer hides an error from Supabase when the email can't be sent; the error is logged and shown to admins. Members still see the same neutral answer.
- Docs: Supabase Auth needs custom SMTP (Resend) for members to receive reset and confirmation emails.
- 20 database checks, 24 browser checks.

## Unreleased – more quiz questions, quiz editor (branch `phase2/quiz-more`, migration 0050, release 0.38.0)
- **Admin → Quiz** (new menu item): every quiz question, filtered by topic and shown/switched off.
  - **New question** and an editor per question: the question, 2–6 answers and the explanation in English, Finnish, French and Arabic (English required, players see English when a language is missing), the right answer, the source, and **Shown to players**.
  - A yellow badge shows which languages are still missing. **Delete** removes a question (kept in the audit log).
  - Checked on the server and in the database: lengths (question 300, answer 150, explanation 600 characters), only the four languages, English on every answer, the right answer among the filled ones.
- **21 more Laws of the Game questions** (33 in all): throw-ins and goal kicks into a goal, penalty mark, goal size, ball size, free-kick distance, indirect free kicks, advantage, handball denying a goal, penalty taker touching twice, back-pass, offside (level, own half), corners, dropped ball, spitting, added time, shirt celebrations, leaving the field, match length.
- **4 more club questions from live data:** biggest win of the last two seasons (opponent), current league position, first season in the Palloliitto results, number of Finnish Cup seasons. Each round still takes 2 club questions at random from those the data allows.
- 12 database checks.

## Unreleased – football quiz for players (branch `phase2/quiz`, migration 0049, release 0.37.0)
- **Player area:** a **Football quiz** card right after signing in (highlighted in green when nothing is on that day) and a new **Quiz** tab.
- **Each round, 5 questions,** one at a time. The right answer is shown with a short explanation and the Law it comes from, then the score ("Well played!") and **Play again** (a new random round).
  - **3 Laws of the Game questions**, picked from 12: goal over the line, offside from throw-ins, goalkeeper 8-second rule (2025/26), minimum players, second yellow, penalty goalkeeper position, throw-in feet, goal kick, 1-metre wall distance, ball hitting the referee, accidental handball before a goal, scoring from kick-off.
  - **2 club questions from live data:**
    - **top scorer of the last two seasons** (league and cup, from Palloliitto)
    - **highest league played** (worked out from the Palloliitto competitions: currently Nelonen)
    - **founding year** (club setting: 2020)
    - A question is left out when the data can't make it fair, e.g. a tie for top scorer.
- **Questions are data** (`quiz_questions`, en/fi/fr/ar), editable by admins, so no question is hard-coded. Players hidden by the club or who opted out of the website never appear. Scores are not stored.
- Texts in four languages, right-to-left in Arabic. 16 database checks, 21 browser checks.

## Unreleased – news in pages of 9 (branch `phase2/news-pages`)
- **News page:** 9 articles per page instead of the whole archive at once.
  - Under the list: **‹ Previous · 1 2 3 … 5 · Next ›**, with the current page highlighted and "…" when there are many pages.
  - Page 1 stays `/news`; later pages are `/news/page/2`, `/news/page/3` … Each page has its own title ("News – Page 2"), canonical link, "Page 2 of 5" under the heading, and the same one-minute refresh.
  - A page past the end, or one that isn't a number, gives "not found"; `/news/page/1` goes to `/news`.
  - Articles keep their addresses (`/news/<article>`).
- Arabic: the arrows and order follow right-to-left. No database changes.

## Unreleased – reply deadlines, reminders and club emails (branch `phase2/email-reminders`, migration 0048, release 0.36.0)
- **Reply deadline** on every training and game, set automatically: trainings the **day before at 20:00**, games **two days before at 20:00** (Helsinki time). Coaches change it on the training or game page ("Players reply by …"). Players see "Reply by Tue 25.11. 20:00"; after the deadline their replies close, while coaches can still record them.
- **Email reminders** to players who **have not replied**: **3 days before the deadline** and **on the last day** (morning), each sent once.
  - The email names the training or game, the deadline and links straight to it in the app.
  - Players can switch them off in My profile.
  - No reminders to players without an email address or who are blocked by overdue fees.
- **Approval email:** when an admin approves an account, the member gets "Welcome to Afro Foot Club: your account is approved" with the sign-in link, in their language (en/fi/fr/ar).
- **Request alerts:** each new tryout request, team enrolment, invoice request or message from the website sends an email to **info@afrofoot.club** with the name and a link to Admin → Requests (no contact details in the email).
- **How it's sent:**
  - Everything goes from the database: a queue (`email_outbox`), a job every 2 minutes that sends through **Resend**, and a daily job at 08:05 / 09:05 Helsinki time that queues reminders.
  - The Resend key lives only in **Supabase Vault**, not in the website or app.
  - Without the key emails wait (up to 2 days) instead of failing.
  - **Admin overview → "Club emails"** shows whether sending works, how many were delivered, and the last failure.
- 33 database checks, 20 browser checks. Set-up: `docs/RUNNING.md` §3aa.

## Unreleased – game details from Palloliitto (branch `phase2/match-details`, migration 0047, release 0.35.0)
- **Every result opens its game:** on the home page each line under "Latest results" is a link, and the hero's latest result has a **Game details** button. The new page `/results/<game>` shows:
  - the score with both crests and the **half-time score**
  - **Goals and cards**, in time order with the minute and player. Each goal shows the running score, e.g. "28' ⚽ Name 2–1". The club's lines are highlighted.
  - date and kick-off, venue with a map link, **attendance**, competition
- **Sync:** each update also reads played club games in detail (`getMatch`). Missing ones come first, and games from the last 7 days are read again for late corrections. At most 40 games per run; a game the service can't answer is skipped.
- **Kept:** goals, cards, half-time score and attendance. **Not kept:** referees and officials, line-ups, birth years, the raw answer.
- **Privacy:** a club player who removed themselves from the website or was hidden by an admin appears as "Afro Foot Club player". Other teams' scorers are shown as Palloliitto publishes them.
- **Database 0047:** `federation_match_events` (admins write, coaches read, no public access), new columns on `federation_matches`, public views `public_league_fixtures` (extended) and `public_league_match_events`.
- **Fix:** the half-time score reads home–away in Arabic too.
- 13 database checks, 2 new sync tests, 13 browser checks.

## Unreleased – who signed in, with names (branch `phase2/attendance-names`)
- **Trainings and games, for coaches and admins:** every reply summary reads "1 in · 1 out · 12 no reply · of 14 invited". **Show names** opens three groups: *Signed in*, *Signed out* (with the player's note, e.g. "Work shift") and *No reply yet*.
- **Where:**
  - coach → team page (schedule and games)
  - coach → training page (open straight away)
  - **Admin → Events** (trainings and games, which had no replies before)
- One shared component (`components/events/Replies.tsx`). Texts in four languages. No database changes.

## Unreleased – cancelled events hidden from players (branch `phase2/hide-cancelled`)
- **Website → Calendar** and the **player's list in the member app** no longer show cancelled trainings, games, friendlies or club events. Until now they were shown crossed out.
- **Postponed** games and events still show, marked "Postponed", until they get a new date.
- Coaches and admins still see cancelled events in their own lists, with "Restore". No database changes.

## Unreleased – requests inbox (branch `phase2/requests-inbox`, migration 0046, release 0.34.0)
- **Admin → Requests**, a new menu item with the number of new requests:
  - It lists everything sent from the website forms: tryout requests, team enrolments, membership invoice requests and messages (sponsor enquiries are messages marked "Sponsorship").
  - Until now these were only in the database (Supabase Table Editor) and nobody saw them in the app.
- **List:** newest first, open ones by default ("Show handled ones too" for the rest), filters per kind. Each line gives the essentials, e.g. "Forward · 25 years · FC Example".
- **Opening a request:** all its details, email and phone as tap links, the message, and:
  - a **status** (tryouts and enrolments: new → in review → accepted / declined / archived; invoices: new → invoiced → paid / cancelled; messages: new → in review → archived)
  - an internal note
  - a **tryout date** (tryouts) or an **invoice number** (invoices)
  - who handled it is recorded
- Admins only; coaches and players can't see it.
- **Database 0046:** changes to messages are now audited like the other requests, without copying the message text.
- 8 database checks, 16 browser checks. Next step: an email alert for new requests.

## Unreleased – FIFA ID badge (branch `phase2/fifa-badge`)
- The club's **FIFA ID 149PZFE** as an outline badge (design option A) under the logo in the website footer, and on the member app's sign-in page just before "Privacy policy".
- One shared component (`packages/ui` `FifaBadge`, the ID set in one place). Label in four languages (fr "ID FIFA", ar "معرّف FIFA"); the ID always reads left to right.

## Unreleased – player-coach role (branch `phase2/player-coach`, migration 0045, release 0.33.0)
- **New role "Player-coach"** (fi Pelaajavalmentaja, fr Joueur-entraîneur, ar لاعب ومدرب) for a coach who also plays. One account, two areas:
  - It lands on the coach area, with a **"My player page"** button in the header and **"Coaching"** to go back.
  - In the coach area: team rosters, attendance, match day and lineups, evaluations, places, the Palloliitto list.
  - In the player area: calendar replies, fees, contract, profile, the website squad.
- **Making someone a player-coach:** Admin → Members → set the role to **Player-coach**, then add them to the team as a player on the team page (they stay its coach).
- **Safeguards:**
  - A player-coach is never their own coach: they cannot evaluate themselves, set their own goals or read their own private data as coach.
  - On their own player record they can only change what any player can (so no fee exemption for themselves).
  - Their own calendar replies close when the event starts, like for any player. They can still correct their players' replies.
  - They pay fees like a player: the overdue-fee sign-in block applies.
  - Announcements to "players" and to "coaches" both reach them.
- **Database (0045):**
  - helpers `app.is_coach()` / `app.is_playing()`
  - every policy and function that named the coach or player role now uses them; any other policy naming the role (e.g. the places policies, whichever version is installed) is rewritten in place
  - the file runs in one transaction (Supabase SQL Editor)
- 27 database checks (no policy left naming the role directly), 13 browser checks; all existing coach and player tests unchanged.

## Unreleased – email address hidden from spam bots (branch `phase2/email-protect`)
- **info@afrofoot.club** on the website (footer, contact page, women's and juniors' pages, privacy policy) and the club email on the member app's payment page are now **clickable mailto: links that spam bots can't read**. The page carries only an encoded form of the address (reversed, base64), and the browser builds the real link after loading (`packages/ui` `ProtectedEmail`). Harvesters that read the HTML without running scripts find no address. Without JavaScript, a short note is shown instead.
- The address is no longer in the search engines' structured data (a common harvesting source); the phone number stays, and is now a tap-to-call link.
- `packages/ui` declares React as a peer dependency. Texts in four languages.

## Unreleased – version and copyright in the footers (branch `phase2/footer-version`)
- **Website footer:** "© 2026 Afro Foot Club ry · Crafted by Fazao Oy", then the privacy link and "Version v0.32.0 · d2f1d45" (release and deployed commit).
- **Member app:** a new slim footer on every page with the same line.
- The year follows the calendar (Helsinki time). The release comes from each app's `package.json` (now 0.32.0, kept equal to the latest release); the commit comes from Vercel (`VERCEL_GIT_COMMIT_SHA`), so the footer shows which code is live. The company name is set in one place (`packages/ui/src/release.ts`). Texts in four languages.

## Unreleased – sign-in help for admins (branch `phase2/signin-help`, migration 0044, release 0.32.0)
- **Admin → Sign-in help** (also a link on every row in Members): find a member and see why they cannot sign in.
  - **Facts shown:** account status, email confirmed, last sign-in, sign-in method (email and password, Google, Facebook, phone) and unpaid fees.
  - **Problems named, each with its fix:** email not confirmed, waiting for approval, suspended, blocked by overdue fees, signed up with Google or Facebook, phone-only account, never signed in.
- **Actions:**
  - **Send a password reset link.**
  - **Send the confirmation email again.**
  - **Allow sign-in until a date** despite overdue fees, with a reason (up to 90 days). The public payment page link is shown too.
  - Admins never see or set a password and cannot sign in as the member. Every email sent is written to the audit log.
- **Fix: reset and confirmation links now open on any device.** Until now a "Forgot password" link only worked in the browser that asked for it (Supabase's default email template uses PKCE), so opening the email on a phone said "link invalid". These emails are now sent without PKCE, and the new `/auth/hash` page takes over the session the link brings. The recommended `token_hash` template (§3b) still works as before.
- Database: `signin_status()` and `log_signin_help()`, admins only. 11 database checks, 21 browser checks (including resetting a password on a second device).
## Unreleased – contract blanks: fee from the membership plans, clear list of what is missing (branch `phase2/contract-blanks`)
- **Membership fee line in contracts:** when Admin → Contracts → "Membership fee for the season" is left empty, contracts now use the club's active membership plans, e.g. "EUR 240 per year (or EUR 60 per quarter, or EUR 20 per month), invoiced through the Afro Foot Club app". The settings box shows that line and links to Invoices → Membership plans to change the amounts. A text written there still takes precedence.
- **"Some [[…]] blanks are not filled in yet":** a draft contract now lists each missing blank, what it is (the team's season objectives, a fee line, or a blank typed into the text) and a link to where it is filled in, then says to click "Fill in again from the template".
- The "incomplete" warning only shows when there is neither a fee line nor an active plan. No database changes.

## Unreleased – all-time top scorers (branch `phase2/top-scorers`, migration 0043, release 0.31.0)
- **Team page, squad:** a corner card **"All-time top scorers"** beside the squad (above it on phones). It lists the club's top three in league and cup goals from the Palloliitto results service, with games, seasons ("2024–2026") and "former player" where it applies. Friendlies don't count. Black card with the logo band; medals in yellow, white and green.
- **Sync:** also reads the club's goals from every earlier season and cup group (statistics only, no tables or games). Former players are stored off the roster with their name only. A group the service can't answer is skipped.
- **Same safeguards as the squad:** a player who removed themselves in the app, or whom an admin hid, is not listed. Admin → Palloliitto players now offers Hide for former players too.
- **Fix:** every player showed "0 games": Palloliitto puts games in `matches`, not `matches_played`. Corrected at the next update.
- **Fix:** "1 goals" → "1 goal" (plural forms in four languages, Arabic included). The translation check now reads plural messages properly.
- 11 new database checks, 3 new sync tests, 18 browser checks. Set-up: `docs/RUNNING.md` §3u.

## Unreleased – modern standings on the home page (branch `phase2/standings-banner`)
- **Home → Standings:** "Latest results" and the league table (e.g. "Miesten Nelonen · Group 4") get black header banners with the green-to-yellow band from the top of the logo.
- **Results:** a round W / D / L badge per game from the club's side (green win, yellow draw, black loss; read out in full by screen readers), the club's name in bold and the score in a black pill.
- **Table:** a yellow strip "Afro Foot Club: 10. of 12 · 14 points", position badges (leader in green), and the club's row highlighted in yellow.
- **Design system:** the logo's yellow (#EDF70F, token `gold`) is now allowed as a secondary accent, only as a fill with black text (CLAUDE.md, `docs/01-design-system.md`). New texts in four languages; no database changes.

## Unreleased – squad from Palloliitto, no consent needed (branch `phase2/squad-palloliitto`, migration 0042, release 0.30.0)
- **Website, team page:** the squad now lists **every player on the club's current Palloliitto roster** (Palloliitto's public player register), without asking each player first. Only name, shirt number, position, and league goals and games; never birth year or nationality. A note says where the list comes from and how to be removed.
- **Only the current roster:** players removed or marked inactive at Palloliitto are kept for the admin but not shown, and drop off at the next sync. Positions are stored as goalkeeper / defender / midfielder / forward (the service writes English or Finnish).
- **Opt-out instead of opt-in:** My profile → "On the club website" now says the player is shown and offers **"Remove me from the club website"** (and "Show me again"). It applies once the admin has linked the account to the Palloliitto player.
- **Admin → Palloliitto players:** each row says whether the player is on the website, removed themselves, is hidden by the club or is off the roster, with **Hide / Show** (for example when someone asks by email). The sync never overwrites a hide, a self-removal or a link.
- **Privacy policy** (four languages): the public squad is based on the club's legitimate interest and Palloliitto's public register, with the right to object in the app or by email.
- 17 new database checks, updated sync tests, 19 browser checks. Set-up: `docs/RUNNING.md` §3t.

## Unreleased – squad on the website (branch `phase2/squad-consent`, migration 0041, release 0.29.0)
- **Players decide:** a new **"On the club website"** section in My profile, with **"Show me on the club website"** and "Remove me". The database always had this consent, but nobody could set it, so the squad was empty. It says what is shown: name, shirt number, position, nationality, photo, league goals and games.
- **Palloliitto players:** the sync (button and nightly) also stores the club's registered players and their league statistics. It keeps only the id, name, shirt number, position and statistics, never birth year, nationality or licence, and never other teams' players. Admins and coaches can read them.
- **Admin → Palloliitto players:** link each one to the app player. A same-name player is suggested, nothing is linked until you save, and each app player can be linked once. It shows how many are linked and shown, each player's goals and games, and who is on the website.
- **Website, team page:** consenting players with "7 goals · 18 games · 2026" from the latest public league season, or a note that players appear once they choose to.
- **Fix:** the team page was built once and never refreshed, so a player's choice or new statistics needed a redeploy. It now refreshes every minute.
- **Fix:** the league card said "the reason is shown above"; it now says "below".
- Privacy policy: the public squad and the Palloliitto player list are described exactly, in four languages.
- 17 database checks, 3 new sync tests, 20 browser checks. Set-up: `docs/RUNNING.md` §3s.

## Unreleased – "Update the league table now" in the admin (branch `phase2/admin-sync-button`)
- **Admin home → League table (Palloliitto):** shows the club's position, for example "Afro Foot Club: 10. of 12 · 14 points (Miesten Nelonen, 2026)", and the last update or why it failed. **"Update the league table now"** runs the Palloliitto sync right away, as the signed-in admin.
  - It needs only `TORNEOPAL_API_KEY` in the app's Vercel project: no service key and no cron secret. Admins' own rights already allow writing league data.
  - Clear messages for a missing or refused key and for missing settings. A failed update keeps the previous table.
- The sync's database code is shared (`packages/federation/src/supabase.ts`) by this button and the website's nightly route. No database changes.

## Unreleased – sync key details (branch `phase2/fed-key-details`)
- When Supabase refuses `SUPABASE_SERVICE_ROLE_KEY`, the sync's answer adds safe facts about the value, never the key itself: its length, stray spaces or quotes, its role, and whether its project matches `NEXT_PUBLIC_SUPABASE_URL`. A value that isn't an API key (the JWT Secret) is named as such.
- A key pasted with a space or line break around it now works.

## Unreleased – clearer sync messages (branch `phase2/fed-sync-diagnostics`)
- `/api/federation-sync` now says what is wrong instead of answering "disabled" whenever it can't read its settings:
  - the public (anon or publishable) key put in `SUPABASE_SERVICE_ROLE_KEY`
  - the settings couldn't be read (wrong key or project)
  - no settings row (migration 0040 not run in this project)
  - no team configured
  - "disabled" now only means the setting is switched off, with a pointer to `docs/RUNNING.md` §3r
- No database changes.

## Unreleased – league table and results from Palloliitto (branch `phase2/federation-sync`, migration 0040, release 0.28.0)
- **Home page, Standings:** the real league table from the Palloliitto results service: Miesten Nelonen, group 4, 2026, Afro Foot Club highlighted. It's marked "final table" once the club has no games left in it. Next to it are the club's latest five results (league, cup and friendlies). The source line now shows the real update date instead of the fixed "updated 12 min ago".
- **Hero:** "Latest result" shows the newest official result. "Next match" uses the next Palloliitto fixture when none is entered in the app.
- **Off-season:** last season's final table stays until the new season's first games are played. The 2027 season (Miesten Vitonen, group 2) takes over by itself.
- **Fix:** an away game's score was shown in the wrong order next to the team names. Now it's always home team first, with the score in the same order.
- **Sync job:** `/api/federation-sync` runs daily via Vercel Cron and only with `CRON_SECRET`. It needs `TORNEOPAL_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` (all server-only). Every run is in `sync_runs`, errors never contain the key, and a failed run keeps the existing data.
- **Database (0040):**
  - Competitions have a season, a kind (league, cup or friendly) and a group name, and are public by default; an admin can still hide one.
  - Teams have an `is_club` flag.
  - The public views carry these fields.
  - The club's team (35118195) is set in the settings.
- **Tests:** 16 tests of the mappers and the sync, against trimmed real answers with no player, referee or official data; 17 database checks; 16 browser checks. Set-up: `docs/RUNNING.md` §3r.

## Unreleased – trainings and games from Admin → Events (branch `phase2/admin-sport-events`)
- **Admin → Events:** the event type list now starts with **Training**, **Game (league)** and **Friendly game** (grouped as "Trainings and games"), then the other events.
  - They are saved exactly like the coaches' own trainings and games, so they appear in the team's calendar, on the coach's pages and, for public teams, on the website.
  - A training or game needs a team, and starts and ends on the same day.
  - **Training:** title, start and end, meeting time and point, place, and a focus (the description, up to 200 characters).
  - **Game:** opponent, home or away, division (required for a league game), kick-off, place. It gets the standard pre-game protocol: meeting 90 minutes before unless a meeting time is given, then warm-up and briefing.
  - Fields that don't apply hide themselves; for a game, that's the end time, end date, description and "on the website".
- New **"Trainings and games"** list on the same page: the next trainings and games of all teams. Attendance and line-ups stay on the coaches' team pages.
- Coaches' own event form is unchanged; they keep their training and game forms on the team page. No database changes.

## Unreleased – home page: fixtures placeholder, 100+ players (branch `phase2/home-placeholders`)
- **Next match placeholder:** when no game is scheduled (off-season, or fixtures not published yet), the hero slide and the "Next match" section say *Fixtures coming soon: league games and pre-season friendlies will appear here as soon as they are confirmed*, with **View calendar** and **Apply for a tryout**. As soon as a game is scheduled in the member app, it replaces the placeholder (within a minute).
- **Hero:** "100+ players" instead of "102+", in the number and in the intro text, in all four languages.
- No database changes.

## Unreleased – player guide on the admin and coach pages (branch `phase2/player-guide`)
- **Player guide card** on the admin and coach home pages: a one-page PDF for players (create an account, sign in, agree to the Code of Conduct, sign the contract, pay the fee) in English, Finnish, French and Arabic.
  - One download button per language (the viewer's own language is highlighted) and **Copy link** to paste the guide's address into WhatsApp or an email.
  - The PDFs (`apps/app/public/guides/player-guide-<lang>.pdf`) hold no personal data and open without signing in, so players can read them before they have an account.
- `scripts/player-guide/`: the guide's text and the steps to rebuild the PDFs after a change (fonts Figtree and Cairo, as on the website). A rebuild fails if a language no longer fits on one page.
- No database changes.

## Unreleased – green Sign in button (branch `phase2/menu-signin`)
- The green **Join the club** button is removed from the header and the phone menu; **Sign in** (to the member app) is now the green button. Join the club stays in the *Join us* menu and on the home page.
- Phones: the header shows the logo, the green Sign in button and a ☰ menu button (the word "Menu" appears from 640 px). Below 360 px the logo is shown without the club name, so the header fits small phones in all four languages.
- No database changes.

## Unreleased – search engines and visitor statistics (branch `phase2/seo`)
- **Every page has its own title and description** in en / fi / fr / ar (for example "Rejoindre le club · Afro Foot Club"); the home page is "Afro Foot Club – football club in Helsinki".
- **News articles** use their headline, summary and cover picture in Google results and in link previews, with article data for Google.
- **Link previews** on Facebook, WhatsApp, LinkedIn and X: a club picture (`og-image.jpg`, 1200×630) for every page.
- **Languages for Google:** each page lists its four language versions (hreflang) and its own canonical address, so the versions are not treated as duplicates and searchers get their language.
- **`/sitemap.xml`** (11 pages and every article, in 4 languages, refreshed hourly) and **`/robots.txt`**; preview deployments are not indexed.
- **Structured data** about the club (sports organisation, logo, contact, Helsinki).
- **Visitor statistics:** Vercel Web Analytics (cookie-free; enable it in the Vercel dashboard). The privacy policy explains it and now also lists Twilio (sign-in codes by text message).
- **Fix:** the News page heading read "أفرو" in Arabic and "News" in French; it now uses the menu word.
- Set-up steps, including Google Search Console: `docs/RUNNING.md` §3p. No database changes.

## Unreleased – website menu with sub-menus (branch `phase2/web-menus`)
- **Four menus instead of twelve links:** Teams ▾ · Matches ▾ · Club ▾ · Join us ▾, then the language, Sign in and a green **Join the club** button. The black top bar is gone; the logo leads home.
  - Teams: Men, Women, Juniors. Matches: Calendar, Results & standings. Club: News, Sponsors & partners, Contact. Join us: Join the club, Book a try-out, Membership & fees, Pay my fee.
  - Each entry has a one-line description, so visitors know what they will find. The menu holding the current page is highlighted.
  - Click or Enter opens a menu; arrow keys move through it; Esc or a click outside closes it.
- **Phones:** Join and ☰ Menu in the header; the menu opens full screen with fold-out groups, Join the club, Sign in and the four languages.
- **Footer** lists every page (now also Women and Juniors).
- Text in en / fi / fr / ar (Arabic opens the menus from the right). No database changes.

## Unreleased – news from the old website (branch `phase2/news-import`)
- **All 37 articles from the old WordPress site** (2021 – March 2026), with their original dates, text, emoji, links, headings, quotes and pictures.
  - `supabase/content/news_import_old_site.sql`: run once in the SQL Editor. Safe to run again: existing articles are left as they are.
  - Pictures (49, resized for the web, 7.5 MB) are part of the website (`apps/web/public/news/<article>/`), so they keep working after the old hosting is cancelled.
  - Videos become "Watch the video" links; Facebook tracking codes are removed from links; Facebook emoji pictures become real emoji.
  - `scripts/import-old-news.py` documents and repeats the conversion.
- **Article page** shows paragraphs, line breaks, "## " headings, "> " quotes, **bold**, links (external ones open in a new tab) and pictures.
  - Built from React elements only: HTML in an article is shown as text, and only https and site links or pictures are accepted.
  - Titles and paragraphs follow their own text direction, so English articles read correctly on the Arabic site.
- **News pages refresh every minute** (new or edited articles show without a deploy); the list shows up to 100 articles.
- **Old addresses keep working:** `/2026/03/15/<article>/` → `/news/<article>`; `/category/…` and `/tag/…` → `/news`.
- No migration. 8 new database checks run the import file twice.

## Unreleased – "My profile" tab (branch `phase2/profile-tab`)
- **Player tabs:** Calendar · Membership · My season · **My profile**. The four tabs fit a phone screen; the selected tab is kept in view.
- **My profile:**
  - **Sport details:** team and division, position, second position, shirt number (set by the coach, read-only), preferred foot, height and weight, phone, and the emergency contact with its relation. A missing phone or emergency contact is flagged.
  - Below it: the photo, and the form to edit sport details, phone and the **emergency contact** (relation drop-down).
- **My season:** keeps the match statistics and training attendance; the profile card moved to My profile (with a link).
- No database changes.

## Unreleased – Membership tab order: payments, team's goals, signed documents (branch `phase2/membership-order`)
- **Player → Membership tab, new order:**
  1. **Payments:** summary, how to pay, invoices, payment history.
  2. **Team's goals:** new. The season goals the club wrote for the player's current team(s) (team page "Season and objectives"), or a note while not written yet.
  3. **Signed documents:** the player contract, then the Code of Conduct, under one heading.
- The "please sign / please agree" banners at the top of the player tabs stay, so moving the documents down hides nothing that needs action.
- Links like `/me/membership#conduct` still work. No database changes.

## Unreleased – emergency contact relation list (branch `phase2/emergency-relation`)
- **Player profile → Emergency contact → Relation is a drop-down:** mother, father, guardian, spouse, partner, sister, brother, daughter, son, grandmother, grandfather, aunt, uncle, cousin, other relative, friend, and **Other…** with a text box.
  - A code is stored (`mother`), shown in each reader's language: "(Mother)" for an English coach, "(Äiti)" in Finnish.
  - Relations typed before the list existed still show as written, under "Other".
  - Shown on the player's season page and the coach's team page.
- **Fix:** the help text above the contract template editor (`contract.templateLead`) showed the raw key in every language, because its `{{…}}` field names were not escaped for the message format. It now lists all fields, including the 0037/0038 ones.
- `pnpm i18n:check` now also fails when a message is not valid ICU, so this cannot happen again. New dev dependency `@formatjs/icu-messageformat-parser` in `packages/i18n` (already used by next-intl).
- No database changes.

## Unreleased – rename teams, coach menu "My teams" (branch `phase2/team-rename-coach-menu`)
- **Admin → Teams → a team → "Rename or edit the team":** change the name, group (Men / Women / Junior / …) and this season's division.
  - The new name shows everywhere at once (coach menus, calendars, website, new contracts). Contracts already sent keep the name they were signed with.
  - A name another team has is refused. The team's internal slug follows the name.
- **Coach menu:** Overview, then **My teams** with the coach's teams under it (Afro Foot Club and any others), then Code of Conduct. On computers the teams are a labelled section of the sidebar; on phones a labelled group in the scrolling row. The group is announced to screen readers.
- Menus can now group entries (`NavItem.group`). No database changes.

## Unreleased – amateur player agreement, release 0.26.0 (branch `phase2/amateur-contract`)
- **New default contract template "Player agreement (amateur)":**
  - Players are not paid; they contribute to the team's costs with the membership fee.
  - What the fee includes (league fee per player, training and games, training ground booking, the app, personal development plan) and what it doesn't (player insurance, player licence).
  - The player buys their own licence, with a link to the licence and insurance prices on the website.
  - A **Fee exemption** section: in rare cases the board may reduce or waive a player's fee for financial reasons, on a proposal from the coach or team manager, kept confidential.
  - The club's and player's obligations are adapted to match.
- **Admin → Contracts → Automatic contracts:** "Membership fee for the season" and the two lists **includes / does not include** (one item per line, prefilled) replace the old fee fields.
- The earlier template is kept (not default). Drafts made before can be updated with "Fill in again from the template".
- **Migration 0038 (run once in the SQL Editor):** new default template, settings lists; 11 new database tests.

## Unreleased – team page without migration 0037 (branch `phase2/teams-page-fallback`)
- The admin team page showed "404 – This page could not be found" when migration 0037 had not been run yet: it asked for the new objectives column. It now opens without the "Season and objectives" box until the migration is in. Automatic contracts likewise leave that line as a blank. No database changes.

## Unreleased – automatic player contracts, release 0.25.0 (branch `phase2/auto-contracts`)
- **Contracts are created when a player joins a team:** approve with a group, bulk "add to a team", or the team page picker. Each player without a contract for the period gets one from the template. The team, season, the team's **Season and objectives** and the club's **fee lines** are filled in.
- **Default "Create and send":** the player gets the "Read and sign" banner straight away. A contract stays a **draft** instead when something is missing (the team's objectives, a fee line, or the player has no app account to sign with). The admin is told how many were sent and how many wait, with a link to the drafts.
- **Admin → Contracts → Automatic contracts:**
  - choose create and send / create as draft / do nothing
  - choose the contract length
  - write once: the fees the club pays, the maximum yearly fees, and the volunteer-event alternative
- **Team page → Season and objectives:** printed in that team's contracts; warns while it is empty.
- **Drafts:** a "Fill in again from the template" button picks up objectives and fees written after the draft was made. The manual "New contract" form fills the same fields.
- **Migration 0037 (run once in the SQL Editor):**
  - `team_seasons.objectives`
  - the private setting `contracts`
  - the template's four `[[…]]` blanks become `{{season_objectives}}`, `{{club_fees}}`, `{{max_fee_per_year}}`, `{{volunteer_amount}}` (only the exact original blank texts are replaced)
  - 10 new database tests
- `supabase/remove_demo_users.sql` also deletes the demo players' contracts.

## Unreleased – sign-up errors in the server log (branch `phase2/signup-logging`)
- When Supabase refuses a sign-up or a text-message code (for example an SMS provider set up wrongly), the app writes Supabase's own error code and message to the server log (Vercel → Logs → `[signup]`). Phone numbers in provider messages are replaced by "[number]". What members see is unchanged.

## Unreleased – approve into a group, bulk actions, player picker (branch `phase2/bulk-roster`)
- **Admin → Members:**
  - **Waiting for approval** panel at the top. Each new account has a **Group** choice: the current season's teams, grouped Men / Women / Junior (Other for the rest). Approving puts the player straight into that team, creating the player record from the account name.
  - **Bulk actions:** tick members in the list (or "Select all on this page") and choose "Approve and add to a team", "Add to a team" or "Approve". The bar shows how many are ticked. The result says how many were approved, added, already in the team, or skipped (not a player, no name, or not yours to manage).
  - Cleaner rows: ticked rows are highlighted, and badges stay on one line.
- **Team page:** the single "Add a player" drop-down is replaced by a **player picker**. Search by name, tick several (also across searches), "Select all shown", and "Add N selected". Players without an app account are marked. Shirt numbers and captain are set in the roster afterwards.
- No database changes: admins already manage players and rosters (RLS admin_all).

## Unreleased – Code of Conduct jump links, invoices after contract and consent, release 0.24.0 (branch `phase2/invoice-consents`)
- **Jump links in the Code of Conduct:**
  - The "Please read and agree" reminder now opens the Code of Conduct at the **players' section** (`#players`); coaches land on the coaches' section (`#coaches`).
  - A contents box at the top offers "Go to the players' section", "Go to “I agree”" and a list of every section.
- **Invoices only after the contract and the Code of Conduct:**
  - A player's membership invoice is issued only once the player has signed a contract that covers the invoice date and agreed to the current Code of Conduct. The player's signature is enough; the club's countersignature is not needed.
  - The membership keeps its invoice date, so the first run after the player has done both invoices that period. Nothing is skipped.
  - Admin → Invoices lists who is waiting and what is missing, with a link to the player's contracts.
  - The rule can be switched off in Billing details (on by default).
- Admin → Contracts accepts `?player=` to show one player's contracts, with that player chosen for a new contract.
- **Migration 0036 (run once in the SQL Editor):** `app.invoice_hold`, a new `app.generate_due_invoices` with the rule, `public.invoice_holds()` for admins, and the billing setting `require_consents`. 22 new database tests.

## Unreleased – lineup style first on phones (branch `phase2/board-mobile-order`)
- Coach match page, lineup board: on phones and tablets the lineup style panel (style, formation, description) now comes before the starting XI pitch, then the players. Wide screens keep the pitch on the left with the style panel and players on the right. The order is the same for keyboard and screen-reader users. No database changes.

## Unreleased – create an account, by email or phone, with a football robot check, release 0.23.0 (branch `phase2/signup`)
- **Create account** on the sign-in page, which opens the new `/signup` page: first and last name, email and password (confirmation link by email), or a **phone number** with a 6-digit code by text message. Google and Facebook remain below. New accounts wait for the club's approval, as before.
- **Sign in with a phone number** (`/login/phone`) for members whose account uses a phone number. Answers never reveal whether a number or email already has an account.
- **Football robot check** on both sign-up forms: "Tap the whistle" among six football pictures (ball, boot, whistle, goal, cone, shirt, trophy, corner flag, goalkeeper glove) in a random order.
  - The challenge is signed with `SIGNUP_CHECK_SECRET` and checked on the server, with a time window.
  - A hidden honeypot field catches form-filling robots.
  - Keyboard and screen-reader friendly (radio buttons), translated.
- "I have read the privacy policy" is required to create an account.
- Phone and email tabs appear only when Phone is switched on in Supabase.
- Admin → Members finds phone accounts by number and marks them. My account shows the sign-in phone when there is no email.
- **Migration 0035 (run once in the SQL Editor):** `profiles.email` is optional, but every profile needs an email or a phone. New accounts take their phone (with country code) from Supabase Auth. 10 new database tests.
- Setup: RUNNING §3k (`SIGNUP_CHECK_SECRET` on Vercel; optional SMS provider in Supabase).

## Unreleased – events, meeting times, website calendar, release 0.22.0 (branch `phase2/events`)
- **Meeting time and place everywhere:** training, games/friendlies and the new events take an optional meeting time (same day, at most 6 hours before) and meeting point.
- **Places:** choose a saved place or add a new one in the form (name, address, city, Google Maps link). "Find it on Google Maps" searches for what was typed; without a pasted link, a Google Maps link is made from the address. Players get the link in their calendar.
- **Other events:** team meetings, social events, tournaments and camps (up to 14 days). Coaches add them for their teams on the team page; admins add club-wide or team events under **Admin → Events**, which also lists the saved places. Cancel and restore.
- **One calendar, two places:** every training, game and event marked "Show on the club website" (on by default) appears on the new website **Calendar** page within a minute, with All / Games / Training / Events filters and "Open in Google Maps". No need to enter anything twice. The home page's next match and results also refresh every minute now, instead of only at deploy.
- Players see events (with type, meeting and details) and training meeting times in their Calendar tab.
- **Migration 0034 (run once in the SQL Editor):** training meeting time, point and website switch; table `club_events` with RLS (admins all; coaches only their teams; members read their own team's and club-wide events); `team_schedule` includes events; view `public_schedule` for the website (public teams only, no meeting points). 35 new database tests.

## Unreleased – lineup before protocol, faster-feeling tabs (branch `phase2/match-order-nav`)
- **Match day order:** on the coach's match page the lineup board now comes first and the pre-game protocol after it (section links too). In the player's calendar the lineup comes before the protocol times.
- **Lineup for players:** once the coach publishes, players see the lineup on a pitch (shirt numbers and surnames, captain, their own marker as "You") and the bench. It is open in the "Next up" card and folded in the month list. Until then, upcoming matches show a placeholder: "Lineup coming soon". Names come from the existing team roster view; teammates' photos stay private. No database changes.
- **Tabs answer at once:** the tapped tab (player tabs, coach and admin menus) is highlighted straight away with a small spinner, a thin green bar runs at the top of the screen, and the page being left dims until the new one arrives. Press effect on tabs.
- **Faster calendar:** the player's Calendar tab now reads its data in two parallel rounds instead of five one after another.
- `supabase/remove_demo_users.sql` also removes demo players from match lineups (it failed when a demo player was in a lineup).

## Unreleased – language drop-down and home link (branch `phase2/lang-home`)
- **Language:** the website and the member app now share one language drop-down (globe, the language's own name: English, Suomi, Français, العربية) instead of four small pills that did not line up. Choosing a language switches at once; on the website you stay on the same page. Without JavaScript a "Change" button (app) or the old links (website) still work.
- **Back home:** on player, coach and admin pages the club logo and area name (My Afro Foot / Coaching / Admin) link back to that area's main page from anywhere, including My account. The member's name still opens My account.
- No database changes.

## Unreleased – pitch lines watermark (branch `phase2/pitch-watermark`)
- Faint pitch markings (design canvas "Page watermarks", option A) behind every signed-in page: player, coach and admin. A sideways pitch on wide screens, an upright one on phones.
- Decorative only: fixed behind the content, never catches clicks or focus, hidden from screen readers, left out in high-contrast mode and when printing. The sign-in screens keep the ball arcs.
- No database changes.

## Unreleased – privacy policy (branch `phase2/privacy`)
- New page **/privacy** on the website in en/fi/fr/ar: who is responsible, what the website and member app collect, purposes and legal bases (GDPR), what is public, who can see what, service providers and transfers, retention periods, rights, **how to delete your data** (`#delete`, the address Facebook Login asks for), children, cookies (only necessary ones; no analytics), security, changes.
- The club's business ID, address and contact email come from the billing settings (Admin → Invoices), so nothing is typed twice.
- Links from the website footer, the membership and tryout forms (next to the consent boxes) and the member app's sign-in page.
- Draft for the club board to approve. No database changes.

## Unreleased – sign in with Google or Facebook, release 0.21.0 (branch `phase2/social-login`)
- **Continue with Google / Continue with Facebook** on the sign-in page, under the email form. A button only shows once that provider is switched on in Supabase; setup steps in docs/RUNNING.md §3h (the keys stay in Supabase, nothing in the code or on Vercel).
- New route `/auth/callback` finishes the sign-in (PKCE) with the same rules as the password sign-in: new accounts wait for approval as pending players, suspended accounts are refused, players with overdue fees get the payment notice, and the member returns to the page they wanted. An existing account with the same email is the same member.
- **Migration 0033 (run it once in the SQL Editor):** new accounts take their first and last name from the Google or Facebook account (full_name / given_name / family_name). 7 new database tests.
- Messages for a cancelled sign-in, a provider without an email address, and other failures, in all four languages.

## Unreleased – "ball arcs" background (branch `phase2/ball-arcs`)
- New shared background `@afrofoot/ui/ball-arcs` (design canvas option C): passing lines draw themselves between players, a ball travels along each pass and the players pulse. One self-contained SVG (CSS and SVG animation, no JavaScript), decorative (`aria-hidden`), scales to any screen. With "reduce motion" on, the lines stay still and the balls and pulses are hidden.
- **Website:** the home page hero uses it instead of the background video (`/hero.mp4` is still in `public/`, so it can come back).
- **Member app:** sign-in, forgot password, reset password and the public payment page show it behind the card (a tall version on phones, a wide one on larger screens).
- No database changes.

## Unreleased – lineup board, release 0.20.0 (branch `phase2/lineup-board`)
- **Fix:** the chosen lineup style did not reach the lineup formation (the style was saved separately and the board then saved its old formation over it). Style, formation, instructions, plan, lineup, bench, captain and rotation plan are now one board saved in one step.
- **Lineup style drop-down** with the description, shape, line counts and a mini pitch beside the pitch; **format and formation** drop-down grouped 11, 9, 8, 7 and 5 v 5; quick format buttons. Changing style or format keeps the players and re-places them by position. **Migration 0032 (run it once in the SQL Editor):** formations get a size; 18 new shapes for 9, 8, 7 and 5 v 5.
- **Drag and drop** (mouse, pen and touch) from the list or bench onto the pitch, marker onto marker to swap, onto the bench, back to the list; tap-to-place still works.
- **Player cards:** photo, shirt, preferred positions, reply and note, training attendance, season minutes, Call and WhatsApp. **Player photos:** players upload their own photo (shrunk to 512 px in the browser); coaches of their teams can view it (storage policy in 0032).
- **Rotation plan** (coaches only, table `match_rotation_plan`): planned substitutions with planned minutes per player beside their season minutes, for fair playing time; Auto-fill prefers players with fewer minutes; planned changes are offered in the live console.
- **Availability** summary with filters and a reminder message for players without a reply.
- **Export and sharing:** PNG, JPG, Share image (WhatsApp, Spond, … on phones), a 5-second animated video clip (MP4/WebM), copy as text.
- 24 new database tests.

## Unreleased – match day for coaches, release 0.19.0 (branch `phase2/match-day`)
- **Migration 0031 (run it once in the SQL Editor):** pre-game protocol and game plan on matches (times checked to be before kick-off, at most 6 hours before), `save_lineup` to save a whole lineup in one step under the coach's own access rights, and coaches' read access to their players' contracts (never drafts). 29 new database tests.
- **Add matches and friendlies** from the coach's team page, with the standard protocol (meeting 90, warm-up 60, briefing 20 minutes before kick-off). Team page lists matches with live and published badges and recent results; coach home shows the next matches.
- **Match day page:** pre-game protocol (meeting time and place, warm-up, strategy briefing, kick-off; the next step is highlighted); **game plan** with six lineup styles — Balanced 4-4-2, Defensive 5-3-2, Midfield domination 4-1-4-1, High press 4-3-3, Counter-attack 4-5-1, Wing play 3-4-3 — that set the formation and instructions (defensive line, pressing, width, tempo), plus a plan for the players; **lineup builder** on a pitch with auto-fill from positions and replies, swap, bench (up to 12), captain, lineup checks (goalkeeper, players who said no, out of position), copy as text and publish; **live scoreboard** with clock, kick-off / half time / second half / full time, quick buttons, substitutions limited to players on the pitch and unused substitutes, undo, timeline and automatic player statistics at full time.
- **Players** see on each match in their Calendar the protocol times and meeting point, the live or final score, and once the lineup is published whether they start (and captain), are on the bench or not selected, with the style and plan.
- **Coaches** can read their players' contracts (status in the roster, read-only page and PDF) and the Code of Conduct, and agree to it themselves; a reminder shows until they do.

## Unreleased – player contracts, event sign-in/out, how to pay, release 0.18.0 (branch `phase2/contracts`)
- **Digital player contracts (migration 0030, run it once in the SQL Editor):** Admin → Contracts drafts a 1-, 2- or 3-year contract for a player from an editable English template (player, team, dates filled in; `[[…]]` blanks must be completed before sending). Sending locks the text and stores its SHA-256 fingerprint. The player reads it on the Membership tab and signs by typing their full name (checked against their account) and ticking the box, or declines with a reason; an admin countersigns to make it active, and can cancel before that or terminate later. PDF with both electronic signatures for the player and admins. Confidential: coaches and other players cannot read contracts. Only one live contract per player for the same dates. Reminders: a banner for the player, a count on the admin overview and in the menu. 39 new database tests.
- **Sign in / out of events (migration 0029):** "I'm in" / "I'm out" with an optional note on every training, match and friendly in the player's Calendar, saved in place without leaving the page (also works without JavaScript). Answers close when the event starts or if it is cancelled; the answer time is set by the database. Coaches see in / out / no reply on each training, and a new **Upcoming matches** list on their team page with who is in or out and why. 17 new database tests.
- **How to pay (fix for the broken payment link):** "See payment options" now opens a **How to pay** section on the Membership tab with the club's IBAN and BIC and, for each open payment, the reference number, amount, due date and the Finnish virtual bank barcode, each with a Copy button. Blocked players get a public **/pay** page in the app instead of a link to the public website.
- The invoice QR code opens the Membership tab.

## Unreleased – player tabs and Code of Conduct, release 0.17.0 (branch `phase2/player-tabs`)
- **Player page tabs:** **Calendar** (every training, match and friendly of the player's teams, one month at a time with previous / next, grouped by day in Helsinki time, a "Next up" card, cancelled events struck through, place with map link), **Membership** (Code of Conduct, payments, invoices, payment history) and **My season** (season stats, training attendance, player profile). Team, position and shirt stay in the header above the tabs.
- **Code of Conduct (migration 0028, run it once in the SQL Editor):** `conduct_versions` (the club's Code of Ethics, version 2027, full text plus PDF) and `conduct_consents` (one per player and version). Players read the text and tick "I have read … and agree" — only for the current version and only for themselves; consent cannot be changed or deleted afterwards. 20 new database tests.
- **Flags:** players who have not agreed see a banner on every tab. Admins see the count on the overview with a "See who" link, a "not agreed" filter and a badge in Members, and a badge in team rosters; coaches see the badge in their rosters.
- The invoice PDF's QR code now opens the Membership tab.

## Unreleased – invoices for players and admins (branch `phase2/invoice-views`)
- **Player page:** a **My invoices** section right under the payment summary: one card per invoice with number, the months it covers, amount, due date or paid date, status (open, overdue, paid) and a large **Open invoice (PDF)** button.
- **Admin → Invoices:** search by player name or invoice number, filter by status (open, overdue, paid) and month issued, 25 per page with paging, totals (count and euros) for open, overdue and paid that follow the filters; click a player to see only their invoices. Mark paid keeps the filters.
- **Admin → Members:** an **Invoices** link under each member who has a player record, opening their invoices.
- No database changes.

## 0.16.0 automatic membership invoices (merged in #21)
- **Database (migration 0027, run it once in the SQL Editor):** `payment_lines` (invoice rows; players read their own, admins all), a public `billing` setting for the club's invoice details, `app.generate_due_invoices()` and a nightly `pg_cron` job (04:15 UTC). An invoice covers one plan period — one line per month (12 for a yearly plan, like the club's current invoices), one line for a season — and the membership's next invoice date moves on, so a period is never invoiced twice. Nothing is issued while the IBAN is missing. 27 new database tests.
- **Invoice PDF** (`/invoices/<id>`), one A4 page in the layout of the club's existing invoices: logo and payer, invoice details, lines and totals, company band and Finnish bank transfer slip with **valid reference number** and **bank barcode** (version 4, Code 128 C, checked by decoding), plus a QR code and link to the player's page. Opens only for the player it belongs to and for admins.
- **Admin → Invoices:** readiness and "Create due invoices now", latest invoices (PDF, Mark paid), memberships of the current season (add, stop / resume automatic invoices), plans (add, activate / deactivate), club billing details (IBAN and business ID validated).
- **Player page:** "Invoice (PDF)" next to each invoice in the payment history.

## Unreleased – coach area: teams, training schedule, attendance (branch `phase2/coach`)
- Coach home: my teams this season (also in the navigation), a to-do list of past sessions still waiting for attendance, and the next sessions. A coach without a team sees how to get assigned.
- Team page: training schedule (planned, done, cancelled) and **Add training** (date, start and end in Helsinki time, place, focus, optionally weekly for up to 20 weeks); roster sorted by shirt with position, each player's attendance % this season (excused not counted), emergency contact, and **Call** / **WhatsApp** buttons.
- Session page: mark attendance with large buttons (present, late, absent, excused, not marked), **All present** in one tap, works without JavaScript; players who joined after the session was planned are included; marking opens on the session's day; a marked session counts as done; cancel a session.
- Everything is limited to the coach's own teams by the database (app.coaches_ts); forged team, session, player or value is refused. Players see the result in their Training this season figures.
- Accessibility: sticky action bars no longer hide focused or scrolled-to fields (scroll-padding).
- No database changes.

## Admin teams and roster (merged in #18)
- Admin **Teams**: seasons (add, make current — one at a time), teams per season (name, category, division; an existing team with the same name is reused), player and coach counts.
- Team page: roster with shirt number (1–99, unique among active players), position and captain (one per team); remove keeps history (leave date) and re-adding reopens the row; former players listed. Coaches and staff: assign members with the coach role (role and optional title), remove.
- Members approved as players get a player record automatically when first added to a team; coaches get a staff record when first assigned. A member without a name is refused with a clear message.
- Demo script assigns the demo coach to the sample team.
- No database changes (admin_all policies and the audit trigger cover these tables).

## Player portal: sport profile, season stats, training (merged in #17)
- Player home: position and shirt number; **This season** (games played, goals, assists, minutes, cards, clean sheets for goalkeepers, last 5 matches with score) from `match_player_stats`; **Training this season** (attended, missed, excused, attendance %, late arrivals) from `session_attendance`; **My player profile** card with missing details flagged.
- `/me/profile`: preferred foot, height, weight, phone (WhatsApp, with country code), emergency contact (name, relation, phone). Position is shown but stays with the coach (database: `app.restrict_columns`). Players' phone now lives here (`player_private`, visible to their coaches), so the Account page hides its phone field for players.
- Forms keep what was typed after a validation error (player profile and account).
- Demo script adds sport data on the sample season: positions, a phone and emergency contact, match stats and 8 training sessions with attendance.
- No database changes.

## Member app, part 3: player page and account (merged in #16)
- Player home (`/me`): team, paid / still owed / overdue totals, a clear status message (all paid, amount and next due date, or overdue with the date sign-in will be blocked), the club's exemption if any, a "See payment options" button to the public Membership page, and the payment history. Data comes from `my_payment_summary()` and `my_payments` (migration 0022), which only return the signed-in player's own payments.
- Account page (`/account`, all roles; open it by clicking your name in the black bar): edit first and last name, phone (with country code, stored as +358…) and language; change password. Role, status and email cannot be changed here (database trigger).
- Phone layout: wide tables scroll inside their card instead of widening the page (also on the admin Members and Audit log pages).
- `supabase/demo_users.sql` now adds sample payments (one up to date, one overdue inside the grace period, one fully paid); the removal script deletes them too.
- No database changes.

## Member app, part 2a: admin user management (merged in #14)
- Admin area gets a sidebar: Overview (active, pending and suspended counts, members per role, pending approvals), Members and Audit log.
- Members: search by name or email, filter by role and status, approve pending accounts, suspend and reactivate, change roles. Club administrators manage coaches and players; only a super administrator manages administrator accounts; nobody changes their own account here. The database trigger `guard_profiles` and RLS enforce the same rules.
- Audit log: every change, newest first, with who, what and old → new values (redacted fields shown as private). Read-only.
- No database changes.

## Member app, part 1 (merged in #13)
- Member app (`apps/app`): sign in with email and password, sign out, password reset by email, and role-based routing: super and club administrators → `/admin`, coaches → `/coach`, players → `/me`. Other areas send a member back to their own.
- Pending and suspended accounts are refused with a message. Players blocked for overdue fees (hook from migration 0022) see "Sign-in blocked" with a link to the public Membership page, also when an open session's token refresh is refused.
- Language follows the profile (saved when the member switches), or the browser language when signed out. English, Finnish, French and Arabic (right to left).
- Validation with zod on the server (password 10–72 characters, as Supabase Auth). The reset form never reveals whether an account exists, and `?next=` only accepts paths on this site.

## 0.16.0 – 2026-11-15
- Fix: loading a saved or preset lineup no longer overrides the chosen lineup style, and the style description always matches the pitch.
- Lineup style is a drop-down (grouped 11 v 11, 9 v 9, 7 v 7, 5 v 5) with its description, shape and line counts shown beside the pitch. Changing style keeps the players and re-places them by position.
- Drag and drop: from the player list or bench onto the pitch, marker onto marker to swap, onto the bench to remove.
- Rotation plan with planned minutes per player, availability (RSVP) summary and filter, live match clock, JPG download and share (WhatsApp etc.). Video clips are not included.
- Warning colours no longer use yellow.

## 0.15.0 – 2026-11-13
- Typeface changed from Nunito to **Figtree** (round, modern, easy to read) for all Latin text and headings, the lineup page and the exported lineup image. Arabic stays Cairo.

## 0.14.3 – 2026-11-13
- Fix: the "Player enrolment" title uses the same green as the other section titles.

## 0.14.2 – 2026-11-13
- Join page: "Apply for a tryout" and "Player enrolment" are collapsible cards (closed by default, opened by links such as "Enrol" or "Apply for a tryout"); the enrolment description now sits under its title.
- Enrolment nationality is a country list (common countries first, then all countries in the visitor's language) stored as an ISO code; shown in the summary step (migration 0025).
- Birth-date calendar restyled: dark panel with clearly visible month, year and arrow controls.
- FAQ "How much is membership?" now reads: 20 € a month; choose monthly, quarterly or yearly; pay by MobilePay, wire transfer or invoice.

## 0.14.1 – 2026-11-13
- Lineup: realistic grass pitch; each player is a shirt in the team colour (goalkeeper in a contrasting colour) with the player's photo above the number. Photos also appear in the player pool and in the exported image. Without an uploaded photo a placeholder portrait is shown.
- Birth-date fields: selectable calendar with month and year pickers (language-aware, keyboard accessible, no future dates).
- Phone fields: country code required (e.g. +358 40 123 4567) with live formatting and validation; the database enforces it for new and changed numbers (migration 0024, constraints `*_e164`, NOT VALID so old rows are untouched until cleaned and validated).

## 0.14.0 – 2026-11-13
- Lineup builder: auto-fill XI (position and availability aware), player availability (available/late/injured/away), search and position filters, substitutes strip, live lineup check (goalkeeper, shape, out-of-position, unavailable players, captain, bench), tactic arrows, undo/redo, kit colour and pitch style, names toggle.
- Saved lineups with private coach notes (`lineup_templates`, coaches of the team and admins only), image download and copy-as-text for sharing.
- Fix: player markers on the pitch were squashed by a hero-slider style.

## 0.13.0 – 2026-11-13
- Players see their payment status (paid / still owed / overdue, history) on their own page (`my_payments`, `my_payment_summary()`).
- Sign-in is refused for players whose fees are overdue beyond a grace period (default 14 days), via the Supabase `custom_access_token_hook`; admins can toggle the policy, set the grace period and exempt players (`fee_policy`, `set_fee_exemption`, `fee_overview`).
- Preview: player payments card, blocked sign-in message, admin fee policy card.

## 0.12.2 – 2026-11-13
- Membership: insurance prices per year by age/status (born 2020+: 10 EUR, born 2015: 70 EUR, born 2009–2011: 230 EUR, adult amateur 395/150 EUR, contracted amateur 695/325 EUR). Rows are flagged "To verify" until checked against the federation table (`federation_fees.verified`).
- Removed the claim that under-12s are covered for free.

## 0.12.1 – 2026-11-13
- Fixed: insurance options for ages 20–69 were not listed (only a reference to 12–19). Broad, narrow and optional leisure cover are now shown for 12–19 and 20–69, with the adult-league note for 20–69.

## 0.12.0 – 2026-11-13
- Membership page: included = league fee per player, training and games, training ground booking, the app, personal development plan; not included = player insurance, player license.
- Federation fees by age (player license 2026: 27 / 43 / 53 EUR, insurance options per age) with an age selector; stored in `federation_fees` (admin-editable, `verified` flag). Prices are indicative until an admin verifies them on palloliitto.fi.
- How to pay: MobilePay, bank payment via Paytrail (provider added), invoice request form with membership options (`invoice_requests`).
- New Sponsors page: current sponsors with descriptions, sponsor packages (`sponsor_packages`), how-to steps and an enquiry form; menu and footer link to it.

## 0.11.0 – 2026-11-13
- New public Team page listing the men's, women's and junior teams (men's squad cards live here).
- Join the club page now contains the tryout form and the player enrolment wizard (before the questions); the separate Enrol page and the front-page tryout form are removed.
- Membership: included = team training, jersey and training bibs without personal name, the app; not included = player license, training ball, other training kits, shoes, socks, warm-up suits, drinking bottle.
- Fixed: "Back to top" label had been overwritten by "Upcoming." in 0.9.1–0.10.0.

## 0.10.0 – 2026-11-13
- Separate public pages: Enrolment (own page with header and footer), Membership, Join the club, Contact; main menu and footer link to them (Home, News, Team, Membership, Join, Sponsors, Contact).
- Membership fees set to 20 EUR / month, 60 EUR / quarter, 240 EUR / year (migration 0017).
- Fixed: the enrolment page rendered underneath the front page in the preview.

## 0.9.1 – 2026-11-13
- Player enrolment removed from the front page (the "Want to play?" block); it is reached from the new "Join" menu item and from the team pages.
- New Women and Juniors pages marked "Upcoming." with sample details (age group, training, venue, coach, season start) to be filled in later.
- "Play with us!" band moved down 24 px.

## 0.9.0 – 2026-11-13
- Hero: dark video slider with four slides using current club data (club intro, next match + countdown, latest result, open training / tryout); pause, arrows, dots, swipe, keyboard, reduced-motion aware.
- Version history: release log (`app_releases`, super admin writes, admins read) and revision history with restore for pages and news (`content_revisions`, `restore_revision()`).
- Public footer shows the current version (`public_app_version`).

## 0.8.0 – 2026-11-13
- Rounded typeface (Nunito), pill buttons, soft cards.

## 0.7.0 – 2026-11-12
- Big-club editorial design (two-tier menu, results/standings modules, tiles, values footer).

## 0.6.0 – 2026-11-10
- Saved locations, event types (practice/game/friendly + division), route guide, enrolment page.

## 0.5.0 – 2026-11-06
- Training schedule, admin ratings, MVP voting (published after 24 h), profile with required photo.

## 0.4.0 – 2026-11-02
- Tryout form, membership plans (monthly/quarterly/yearly), MobilePay / wire / invoice.

## 0.3.0 – 2026-10-28
- Arabic (RTL), lineups, live match events.

## 0.2.0 – 2026-10-24
- English/Finnish/French, design system.

## 0.1.0 – 2026-10-20
- Database, roles, row-level security, audit log.
