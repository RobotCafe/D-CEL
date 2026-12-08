# Denman Creative Eco Lab (D-CEL)

Member, calendar and print-queue site for the Denman Creative Eco Lab, run by the Denman Island
Community Education Society (DICES). Address: dcel.denman.app.

- **What to build, and why:** [`dcel-handoff/docs/`](dcel-handoff/docs/). The Build Brief is the source
  of truth; where documents disagree, it wins. Screen mockups are in [`dcel-handoff/mockups/`](dcel-handoff/mockups/).
- **What has been done:** [CHANGELOG.md](CHANGELOG.md), updated with every change.
- **How to run and look after it:** [HANDOVER.md](HANDOVER.md).

## Stack

Next.js 16 (App Router) on Vercel · Firebase Auth · Firestore in Montreal (`northamerica-northeast1`) ·
Firebase Storage (US bucket for photos of objects only) · Resend for email · Zeffy for payments (Phase 4).

## Run it locally

```bash
npm install
cp .env.example .env.local   # then fill in the values (see HANDOVER.md)
npm run dev                  # http://localhost:3000
npm test                     # unit tests (gate, settings, theme, requests, queue, signing)
npm run lint && npm run typecheck
```

On Windows, run the tests from a path with a capital drive letter (`C:\...`). If the folder is opened as
`c:\...`, Vitest loads itself twice and every file fails with "Cannot read properties of undefined (reading 'config')".

Without `RESEND_API_KEY`, emails are printed to the terminal instead of sent.

## How the code is laid out

| Path | What it is |
| --- | --- |
| `src/lib/settings/definitions.ts` | Every rule, number and threshold, with its default. Nothing is hard-coded elsewhere. |
| `src/lib/agreements.ts` | The four sign-up agreements, their versions, and the gate logic (tested). |
| `src/content/agreements/*.md` | Agreement texts. `{{tokens}}` are filled from settings. Raise the version in `agreements.ts` when a text changes. |
| `src/lib/session.ts` | Session cookie, `requireMember()` / `requireRole()` for pages, `assertMember()` for actions. |
| `src/lib/members.ts` | Member records (one per person, matched by email), invites, roles copied to custom claims. |
| `src/lib/theme/` | The design page's theme, applied as CSS variables. |
| `src/app/(public)` | Front page, calendar, queue, gallery, impact, design rules, starter pack, terms, sign-in. |
| `src/app/welcome` | The agreement gate. |
| `src/app/(member)` | Dashboard, profile, requests, committee review. |
| `src/app/admin` | Admin portal. |
| `src/lib/*Rules.ts` | Pure logic with tests: requests, queue, Zeffy payments, partner signing, bridge reports, impact totals. |
| `src/lib/zeffy.ts`, `src/lib/partner.ts` | Zeffy payments and memberships; the signed API for the check-in app. |
| `src/lib/printers.ts`, `src/lib/summary.ts`, `src/lib/reports.ts` | Printer status from the bridge, the public totals, funder reports. |
| `src/app/operator` | Operator screens: today, kiosk, sessions, stock, incidents, cash box. |
| `src/app/api` | Uploads, the daily task, the Zeffy webhook, the check-in app and printer bridge routes. |
| `bridge/` | The printer bridge program for the computer at the space, with install steps. |
| `firestore.rules`, `storage.rules` | Database and file rules. Browsers never write; all writes are server code. |

## Working rules (from the brief)

- Do not invent answers to open decisions: add a setting with the default from the brief.
- Keep member names out of every public page and every funder report.
- Write role and status changes only from server code, and log them.
- Never let a job be loaded or started before payment, a bursary or a waiver is recorded.
- Personal information goes only in the Montreal database. Only resized photos of objects go in the US bucket.
