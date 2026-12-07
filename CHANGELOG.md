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

**Not done yet in Phase 1**
- Firebase project, Montreal database, web app and sign-in providers: being set up next.
- Vercel project and first deployment.
- Montreal Storage bucket for print files, the Resize Images extension on the US photo bucket, and scheduled
  Firestore backups: these need the Firebase Blaze (pay-as-you-go) plan.
