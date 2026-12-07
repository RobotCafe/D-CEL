# Denman Creative Eco Lab (D-CEL): handoff for Claude Code

Site name: Denman Creative Eco Lab (short name D-CEL). Address: dcel.denman.app.
Run by DICES (Denman Island Community Education Society). The funded pilot workshops keep their own name, "Creative Eco Hub".

## Read in this order
1. docs/Build-Brief.md : the single source of truth. Where documents disagree, this one wins.
2. docs/Member-Terms.md : the wording shown to members at sign-up.
3. docs/Technical-Sketch.md and docs/Board-Reference.md : background and board questions.
4. docs/Handover-Guide.md : becomes HANDOVER.md in the repository. Fill every [bracket] before launch.
5. mockups/ : 20 screen mockups (one .dc.html file each), sample data only.

## Notes on the mockups
- They are visual guides, not code to copy. Look: paper background #F6F3EC, ink #1F2421, forest green #2F6B4F, amber #9A5B16, Space Grotesk headings, Inter body.
- The files come from a design canvas and load a shared support script, so open them through the canvas rather than as plain pages. Read them as markup for layout and wording.
- Not mocked up: the full impact page with repair photos, and a dedicated member request list.

## Stack and data rules (summary, see the brief)
Next.js on Vercel, Firebase Auth, Firestore, Storage, Resend, Zeffy webhook.
Personal information in Montreal (northamerica-northeast1); only resized photos of printed objects in a US bucket.
Never print before payment is recorded. The check-in app is a separate app, linked by a signed API, no shared database.
