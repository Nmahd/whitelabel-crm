# ARCHITECTURE_STATE.md — White-Label CRM

> **Source of Truth (L0 Active State)** · Synced with `origin/main` (2026-12-14)

---

## 1. Active Tech Stack
- **Framework:** Next.js `16.5.1` (App Router, Turbopack, `src/proxy.ts` middleware)
- **UI & Styling:** React `19.3.1`, TypeScript `^5`, Tailwind CSS `4.3.5` (`@tailwindcss/turbopack`), `lucide-react` `^1.91.0`
- **Multi-Database Engine (`src/lib/db/`):**
  - **PostgreSQL** (`pg`) — Neon, AWS RDS, Railway, DigitalOcean, Local
  - **MariaDB / MySQL** (`mysql2`)
  - **MongoDB** (`mongodb`)
  - **Firebase Firestore** (`firebase-admin`)
  - **Supabase** (`@supabase/supabase-js` + `@supabase/ssr` + 19 SQL migrations `001`–`019`)
- **Auth & Security:** Dual-mode — Universal PBKDF2-SHA512 + HMAC-SHA256 HTTP-Only Cookie Sessions (`src/lib/auth/session.ts`) OR Native Supabase Auth; AES-256-GCM encrypted secrets at rest (`src/lib/security/crypto.ts`)
- **Validation:** Zod `^4.6.7`
- **Email & DNS:** Provider-agnostic SMTP (`nodemailer`) + optional Brevo v3 REST API + Live Node `node:dns/promises` Domain Analyzer & Verifier + optional Cloudflare 1-Click DNS Sync
- **Linting:** ESLint `^9.39.5` + `eslint-config-next` `16.5.1`

---

## 2. Core Architecture & Directory Map
```text
src/
├── proxy.ts                              # Auth gate (Universal session cookie + Supabase SSR + /setup redirect)
├── types/crm.ts                          # Shared TypeScript domain interfaces
├── lib/
│   ├── db/
│   │   ├── index.ts                      # Adapter factory (getDbAdapter, createDbAdapterFromConfig)
│   │   ├── types.ts                      # Unified DbEngine, QueryRequest, QueryResponse, DbAdapter
│   │   ├── config-store.ts               # AES-256-GCM encrypted runtime DB config (.crm-data/db-config.enc)
│   │   ├── fluent-client.ts              # Drop-in Supabase-compatible fluent builder & auth shim
│   │   ├── query-utils.ts                # Identifier validation, relation hints, filter evaluators
│   │   ├── schema-sql.ts                 # Standalone PostgreSQL & MariaDB/MySQL schema bootstrapper
│   │   └── adapters/                     # postgres.ts, mariadb.ts, mongodb.ts, firebase.ts, supabase.ts
│   ├── auth/
│   │   ├── session.ts                    # PBKDF2 password hashing + HMAC-SHA256 cookie sessions
│   │   ├── super-admin.ts                # Dynamic role-based Super Admin guard
│   │   └── team-access.ts                # Team RBAC module permissions
│   ├── security/crypto.ts                # AES-256-GCM encryption for organization secrets
│   ├── whitelabel/
│   │   ├── config.ts                     # Dynamic public branding & server email config loader
│   │   └── color-extract.ts              # Browser Canvas dominant palette extractor from uploaded logo
│   ├── email/signature.ts                # Dynamic company-branded HTML/text email signatures
│   └── supabase/                         # Drop-in client.ts, server.ts, auth-cache.ts, use-realtime.ts
├── components/crm/
│   ├── BrandingThemeProvider.tsx         # Live Dark/Light mode + CSS variable theme injector
│   ├── WhiteLabelSettingsPanel.tsx       # Logo upload, theme picker, SMTP/API secrets, Domain DNS Analyzer
│   ├── CrmShell.tsx                      # Dynamic-branded EspoCRM workspace shell
│   └── dashboard/                        # Pipeline funnel, source charts, calendar, memo, realtime listener
└── app/
    ├── setup/                            # 1-Click Multi-DB Setup Wizard (/setup)
    ├── (crm)/                            # 25+ CRM modules (Leads, Accounts, Contacts, Opportunities, Quotes, Invoices, Cases, Tasks, Emails, Teams, Workflows, Entity Manager, Settings)
    ├── portal/                           # Token-isolated Client Portal (/portal & /portal/c/[token])
    ├── login/, reset-password/
    └── api/
        ├── setup/                        # Multi-DB Test Connection + Schema Init + Super Admin provisioning
        ├── db/query/                     # Authenticated Universal Query Gateway
        ├── auth/                         # login, logout, me, update-password
        ├── branding/                     # Public branding & theme endpoint
        ├── admin/                        # whitelabel, email-dns (analyze/verify/cloudflare), users, stats
        ├── email/send/, email/inbound/
        ├── portal/[token]/, lead-capture/[key]/, cron/workflows/
```

---

## 3. Latest 5 Updates
1. **`be0a793` — Batch 5:** Universal base64 logo storage fallback for non-Supabase DBs, visibility-aware 15s polling fallback in `use-realtime.ts`, and `createUniversalAdminClient()` across all public/webhook routes.
2. **`c3eb23e` — Batch 4:** Authenticated `/api/db/query` gateway, `fluent-client.ts` drop-in query/auth shim, and Multi-DB `/setup` wizard with **Test Connection**.
3. **`9f3c5a6` — Batch 3:** Universal PBKDF2-SHA512 + HMAC-SHA256 `crm_session` cookie auth (`/api/auth/*`), `proxy.ts`, and `auth-cache.ts`.
4. **`d21f835` — Batch 2:** Multi-DB adapter core (`PostgresAdapter`, `MariaDbAdapter`, `MongoAdapter`, `FirebaseAdapter`, `SupabaseAdapter`) + standalone SQL schema bootstrapper.
5. **`f329216` — Batch 1:** Hosting-agnostic cleanup and Website/Domain DNS Analyzer (`node:dns/promises`) with custom MX/SPF/DKIM/DMARC + live verification.
