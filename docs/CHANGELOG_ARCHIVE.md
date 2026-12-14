# CHANGELOG_ARCHIVE.md — Grawick CRM

> **L2 Historical Changelog** · Older commits archived from `ARCHITECTURE_STATE.md`.  
> Active stack and latest 5 updates live in [`ARCHITECTURE_STATE.md`](../ARCHITECTURE_STATE.md).

---

## Phase 2: Next.js 16 + Supabase EspoCRM Architecture (2026-12-13)
- **`23cfb3e`** — `feat(invoices): professional A4 print layout, brand header, and totals breakdown`
- **`931535f`** — `feat(ui): overhaul notification popup with sound, live toast, and CRM performance caching`
- **`fc4bf6a`** — `chore: migrate middleware.ts to Next.js 16 proxy.ts and align eslint peer dependency`
- **`88bc6fc`** — `fix: allow /api/email/inbound in middleware and add email delete controls`
- **`bc57d36`** — `feat: add official Brevo v3 REST API transport and env trimming for email sending`
- **`5e03533`** — `feat: add Brevo dynamic member outbound, selective inbound webhook, and super admin sales stats`
- **`5ac2146`** — `feat: authentic EspoCRM dashboard with Funnel, Stacked Bar, Weekly Calendar, Memo, and Inbox from Supabase`
- **`d7b3044`** — `feat: add Grawick favicon, urgent/non-urgent due-date badges, and live reminders`
- **`f4f58d6`** — `feat: EspoCRM ditto UI styling, Grawick logo branding, and latest Tailwind/ESLint`
- **`5e2b6cd`** — `feat: add Batch 3, 4 & 5 (Quotes/Invoices PDF, KB, Portal, Teams, SMTP Emails, Workflows, Realtime, Entity Manager)`
- **`bb16a08`** — `feat: add Batch 2 (Super Admin, invite-only auth, Cases, Documents, Campaigns, Email Templates, CSV import/export)`
- **`eb06520`** — `feat: replace Vite CRM with EspoCRM-inspired Next.js + Supabase CRM`

---

## Phase 1: Legacy Vite CRM Era (2026-10-13 to 2026-10-17)
- **`77252c6`** — `fix: rename all route chunks to v2, add defensive state guarantees for members, and bypass stale caches`
- **`8c803b3`** — `fix: rename entry chunk to app-core-v2 to completely bypass stale immutable browser disk cache`
- **`a153fbf`** — `fix: bust immutable asset cache, add no-store headers, and fix route module versioning`
- **`fdecfd9`** — `fix(pipeline): fix deal card three-dots menu opening and styling`
- **`dee8842`** — `fix: resolve activity feed text column squishing and add CSS layout guard`
- **`9b87c59`** — `feat: complete two-way synchronization engine between CRM and Supabase database`
- **`66b1144`** — `fix: remove redundant login button from top header`
- **`b78190c`** — `feat: enable inviting teammates from Workspace Settings with credentials and roles`
- **`b9570b6`** — `feat: show user identity card in profile dropdown and sync logged-in settings profile`
- **`d25ce58`** — `feat: add multi-select leads, batch/single update, and Supabase synced deletion`
- **`c6a0252`** — `fix: isolate user profile avatars per account and enforce role-based customer delete permissions`
- **`8dfd33c`** — `fix: guard customer delete reactive render and prevent undefined id error`
- **`2ff007e`** — `fix: resolve console errors, add defensive stage handling, and sanitize customer fields`
- **`ae16d6e`** — `feat: align all 6 workspace roles across settings modal, invite form, and realtime profile sync`
- **`b5d651f`** — `fix: enforce strict Super Admin exclusivity for nmahd123@gmail.com and isolate team member permissions`
- **`9be3234`** — `fix: remove unnecessary Copy link button from dock`
- **`fafef69`** — `fix: resolve unclickable overview and pipeline by guarding stage and team deal properties`
- **`52ecc63`** — `fix: resolve ReferenceError in updateUserBadge and restore clickable overview and pipeline navigation`
- **`c80f0b7`** — `fix: set nmahd123@gmail.com as sole primary owner with exclusive rights to invite or remove team members`
- **`1084780`** — `feat: add profile avatar picture upload with Supabase storage bucket, add customer deletion with database sync, and persist custom avatars`
- **`b80791e`** — `fix: remove Reset demo data option from profile menu`
- **`e49f3a6`** — `fix: remove Supabase DB status pill from header`
- **`40ae564`** — `fix: replace legacy R logo with Grawick G branding and fix JS bundle syntax error`
- **`2d078c5`** — `fix: resolve CSV lead import initialization error with resilient state fallback and enhanced CSV header mapping`
- **`362e20b`** — `feat: gate CRM behind authentication screen first and show dashboard upon sign in`
- **`b9a187f`** — `feat: reset dummy data to clean scratch state, add CSV/paste lead importer, and Supabase database sync`
- **`a5b33d8`** — `fix: make sign-in modal non-blocking, add close button and Super Admin team roles invite`
- **`42b25ff`** — `fix: match exact Urbanist cream theme on team modal and optimize CRM for email outreach`
- **`6643eaa`** — `fix: rebrand completely to Grawick CRM, remove /rapport path from URL, and serve at root domain`
- **`194fa53`** — `feat: complete Rapport CRM replica with all tabs, functions, and authentic lead views`
- **`214a8c2`** — `feat: restore exact theme, 3-card layout, and loom script modal from reference`
- **`6b5e74f`** — `fix: replace floating dock with solid visible left sidebar matching reference design`
- **`1b6272a`** — `fix: make floating dock sleek and compact to prevent oversized UI overlap`
- **`55ed3cd`** — `Remove AI reply generator; add direct Money Deal Value and Payment controls, and easy 1-click Follow-Up Reminder scheduler`
- **`b405460`** — `Enforce strict sign-in only auth, super admin access for nmahd123@gmail.com, and role-based team management (admin vs outreach)`
- **`47c41b3`** — `refactor: remove call option, remove loom video script, remove simulation reply drawer, switch font to Plus Jakarta Sans`
- **`41bfcbd`** — `feat: complete Rapport CRM layout redesign, remove clunky sidebar, add Kanban Pipeline, Finance Ledger, and tactile Customer Cards with large legible typography`
- **`799bf19`** — `feat: simplify crm into notion/airtable interactive table with slide-over gemini ai reply drawer`
- **`33c4292`** — `feat: complete crm with gemini ai copilot, audit scanner and cloudflare pages deployment setup`
