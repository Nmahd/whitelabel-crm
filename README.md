<div align="center">

# 🚀 FREE ALTERNATIVE OF ESPOCRM — NEXT.JS + SUPABASE SETUP

### **100% Open-Source, White-Label CRM with 1-Click Database Setup, Auto-Color Dark Theme & One-Click Domain Email DNS**

[![Next.js](https://img.shields.io/badge/Next.js-16.5-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth%20%2B%20Realtime-3ECF8E?style=for-the-badge&logo=supabase&logoColor=black)](https://supabase.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-38BDF8?style=for-the-badge&logo=tailwind-css&logoColor=black)](https://tailwindcss.com/)

</div>

---

## Why Choose This Over EspoCRM?

Traditional self-hosted CRMs (like EspoCRM PHP) require heavy Apache/Nginx + MySQL server maintenance, manual cron setup, and rigid theming. **White-Label CRM** gives you the exact same dense, productivity-first EspoCRM workspace — rebuilt on **Next.js App Router + Tailwind CSS** — ready to deploy **anywhere** (Docker, VPS, Coolify, Railway, Render, Vercel, Netlify, or bare-metal Node.js) in minutes with **zero hardcoded branding**.

---

## Key Features

- **1-Click `/setup` Installer Wizard:**
  - Paste your **Supabase URL**, **Anon Key**, **Service Role Key**, and **Postgres Connection URI**.
  - Automatically executes all **19 SQL migrations** (`001`–`019`), creates the `branding` Storage bucket, initializes Realtime, and creates your first **Super Admin** account.
- **White-Label Branding & Logo-Adaptive Dark Theme:**
  - Upload any company logo in **Administration Settings** (`/settings`).
  - Automatically extracts dominant brand colors from your logo and applies them across **Dark Mode** (default) or **Light Mode**, Login, Client Portal, and Email Signatures.
- **Provider-Agnostic Domain & Email DNS Analyzer:**
  - Enter any website or domain (`yourcompany.com`) and click **Analyze Domain** to inspect live **MX, SPF, DMARC, and Nameservers** and detect your mail provider (Google Workspace, Microsoft 365, Zoho, Amazon SES, Brevo, or Custom SMTP).
  - Add/edit **any custom MX, SPF, DKIM, or DMARC** records, run **Live DNS Verification**, or optionally push all records in 1 click via **Cloudflare API**.
  - All API keys & SMTP secrets are encrypted at rest with **AES-256-GCM** in `organization_settings`.
- **Complete EspoCRM Module Suite:**
  - **Sales:** Leads, Accounts / Companies, Contacts, Opportunities (Pipeline Funnel), Quotes, Invoices (A4 PDF Print), Products Catalog, Reports & Analytics.
  - **Support & Ops:** Cases (bidirectional sync with Tasks), Calendar, Tasks (Kanban + List), Calls, Meetings, 3-Pane Email Workspace (Outbound + Inbound Threading).
  - **Marketing & Automation:** Campaigns, Target Lists, Email Templates, Knowledge Base, Documents, Workflows, Custom Entity Manager, Teams & Role-Based Module Access, Private Tokenized Client Portal (`/portal/c/[token]`), and Web-to-Lead API.

---

## Quick Start (Local or Vercel)

### 1. Clone & Install

```bash
git clone https://github.com/Nmahd/whitelabel-crm.git
cd whitelabel-crm
npm install
```

### 2. Run Locally

```bash
npm run dev
```

Open `http://localhost:3000` — you will be automatically redirected to **`/setup`**!

### 3. Complete the 1-Click `/setup` Wizard

1. Create a free project on [Supabase](https://supabase.com).
2. Copy your **Project URL**, **Anon Key**, **Service Role Key**, and **Postgres Connection URI** (Transaction/Session Pooler).
3. Enter your **Company Name**, optional **CRM Domain**, and **Super Admin** credentials.
4. Click **Run 1-Click Setup** — all tables, RLS policies, Realtime, and your Super Admin account are provisioned automatically.

### 4. Deploy Anywhere (Docker, VPS, Coolify, Railway, Render, Vercel)

1. Build and run on any Node.js 20+ server (`npm run build && npm start`) or import into your preferred PaaS.
2. Set your environment variables (or run `/setup` first and copy the generated `.env` block).
3. Sign in as Super Admin and go to **Administration (`/settings`)** to upload your logo, customize your dark/light theme, and analyze/verify your email domain DNS.

---

## Security Architecture

- **Encrypted Secrets at Rest:** Brevo API keys, SMTP passwords, Inbound Webhook secrets, and Cloudflare tokens are encrypted using **AES-256-GCM** (`src/lib/security/crypto.ts`) and stored in `organization_settings.encrypted_secrets` with RLS blocking all direct client `SELECT` queries.
- **Role-Based Access Control:** Dynamic `super_admin`, `admin`, and `user` roles with per-team module permissions (`teams.allowed_modules`).
- **Isolated Client Portal:** Token-scoped `/portal/c/[token]` routes isolate each client's invoices, quotes, and support cases.

---

## Tech Stack

- **Frontend:** Next.js 16.5 (App Router, Turbopack), React 19.3, TypeScript, Tailwind CSS v4, Lucide Icons
- **Backend & DB:** Supabase (PostgreSQL, Auth, RLS, Storage, Realtime), `pg` migration runner, Zod validation
- **Email:** Brevo v3 REST API, Nodemailer SMTP fallback, Inbound Webhook parser
