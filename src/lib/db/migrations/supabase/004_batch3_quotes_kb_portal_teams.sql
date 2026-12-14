-- Batch 3: Teams, Quotes, Invoices, Knowledge Base, and Customer Portal (Idempotent)

-- 1. Teams & Team Members
create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('lead', 'member')),
  created_at timestamptz not null default now(),
  unique (team_id, user_id)
);

alter table public.teams enable row level security;
drop policy if exists "teams_all_authenticated" on public.teams;
create policy "teams_all_authenticated" on public.teams
  for all to authenticated using (true) with check (true);

alter table public.team_members enable row level security;
drop policy if exists "team_members_all_authenticated" on public.team_members;
create policy "team_members_all_authenticated" on public.team_members
  for all to authenticated using (true) with check (true);

-- 2. Quotes & Line Items
create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  quote_number text not null unique,
  name text not null,
  status text not null default 'Draft' check (
    status in ('Draft', 'In Review', 'Presented', 'Approved', 'Rejected')
  ),
  account_id uuid references public.accounts(id) on delete set null,
  opportunity_id uuid references public.opportunities(id) on delete set null,
  valid_until date,
  subtotal numeric(14,2) not null default 0,
  tax_rate numeric(5,2) not null default 0,
  discount numeric(14,2) not null default 0,
  total numeric(14,2) not null default 0,
  items jsonb not null default '[]'::jsonb,
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_quotes_updated on public.quotes;
create trigger trg_quotes_updated before update on public.quotes for each row execute function public.set_updated_at();

alter table public.quotes enable row level security;
drop policy if exists "quotes_all_authenticated" on public.quotes;
create policy "quotes_all_authenticated" on public.quotes
  for all to authenticated using (true) with check (true);

-- 3. Invoices
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null unique,
  name text not null,
  status text not null default 'Draft' check (
    status in ('Draft', 'Sent', 'Paid', 'Overdue', 'Canceled')
  ),
  account_id uuid references public.accounts(id) on delete set null,
  quote_id uuid references public.quotes(id) on delete set null,
  due_date date,
  subtotal numeric(14,2) not null default 0,
  tax_rate numeric(5,2) not null default 0,
  discount numeric(14,2) not null default 0,
  total numeric(14,2) not null default 0,
  items jsonb not null default '[]'::jsonb,
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_invoices_updated on public.invoices;
create trigger trg_invoices_updated before update on public.invoices for each row execute function public.set_updated_at();

alter table public.invoices enable row level security;
drop policy if exists "invoices_all_authenticated" on public.invoices;
create policy "invoices_all_authenticated" on public.invoices
  for all to authenticated using (true) with check (true);

-- 4. Knowledge Base
create table if not exists public.kb_articles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'General',
  body text not null,
  is_published boolean not null default true,
  is_portal_visible boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_kb_articles_updated on public.kb_articles;
create trigger trg_kb_articles_updated before update on public.kb_articles for each row execute function public.set_updated_at();

alter table public.kb_articles enable row level security;
drop policy if exists "kb_articles_all_authenticated" on public.kb_articles;
create policy "kb_articles_all_authenticated" on public.kb_articles
  for all to authenticated using (true) with check (true);
