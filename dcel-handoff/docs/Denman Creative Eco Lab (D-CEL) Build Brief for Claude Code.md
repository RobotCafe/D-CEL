# Denman Creative Eco Lab (D-CEL): Build Brief for Claude Code

Dec 5, 2026 · @Nicolas

A single brief for building the Denman Creative Eco Lab (D-CEL) membership, calendar and print-queue site, merged from the technical sketch, the member terms and the board reference. Where documents disagreed, this brief follows the most recent decision.

## Decide later: build as configuration

These points are not settled, or may change. Do not invent answers. Store each as a setting with the default shown, and build an admin settings screen where an admin (Nicolas first) can edit every one of them without a code change. Each edit is logged with who changed it, the old value, the new value and the time. The defaults for active jobs per member (2), committee approvals per request (1), email-link sign-in and the printer wait threshold (2 sessions) are confirmed as starting values. Texts that quote a setting, such as the allowance or the hold period, read from the setting instead of being typed into the page.

| Setting | Default for now | Note |
| --- | --- | --- |
| Active jobs per member | 2 | Board sets the real number |
| Monthly allowance for personal prints | Grams and print-hours per month, value blank until set | Shown on the request form |
| Committee approvals needed per request | 1 | Board decides who sits on the committee |
| Hold period for uncollected parts | 7 days | Board may change it |
| Uncollected job still counts and is charged | Yes | To be confirmed |
| Show-up rule | On, same-day check-in, waivable with a note | Window (same day or any session in a set period) is undecided |
| Rates: per gram, per hour, equipment recovery line | Blank until the board approves the rate sheet | Recovery line has a cap and an end point |
| Pilot fee | Zero until set | CFEC would like the pilot free; DICES bursaries cover those who cannot pay |
| Retention of uploaded files, photos and youth records | Blank until set | Show a placeholder in the privacy notice |
| Photo release | Required, with an optional "please do not photograph me" choice, now offered and stored on the member | Decided: release required, opt-out of being photographed offered |
| Printer average draw (kW) | Blank until measured with a smart plug | Impact page shows "estimate" |
| Wait threshold that signals adding a printer | 2 sessions | Board sets it |
| Site name and domain | Denman Creative Eco Lab (D-CEL); address dcel.denman.app | Decided |
| Email sign-in method | Email link | Password is the alternative |
| Print-cost payment form (Zeffy link and QR) | Blank until the form exists | Used by the pay button and the QR code |
| Payment methods offered | Card tap, QR on own phone, cash, bursary, waiver | Each can be switched off |
| Cash float | Blank until set | Counted at open and close |
| Low-stock alert: recipients and reminder interval | Admins; reminder every 7 days | Threshold is set per material |
| Time to answer a data request | 30 days | Board may change it |
| Prohibited-prints list | Draft list from the brief | Lawyer or insurer review |
| Incident log retention | Blank until set | Ask the insurer |
| Show exact stock grams to members | No: show available, low or out | Members see colour and type either way |
| Density and diameter per material | PLA 1.24 g/cm3, 1.75 mm; set the others | Turns printer filament length into grams |

Also open and outside the code: unattended printing and insurance answers, the written ownership agreement between Nicolas and DICES, the school's IT permission for the bridge, whether DICES bursary funds can cover D-CEL costs, and a lawyer or insurer review of the waiver and terms. Also open on payment: whether Zeffy sends manually logged cash payments to the webhook, whether the payment link can pre-fill the quoted amount, and the receipt and tax treatment of print-cost payments. Build so none of these blocks launch. Where text depends on one, show a clear placeholder.

## What is being built

A member site for the Denman Creative Eco Lab (D-CEL), run by the Denman Island Community Education Society (DICES). It has two purposes with one set of equipment: community access to two Creality K2 3D printers, and programming funded by CFEC, starting with the Creative Eco Hub workshops. Workshops come first, and club use fills the remaining time.

- **Two weekly sessions.** Wednesday is a scheduled three-hour workshop. Thursday is three hours of open make time. Both are for members only. Printers are loaded and unloaded by an operator (Nicolas at first) during these sessions, about 4:30 to 7:30 pm.
- **Members only.** Anyone can be a member. Membership exists for accountability and for access to the printers.
- **A print-request flow.** Members upload a file, a committee reviews it as a conversation, and an approved job joins the queue once the member has checked in at a session.
- **Not a print shop.** The aim is to extend the life of objects and make useful things, not more plastic. Cost recovery, not profit.
- **Public pages.** A front page with the live footprint and repair count, a calendar, a queue board and printer status, showing project titles only, never member names.
- **Funder reporting.** Counts by program, attendance and age group for CFEC and the board, never names.
- **Tone.** Barrier-free and non-judgmental. Say "review" or "conversation", not "approval gate", and "failed print", not "error" or "misuse".

## Stack, hosting and accounts

A separate project from the DICES check-in app. The two share no database. They talk through Zeffy and through a small signed server-to-server API (see Connecting the check-in app). The GitHub repo, Firebase project and Vercel project live under DICES-owned accounts from the start.

| Layer | Service | Use |
| --- | --- | --- |
| Web app | Next.js on Vercel | Member pages, request form, committee review, queue board, printer status, admin portal |
| Sign-in | Firebase Auth | Google sign-in and email sign-in; one member record per person, matched by email |
| Database | Firestore | Members, requests, decisions, jobs, sessions, check-ins, printers, settings, logs |
| Files | Firebase Storage | Uploaded print files with a retention period; repair photos |
| Server code | Next.js route handlers | Zeffy webhook, invites, notifications, role changes, printer status intake |
| Email | Resend | Invitations and notifications |
| Printer bridge | Small always-on computer at the space | Reads printer status locally and sends it out |
| Payments | Zeffy | Club campaign and memberships |
| Source | GitHub | DICES-owned repo |

Match the stack and tooling of the check-in app (Next.js, Firebase, Vercel), so the same skills and conventions apply.

**Data location.** Use two Firebase locations. Personal information lives in a Firestore database in Montreal (northamerica-northeast1): members, agreements, requests, payments, check-ins, guardian links and the photo records. Run Cloud Functions in the same region. Photos live in a Cloud Storage bucket in the US. The bucket holds images of printed objects only, never people, and no names. When a photo is uploaded, a storage-triggered function (or the Firebase Resize Images extension) automatically resizes it into thumbnail, medium and large versions and keeps the original only as long as the retention setting says. The photo's record (job, statistics, caption, visibility) sits in the Montreal database and points to the file. Write storage and database rules to match: members and the public never write to either location directly.

Caveats to state plainly in the privacy notice and confirm before launch: Firebase Auth keeps sign-in identities (email) on Google's global infrastructure and cannot be pinned to Montreal; Resend, Zeffy and Vercel process data in their own locations (set the Vercel function region as close to Montreal as is offered). Word it as: we store personal information in Canada wherever we can, and name the services that are outside Canada. This matters most for any minors. Do not claim that all personal data stays in Canada.

## Roles and permissions

A member can hold several roles. Only admins assign roles, through server code. Nicolas is the first admin. Roles are stored on the member record and copied into Firebase custom claims. The browser never writes roles. Every change is logged in a roleChanges record with who made it and when. Signing up never grants a role.

| Role | Can do | How they get it |
| --- | --- | --- |
| Member | Submit requests, see their queue position, check in, sign up for workshops, collect parts | Sign up, accept the agreements, complete orientation |
| Approval committee | Review every request, ask questions, approve, ask for changes or decline with a reason | Assigned by an admin |
| Operator | Load and unload jobs, mark started and done, log failures, run check-in | Nicolas now; later volunteers with a training sign-off |
| Volunteer | Moves through application, vetting, training sign-off, shadowing trial, then solo sessions | Application, committee vetting, including a vulnerable-sector check for anyone who will work with minors |
| Key holder | Enter the space outside operator sessions | Separate from operator, only after vetting and after the insurer is told |
| Admin | Assign roles, set caps, rates, rules and settings, see usage reports | Starts with Nicolas; DICES delegates later |

**Enforcement.** Members read and edit only their own requests and files. Committee members read all pending requests and record decisions. Operators update job status. Admins manage everything. Enforce this in both route handlers and Firestore and Storage rules.

## Business rules

**Agreement gate.** After first sign-in, before any other screen, a member must tick four agreements: terms of use and fair access, waiver and safety acknowledgement, photo and media release, and privacy notice. Store each as a record with the member, document version and time, plus a guardian's confirmation for members under 18. Route handlers and database rules refuse any account whose agreements are missing or out of date. When a text changes its version changes and the gate returns. Members can see what they agreed to from their profile. The wording lives in the Member Terms of Use document.

**Request and review.** A request carries a file, a purpose, a short note, a size and filament estimate, a tick for the responsible-use acknowledgement (which never blocks) and a tick for having looked at the layer preview. The committee reviews every request as a conversation. It can approve, ask for changes, or decline with a reason. Declining is rare and always explained, with an alternative such as a repair route or a better design. Purpose priority:

1. Workshop project, tied to a scheduled program.
2. School or community project.
3. Repair or useful household item.
4. Personal, with a tight monthly cap.

**Stock and materials.** Track filament in the site. A materials list holds each type and colour (for example PLA, PETG), brand, cost per kilogram, a low-stock threshold and an active flag. Each spool is recorded with its starting weight and weight remaining. When a job is marked done, its grams (purge waste included) are subtracted from the material used. When a material's remaining stock crosses its threshold, send one email through Resend to the people chosen in settings, saying what is low and asking for a restock, and send a reminder at an interval set in settings until stock is added. When new spools arrive, an admin or operator uses an Add stock screen to add spools to an existing material or create a new colour or type, with weight and cost. The request form offers only materials that are in stock, and shows out-of-stock ones as unavailable. Average cost per gram can come from recorded spool costs, to feed the rate sheet.

**Data requests.** A member can download their data from their profile (profile, agreements, requests, payments, check-ins) and can ask to have their account deleted. A request goes to an admin and is answered within a time set in settings. Deleting removes personal information and keeps only what is needed for accounting and reports, in a form with no name: payment records are kept for the bookkeeping period, and counts and statistics remain. Photos of objects are kept. For a minor, the guardian makes the request. Log every request and its outcome.

**What we do not print.** A list of prohibited items, kept in settings and shown on the upload form and in the terms. The draft list: weapons and parts made to build them, items intended to harm people, and designs the member has no right to use (they should check the licence). Anything else that looks unsafe is a conversation, not an automatic no. Decline is rare and explained, with an alternative. Wording to be reviewed by a lawyer or the insurer.

**Safety and incidents.** Give operators an incident log: date and time, who was involved (member, volunteer or visitor), what happened, whether anyone was hurt, first aid given, follow-up and what changed. Only admins can read it. It is never public and never appears in funder reports except as counts. Email the admins when an incident is logged. Store it in the Montreal database.

**Photos of prints.** Taking photos of printed objects, during and after printing, is allowed and is part of the photo release. Photos of finished objects are how we report to CFEC and show what the club makes. We photograph objects, not people. A member who chooses "please do not photograph me" is never photographed, and that choice does not stop us photographing the objects. Show the opt-out flag on the check-in screen and in the operator view. When an operator marks a job done, the screen prompts for a photo of the finished object. The photo attaches to the job together with its statistics (grams, hours, kWh, purpose, printer, date), so every picture carries its numbers. The prompt can be skipped with one tap and asked again later. Photos and statistics feed the public gallery and funder reports, never with member names.

**Show-up rule.** An approved request waits in "approved, waiting for check-in" until the member has checked in at a session, then joins the queue. A Wednesday workshop check-in counts. The committee or the operator can waive the rule with a recorded note. Members can upload and be reviewed at any time.

**Caps.** Limit active jobs per member and a monthly allowance, both from settings. The request form shows what is left. Allowances do not roll over, and queue places cannot be traded.

**Queue.** Organised by session batch, not clock time: show "Wednesday's batch", "Thursday's batch" and a next load-in time. Order by purpose priority, then by earlier approval. Show each printer's estimated next free slot, labelled as an estimate. Workshop print time comes first, and club jobs may move to the next session.

**Failures.** A machine fault gets a free reprint at the front of the queue and no charge for the failed attempt. A bad file counts against the allowance, and the member can fix and resubmit. The operator records the cause. Failed prints are described as learning, not blame.

**Pickup.** A print is done only when collected. Email an alert when ready and a reminder before the hold ends. Parts are released after the hold period. A released job still counts and is charged (setting).

**Cost.** Estimated cost is grams times the per-gram rate plus hours times the hourly rate, plus the equipment recovery line if adopted. Phase 1 has no automatic slicing: the operator enters real grams and hours from Creality Print at approval, and the committee screen shows the member's estimate beside it. Include purge waste in grams. Payment is through Zeffy to DICES and happens at the session, before the print starts (see Payment at the session). Show a clear note that DICES bursaries are available for people in need.

**Payment at the session.** The price is not known until the operator slices the file, so payment cannot happen when the request is made. It happens at the session, and recorded payment is the gate for loading. Flow:

1. The member requests, the committee has the conversation, and the request waits for check-in.
2. The member checks in at a session.
3. The operator slices the file and enters the real grams and hours (purge waste included). The site works out the final amount from the rates in settings and shows it to the member and the operator.
4. The member pays by one of these: card by tap on the operator's phone (Zeffy Tap to Pay), scanning a QR code on the check-in tablet and paying on their own phone, or cash entered by the operator. An admin or operator can instead record a bursary or a waiver with a note, and a zero amount needs no payment.
5. When payment, bursary or waiver is recorded, the job moves to queued and can be loaded.

Never let a job be loaded or started before payment, a bursary or a waiver is recorded. If the amount received differs from the quote, flag it for the operator instead of marking the job paid. Keep a payments record for every job: quoted amount, amount received, method (card tap, QR or online, cash, bursary, waived), the Zeffy payment id when there is one, who recorded it and when, and any note. Cash needs a float and a cash box, so give admins a cash report: opening float, cash taken, expected balance and a counted balance at close.

## Data model

Firestore collections. Status changes are written by server code, and each records who made it and when.

| Collection | Holds | Key fields |
| --- | --- | --- |
| members | One record per person | name, email, roles, membership tier, age group, orientation date, guardian link for youth, photo opt-out flag, Zeffy contact id, payment history |
| agreements | One per agreement per member | member, document, version, time, guardian confirmation |
| requests | A member's print request | member, file, purpose, note, size and filament estimate, cost estimate and final cost, responsible-use and layer-preview ticks, repair details (object, part, photo), status |
| decisions | One per committee member per request | request, committee member, approve or change or decline, reason, date |
| jobs | An approved request in the queue | request, priority, printer, session, start and finish, grams, hours, kWh, outcome |
| payments | One per job payment, including cash, bursary and waiver | job, quoted amount, amount received, method, Zeffy payment id, recorded by, time, note, cash float and count entries |
| photos | One per photo of a printed object | job, file path in the US bucket, sizes, caption, visible, featured, taken by, time, statistics snapshot (grams, hours, kWh, purpose, printer) |
| theme | The site's look, in settings | colours, heading and body fonts, corner radius, logo, site name, preset, last changed by |
| webhookEvents | Raw events from Zeffy and the check-in app | source, event id, received time, signature checked, handled result, payload kept per retention setting |
| materials | A filament type and colour | type, colour, brand, cost per kg, low-stock threshold, active, grams remaining |
| spools | One physical spool | material, starting weight, remaining weight, cost, date received, finished |
| stockEvents | Stock added, used or adjusted | material, spool, change in grams, job if any, by, time, low-stock alert sent |
| incidents | Safety incident log, admins only | time, who, what happened, injury, first aid, follow-up, changes made, logged by |
| dataRequests | A member's export or deletion request | member, type, received, answered by, outcome, date |
| printers | List of machines | name, model, status connection, smart plug, active flag, live status, progress, last seen, current job |
| sessions | Each operator session or workshop | date, type (workshop, open make time), operator, themed label, hours, print-hours left, program |
| checkIns | Each visit | member, session, time, waiver note if the show-up rule was waived |
| programs | Each workshop series or other program | title, funder, audience and age group, schedule, capacity |
| enrollments | A member's place in a program | member, program, status, attendance per session |
| groups | An outside group using the space | name, contact, age group, linked program |
| events | Failures, no-shows, pickups | job, type, responsible party, effect on allowance |
| settings | Rules set by admins | caps, allowances, hold period, approvals needed, price table, printer draw, thresholds |
| summary | One document of public totals | plastic, hours, kWh, cost, confirmed repairs, prints by purpose |
| roleChanges | Audit log | member, role, changed by, date |

**Request statuses.** Submitted, committee review, changes requested, declined, approved and waiting for check-in, sliced and awaiting payment, queued, printing, failed print, ready to collect, collected, released after hold.

## Screens and public pages

**Member screens**

- **Agreement gate.** The first screen after sign-in, as above.
- **Dashboard.** Monthly allowance left, active requests, next sessions, a button for a new request.
- **New request.** Drag-and-drop for STL, 3MF or OBJ. Show a spinning 3D preview, the dimensions and a build-volume check (confirm the volume for the K2 model). Then the form: project title, purpose, repair details if the purpose is repair, material and colour, the two ticks, and the cost estimate.
- **My requests.** Each request with its status and the reason if changes were asked or it was declined.
- **Calendar.** A top-level menu item. Wednesday entries show title, spots left and a sign-up button. Thursday entries show "Open make time", the hours, whether printers are loading, and an optional RSVP.
- **Pay for a job.** When the operator has entered grams and hours, the request shows the final amount, a pay button and a QR code to pay on the member's own phone, plus a note that DICES bursaries are available. The page updates when payment is recorded.
- **Profile.** Agreements accepted and when, payment history, a data download and deletion request, the photo opt-out choice, and the materials in stock so each member can see what is available. The same availability shows on the request form.

**Staff screens.** Committee review (member's estimate beside the operator's figure), operator view (enter grams and hours, take payment by card tap, QR or cash, record a bursary or waiver, load, start, done with a photo prompt, failure cause, check-in tablet kiosk, cash box report), and the admin portal (roles, settings, design page, photo gallery editor, programs, groups, printers, reports).

**Public pages.** Front page, calendar, queue board by session with printer status and next load-in time, a design rules sheet, a starter pack page, a photo gallery of finished prints with their statistics, and the impact figures. Show project titles only, never member names.

**Front-page impact figures** (from the `summary` document): plastic printed in kg (including failed prints), print hours, electricity in kWh (estimate until plugs are installed), cost to run against cost recovered, count of confirmed repairs with a few photos, and prints by purpose. Do not show an estimated weight of waste avoided. Photos show printed objects only, never people, and members who opt out of being photographed are never in one.

**Site copy to use**

> A place on Denman to make, repair and learn together. No experts, no judgment, and everyone has a piece of the puzzle. Come to Wednesday's workshop or Thursday's open make time, bring something broken, and leave with it working. Every print here is meant to keep something useful out of the trash.

> You do not need your own computer or any experience. We pair up, share jobs and learn from what goes wrong. If cost is a problem, DICES bursaries are available for people in need: contact DICES.

**Photo gallery.** A public gallery of finished prints. Each card shows the photo, project title, purpose and statistics (grams, hours, kWh), never a member name. Admins get a gallery editor: reorder, feature, edit captions, hide or delete a photo, and add one by hand. Hidden photos stay in the record and out of public pages and reports.

**Design page.** An admin page to change the site's look without a deploy: colours (background, text, accent, secondary and status colours), heading and body fonts chosen from a vetted list of Google Fonts, corner radius, logo and site name. Store it as the theme document and apply it through CSS variables. Include a live preview, a few preset themes, a reset to default, and a warning when text contrast drops below 4.5 to 1. Log changes like any other setting.

**Terms text.** Use the Member Terms of Use and Fair Access document as the text of the agreements and the terms page. It includes the "How we work together" section, showing up, photo and media release, and the sign-up agreements.

**Later features.** Repair request form (members only for now), extending the photo gallery with process, failures and before-and-after repairs, peer model review, material notes page.

## Integrations

**Zeffy.** The club gets its own campaign. The site receives the campaign webhook, verifies its signature, and creates or updates the member's membership record (tier, status, renewal), matched by the email used in Zeffy. Flag refunds and disputes for review, as the check-in app does. Let an admin record cash or e-transfer memberships by hand. The check-in app may connect to the same campaign separately.

**Zeffy at the session.** Create one open-amount form for print costs, with the one-time and recurring options switched off so only an empty amount field remains. Members pay the quoted amount into it. Three ways to reach it, all free to the member and to DICES, since Zeffy covers fees:

- **Tap to Pay on the operator's phone.** The Zeffy app (listed as Zeffy in the App Store and Google Play) turns a compatible phone into a contactless card reader. It needs an iPhone XS or newer on iOS 16 or later, or an Android phone with NFC on Android 13 or newer, and a verified Zeffy account linked to the organisation's bank account. iPads do not work. An Android tablet works only with NFC and Android 13 or newer. Confirm on the real phone before launch. Membership, auction and multi-date event forms do not appear in the app, so the print-cost form must be a plain donation form.
- **QR code.** The campaign's share kit gives a link and QR code. Show it on the check-in tablet or print it at the desk, so the member pays on their own phone.
- **Cash.** The operator logs it in the Zeffy app (choose the form, enter the amount, choose cash) or manually on the dashboard, and records it in this site as well. Keep a float and a cash box.

Match each Zeffy payment to the job by amount, time and the email the member used, using the webhook, and mark it paid only when the amount equals the quote. Because members type the amount, flag any mismatch for the operator. Do not rely on the webhook for cash: give operators a "mark as paid, cash" button in the site. Zeffy works as a donation model, so word the screen as a contribution toward costs, and ask the DICES bookkeeper whether receipts or tax treatment need anything special.

**Zeffy data on the member profile.** Every Zeffy event (membership, print-cost payment, refund, dispute) arrives at one verified webhook route, is stored once in webhookEvents (idempotent by event id), and is routed by form. For each payment, store on the member (in the Montreal database) the Zeffy payment id, contact id, amount, date, form and method, matched by email and linked to the job where there is one. Show payment history on the member's profile and in the admin view. Never store card numbers; Zeffy does not send them.

**Connecting the check-in app.** The earlier plan was no link between the two apps. Now they should talk, so do it through a small signed server-to-server API, not a shared database. The join key is the member's lowercased email plus a stable member id. D-CEL exposes read routes (is this person a member, are agreements current, photo opt-out, membership status) and accepts check-in events from the check-in app. Both apps also read the same Zeffy data. Sign every call with a shared secret and a timestamp, give each route the least access it needs, and log each call. The two apps do not share a database. Besides the read routes, each app can send the other a signed webhook for events, such as a new check-in or a membership change, so neither needs to poll. A shared Firestore was considered and rejected because it widens access to youth records. This changes an earlier decision, so confirm it with the DICES board.

**Resend.** Invitations, and emails for approved, needs changes, declined, scheduled, ready to collect, new request waiting for the committee, and a reminder before the hold ends.

**Printer bridge.** A small always-on computer at the space (for example a Raspberry Pi) that makes outbound HTTPS calls only, so no inbound ports open on the school network. It polls each printer's Moonraker API on the local network (K2 series, port 7125, confirm on the actual machines) every few seconds. It sends state, progress, time remaining, temperatures and file name, plus a heartbeat, to a protected route handler, signed with a secret key. The route validates and writes to Firestore, so no Firebase credentials sit on the bridge. It runs as a restartable system service. The operator marks a job started on a printer in the site, and the bridge's progress attaches to that job. The bridge does not start prints or generate the 3D preview, which comes from the uploaded file in the browser. If the bridge is offline, operators can still mark jobs started and done by hand. Camera feeds, if ever added, stay admin-only.

**Filament use from the printers.** Stock should follow what the printers actually used, not only the slicer's estimate. The K2 series runs Klipper with Moonraker built in, and Moonraker's job history records filament used per job in millimetres. After each job the bridge reads that figure and sends it with the job. The site converts length to grams using the material's density and filament diameter (both settings per material, for example PLA about 1.24 g/cm3 and 1.75 mm) and deducts that from the material's stock. Keep the operator's slicer figure alongside it and flag a large difference. If the actual figure is not available, fall back to the operator's figure. Moonraker also supports the Spoolman spool manager, which tracks remaining weight per spool, so consider it if the built-in tracking is not enough. The K2's CFS (filament system) has RFID recognition and remaining-filament tracking on the machine, but confirm on the real printers whether that remaining weight is readable over the network before relying on it. Until then, compute remaining stock from deductions and let an operator correct it by weighing a spool.

**Smart plugs.** Use a Shelly Plug US Gen4 (UL-certified) on each printer. The bridge reads watts and cumulative kWh over the local network and writes kWh per job. Until installed, the impact page uses an admin-set average draw labelled as an estimate.

**Later.** An automatic cost estimate by slicing the uploaded file with a command-line slicer (PrusaSlicer or CuraEngine) in a small container, since Vercel functions are poorly suited to slicing.

## Build plan

Build in phases. Each phase ends in something Nicolas can try. Keep a short handoff file and a build log in the repo, as in the check-in app.

Also write a HANDOVER.md in the repo from the Handover Guide document, covering accounts and owners, where secrets live, how to deploy, backups and restore, routine tasks and what to do if the site or the printer bridge is down. Turn on scheduled Firestore backups in the Montreal database.

**Phase 1: Foundation**

- New repo, Firebase project and Vercel project under DICES accounts.
- Sign-in with Google and email, member records, roles with custom claims, the roleChanges log, and invites by Resend.
- The agreement gate, with versioned agreement records and enforcement in route handlers and database rules.
- The admin portal: roles, settings, programs, groups, printers as a list.
- The two data locations (Montreal database and functions, US photo bucket with automatic resizing), the matching rules, and the design page with the theme document.
- Profile data download and deletion request, with the admin screen and log for data requests.
- Done when: Nicolas can invite a member, the member must accept all four agreements before seeing anything else, and an admin can grant a role and see it logged.

**Phase 2: Requests and review**

- Drag-and-drop upload with 3D preview, dimensions and build-volume check.
- The request form with purpose, repair details, the two ticks and the cost estimate from settings.
- The prohibited-prints notice on the upload form, with the list read from settings, and in-stock materials only on the request form.
- The committee review screen and decisions, with the reason shown to the member.
- Email notifications for request events.
- Done when: a member submits, a committee member approves, asks for changes or declines, and the member sees the result and gets an email.

**Phase 3: Calendar, check-in and queue**

- Sessions and programs, the calendar with workshop sign-up and Thursday RSVP.
- Check-in on a tablet kiosk, and the show-up rule with waivers.
- The operator view, job statuses, the public queue board by session, caps and allowances, pickup and the hold with a reminder.
- Payment at the session: the operator enters grams and hours, the site shows the amount, and the operator marks the job paid (card, cash, bursary or waiver) by hand. Loading is blocked until then.
- Failures and events.
- The photo prompt when a job is marked done, the photos record with its statistics, the opt-out flag on check-in, the public gallery and the admin gallery editor.
- The stock section (materials, spools, Add stock, deduction on job done, low-stock emails with reminders) and the incident log with its admin email. Done when finishing a job lowers a material's stock and crossing the threshold sends one email.
- Done when: an approved request waits for check-in, is sliced and marked paid by the operator, joins the queue, moves through printing to collected, and a failed print gets a free reprint.

**Phase 4: Memberships and public pages**

- The Zeffy webhook for the club campaign, manual payments, and tiers.
- The Zeffy print-cost form, the pay button and QR code on the member's request, webhook matching of a payment to its job with mismatch flags, and the cash box report. Done when a Zeffy payment marks the matching job paid and the job can then be loaded.
- Zeffy payment history on the member profile, the webhookEvents log, and the signed API between D-CEL and the check-in app. Done when a member's payments show on their profile and a check-in made in the check-in app appears in D-CEL.
- The public front page with site copy, the design rules sheet and the starter pack page.
- Done when: a Zeffy membership creates or updates a member and the public pages show no member names.

**Phase 5: Printer status and impact**

- The bridge with admin and public status views, heartbeat and last-seen, and manual fallback.
- Shelly plug readings and kWh per job.
- The scheduled `summary` function and the impact page, plus the funder report exports by program and age group.
- Done when: both printers show live status, a finished job records its grams, hours and kWh, and the front page shows the totals and confirmed repairs.

**Later:** automatic slicing estimate, repair request form, gallery of process, peer model review, volunteer training records and badges, maintenance log, e-signed waivers and guardian-linked youth accounts, add-a-printer signal.

**Working rules for Claude Code**

- Do not invent answers to the open decisions. Add a setting with the default shown above.
- Keep member names out of every public page and every funder report.
- Write role and status changes only from server code.
- Write short tests for the agreement gate, the show-up rule and the queue order.
- Confirm unknowns on the real hardware, such as the Moonraker API and the build volume, before relying on them.
- Every rule, number and threshold in this brief is editable by an admin in the web app. Never hard-code one. This includes caps, allowances, hold period, approvals needed, show-up rule and its window, rates, retention periods, printer draw, wait threshold, and the sign-in method.
- Never let a job be loaded or started before payment, a bursary or a waiver is recorded. Cash must work without the Zeffy webhook.
- Personal information goes only in the Montreal database. Only resized photos of objects go in the US bucket. Never store a photo of a person.
