# Denman Creative Eco Lab (D-CEL): Handover Guide

For whoever runs or maintains the D-CEL site next: a volunteer, the next contractor, or the DICES board.
Fill each [bracket] in before launch. Update this file whenever an account, a secret or a routine changes,
and note the change in [CHANGELOG.md](CHANGELOG.md).

## Why this exists

The site was built by one person. This guide lets the club keep running if that person is away.

## Accounts and owners

**Current state (build period):** the GitHub repo, Vercel project and Firebase project are on Nicolas's
personal accounts while the site is built. They move to DICES-owned accounts when the build is finished
(see "Transferring to DICES" below). The brief asks for DICES ownership; this is a deliberate, temporary exception.

For each account, record the owner, a second administrator and where the recovery details are kept.

| Account | What it holds | Owner | Second admin |
| --- | --- | --- | --- |
| GitHub `RobotCafe/D-CEL` | Code | Nicolas (to transfer) | [second admin] |
| Firebase `dcel-denman` | Database (Montreal), sign-in, photo bucket (US) | Nicolas (to transfer) | [second admin] |
| Vercel `dcel` (https://dcel.denman.app, also https://dcel-one.vercel.app) | Hosting | Nicolas (to transfer) | [second admin] |
| Resend | Email, sending domain [domain] | [owner] | [second admin] |
| Zeffy | Payments (Phase 4) | DICES | [second admin] |
| Domain and DNS | denman.app at Namecheap (BasicDNS). `dcel` is a CNAME to `a27c3e160d20c6f0.vercel-dns-017.com.` | [owner] | [second admin] |

## Where secrets live

Never write a secret in this file or in the repository. Each lives in Vercel → Project → Settings →
Environment Variables (Production and Preview), and in the developer's own `.env.local`.

| Secret | What it is | Who can read it | How to rotate |
| --- | --- | --- | --- |
| `FIREBASE_SERVICE_ACCOUNT_BASE64` | Server access to Firebase | Vercel project members | Firebase console → Project settings → Service accounts → generate a new key, update Vercel, redeploy, then delete the old key in Google Cloud → IAM → Service accounts → Keys |
| `CRON_SECRET` | Lets Vercel run the daily task (hold reminders, releases, low-stock reminders) | Vercel project members | Set a new random value in Vercel and redeploy |
| `APP_SIGNING_SECRET` | Signs guardian-confirmation links | Vercel project members | Set a new random value and redeploy. Links already emailed stop working. |
| `RESEND_API_KEY` | Sends email | Vercel project members | Resend → API keys → create new, update Vercel, delete old |
| `ZEFFY_API_KEY` | Reads payments back from Zeffy to check them | Vercel project members | Zeffy → Settings → Integrations → API keys: create a new key, update Vercel, redeploy, revoke the old key |
| `ZEFFY_WEBHOOK_KEY` | Secret part of the webhook address Zeffy calls | Vercel project members | Set a new random value in Vercel, redeploy, then update the webhook address in Zeffy |
| `CHECKIN_APP_SECRET` | Signs every call between D-CEL and the check-in app, both ways | Vercel project members and the check-in app's admins | Set the same new value in both apps at the same time; calls fail in between |
| `BRIDGE_SECRET` | Signs the printer bridge's status reports | Vercel project members and whoever runs the bridge computer | Set a new random value in Vercel, redeploy, and put it in `/etc/dcel-bridge.env` on the bridge. Replace it if the bridge computer is replaced |
| Check-in app signing key (Phase 4) | Signs calls between the two apps | [who] | Change in both apps at once |

Public values (`NEXT_PUBLIC_FIREBASE_*`) are not secrets; they identify the Firebase project to browsers.

## Environment variables

See [.env.example](.env.example) for the full list with notes. `ADMIN_BOOTSTRAP_EMAILS` makes the listed
emails admins on their first sign-in; after that, admins grant roles in the admin screen.

## How to deploy

- Pushing to the `main` branch on GitHub deploys to production on Vercel. Other branches get preview deployments.
- Roll back: Vercel → Deployments → pick the last good deployment → Promote to Production.
- Firebase rules are deployed separately: `firebase deploy --only firestore:rules,firestore:indexes,storage` from the repo.
- The Storage bucket must allow the site's address for uploads: `node scripts/set-storage-cors.mjs service-account.json`.
  Run it once after the bucket is created and again if the site's address changes (edit the list in the script).
- Who can approve a change: [names].

## Data location

- Firestore database: Montreal (`northamerica-northeast1`). All personal information. If the default
  database ever cannot be created in Montreal, create a named database there and set `FIRESTORE_DATABASE_ID`
  (and `"database"` in `firebase.json`) to its name. A database's location can never be changed later.
- Default Storage bucket: United States (US-EAST1, inside the free tier). Photos: Resized photos of printed objects only; never people, never names.
- Print files: the same US bucket, under `printFiles/<request id>/`, never filed by name. Browsers upload with a
  15-minute signed URL from the site; the bucket's rules stay closed. Decided 2026-12-07: the concern is keeping members' (especially minors') records in Canada, and a file filed by request number carries no personal details on its own.
- Vercel functions run in Montreal (`yul1`) where offered; see `vercel.json`.
- Firebase Authentication (sign-in identities) cannot be pinned to Canada. The privacy notice says so.

## Backups and restore

**There are no scheduled Firestore backups.** The site must run entirely on free tiers, and Firestore backups have no
free allowance (their storage is billed from the first byte). Scheduled backups were set up on 2026-12-08 and removed
the same day, before any ran. A free nightly copy to the DICES Google Drive was also considered and turned down on
2026-12-08: the owner decided Firebase on its own is enough for now.

If DICES later accepts a small cost, turn them on again (daily kept 7 days, weekly kept 14 weeks; backups stay in
Montreal):

    firebase firestore:backups:schedules:create --project dcel-denman --database "(default)" --recurrence DAILY --retention 7d
    firebase firestore:backups:schedules:create --project dcel-denman --database "(default)" --recurrence WEEKLY --day-of-week SUNDAY --retention 14w

A backup is restored into a *new* database, never over the live one:
`firebase firestore:databases:restore --project dcel-denman --database restored-YYYYMMDD --backup <backup name>`, then
point `FIRESTORE_DATABASE_ID` in Vercel at it, or copy back only what is needed.

Uploaded files (print files and photos) live in the Storage bucket `dcel-denman.firebasestorage.app` (US-EAST1),
inside the free tier. Print files are deleted after the retention period anyway; photos of objects can be re-taken.

## Printer bridge and smart plugs

The bridge is a small always-on computer at the space that reads each printer (Moonraker, port 7125) and its
Shelly Plug US Gen4, and posts a signed report to `/api/bridge/status` every 30 seconds and whenever a printer
changes state. It only calls out, so nothing on the school network is opened. The program, its settings and
install steps are in [`bridge/`](bridge/README.md).

- **Healthy:** Admin → Printer status shows the bridge as Online (heard from in the last two minutes) and each
  printer's state, temperatures and power. Late means two to ten minutes; Offline means longer.
- **What it adds:** live progress on the queue board and operator page; a finished or stopped alert (on the operator
  page, Admin → Printer status, and by email to Settings → Printers → alert recipients); the plug reading when a job
  starts and the kWh when it is marked done; the filament the printer measured, used for stock with the operator's
  figure kept beside it and a flag when they differ by more than the setting.
- **If it is offline:** nothing stops. Operators mark jobs started and done by hand, grams come from the operator,
  and kWh is estimated from Settings → Site → printer average draw. Restart it with `sudo systemctl restart
  dcel-bridge`, or unplug and replug the computer; the service starts on boot.
- **Where things are:** [where the bridge computer is and how it is powered]. Addresses (fixed, from the school's IT
  admin): [bridge], [printer 1 and plug], [printer 2 and plug]. Printer ids for the bridge settings are listed in
  Admin → Printer status.

**Public totals and reports.** The impact figures come from one document, `summary/public`, rewritten after each
finished or failed print, after a repair is confirmed, every morning by the daily task, and on demand from Admin →
Printer status → Update now. Funder reports are in Admin → Reports, with a date range and a CSV download: counts and
totals by program, age group and purpose, never names; incidents appear as a count only.

## Zeffy and the check-in app

**Zeffy.** Memberships and print-cost payments arrive through a webhook at
`https://dcel.denman.app/api/zeffy/webhook?key=<ZEFFY_WEBHOOK_KEY>`. Zeffy does not sign its webhooks, so the site
never trusts the message: it fetches the payment back from Zeffy's API with `ZEFFY_API_KEY` first. Each payment is
handled once (`zeffyPayments/<payment id>`). Set-up:

1. Zeffy → Settings → Integrations → API keys: create a key, put it in Vercel as `ZEFFY_API_KEY` (sensitive).
   Only the Zeffy account's admin can create API keys, so this step goes through them.
2. Zeffy → Settings → Integrations → Webhooks: add the address above for the "payment completed" event.
3. Once a payment of each kind has arrived, copy the campaign ids from Admin → Zeffy into Settings → Money
   (print-cost campaign, membership campaign) and set the membership tiers.
4. Admin → Zeffy → "Check the last 7 days" catches anything the webhook missed. Payments it cannot match
   (no member with that email, amount not equal to the quote, refunds) appear under "Needs a look".

Cash and e-transfer memberships are recorded by hand in Admin → Zeffy. A person who joins on Zeffy before signing
in gets a member record that links itself when they first sign in with the same email.

**Check-in app.** The two apps share no database. They talk through signed calls: headers `x-dcel-timestamp`
(Unix seconds) and `x-dcel-signature` = `v1=` + hex HMAC-SHA256 of `timestamp.METHOD.path.body` with
`CHECKIN_APP_SECRET`; `path` includes the query string. Calls older than five minutes are refused. Every call is
logged in `partnerCalls`.

- `GET /api/partner/member?email=...` (or `?id=...`): member or not, agreements current, photo opt-out, membership.
- `POST /api/partner/check-in` with `{"email": "..."}` (or `"id"`, optional `"date"`): counts as a check-in for the
  show-up rule. Repeating it on the same day is harmless.
- D-CEL sends `membership.changed` events to `CHECKIN_APP_WEBHOOK_URL`, signed the same way, if that is set.

## Scheduled task

Once a day (15:00 UTC, about 7 or 8 am on Denman) Vercel calls `/api/cron/daily`: it emails the reminder the day
before a hold ends, releases parts after the hold, and repeats low-stock emails on the interval in settings. Check it
in Vercel → Project → Cron Jobs. If it stops, nothing is lost: run it by hand from there.

## Routine tasks

- Every session: check members in, mark jobs, take a photo of each finished print, record payments, count the cash box.
- Weekly: check stock levels and the low-stock emails, review any logged incidents, check the printer bridge is reporting.
- Monthly: review settings, the gallery and open data requests (Admin → Data requests shows due dates).
- Each term: review the terms, the prohibited-prints list and the volunteer list.
- When an agreement text changes: edit `src/content/agreements/<id>.md` and raise its `version` in
  `src/lib/agreements.ts`. Every member sees the gate again.

## Data requests

Members download their own data from their profile; each download is logged. Deletion requests appear in
Admin → Data requests with the date they must be answered by (the "Time to answer a data request" setting).
An admin either carries out the deletion (removes sign-in, profile and agreements; keeps nameless records for
accounting and reports) or closes the request with a reason. For a member under 18 the guardian makes the
request: confirm it came from them. Keep payment records for the bookkeeping period.

## If something breaks

- The site is down: check https://www.vercel-status.com and the Vercel deployment logs. [Who to call.]
- Nobody can sign in: check Firebase console → Authentication, and that `dcel.denman.app` is in Authorized domains.
- Emails are not arriving: check Resend → Logs, and the sending domain's DNS records.
- Payments are not arriving (Phase 4): check the Zeffy webhook log, then pay or mark by hand and note it.
- The printer bridge is offline (Phase 5): operators mark jobs started and done by hand.
- Wi-Fi is down at a session: use the paper check-in sheet and enter it later.

## Transferring to DICES

1. **GitHub:** Settings → Transfer ownership → the DICES organisation. Vercel's Git connection must then be re-linked.
2. **Vercel:** Project → Settings → Transfer project to the DICES team. Environment variables and domains move with it; check both after.
3. **Firebase:** a project cannot simply change hands. Add a DICES Google account as Owner (Google Cloud → IAM),
   move the project into DICES's Google Cloud organisation or billing account if it has one, then remove the
   personal account. Generate a new service-account key afterwards and update Vercel.
4. **Resend and DNS:** make sure the sending domain and API key belong to a DICES account.
5. Rotate every secret the previous owner could read (table above), then update this file.

## Who to ask

[Names and contacts: DICES board contact, bookkeeper, insurer, the person who built the site.]

## When someone leaves

Remove their access to every account above, rotate any secret they could read, and change their role in the admin screen.
