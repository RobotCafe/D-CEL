# Changelog

Everything done on the D-CEL site, newest first. Each entry says what changed and why, including setup
done outside the code (Firebase, Vercel, DNS). Phases follow the Build Brief in `dcel-handoff/docs/`.

## Still to do

Everything waiting on a person or a decision, gathered from the entries below. Tick items off here as they land.

**Zeffy** (HANDOVER.md, "Zeffy and the check-in app")
- [ ] **Zeffy API key.** Only the Zeffy account admin can create it: ask the ED. Zeffy → Settings → Integrations →
      API keys, in the DICES organisation that holds "3D print fees"; put it in Vercel as `ZEFFY_API_KEY` (sensitive)
      and redeploy. Until then, payments cannot be checked or matched automatically.
- [ ] Add the webhook in Zeffy, pointing at `/api/zeffy/webhook` with `ZEFFY_WEBHOOK_KEY` (already in Vercel).
- [ ] Create the membership campaign with its tiers, and set its id and tiers in Settings → Money.
- [ ] Test matching with a real print-cost payment once the key is in.

**Firebase**
- [x] Storage bucket, CORS and storage rules: done 2026-12-08 (see "Setup" below).
- [ ] Backups: none, to stay free. Decide whether to accept a small cost for scheduled backups, or add a free
      "download everything" button in Admin so an admin can keep a copy on a DICES computer.

**Email**
- [ ] Decide how email is sent: move denman.app's DNS to Cloudflare (keeps Resend and the forwarding), or use
      Postmark or Brevo with Namecheap DNS. Until then emails go to the server log. Hold off on DNSSEC until decided.
- [ ] Rotate the Resend API key (it was shared during setup) before putting it in Vercel.

**At the space** (`bridge/README.md`)
- [ ] A bridge computer, fixed addresses from the school's IT admin, Moonraker confirmed on the K2s, Shelly plugs.
- [ ] Check the bridge against the real printers and plugs.

**Content and review**
- [ ] The review group to check the draft pages: design rules, starter pack.
- [ ] CFEC (and DICES and the school) to confirm the partnership wording now in the footer. The logo lockups with
      the credit line (in `media/dcel-logo-set/`) wait on the same confirmation; the site uses only the mark.
- [ ] Waiver: lawyer or insurer review (its draft note and "[Details to confirm with the insurer.]" are still shown).
      The terms still say "[Wording to be reviewed by a lawyer or the insurer.]" under "What we do not print".

**Ownership**
- [ ] Move the GitHub repo, Vercel project, Firebase project and Resend to DICES accounts (HANDOVER.md).

**Open decision**
- A public 3D preview on the printer view was left out for privacy; add it only if the group wants it.

## Setup

### 2026-12-08

**Setup outside the code**
- **File storage turned on.** Enabled the Cloud Storage and Cloud Storage for Firebase APIs and created the project's
  default bucket, `dcel-denman.firebasestorage.app`, in US-EAST1 (the project was already on the Blaze plan). Done
  from the owner's signed-in Firebase CLI, at the owner's request.
- CORS set with `scripts/set-storage-cors.mjs` (the site, its Vercel address and localhost may upload and read).
- `storage.rules` deployed: only resized photos of objects are public; nothing else can be read or written from a
  browser.
- Scheduled Firestore backups were set up (daily and weekly) and then **removed the same day, before any ran**: the
  site must be entirely free, and Firestore backups have no free allowance. HANDOVER.md explains this and has the
  commands to turn them back on if a small cost is ever accepted.
- **Checked**: a signed upload from the site's address worked and showed the CORS header; a public read of a print
  file was refused (403); the test file was deleted. Photo and print-file uploads now work; there is no switch to turn
  on.

## Content and wording

### 2026-12-07

**Fixed**
- **Footer disappearing.** The footer stays on screen between pages. If you moved to another page before scrolling
  down to it, the scroll-in animation never ran for it again and it stayed invisible. Anything not yet shown is now
  watched again on every page. This is what hid the footer after signing out.
- The sign-up agreement page (`/welcome`) now has the footer too.

**Changed**
- "Terms" added to the public menu, after Starter pack (`/terms`, with each agreement page under it highlighted too).

**Changed**
- **"Committee" is now "the group"** everywhere members read it (pages, statuses, emails, messages, error messages):
  "the review group" or "Review group" where it needs a name, "the group" in sentences. The role is labelled "Review
  group" and the volunteer stage "Vetting". Internal names in the code and database are unchanged.
- **Bursary and privacy contact**: the "How to contact DICES about bursaries" setting is now
  dices.communityprograms@gmail.com (set by Setup, at the owner's request, and logged in the settings history). Email
  contacts now show the address itself: "contact DICES at dices.communityprograms@gmail.com".
- **Starter pack**: every program links to its site. Added Fusion for personal use (Autodesk's free hobbyist licence),
  the Onshape free and education plans, OpenSCAD, Blender, MakerWorld and a Creative Commons licence explainer, and a
  new "Learning and fixing" list: Creality Wiki, Prusa Knowledge Base, Simplify3D's troubleshooting guide, Teaching
  Tech calibration, iFixit and Repair Café, and Objective3D's guide to the ten common printing materials.
- **Design rules**: they are now called soft rules ("send it in anyway and the group will talk it through"). New
  sections: "Try other ways first" (glue, wood, a stock part, the free store or borrowing before printing) and
  "Getting the fit right takes a few tries" (often about three tries; do not be discouraged; print just the section
  that has to fit, or a tolerance strip, before the full print).
- **Photo release**: explains why photos are stored in the United States: the free tier of the hosting (Firebase)
  only offers free storage in US data centres, and Canadian storage would cost money the program does not have.
- **Privacy notice**: opens with the partnership sentence (DICES, the Denman Island Community School and CFEC, each
  linked). The "Draft, to be reviewed" line is removed. Questions go to DICES at the email above.
- **Terms of use**: the "[Details to confirm with the insurer.]" note is removed from "Safety and incidents".
- Agreement versions raised (terms 2, photo release 2, privacy notice 3), so every member is asked to agree again.

**Added**
- **Terms reading view**: each agreement now opens with its intro, an "At a glance" grid of one-line summaries (click
  one to jump to it), and the full text as sections that open and close, with Open all and Close all, a link per
  section (`/terms/terms#showing-up` opens that section) and links to the other agreements. Lists of bold-led points
  (such as the five principles) show as tiles. The terms index shows the four texts as cards.
- **Manifesto on the front page**: the five principles (No experts. Safe to take risks. Process is the product.
  Repair, reuse, steward. Everyone can take part.) float as tags around the battery on wide screens, each drifting
  with the pointer at its own depth, and are spelled out in a dark "How we work together" band right under the hero
  on every screen.

## Navigation

### 2026-12-07

**Added**
- **The D-CEL logo** (from `media/dcel-logo-set/out`): the mark beside the name in the header (one-colour on the
  member, operator and admin colours, like the reversed logo) and in the footer; the sprout grows in on load and
  sways on hover. The app icon is now the browser icon (`icon.svg`, plus a 180px `apple-icon.png`). An admin-set logo
  in Design still takes its place.
- **Front page hero**: the battery-cell illustration beside the heading, floating gently with its leaves swaying and
  turning a little as you scroll; "together." gets a drawn-in filament underline.
- **The hero follows the pointer**: it tilts in 3D towards the mouse anywhere on the page (its shadow falls away
  from it), the leaves lean towards the pointer and perk up as it comes close, and a click charges it: a bounce, a
  green pulse ring, the + flashing and the leaves flicking. On touch screens a tap makes it look that way, then
  settle. Still for reduced motion.
- **Phone hero rolls in**: on phones the cell rolls in from the right edge to its place on the left, uncovering
  "Denman Island, BC · A community 3D printing and repair lab" and a filament line behind it as it passes; the leaves
  sprout once it lands. (It used to float on the right above the heading.)
- **Motion, in the spirit of the Robot Café site but for a print lab** (`SiteFx`):
  - page titles print in layer by layer under a rising nozzle line (public and member pages);
  - cards and sections rise in as they scroll into view, staggered (public and member pages);
  - a print-progress bar along the top of the window shows how far down the page you are;
  - public pages with a mouse: a nozzle cursor that lays a fading filament trail, a ring over anything clickable,
    and a G-code readout (`G1 X.. Y.. Z..`, Z climbing as you scroll);
  - touch screens: buttons press in, and a small ring marks each tap;
  - filled buttons get a light sweep and lift on hover; page links underline from the left.
  Operator and admin pages keep only the quiet touches, since they are work tools. Everything is off for people
  whose device asks for reduced motion, and everything shows when a page is printed.
- **Scroll cue on phones**: when the page links run past the screen, the row fades at that edge and a › button
  (which scrolls the row) appears and nudges; the first time, the row peeks sideways once to show it moves.

**Changed**
- **Footer credit**: "Denman Creative Eco Lab (D-CEL) is run in collaboration with the Denman Island Community
  Education Society (DICES) and the Denman Island Community School, with funding and program support from the
  Canucks Family Education Centre (CFEC)", each linked to its website (dices.ca, the school's page on
  comoxvalleyschools.ca, cfecbc.ca). "Centre" follows CFEC's own spelling.
- **Phone header made compact.** On a phone the header took about a third of the screen: the view badge, a
  switcher wrapping onto two lines, Sign out and the page links each had their own lines. Now, on screens 640px
  wide or less: brand and Sign out share the top line; the view switcher fits on one line with short labels
  ("Public" instead of "Public site"); the view's page links sit on one line that scrolls sideways. The badge is
  hidden on phones, since the header colour and the highlighted view already show where you are.
- **One header on every page, with four explicit views.** The site has four views: the public site, the member
  view, the operator view and the admin view. Each section used to build its own header, so links moved, changed or
  vanished between them (for example, member links disappeared on the calendar). Now:
  - the header says which view you are in ("You're in: Operator") and is coloured by view: public light, member
    green, operator amber, admin dark (from the theme's accent, secondary and band colours);
  - a switcher, the same on every page, shows the views you can use (by role), with the current one highlighted;
  - the second row lists that view's pages. Signed-out visitors see only the public site and Sign in.
- Page content was flush against the left edge on wide screens (a spacing rule overrode the side padding); it now
  lines up with the header.

## Phase 5: Printer status and impact (in progress)

### 2026-12-07

**Added**
- **Printer bridge program** (`bridge/`): a small Node program for an always-on computer at the space. It reads each
  printer's Moonraker API and Shelly plug on the local network and posts a signed report every 30 seconds and on every
  state change. Outbound only; no Firebase keys on the bridge; it never starts or stops prints. Includes a systemd
  service file and install steps.
- **Bridge route** (`/api/bridge/status`), signed with `BRIDGE_SECRET` (same scheme as the check-in app). Stores the
  latest status per printer and a heartbeat per bridge, lists printer ids it does not recognise, and raises an alert
  when a print finishes or stops.
- **Live status** on the public queue board (state, progress, finish time; project titles only), the operator page
  (live line per printing job, alerts with "Got it") and a new **Admin → Printer status** page (bridge online, late or
  offline; temperatures and watts; alerts; set-up details). Pages refresh themselves every 20 to 30 seconds.
- **Measured kWh and filament per job.** Starting a job keeps the plug's reading; marking it done records the kWh used
  (labelled measured). Without a plug, kWh is still estimated from the average draw. If the printer reports the
  filament it used, that is converted to grams with the material's density and diameter and used for stock; the
  operator's figure is kept beside it and a difference above the setting is flagged.
- **Failed prints** can record the plastic used before they stopped; it counts in the plastic total and comes off
  stock.
- **Confirmed repairs.** The committee can tick "this is a real repair" when approving a repair; operators can
  confirm one when it is ready to collect. Only confirmed repairs are counted.
- **Public totals** (`summary/public`): plastic printed (failed included), print hours, kWh (estimate or measured),
  cost to run at the rate sheet against what members paid and what bursaries covered, confirmed repairs with up to four
  photos, and prints by purpose. Updated after each finished or failed print, each confirmed repair, every morning,
  and from an "Update now" button. Shown on the front page and a new **Impact** page (`/impact`, in the header).
- **Admin → Reports** for CFEC and the board: a date range; sessions, check-ins and different people by program and
  age group; prints, failures, grams, hours and kWh by program, age group and purpose; costs, repairs, photos, and
  incidents as a count. **CSV download.** No names anywhere; CSV cells that look like formulas are defused.
- **Settings → Printers**: who gets finished/failed emails (blank means none), and the filament difference to flag.
- Tests for the bridge report, filament conversion, kWh, bridge health, totals, report splits and CSV (77 tests).

**Checked** with the real bridge program against stand-in printer and plug servers and a local build: reports
stored, unknown printers listed, unsigned and malformed reports refused, alerts raised once. In a browser: repair
confirmed at approval, start keeps the plug reading, live progress on the operator page and public queue (no names),
finished alert, done records 14.9 g from the printer (operator's 10 g kept and flagged) and 0.6 kWh measured, stock
down by the printer's figure, totals and impact page updated, admin status and reports pages, CSV without names.
Not yet checked on the real K2 printers and plugs.

**Setup outside the code**
- `BRIDGE_SECRET` generated and set in Vercel (Production and Preview, sensitive).
- Still to do at the space: a bridge computer, fixed addresses from the school's IT admin, confirming Moonraker on the
  K2s, the Shelly plugs (see `bridge/README.md`).

## Phase 4: Zeffy, memberships and the check-in app (in progress)

### 2026-12-07

**Added**
- **Zeffy webhook** (`/api/zeffy/webhook?key=...`). Zeffy does not publish a way to sign webhooks, so the address
  carries a secret key and every payment is fetched back from Zeffy's API before it counts; the message body is never
  trusted. Each payment is claimed once (`zeffyPayments/<id>`), so a repeated webhook cannot act twice. A failure
  returns 500 and forgets the event so Zeffy's retry is handled.
- **Memberships.** A payment to the membership campaign creates or renews `member.membership` (tier from the amount,
  length from settings, renewals extend from the current end date) and logs it in `memberships`. Someone who pays
  before signing in gets a member record that links on first sign-in with the same email.
- **Print-cost payments matched automatically**: by email, then a job waiting for payment whose quote equals the
  amount. Exact amounts mark the job paid and queue it; short, over, unmatched and refunded payments are flagged.
- **Admin → Zeffy**: set-up status, webhook address, campaign ids seen, payments with flags and a "Dealt with" note,
  webhook log, recent memberships, "Check the last 7 days" sync, and a form for cash or e-transfer memberships.
- **QR code** for the print-cost form on the member's request (with the amount and the email to use) and on the
  operator's Today page. Drawn on the server (`qrcode` package).
- **Profile**: club membership status, and membership payments alongside print payments.
- **Check-in app API**, signed with `CHECKIN_APP_SECRET` (HMAC-SHA256 over timestamp, method, path and body; five-minute
  window) and logged in `partnerCalls`: `GET /api/partner/member` and `POST /api/partner/check-in`. D-CEL sends a
  signed `membership.changed` event to `CHECKIN_APP_WEBHOOK_URL` when that is set.
- **Settings → Money**: Zeffy campaign ids, membership tiers, membership length.
- **Public pages**: Design rules (`/design-rules`, linked from the request form) and Starter pack (`/starter-pack`),
  both marked as drafts for the committee to check. Footer links to both. Front page shows the next sessions and
  "How to start".
- Data requests cover `zeffyPayments` and `memberships` (kept without the name after deletion).
- Tests for request signing and for reading Zeffy payments (58 tests).

**Checked** against a local build: signed, unsigned, tampered and stale partner calls; check-in twice; webhook with
no key, wrong key, and a retry after failure; the new pages. Matching real Zeffy payments is not yet tested: it needs
`ZEFFY_API_KEY`.

**Setup outside the code**
- `ZEFFY_WEBHOOK_KEY` and `CHECKIN_APP_SECRET` generated and set in Vercel (Production and Preview, sensitive).
- The Zeffy connector in Claude was first signed in to the wrong Zeffy organisation; it was reconnected to the DICES
  organisation that holds the D-CEL form.
- Print-cost form created in Zeffy by the owner: "3D print fees", a custom form with one pay-what-you-want rate (so any
  quoted amount can be paid, and it works with Tap to Pay). Its link and campaign id were saved in Settings → Money
  (logged in the settings history as "Setup").
- Still to do: create a Zeffy API key in the same organisation, add the webhook, create the membership campaign and
  set its id and tiers (HANDOVER.md).

## Phase 3: Calendar, check-in and queue (in progress)

### 2026-12-07

**Added**
- **Sessions** (Operator → Sessions): add a Wednesday workshop or Thursday open make time, once or weekly for up to
  16 weeks, with title, program, spots and whether printers load. **Calendar** (`/calendar`, public): workshops show
  spots left and Sign up; open make time shows RSVPs and an optional RSVP. Members cancel the same way.
- **Check-in kiosk** (Operator → Check-in) for the tablet: members type their name and tap. Names appear only after
  typing two letters, never as a whole list. The "please do not photograph me" flag shows on check-in, in the operator
  view and on the photo prompt.
- **Show-up rule**: an approved request can be sliced only once the member has checked in (same day, or within the
  period set in settings), unless the rule is off or waived with a recorded note.
- **Operator view** (Operator → Today), in the order of a session: slice and price (real grams with purge waste and
  hours; the amount comes from the rates in settings), collect payment (card tap, QR, cash, bursary or waiver, as
  switched on in settings; a bursary or waiver needs a note; a short payment is flagged and not marked paid), queue
  (load and start on a printer, blocked until payment, a bursary or a waiver is recorded), printing (done or failed),
  ready to collect (mark collected), photos still to take, and approved requests waiting for check-in.
- **Jobs**: one per print attempt. A zero amount needs no payment and queues at once. Caps: active jobs per member and
  the monthly personal allowance (grams and hours) are enforced when slicing and shown on the dashboard and request
  form. Allowances do not roll over.
- **Failures** are logged without blame: a machine fault or settings problem gets a free reprint at the front of the
  queue with no charge; a file that needs a change counts against the allowance and goes back to the member. Failures,
  pickups and releases are logged in `events`.
- **Queue board** (`/queue`, public): each printer's status and estimated next free slot, the queue split into
  session batches ("Wednesday's batch") by each session's print-hours, the next load-in time, and what is ready to
  collect with the days left on the hold. Order: free reprints, then purpose priority, then earlier approval. Titles
  only, never names.
- **Pickup and hold**: done → ready to collect, with an email; a reminder the day before the hold ends; released
  after the hold (counted and charged per the setting). Runs in a daily task (`/api/cron/daily`, 15:00 UTC, set in
  `vercel.json`, protected by `CRON_SECRET`).
- **Photos**: marking a job done opens the photo prompt (object only, never people), which can be skipped and asked
  again later. The browser resizes each photo to 1600 and 600 px and re-encodes it, which drops camera and location
  data; only these resized copies reach the US bucket (`photos/resized/`). Each photo stores its statistics (grams,
  hours, kWh estimate from the printer-draw setting, purpose, printer, date). **Gallery** (`/gallery`, public) and the
  **gallery editor** (Admin → Gallery): add by hand, caption, feature, hide, reorder, delete.
- **Stock** (Operator → Stock): grams left and status per material, average cost per gram from spool costs, Add stock
  (spools of an existing material, or a new type and colour), and set-by-weighing. Finishing a job subtracts its
  grams from the material and its oldest open spool. Crossing the threshold sends one email to the recipients in
  settings (or the admins), repeated on the reminder interval until stock is added. Every change is a `stockEvent`.
- **Incident log** (Operator → Incidents): date, who (member, volunteer, visitor), what happened, hurt, first aid,
  follow-up and changes. Emails the admins a link (not the details). Only admins can read it (Admin → Incidents).
- **Cash box** (Operator → Cash box): opening float (setting), cash taken, expected balance and the count at close.
- Members see the amount due and how to pay (with the bursary note) on their request, the hold date when ready, their
  allowance and the next sessions on the dashboard, and their payment history on the profile.
- Data download and deletion now cover jobs, payments (kept for bookkeeping without the name), check-ins and sign-ups.
- Tests for the show-up rule, queue order, session batches, allowances, payment matching and the hold (49 in all).
- Checked end to end in a browser (Edge, headless) against a local build with temporary accounts: approve, wait for
  check-in, kiosk check-in, slice at the rate, short cash flagged, paid and queued, queue board without names, start,
  machine fault and free reprint, done, stock down and one low-stock alert, ready, collected, cash box, payment history,
  daily task. All passed; the test data was removed and settings restored.

**Setup outside the code**
- `CRON_SECRET` generated and stored in Vercel (production and preview, sensitive) and in `.env.local`.

**Not done yet in Phase 3**
- Photos need the Storage bucket (see Phase 1). Until it exists, the photo prompt says uploads are not set up.
- Electricity is an estimate from the "Printer average draw" setting until the smart plugs arrive (Phase 5).

## Phase 2: Requests and review (in progress)

### 2026-12-07

**Added**
- **New request** (`/requests/new`): drag-and-drop or choose an STL, 3MF or OBJ file, a spinning 3D preview you can
  turn, the model's size, and a build-volume check. The form has project title, purpose (workshop with its program,
  school or community, repair with what is broken and which part plus an optional photo, personal), material and
  colour (only active materials with stock; out-of-stock ones show as unavailable), the member's grams and hours
  estimate, a note, the responsible-use tick (recorded, never blocks) and the layer-preview tick, and the cost
  estimate from the rates in settings with the bursary note. The prohibited-prints list from settings shows above the form.
- **Uploads go straight to the US bucket** with a 15-minute signed URL from `/api/uploads`, so large files never pass
  through a Vercel function. The server picks the path (`printFiles/<request id>/`), the size limit and the file type;
  the form must hand back a signed upload token, so nobody can attach someone else's file.
- **My requests** (`/requests`) and a page per request: status, what happens next, the committee's reason when changes
  are asked for or the request is declined, the conversation, and withdraw. When changes are asked for, the member
  updates the request (and can replace the file) and sends it back; it starts a new review round.
- **Committee review** (`/review`, for the committee role and admins): requests waiting, by purpose priority then
  oldest; each with the 3D preview, a download link, the member's estimate beside the operator's figure (entered at the
  session in Phase 3), the questions to talk through, the conversation, and approve, ask for changes or decline.
  A decline or a change request needs a message and takes effect at once; approval needs the number set in
  "Committee approvals needed per request". One decision per committee member per round, logged in `decisions`.
  Committee members do not decide on their own requests.
- **Status changes** are written only by server code, each logged in the request's `history` with who and when.
- **Emails** (through Resend once it is set up; logged until then): the committee when a request is waiting or updated
  or the member replies; the member when it is approved, changes are asked for, it is declined, or the committee writes.
- **Materials** at Admin → Materials (type, colour, brand, cost per kg, grams left, low-stock threshold, density,
  diameter, active). The profile lists materials in stock (exact grams only if the setting allows).
- Dashboard shows active requests and, for the committee, how many are waiting. Nav gains My requests and Review.
- New settings: build volume X, Y and Z (blank until confirmed on the real K2) and the largest upload (50 MB).
- Data download now includes requests and their conversations. Deletion keeps a request's title, purpose and numbers
  for statistics, removes the note, repair details, file and conversation, and renames the member's committee
  decisions and messages to "Deleted member".
- Firestore rules: a member reads their own requests, the committee reads all requests and decisions.
  Index setting for finding a member's messages at deletion. Both deployed.
- `scripts/set-storage-cors.mjs` lets browsers on the site upload to and read from the bucket. Run it once the bucket exists.
- Tests for the cost estimate, the build-volume check, the review outcome and file types (32 tests in all).

**Changed**
- Materials: type and colour are dropdowns of common choices (PLA, PETG, TPU...; Black, White...), with "+ Add new…"
  at the top to type another; values already saved join the list. Choosing a type fills in its density and 1.75 mm.
- Build volume is now per printer instead of one setting. A printer's model is a dropdown (Creality K2, K2 Pro,
  K2 Plus, or add new); choosing one fills in Creality's published volume: K2 260, K2 Pro 300, K2 Plus 350 mm a side.
  Check it against the machine. An upload is checked against every active printer: it fits if any printer can take it.
  The three build-volume settings were removed.

**Fixed**
- The server could load the Firebase module twice and fail with "Firestore has already been initialized" on
  sign-in. The database handle is now shared, and setting it up twice is harmless.

**Not done yet in Phase 2**
- Uploads need the Storage bucket, which needs the Blaze plan (see Phase 1). Until then the form shows "File uploads
  are not set up yet".
- Active-job caps and the monthly allowance are shown on the form but not enforced; enforcement comes with jobs in Phase 3.
- Uploaded files from abandoned forms are not cleaned up yet; a retention job comes with the retention settings.

## Phase 1: Foundation (in progress)

### 2026-12-07

**Decisions**
- The GitHub repo (`RobotCafe/D-CEL`), Vercel project and Firebase project start on Nicolas's personal
  accounts and move to DICES when the build is finished. This departs from the brief, which asks for
  DICES accounts from the start. The transfer steps are in HANDOVER.md.
- Next.js 16's Cache Components mode is off: nearly every page depends on the signed-in member or on
  admin-editable settings, so ordinary request-time rendering is simpler and safer. Revisit for public pages.
- Vercel functions are set to run in Montreal (`yul1`), the closest region to the Montreal database.

**Added**
- Next.js 16 app (TypeScript, App Router) with the look from the mockups: paper background, ink, forest green,
  amber, Space Grotesk headings, Inter body.
- **Settings.** Every rule, number and threshold from the brief's "decide later" table, with the brief's defaults,
  editable at Admin → Settings. Each edit is logged with who, old value, new value and time. Blank values show a
  placeholder. Texts that quote a setting (hold period, response time, retention, prohibited list, bursary
  contact) read from it.
- **Sign-in.** Google, plus email link or password (chosen by a setting). Only verified email addresses get a
  session. One member record per person, matched by email, so both sign-in methods reach the same record.
  Server-side session cookie; sign-out revokes it.
- **Agreement gate.** First screen after sign-in, before anything else: terms of use, waiver, photo release (with
  "please do not photograph me") and privacy notice, each stored as a record with version and time. Members
  under 18 wait until a guardian confirms by a signed email link. Changing a text's version brings the gate back.
  Enforced on every member page, every server action, and in Firestore rules.
- **Agreement texts** in `src/content/agreements/`, drafted from the Member Terms document. The waiver and privacy
  notice are marked as drafts for lawyer or insurer review. The privacy notice names the services outside Canada.
- **Roles.** Committee, operator, volunteer (with its five stages), key holder and admin. Only admins assign
  roles, through server code; roles are copied into Firebase custom claims; every grant and removal is logged.
  The last admin cannot remove their own admin role. `ADMIN_BOOTSTRAP_EMAILS` makes the first admin.
- **Invitations** sent through Resend; roles chosen on the invite are granted, and logged, at first sign-in.
- **Admin portal:** roles and invites, settings with change log, design page, programs, groups, printers
  (as a list), data requests.
- **Design page.** Colours, heading and body fonts (vetted Google Fonts), corner radius and logo, applied through
  CSS variables. Live preview, three presets, reset to default, and a warning below 4.5 to 1 contrast.
  Changes are logged like settings.
- **Profile.** What the member agreed to and when, photo opt-out, data download (logged), and a deletion
  request that emails admins. Admins carry out the deletion (removes sign-in, profile and agreements; keeps a
  nameless stub for statistics) or close it with a reason, before the due date set in settings.
- **Firestore and Storage rules.** Browsers never write. Public can read the theme (and later the impact
  summary) and resized object photos only. Members read only their own record.
- Tests for the agreement gate, settings parsing and theme contrast (19 tests).
- README.md, HANDOVER.md (from the Handover Guide, with transfer steps), `.env.example`.

**Setup outside the code**
- Firebase project `dcel-denman` created (Nicolas's account) with a web app registered ("D-CEL web").
  Creating the Firestore database from the CLI failed: the new project would not let the CLI switch on the
  Firestore API (403 on serviceusage). To be created in the Firebase console instead. A previous project hit
  trouble creating the Montreal database first time; if it happens again, the fallback is a named Montreal
  database with `FIRESTORE_DATABASE_ID` set to its name (the code supports this).
- Vercel project `dcel` created (Nicolas's account). First production deployment is live at
  https://dcel-one.vercel.app, with functions running in Montreal (`yul1`) as set in `vercel.json`.
- Vercel environment variables set for production and preview: the four `NEXT_PUBLIC_FIREBASE_*` values,
  `FIRESTORE_DATABASE_ID`, and a generated `APP_SIGNING_SECRET` (sensitive).
- Vercel project `dcel` connected to `RobotCafe/D-CEL` once Vercel's GitHub app was given access to the
  repository (RobotCafe is a personal GitHub account). Pushes to `main` now deploy to production.
- Line endings normalised to LF (`.gitattributes`).

- Firestore database created in Montreal (`northamerica-northeast1`) in the Firebase console; Google and
  email sign-in (password and email link) switched on; `dcel-one.vercel.app` added as an authorised domain.
  Firestore rules deployed. Server key, `SITE_URL` and `ADMIN_BOOTSTRAP_EMAILS` stored in Vercel.

- End-to-end check on the live site with a temporary test account (removed afterwards): sign-in creates a
  session and a member record with no roles; cross-site requests are refused; every member and admin page
  sends a new account to the agreement gate; data download is refused until the agreements are done.
- dcel.denman.app added to the Vercel project. DNS for denman.app is Namecheap BasicDNS; it needs a CNAME
  record `dcel` → `a27c3e160d20c6f0.vercel-dns-017.com.`
- The CNAME was added at Namecheap and `dcel.denman.app` added to Firebase's authorised domains. Vercel
  verified the domain and issued its certificate; https://dcel.denman.app serves the site. `SITE_URL` now
  points there, so links in emails use the real address.
- Resend: sending domain `dcel.denman.app` added (region us-east-1), so site email comes from
  `noreply@dcel.denman.app` and stays separate from any other denman.app mail. It needs four DNS records at
  Namecheap: DKIM TXT `resend._domainkey.dcel`, MX and SPF TXT on `send.dcel`, CNAME `rsend.dcel`.
  denman.app uses Namecheap Email Forwarding, and Namecheap may only allow MX records with "Custom MX", which
  could switch forwarding off. Checking before adding the MX. The API key is kept out of Vercel until the
  domain verifies, so emails are logged rather than failing.
- Decided: Firebase moves to the Blaze plan. One Storage bucket, the default one in US-EAST1 (inside the
  free tier), holds both photos of objects and uploaded print files. Print files are filed by request
  number, never by name; who made a request stays in the Montreal database. Nicolas's concern is that
  members' records, minors' above all, stay in Canada, which this keeps. This changes the brief's plan for a
  Montreal bucket for print files; `storage-files.rules` removed.
- Privacy notice raised to version 2: it now says print files are stored in the United States, filed by
  request number. Everyone who agreed to version 1 sees the gate again for this one text.
- Resend cannot verify `dcel.denman.app` yet: its MX record needs Namecheap's "Custom MX" mail setting, which
  turns off the Email Forwarding denman.app relies on. Options under discussion.

**Fixed**
- Vercel environment variables set by piping values from Windows PowerShell gained an invisible byte-order
  mark, so the database name reached Firestore as "﻿(default)" and every database call failed. The
  values were saved again with `--value`, and the server now strips such characters when reading settings.
  (Note for whoever maintains this: set Vercel variables with `vercel env add NAME --value ...`, not a pipe.)
- Vercel logs show `pdx1` for requests: that is the edge location that received the request. Functions
  themselves run in Montreal (`yul1`), confirmed with `vercel inspect`.

**Not done yet in Phase 1**
- **To do: email.** Resend (`RESEND_API_KEY`, `EMAIL_FROM`) cannot verify `dcel.denman.app` while denman.app uses
  Namecheap Email Forwarding (it needs an MX record). Parked on 2026-12-07. Options: move denman.app's DNS to
  Cloudflare (keeps Resend and the forwarding, through Cloudflare Email Routing), or switch to a service that needs
  no MX record (Postmark or Brevo) and keep Namecheap DNS. Hold off on DNSSEC until this is decided. Until then
  emails are written to the server log instead of sent.
- Montreal Storage bucket for print files, the Resize Images extension on the US photo bucket, and scheduled
  Firestore backups: these need the Firebase Blaze (pay-as-you-go) plan.
