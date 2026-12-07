# Denman Creative Eco Lab (D-CEL): Technical Sketch (Next.js, Firebase, Vercel)

Dec 5, 2026 · @Nicolas

**Purpose.** D-CEL serves two purposes with one set of equipment. It gives the Denman Island community access to equipment they do not have, and it gives CFEC (Canucks Family Education Centre) a space to run programming such as the Creative Eco Hub workshops. CFEC's priority is adult education, but because the space partners with the community school, groups of other ages will also use it. The site tracks workshops and programs separately from member prints, so funders can get usage reports.

## Architecture decision

The D-CEL site is a separate web app, not a module inside the DICES check-in app.

- **Separate product.** It has its own Next.js app, Firebase project and Vercel project. The check-in app keeps running on its own.
- **Different users.** The check-in app is staff-only. The D-CEL site needs member logins, a committee, and public pages.
- **Zeffy is the link.** When the 3D printing club campaign is created in Zeffy, both apps can connect to it. They share no database.
- **Companion to the check-in app.** If a headcount of visits to the space is wanted, the check-in app can track it as its own program, independent of the print queue.

## Stack and hosting

The stack matches the check-in app, so the same skills and tooling apply. The GitHub repo, Firebase project and Vercel project all live under DICES-owned accounts from the start, not personal ones, so the society owns the code, the data and the hosting.

| Layer | Service | What it does |
| --- | --- | --- |
| Web app | Next.js on Vercel | Member pages, request form, committee review, queue board, printer status, admin portal |
| Sign-in | Firebase Auth | Google sign-in and email sign-in |
| Database | Firebase Firestore | Members, requests, decisions, jobs, sessions, printer status, logs |
| Files | Firebase Storage | Uploaded print files, with a retention period |
| Server code | Next.js route handlers | Zeffy webhook, invites, notifications, role changes, intake of printer status |
| Email | Resend | Invitations and notification emails |
| Printer bridge | Small always-on computer at the space | Reads printer status locally and sends it to Firebase |
| Payments | Zeffy | Club campaign and memberships |
| Source | GitHub | Repo under a DICES-owned account |

The operator still loads and unloads the printers by hand. A small bridge at the space reports live printer status to the site.

## Printer status from afar

Seeing the printers from off-island is a requirement. Admins need to know how the printers are doing when nobody is at the space, and the public page shows what is printing.

- **Local bridge.** A small always-on computer at the space, for example a Raspberry Pi, reads each printer's status over the local network and sends it to Firebase. The K2 series runs Klipper and serves a Moonraker API on the local network, port 7125 by default ([Printago setup guide](https://docs.printago.io/docs/connecting-printers/creality)). Vercel cannot reach a printer's local network directly, which is why the bridge is needed.
- **What it reports.** State (idle, printing, paused, error), progress, time remaining, temperatures and the current file.
- **Admin view.** Live status of both printers, an alert when a print finishes or fails, and a last-seen time so an offline bridge is obvious.
- **Public view.** Each printer's current job, progress and estimated finish, with a 3D preview of the model.
- **3D preview.** Members upload their print file, so the site can render the model in the browser. Print files can also carry an embedded thumbnail. The choice is made during the build.
- **Privacy.** The public page shows project titles only, never member names. Camera feeds, if added, stay admin-only.
- **Manual fallback.** Operators can still mark jobs started and done by hand, so the queue keeps working if the bridge is offline.
- **Alternative.** Hosted services such as [Printago](https://printago.io/printers/creality-k2) connect K2 printers over Moonraker with remote monitoring. The decision is to build a custom bridge instead.

Printago's guide covers the K2, K2 Plus and K2 Pro, but the bundle's printers should be confirmed on the actual machines.

### Is the bridge needed, and how to build it

**Why it is needed.** The site runs on Vercel, outside the school network. Printers on the school network have private addresses that Vercel cannot reach. Opening the network to the internet is not a good option: Moonraker is built for a trusted local network, and an API key is optional ([Printago](https://printago.io/printers/creality-k2)). A bridge avoids this by making outbound connections only, from inside the network to the site, so no inbound ports are opened. Without a bridge the site has no live status, only the manual started and done buttons.

**Build steps**

1. Ask the school's IT admin for a permanent spot on the network: a wired connection for the bridge, fixed addresses for the bridge and both printers, and confirmation that they can reach each other (some networks isolate devices).
2. Confirm the API on each printer from a computer on that network, by opening its Moonraker address on port 7125 in a browser and checking that it reports print state and progress.
3. Write a small service in Node or Python that polls each printer every few seconds and reduces the answer to a few fields: state, progress, time remaining, temperatures, file name.
4. Send those fields to a protected route on the site over HTTPS, signed with a secret key held by the bridge. The site validates them and writes to Firestore, so no Firebase credentials sit on the bridge.
5. Send a heartbeat so the admin view can show a last-seen time and flag an offline bridge.
6. Run it as a system service that restarts after a failure or power cut. Keep the secret out of the repo and replace it if the bridge is replaced.
7. Tie status to jobs: the operator marks a job started on a printer in the site, and the bridge's progress attaches to that printer's current job.

**What the bridge does not do.** It does not start or stop prints or send print files, since operators still load jobs by hand. It does not produce the 3D preview, which comes from the uploaded file.

## Roles and permissions

Any member can hold one or more roles. An admin assigns them in the admin portal, starting with Nicolas.

- **Where roles live.** Each member's record lists their roles. The same roles are copied into their sign-in token (Firebase custom claims) so the app and database rules can check them without extra lookups.
- **Who can change roles.** Only admins, through server code. The browser never writes roles directly.
- **What rules enforce.** Members read and edit only their own requests. Committee members read all pending requests and record decisions. Operators update job status. Admins manage everything.
- **Separate key access.** Key holder is its own role, granted only after vetting and independent of operator status.
- **Audit trail.** Every role change records who made it and when.

## Sign-in and invites

**Agreement gate.** Right after first sign-in, before any other screen, the member must tick the terms of use, the waiver, the photo and media release and the privacy notice. The site stores each agreement as a record with the member, the document version and the time, and a guardian's confirmation for members under 18. Route handlers and Firestore rules refuse requests from any account whose agreements are missing or out of date, so the gate cannot be skipped by going straight to a page. When a text changes, its version number changes and members see the gate again. The wording is in the Member Terms of Use document.

- **Two ways in.** Members sign in with a Google account or with their email address, so people without a Google account can join.
- **One record per person.** Both methods lead to the same member record, matched by email address.
- **Invitations.** Admins send email invitations from the site using Resend. The invite link creates the account and sets the starting role.
- **Roles stay admin-assigned.** Signing up never grants a role on its own.

## Member portal

The portal is where members upload files and follow their requests, so it should be simple and quick.

- **Dashboard.** The member's monthly allowance, their active requests, and a button to start a new one.
- **New request.** A drag-and-drop box accepts STL, 3MF or OBJ files. Once the file lands, the page shows a spinning 3D preview, the model's dimensions, and a check against the printer's build volume (confirm the volume for the bundle's model).
- **Request form.** Project title, purpose, material and color, and the responsible-use checkbox. The page shows the cost estimate and how the print counts against the allowance, then the member submits.
- **My requests.** Each request with its status, from pending committee review through in queue to ready to collect, and the reason if changes were asked or the request was declined.
- **Public page.** Printer status and the queue board show project titles only, never member names.
- **Staff views.** Committee review screen, operator view for loading jobs and marking them started and done, and the admin portal for roles, rates and rules.

## Cost estimate

The goal is cost recovery, not profit. Rates cover filament, electricity, and a share of printer maintenance, plus an equipment recovery line if the board adopts one. The board approves a published rate sheet.

**Formula:** filament in grams times the per-gram rate, plus print hours times an hourly rate that covers power and wear.

- **Phase 1, no slicing.** Members can enter an estimate if they have one. At approval, the operator slices the file in Creality Print and enters the real grams and hours. The member sees the final cost after approval, and the committee screen shows the member's estimate beside the operator's figure.
- **Phase 2, automatic estimate.** Slice the uploaded file with a command-line slicer (PrusaSlicer or CuraEngine) in a small container or server, since Vercel functions are poorly suited to heavy slicing. Hosted slicing services also exist and are worth evaluating.
- **Label it as an estimate.** A generic slicer profile will not match the K2's real speeds, so the operator's figure is the one that counts.
- **Multi-color waste.** Purge waste on multi-color prints is included in the grams.

## Public impact page

The front page shows D-CEL's real footprint next to what it has kept out of the trash, so visitors see the full picture, not only the good news. It reads from totals the site already collects and adds one optional field for repairs.

| Figure on the page | Where it comes from |
| --- | --- |
| Plastic printed (kg) | Sum of final grams on collected and failed jobs, so waste is counted too |
| Print hours | Sum of recorded hours per job |
| Electricity (kWh) | Print hours times each printer's average draw in kW, set by an admin and labelled as an estimate |
| Cost to run vs cost recovered | Rate sheet costs against fees paid through Zeffy |
| Things repaired instead of replaced | Count of approved repair jobs where a committee member or the operator confirmed the repaired object |
| Prints by purpose | Count of jobs per purpose: workshop, school or community, repair, personal |

**Measuring electricity.** The printers' power draw is not yet known, so start with a measurement, not an assumption. Moonraker reports heater power as a share of maximum, but that misses the motors, fans, electronics and enclosure, so it would undercount.

- **Phase 1: one metered plug.** Put an energy-monitoring smart plug on a printer for a few typical prints, then set the average draw per print hour in the admin settings and label the page figure as an estimate.
- **Phase 2: a plug on each printer.** The bridge reads watts and cumulative kWh from each plug alongside the printer status and writes the kWh for each job, so the page shows measured electricity, not an estimate.

| Option | Approx. price (USD) | Notes |
| --- | --- | --- |
| Athom Tasmota plug, 16A US | about 13 to 18 | Cheapest; pre-flashed Tasmota with a local web and MQTT interface; the seller says it benefits from calibration; ships from China, so check Canadian delivery and whether its safety certification suits a school building |
| Shelly Plug US Gen4 | about 20 to 25 | UL-certified; local HTTP and RPC interface the bridge can poll; made for 15A, 1800 W loads |

Both report watts and kWh over the local network, so the bridge needs only a small polling call on the same network as the printers. Prices are approximate and should be checked at purchase. Decision: use the certified Shelly Plug US Gen4, for both the Phase 1 measurement and the permanent plug on each printer, so nothing needs replacing if the school or its insurer asks for certified devices.

**Repair field.** When a member picks the repair purpose, the form asks what the print fixes (a handle, a connector, a missing part) and which object it belongs to, with an optional photo. The committee confirms this at approval, and only confirmed repairs are counted. The page shows the number with a few photos, not an estimated weight of waste avoided, because that figure would be mostly guesswork.

**Privacy.** Totals and project titles only, never member names. Photos appear only for members who agreed to the photo release and uploaded the image for this purpose.

**How it is built.** A scheduled function writes the totals to one summary document in Firestore, and the public page reads only that document, so visitors never touch member records. The same totals feed the CFEC and board reports, with a date range filter and a split by program and age group.

## Calendar, check-in and attendance

"Calendar" is a top-level menu item, and the next few sessions are previewed on the front page. Both weekly sessions are for members only.

| Session | What it is | Calendar entry shows | Attendance |
| --- | --- | --- | --- |
| Wednesday | Scheduled three-hour workshop | Title, spots left, sign-up button | Sign-up, then check-in |
| Thursday | Open make time, three hours | "Open make time", the hours, and whether printers are loading | Drop-in, with optional RSVP |

**One source of dates.** Sessions are records in the same programs collection that feeds funder reports, so one place drives the calendar, sign-ups, attendance and reports.

**Check-in.** Members check in on a tablet kiosk at the space (the pattern the DICES check-in app already uses). Each check-in links the visit to the member, the session and the program, and is the attendance record for reporting by counts and age group.

**Show-up rule for printing.** Members can upload a file and have it reviewed at any time. An approved request carries the state "approved, waiting for check-in" until the member has a check-in on a session, and then joins the queue for loading. A Wednesday workshop check-in counts. The committee or the operator can waive the rule with a recorded note. In the request lifecycle, this adds one wait state between Committee review and Queued, with a waiver path that skips it.

**Open point.** Whether the check-in must be on the same day as the loading, or on any session in a set window, is not decided. The first term starts with the same-day rule and a waiver.

**Volunteer sessions.** A volunteer is a role with its own application record that moves through vetting, training with a sign-off, a shadowing trial and solo sessions. Key access is a separate role, granted only after the insurer is told. A session run by a volunteer is a session record with that volunteer as its operator, so it appears on the calendar and has its own check-in and attendance. The approval and show-up rules are the same for every session. A themed session, such as a repair day, is a label on the session, not a different rule set.

## Printer capacity and growth

Both printers are loaded on Wednesday and may still be running on Thursday, so capacity depends on how long jobs run, not only on the number of sessions.

- **Printers are a list.** Each printer is a record with a name, model, status connection, smart plug and an active flag. Nothing in the queue, the bridge or the reports assumes two.
- **Estimated next free slot.** The queue and request form show when each printer next becomes free, from the running job's progress and the estimated times of the jobs ahead, so members see the real wait. It is an estimate and is labelled as one.
- **Add-a-printer signal.** The admin reports track average wait in sessions and queue length. When average wait passes a threshold the board sets (for example two sessions) or the queue stays above a set length over several weeks, the dashboard flags that another printer is worth adding.
- **Printer builds.** A workshop in which members build printers from spare parts adds to capacity and teaches the machines. A club-built printer is added as a new record only after it passes the checks in the equipment policy in the board reference document.
- **Each new printer needs** a status connection for the bridge, a certified smart plug for electricity, and a place at the space.

## Site copy and features from the proposal

The site carries the mandate of the Creative Eco Hub proposal in its words and in a few features.

**Draft front-page copy**

> A place on Denman to make, repair and learn together. No experts, no judgment, and everyone has a piece of the puzzle. Come to Wednesday's workshop or Thursday's open make time, bring something broken, and leave with it working. Every print here is meant to keep something useful out of the trash.

**Draft sign-up line**

> You do not need your own computer or any experience. We pair up, share jobs and learn from what goes wrong. If cost is a problem, DICES bursaries are available for people in need: contact DICES.

**Features that follow from the proposal**

| Feature | Why | Phase |
| --- | --- | --- |
| Repair request form | The Island Repair Blitz and Fix-It Registry: neighbours submit a photo and a note about something broken | Later; members only for now, since anyone can be a member |
| Gallery of process | Shows failed prints, cardboard prototypes and iterations beside finished work, each with its story, and before-and-after repairs | Later |
| Design rules sheet | The proposal's printable guide to tolerances, minimum walls and overhangs, linked from the request form | MVP, as a page |
| Layer preview step | Members look at the slicer preview before submitting, as the proposal asks for in workshops | MVP, a tick on the request form |
| Model review | Peers can comment on a model before it goes to the committee | Later |
| Starter pack list | The toolkit list from the proposal, shown to new members | MVP, as a page |
| Material notes | A short page on PLA, its limits and the plan to look at recycling plastic into filament | Later |

Wording rule for every screen: say "review" or "conversation", not "approval gate", and say "failed print", not "error" or "misuse". The site's tone matches the proposal's no-judgment, learn-from-failure approach.

## Programs, groups and funder reporting

Programs and workshops are tracked apart from member prints, so funders such as CFEC can get usage numbers without extra work.

| Collection | Holds | Key fields |
| --- | --- | --- |
| programs | Each workshop series or other program | title, funder, audience and age group, schedule, capacity |
| programSessions | Each meeting of a program | program, date, print-hours used |
| enrollments | A member's place in a program | member, program, status, attendance per session |
| groups | An outside group using the space, such as a school class | name, contact, age group, linked program |

- **Workshops first.** Print hours used by programs are logged against the sessions that use them, and club prints fill what remains.
- **Members and groups.** Each member record carries an age group, and members can belong to programs and groups. Admins manage them in the admin portal.
- **Mixed ages.** CFEC's priority is adult education. Because the space partners with a community school, groups of other ages will also use it, so reports can be filtered by program and age group.
- **Reports.** Attendance per program, print hours for programs versus club use, members by group, and prints by purpose, exportable for funders.
- **Privacy.** Reports show counts, not names, and children's records follow the retention policy.

## Data model

| Collection | Holds | Key fields |
| --- | --- | --- |
| members | One record per person | name, email, roles, membership tier, orientation date, waiver status, guardian link for youth, age group |
| requests | A member's print request | member, file, purpose, size and filament estimate, cost estimate and final cost, responsible-use acknowledgement, status |
| decisions | One per committee member per request | request, committee member, approve or change or decline, reason, date |
| jobs | An approved request in the queue | request, priority, printer, session, start and finish, outcome |
| sessions | Each operator session | date, hours, print-hours left, notes |
| printers | The two K2 printers | name, live status and progress from the bridge, last seen, current job |
| events | Failures, no-shows, pickups | job, type, who is responsible, effect on allowance |
| settings | Rules set by admins | caps, allowances, hold period, approvals needed, price table |
| roleChanges | Audit log | member, role, changed by, date |

## Request lifecycle

Each request moves through the statuses below. Status changes are written by server code, and each one records who made it and when.

&#91;embedded content: job statuses · 10 states, 4 branches\]

A machine fault earns a free reprint at the front of the queue. A bad file counts against the member's monthly allowance. Parts are released after seven days uncollected.

## Zeffy tie-in

The 3D printing club gets its own campaign in Zeffy. Both apps can connect to it, and neither depends on the other.

- **D-CEL site.** Receives the club campaign's webhook, then creates or updates the member's membership record (tier, status, renewal). Members are matched by the email they used in Zeffy.
- **Check-in app.** Can connect to the same campaign on its own if the club's visits or payments should show there.
- **Same safeguards as the check-in app.** Verify the webhook signature, and flag refunds and disputes so the membership can be reviewed.
- **Manual payments.** Cash or e-transfer memberships need a way for an admin to record them by hand.

## Files and notifications

**Files**

- Members upload print files with the request. Storage rules let a member read only their own files, while committee members and operators can read files on active requests.
- Files are deleted after a set retention period, to be decided by the board.
- Children's records need extra care and a retention policy (BC PIPA applies).

**Notifications**

- Email to the member when a request is approved, needs changes, is declined, is scheduled, or is ready to collect.
- Email to committee members when a new request is waiting.
- A reminder before the seven-day hold on uncollected parts runs out.
- Text messages and in-app alerts can come later.

## Build phases

1. **Foundation.** New repo, Firebase project and Vercel project under DICES accounts. Sign-in, member records, roles, programs and groups, and the admin portal.
2. **Request flow.** Drag-and-drop upload with 3D preview and build-volume check, request form with the responsible-use checkbox, cost estimate, and committee review with decisions.
3. **Queue and sessions.** Operator view, public queue board by session, job statuses, pickup and the seven-day hold, plus the printer bridge with admin and public status views.
4. **Memberships and notifications.** Zeffy webhook for the club campaign, tiers, and email notifications.
5. **Later.** Automatic slicing estimate, certification badges, volunteer training records, event calendar, waivers, maintenance log, project gallery, usage reports for funders.

## Open questions

- [ ] Name and domain for the site (a DICES subdomain or its own)
- [ ] Email sign-in method: email link or password (Google sign-in is included)
- [ ] How many committee approvals a request needs, and who sits on the committee
- [ ] Retention period for uploaded files and for youth records
- [ ] Whether the club campaign in Zeffy has tiers, and what each includes
- [ ] Whether the check-in app should track club visits, or the site's own records are enough
- [ ] Who at DICES holds admin access besides Nicolas, and when it is delegated
- [ ] Answers on unattended printing and insurance, which affect how sessions and long prints are scheduled

* [ ] Talk to the school's IT admin about a permanent spot for the bridge on the school network (internet at the space is confirmed)
* [ ] Whether to add a camera, and who may view it

## Update, 5 December: photos, data location, payments and the check-in link

The Build Brief for Claude Code holds the current detail. These points change this sketch:

- **Photos of prints.** Photographing printed objects, during and after printing, is allowed and part of the photo release. When an operator marks a job done, the screen prompts for a photo, which is stored with the job's statistics (grams, hours, kWh, purpose, printer). Members who opt out of being photographed are never photographed. A public gallery shows photos with statistics and no names, and admins can edit it.
- **Data location.** Personal information is stored in a Firestore database in Montreal. Photos of objects are resized automatically and stored in a US bucket, with no names. Firebase Auth identities cannot be pinned to Montreal, so the privacy notice must say so.
- **Payments.** Payment is taken at the session after slicing, by card tap, QR code or cash, and Zeffy payment details are stored on the member's profile in Montreal. All Zeffy webhooks go to one verified route.
- **Check-in app link.** D-CEL and the check-in app now talk through a small signed server-to-server API keyed on member email, not a shared database. This replaces the earlier plan that they connect only through Zeffy.
- **Design page.** Colours and fonts are theme settings an admin edits in the web app, applied through CSS variables.
