-- Grawick CRM (EspoCRM-inspired) PostgreSQL Schema & RLS Policies
-- Run this in your Supabase SQL Editor

create extension if not exists "pgcrypto";

-- 1. Profiles (extends auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  role text not null default 'user' check (role in ('admin', 'user')),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Accounts (Companies)
create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  website text,
  industry text,
  phone text,
  email text,
  billing_address text,
  description text,
  assigned_user_id uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Contacts
create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  first_name text not null default '',
  last_name text not null,
  email text,
  phone text,
  title text,
  account_id uuid references public.accounts(id) on delete set null,
  description text,
  assigned_user_id uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Opportunities (Deals)
create table if not exists public.opportunities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  account_id uuid references public.accounts(id) on delete set null,
  contact_id uuid references public.contacts(id) on delete set null,
  stage text not null default 'Prospecting' check (
    stage in ('Prospecting', 'Qualification', 'Proposal', 'Negotiation', 'Closed Won', 'Closed Lost')
  ),
  amount numeric(14,2) not null default 0,
  probability integer not null default 10 check (probability >= 0 and probability <= 100),
  close_date date,
  lead_source text,
  description text,
  assigned_user_id uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Leads
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  first_name text not null default '',
  last_name text not null,
  email text,
  phone text,
  company text,
  website text,
  title text,
  status text not null default 'New' check (
    status in ('New', 'Assigned', 'In Process', 'Converted', 'Recycled', 'Dead')
  ),
  source text not null default 'Web' check (
    source in ('Web', 'Call', 'Email', 'Referral', 'Partner', 'Campaign', 'Other')
  ),
  industry text,
  opportunity_amount numeric(14,2) default 0,
  description text,
  converted_account_id uuid references public.accounts(id) on delete set null,
  converted_contact_id uuid references public.contacts(id) on delete set null,
  converted_opportunity_id uuid references public.opportunities(id) on delete set null,
  assigned_user_id uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. Tasks
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  status text not null default 'Not Started' check (
    status in ('Not Started', 'Started', 'Completed', 'Canceled', 'Deferred')
  ),
  priority text not null default 'Normal' check (
    priority in ('Low', 'Normal', 'High', 'Urgent')
  ),
  date_start timestamptz,
  date_end timestamptz,
  parent_type text check (parent_type in ('Lead', 'Account', 'Contact', 'Opportunity')),
  parent_id uuid,
  description text,
  assigned_user_id uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. Calls
create table if not exists public.calls (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  status text not null default 'Planned' check (status in ('Planned', 'Held', 'Not Held')),
  direction text not null default 'Outbound' check (direction in ('Outbound', 'Inbound')),
  date_start timestamptz not null default now(),
  duration_minutes integer not null default 15,
  parent_type text check (parent_type in ('Lead', 'Account', 'Contact', 'Opportunity')),
  parent_id uuid,
  description text,
  assigned_user_id uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 8. Meetings
create table if not exists public.meetings (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  status text not null default 'Planned' check (status in ('Planned', 'Held', 'Not Held')),
  date_start timestamptz not null default now(),
  date_end timestamptz,
  location text,
  parent_type text check (parent_type in ('Lead', 'Account', 'Contact', 'Opportunity')),
  parent_id uuid,
  description text,
  assigned_user_id uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 9. Notes (EspoCRM Activity Stream)
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  parent_type text not null check (parent_type in ('Lead', 'Account', 'Contact', 'Opportunity', 'Task')),
  parent_id uuid not null,
  type text not null default 'Post' check (type in ('Post', 'Status', 'Create', 'Update')),
  post text not null,
  data jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 10. Lead Capture Keys (Web-to-Lead API)
create table if not exists public.lead_capture_keys (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  api_key text not null unique,
  default_source text not null default 'Web',
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Indexes for fast CRM lookups
create index if not exists idx_leads_status on public.leads(status);
create index if not exists idx_leads_created_at on public.leads(created_at desc);
create index if not exists idx_opportunities_stage on public.opportunities(stage);
create index if not exists idx_contacts_account on public.contacts(account_id);
create index if not exists idx_tasks_parent on public.tasks(parent_type, parent_id);
create index if not exists idx_calls_parent on public.calls(parent_type, parent_id);
create index if not exists idx_meetings_parent on public.meetings(parent_type, parent_id);
create index if not exists idx_notes_parent on public.notes(parent_type, parent_id, created_at desc);

-- Updated_at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated on public.profiles;
create trigger trg_profiles_updated before update on public.profiles for each row execute function public.set_updated_at();

drop trigger if exists trg_accounts_updated on public.accounts;
create trigger trg_accounts_updated before update on public.accounts for each row execute function public.set_updated_at();

drop trigger if exists trg_contacts_updated on public.contacts;
create trigger trg_contacts_updated before update on public.contacts for each row execute function public.set_updated_at();

drop trigger if exists trg_leads_updated on public.leads;
create trigger trg_leads_updated before update on public.leads for each row execute function public.set_updated_at();

drop trigger if exists trg_opportunities_updated on public.opportunities;
create trigger trg_opportunities_updated before update on public.opportunities for each row execute function public.set_updated_at();

drop trigger if exists trg_tasks_updated on public.tasks;
create trigger trg_tasks_updated before update on public.tasks for each row execute function public.set_updated_at();

drop trigger if exists trg_calls_updated on public.calls;
create trigger trg_calls_updated before update on public.calls for each row execute function public.set_updated_at();

drop trigger if exists trg_meetings_updated on public.meetings;
create trigger trg_meetings_updated before update on public.meetings for each row execute function public.set_updated_at();

-- Auto-create profile on Supabase user signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    coalesce(new.email, ''),
    'user'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Enable Row Level Security (RLS) on all tables
alter table public.profiles enable row level security;
alter table public.accounts enable row level security;
alter table public.contacts enable row level security;
alter table public.leads enable row level security;
alter table public.opportunities enable row level security;
alter table public.tasks enable row level security;
alter table public.calls enable row level security;
alter table public.meetings enable row level security;
alter table public.notes enable row level security;
alter table public.lead_capture_keys enable row level security;

-- Profiles RLS
drop policy if exists "profiles_select_authenticated" on public.profiles;
create policy "profiles_select_authenticated" on public.profiles
  for select to authenticated using (true);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- CRM Tables RLS (authenticated team members)
drop policy if exists "accounts_all_authenticated" on public.accounts;
create policy "accounts_all_authenticated" on public.accounts
  for all to authenticated using (true) with check (true);

drop policy if exists "contacts_all_authenticated" on public.contacts;
create policy "contacts_all_authenticated" on public.contacts
  for all to authenticated using (true) with check (true);

drop policy if exists "leads_all_authenticated" on public.leads;
create policy "leads_all_authenticated" on public.leads
  for all to authenticated using (true) with check (true);

drop policy if exists "opportunities_all_authenticated" on public.opportunities;
create policy "opportunities_all_authenticated" on public.opportunities
  for all to authenticated using (true) with check (true);

drop policy if exists "tasks_all_authenticated" on public.tasks;
create policy "tasks_all_authenticated" on public.tasks
  for all to authenticated using (true) with check (true);

drop policy if exists "calls_all_authenticated" on public.calls;
create policy "calls_all_authenticated" on public.calls
  for all to authenticated using (true) with check (true);

drop policy if exists "meetings_all_authenticated" on public.meetings;
create policy "meetings_all_authenticated" on public.meetings
  for all to authenticated using (true) with check (true);

drop policy if exists "notes_all_authenticated" on public.notes;
create policy "notes_all_authenticated" on public.notes
  for all to authenticated using (true) with check (true);

drop policy if exists "lead_capture_keys_all_authenticated" on public.lead_capture_keys;
create policy "lead_capture_keys_all_authenticated" on public.lead_capture_keys
  for all to authenticated using (true) with check (true);
