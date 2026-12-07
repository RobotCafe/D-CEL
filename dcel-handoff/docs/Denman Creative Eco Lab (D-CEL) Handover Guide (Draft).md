# Denman Creative Eco Lab (D-CEL): Handover Guide (Draft)

For whoever runs or maintains the D-CEL site next: a volunteer, the next contractor, or the DICES board. Fill each \[bracket\] in before launch. It becomes HANDOVER.md in the repository.

## Why this exists

The site was built by one person. This guide lets the club keep running if that person is away. Update it whenever an account, a secret or a routine changes.

## Accounts and owners

Every account is owned by DICES, not by an individual. For each, record the owner, a second administrator and where the recovery details are kept.

- GitHub (code): \[owner\], \[second admin\]
- Firebase (database, sign-in, storage): \[owner\], \[second admin\]. Database and functions in Montreal, photo bucket in the US.
- Vercel (hosting): \[owner\], \[second admin\]
- Resend (email): \[owner\], \[second admin\], sending domain \[domain\]
- Zeffy (payments): \[owner\], \[second admin\]
- Domain and DNS: denman.app, site at dcel.denman.app, \[registrar\], \[owner\]

## Where secrets live

List where each secret is stored, never the secret itself: Zeffy webhook secret, printer bridge key, check-in app signing key, email key. Say who can read each one and how to rotate it.

## How to deploy

How a change reaches the live site, how to roll back, and who can approve. \[Fill in once the repository exists.\]

## Backups and restore

Scheduled Firestore backups are on. Record how often they run, where they are kept, for how long, and the steps to restore one. Test a restore once a year.

## Printer bridge and smart plugs

Where the bridge computer is, how it is powered, how to restart it, what a healthy heartbeat looks like, and how operators work by hand if it is offline. List the printers' network names and the smart plugs.

## Routine tasks

- Every session: check members in, mark jobs, take a photo of each finished print, record payments, count the cash box.
- Weekly: check stock levels and the low-stock emails, review any logged incidents, check the printer bridge is reporting.
- Monthly: review settings, the gallery and open data requests, and check the backup ran.
- Each term: review the terms, the prohibited-prints list and the volunteer list.

## Data requests

How to answer a member's request to download or delete their data, who is allowed to answer, and the time limit set in settings. Keep payment records for the bookkeeping period.

## If something breaks

- The site is down: \[who to call, hosting status page\].
- Payments are not arriving: check the Zeffy webhook log, then pay or mark by hand and note it.
- The printer bridge is offline: operators mark jobs started and done by hand.
- Wi-Fi is down at a session: use the paper check-in sheet and enter it later.

## Who to ask

&#91;Names and contacts: DICES board contact, bookkeeper, insurer, the person who built the site.\]

## When someone leaves

Remove their access to every account above, rotate any secret they could read, and change their role in the admin screen.
