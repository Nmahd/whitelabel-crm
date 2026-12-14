# ARCHITECTURE_STATE.md — Grawick CRM

> **Source of Truth (L0 Active State)** · Last synced with `origin/main` @ `19256ee` (2026-12-13)  
> **Older history:** Archived in [`docs/CHANGELOG_ARCHIVE.md`](docs/CHANGELOG_ARCHIVE.md) (do not load unless explicitly requested).

---

## 1. Active Tech Stack
- **Framework:** Next.js `16.5.1` (App Router, Turbopack, `src/proxy.ts` middleware pattern)
- **UI & Styling:** React `19.3.1`, TypeScript `^5`, Tailwind CSS `4.3.5` (`@tailwindcss/turbopack`), `lucide-react` `^1.91.0`
- **Database, Auth & Realtime:** Supabase (`@supabase/supabase-js` `^2.120.0`, `@supabase/ssr` `^0.12.7`) with 13 SQL migrations (`supabase/migrations/001`–`013`)
- **Validation:** Zod `^4.6.7`
- **Email Transport & Inbound:** Brevo v3 REST API + Nodemailer `^10.6.6` (SMTP fallback/relay) + dynamic member outbound (`EMAIL_DOMAIN`) & selective inbound webhook (`/api/email/inbound`)
- **Linting:** ESLint `^9.39.5` + `eslint-config-next` `16.5.1`

---

## 2. Core Architecture & Directory Map
```text
src/
├── proxy.ts                        # Next.js 16 request proxy (auth gate + public exemptions for /api/email/inbound, /portal/c/*, /api/portal/*)
├── types/crm.ts                    # Shared TypeScript domain interfaces
├── lib/
│   ├── auth/super-admin.ts         # Exclusive Super Admin guard (nmahd123@gmail.com) & role helpers
│   ├── email/signature.ts          # GW branded HTML email signature builder
│   ├── supabase/
│   │   ├── client.ts               # Browser Supabase client
│   │   ├── server.ts               # Server/SSR Supabase client
│   │   ├── auth-cache.ts           # Cached auth/session lookup
│   │   └── use-realtime.ts         # Shared Supabase Realtime subscription hook
│   ├── crm-relations.ts            # Cross-entity relationship helpers
│   ├── crm-sync.ts                 # Bidirectional pipeline sync (Lead -> Account/Contact/Opportunity/Quote/Invoice + Case <-> Task)
│   ├── due-date.ts                 # Urgent/non-urgent due-date badge logic
│   └── sound.ts                    # Notification audio cues
├── components/crm/
│   ├── CrmShell.tsx                # EspoCRM-style shell, GW branding, multi-entity search, live notifications
│   ├── ActivityStream.tsx          # Unified entity activity timeline
│   ├── DueDateBadge.tsx            # Due-date urgency indicator
│   └── dashboard/                  # DashboardTabs, SalesPipelineFunnel, OpportunitiesBySourceChart, WeeklyCalendarDashlet, MemoDashlet, DashboardRealtimeListener
└── app/
    ├── (crm)/                      # Authenticated CRM workspace
    │   ├── page.tsx                # EspoCRM Dashboard (tabs, funnel, charts, calendar, memo, inbox)
    │   ├── accounts/               # Companies / Accounts list & [id] detail (portal link generator, cases, tasks)
    │   ├── contacts/, leads/, opportunities/, quotes/, invoices/
    │   ├── tasks/, calendar/, calls/, meetings/
    │   ├── cases/, documents/, knowledge-base/
    │   ├── emails/, email-templates/, campaigns/
    │   ├── teams/, workflows/, entity-manager/, custom/[entityId]/
    │   ├── profile/, settings/
    ├── portal/                     # Private Client Portal (/portal & /portal/c/[token])
    ├── login/, reset-password/, auth/callback/
    └── api/
        ├── accounts/[id]/portal/   # Generate/manage private client portal tokens
        ├── portal/[token]/         # Token-scoped client portal data & case submission (/cases)
        ├── admin/users/, admin/stats/
        ├── email/send/, email/inbound/
        ├── lead-capture/[key]/     # Web-to-Lead endpoint
        └── cron/workflows/         # Scheduled workflow execution (CRON_SECRET)
```

---

## 3. Database & Security Model (`supabase/migrations/`)
- **001–006:** Core CRM tables (Accounts, Contacts, Leads, Opportunities, Tasks, Calls, Meetings), Super Admin & invite-only auth, Cases, Documents, Campaigns, Email Templates, Quotes/Invoices, Knowledge Base, Portal, Teams, Emails/Workflows/Realtime, Custom Entity Manager.
- **007–009:** Email RLS & threading (`007`), Profile avatar & email signature (`008`), Documents & Campaigns relations (`009`).
- **010–013:** Bidirectional CRM entity sync (`010`), Client portal tokens (`011`), CRM Realtime publication (`012`), Bidirectional Case-Task sync (`013`).
- **Auth & Isolation:** Invite-only auth; Super Admin locked to `nmahd123@gmail.com`; client portal routes (`/portal/c/[token]`, `/api/portal/[token]/*`) enforce strict token-based account isolation.

---

## 4. Environment Variables (`.env.example`)
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
- `EMAIL_DOMAIN`, `EMAIL_REPLY_DOMAIN`, `BREVO_INBOUND_SECRET`
- `CRON_SECRET`

---

## 5. Latest 5 Updates
1. **`19256ee` (2026-12-13) — `feat(crm): rename Accounts/Companies, enforce portal isolation, and add bidirectional Case-Task sync`**
   - Standardized Accounts/Companies naming across `CrmShell`, `accounts`, and `accounts/[id]`.
   - Enforced strict token-scoped isolation in `/portal`, `/portal/c/[token]`, and `/api/portal/[token]/*`.
   - Added bidirectional Case ↔ Task sync in `src/lib/crm-sync.ts` and `supabase/migrations/013_case_task_sync.sql`.

2. **`a3803fd` (2026-12-13) — `feat: add CRM realtime sync hook and Gmail/EspoCRM 3-pane email workspace`**
   - Added `src/lib/supabase/use-realtime.ts` and `DashboardRealtimeListener.tsx`, wired across CRM modules and `supabase/migrations/012_enable_crm_realtime.sql`.
   - Rebuilt `src/app/(crm)/emails/page.tsx` into a 3-pane Gmail/EspoCRM workspace with live sync and thread controls.

3. **`49579b8` (2026-12-13) — `feat: add bidirectional CRM pipeline sync and private client portal links`**
   - Implemented `src/lib/crm-sync.ts` and `010_sync_crm_entities.sql` for bidirectional Lead/Opportunity/Quote/Invoice/Account pipeline sync.
   - Added private tokenized client portal (`/portal/c/[token]`, `/api/accounts/[id]/portal`, `/api/portal/[token]/*`, `011_client_portal_tokens.sql`).

4. **`9c6d1e2` (2026-12-13) — `feat(crm): polish GW email signature and add Dashboard tabs, KB/Documents trees & Cases presets`**
   - Added `DashboardTabs.tsx`, tree views for Knowledge Base & Documents, Case quick presets, and polished `src/lib/email/signature.ts`.

5. **`72f33cf` (2026-12-13) — `feat(crm): add GW branding, EspoCRM Calendar, multi-entity search, Tasks Kanban, Leads mass actions & Opportunities polish`**
   - Added full EspoCRM Calendar (`src/app/(crm)/calendar/page.tsx`), GW `icon.svg` branding, multi-entity header search in `CrmShell.tsx`, Tasks Kanban board, and Leads mass actions.
