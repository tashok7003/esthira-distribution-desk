# Progress

Read this first in every new session, then `CLAUDE.md`, then `docs/PRD_v2.7.pdf` (only the sections the task needs).
Roadmap (dates, phases, gates): the "E-Cycle Distribution Desk: Build Roadmap" doc. Go-live: **Mon 15 Feb 2027**.

## Now: Phase 0 · Setup and decisions (30 Nov - 6 Dec)

| Item | Owner | Status |
|---|---|---|
| Repo laid out (prototype source + build, tests, PRD, CLAUDE.md, this file) | Claude | Done 4 Dec |
| Setup checklist `docs/SETUP.md` | Claude | Done 4 Dec |
| Data templates `data-templates/` | Claude | Done 4 Dec |
| WhatsApp template drafts `docs/whatsapp-templates.md` | Claude | Done 4 Dec (Ashok to approve wording) |
| Decisions list `docs/DECISIONS.md` | Claude | Done 4 Dec (answers pending) |
| Create the private GitHub repo and connect it to the Claude chat | Ashok | Done 4 Dec (`tashok7003/esthira-distribution-desk`) |
| Accounts (Supabase ×2, Cloudflare, Google Cloud, Meta, Sentry, uptime) — `docs/SETUP.md` | Ashok | Supabase ×2, Google sign-in, Cloudflare Worker + Access (all traffic, account members) done 13 Dec; Sentry, UptimeRobot to do |
| Meta business verification (ESTHIRA MOBILITY PRIVATE LIMITED) | Ashok | Done 4 Dec: verification successful |
| Meta app with WhatsApp, business phone number + display name, payment method in WhatsApp Manager | Ashok | To do |
| Week-1 decisions (due 4 Dec) | Ashok | To do |
| Send data templates to the team (team + catalog due 11 Dec) | Ashok | To do |

**Gate to Phase 1:** both Supabase projects exist; a push shows the prototype on a Cloudflare link behind Cloudflare Access; Meta verification submitted.

## Log
- 2026-12-13: First real sign-in: Ashok signed in with Google on the phase-1-foundation preview (staging) and landed on Today as Admin.
- 2026-12-13: **Phase 0 gate passed**: both Supabase projects exist, the site deploys from the repo behind Cloudflare Access, Meta business verification done.
- 2026-12-13: Staging database built by GitHub Actions (3 migrations); Ashok added himself as first Admin. Real app (`app/dist`) wired for sign-in, profile, Users, Catalog, Retailers, change approvals and inbox; other screens show and refuse changes until their phase. live1.py 30/30 against local Postgres; all prototype suites pass. Needs from Ashok: Google sign-in + URL configuration (SETUP §3 steps 5-7), the two publishable keys, Cloudflare Pages with output `app/dist` + Access.
- 2026-12-13: Phase 1 started on branch `phase-1-foundation` (Phase 0 accounts still pending, so built ahead as planned): database tables, roles and row-level security, sign-in by Gmail, users / WhatsApp / catalog / retailers / maker-checker functions with the prototype's exact messages, 92 database tests passing on Postgres; CI workflow (tests every push, staging migrations from main and phase-* branches, production by hand), nightly encrypted backup to R2 + monthly test restore, heartbeat Worker. Next: wire the app's Users, Catalog, Retailers screens and sign-in to Supabase. Needs from Ashok: SETUP.md §2, §4, §7.
- 2026-12-13: Prototype v4.9: payment due 3 days after sale (per-retailer exceptions), team payment alerts daily until paid (one message per person), owners every 3 days. Reply forwarding (option 1) added to Phase 5; wacrm not adopted. All suites pass.
- 2026-12-04: Repo created by Ashok; first commit pushed by Claude.
- 2026-12-04: Phase 0 started. Repo prepared locally by Claude, waiting for the GitHub repo to push to. Prototype v4.8 = the design (PRD v2.7 §26). All prototype test suites pass from the repo layout.

## Account IDs (not secret; never put tokens or keys here)

| What | Value |
|---|---|
| Meta app ID | 1398093331178702 |
| WhatsApp phone number ID | 1507591012435798 |
| WhatsApp Business Account ID | 1168356229062692 |
| Supabase staging ref | pkluzbafskzkkbefapyg (https://pkluzbafskzkkbefapyg.supabase.co) |
| Supabase prod ref | bsjjvmqhvkwhuvzmxbjd (https://bsjjvmqhvkwhuvzmxbjd.supabase.co) |
| Site (Cloudflare Worker) | https://esthira-distribution-desk.ashokdevamani7003.workers.dev (production); previews: https://<branch>-esthira-distribution-desk.ashokdevamani7003.workers.dev |
