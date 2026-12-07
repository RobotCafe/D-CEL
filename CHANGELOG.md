# Changelog

Everything done on the D-CEL site, newest first. Each entry says what changed and why, including setup
done outside the code (Firebase, Vercel, DNS). Phases follow the Build Brief in `dcel-handoff/docs/`.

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
- Resend (`RESEND_API_KEY`, `EMAIL_FROM`) and its sending domain.
- Montreal Storage bucket for print files, the Resize Images extension on the US photo bucket, and scheduled
  Firestore backups: these need the Firebase Blaze (pay-as-you-go) plan.
