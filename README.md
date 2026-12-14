<div align="center">

# 🚀 FREE ALTERNATIVE OF ESPOCRM — MULTI-DB NEXT.JS CRM

### **Open-Source, White-Label CRM with 1-Click Multi-Database Setup (PostgreSQL, MariaDB/MySQL, MongoDB, Firebase, Supabase), Logo-Adaptive Dark Theme & Universal Domain DNS Analyzer**

[![Next.js](https://img.shields.io/badge/Next.js-16.5-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-38BDF8?style=for-the-badge&logo=tailwind-css&logoColor=black)](https://tailwindcss.com/)

</div>

---

## Why This Exists

Traditional self-hosted CRMs (like EspoCRM PHP) require Apache/Nginx + MySQL maintenance, manual cron setup, and rigid theming. **White-Label CRM** delivers a dense, productivity-first CRM workspace on **Next.js App Router + Tailwind CSS** that deploys **anywhere** (Docker, VPS, Coolify, Railway, Render, Vercel, Netlify, or bare-metal Node.js) with **zero hardcoded branding** and **no database or email vendor lock-in**.

---

## Core Capabilities

- **1-Click Multi-Database `/setup` Wizard:**
  - Connect **PostgreSQL** (Neon, AWS RDS, Railway, Local), **MariaDB / MySQL**, **MongoDB** (Atlas or Self-Hosted), **Firebase Firestore**, or **Supabase** (Cloud or Self-Hosted).
  - Includes **Test Connection**, automatic schema/collection initialization, and first **Super Admin** provisioning.
- **White-Label Branding & Logo-Adaptive Dark Theme:**
  - Upload your company logo in **Administration (`/settings`)** — dominant brand colors are automatically extracted and applied across **Dark Mode** (default) or **Light Mode**, Login, Client Portal, and Email Signatures.
- **Website / Domain Analyzer & Universal Email DNS:**
  - Click **Analyze Domain** on any website/domain to inspect live **MX, SPF, DMARC, and Nameservers** and detect your mail provider (Google Workspace, Microsoft 365, Zoho, Amazon SES, Brevo, or Custom SMTP).
  - Add/edit any custom **MX, SPF, DKIM, or DMARC** records, run **Verify Live DNS**, or optionally push records in 1 click via **Cloudflare API**.
- **Full CRM Suite:**
  - **Sales:** Leads, Accounts / Companies, Contacts, Opportunities (Pipeline Funnel), Quotes, Invoices (A4 PDF Print), Products Catalog, Reports & Analytics.
  - **Support & Ops:** Cases (bidirectional sync with Tasks), Calendar, Tasks (Kanban + List), Calls, Meetings, 3-Pane Email Workspace (Outbound + Inbound Threading).
  - **Marketing & Automation:** Campaigns, Target Lists, Email Templates, Knowledge Base, Documents, Workflows, Custom Entity Manager, Teams & Role-Based Module Access, Tokenized Client Portal (`/portal/c/[token]`), and Web-to-Lead API.

---

## Quick Start

### 1. Install & Run

```bash
git clone https://github.com/Nmahd/whitelabel-crm.git
cd whitelabel-crm
npm install
npm run dev
```

Open `http://localhost:3000` — you will be redirected to **`/setup`**.

### 2. Connect Any Database in `/setup`

1. Choose **PostgreSQL**, **MariaDB / MySQL**, **MongoDB**, **Firebase Firestore**, or **Supabase**.
2. Paste your connection URI / credentials and click **Test Connection**.
3. Enter your **Company Name**, optional **CRM Domain**, and **Super Admin** credentials.
4. Click **Run 1-Click Multi-DB Setup**.

### 3. Production Build & Hosting

```bash
npm run build
npm start
```

Deploy on any Node.js 20+ server, Docker container, VPS, Coolify, Railway, Render, or Vercel. After signing in as Super Admin, open **Administration (`/settings`)** to upload your logo, customize your theme, and configure your email domain DNS.

---

## Security

- **Encrypted Secrets & Config:** DB credentials (`.crm-data/db-config.enc`) and organization email/API secrets (`organization_settings.encrypted_secrets`) are encrypted with **AES-256-GCM**.
- **Authentication & RBAC:** PBKDF2-SHA512 password hashing + HMAC-SHA256 HTTP-Only session cookies (or native Supabase Auth), role-based team module access (`super_admin`, `admin`, `user`), and token-isolated client portals.
