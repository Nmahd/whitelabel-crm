-- Migration 018: Products & Services Catalog + Marketing Target Lists
-- Syncs Products directly with Quotes & Invoices line items, and Target Lists with Campaigns/Leads/Contacts/Accounts.

-- 1. Products & Services Catalog
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sku text unique,
  category text not null default 'Service',
  unit_price numeric(14,2) not null default 0,
  tax_rate numeric(5,2) not null default 0,
  status text not null default 'Available' check (status in ('Available', 'Unavailable')),
  description text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_products_category on public.products (category);

alter table public.products enable row level security;

drop policy if exists "Authenticated manage products" on public.products;
create policy "Authenticated manage products"
  on public.products
  for all
  to authenticated
  using (true)
  with check (true);

-- 2. Target Lists (Segmented Marketing Audiences linked to Campaigns)
create table if not exists public.target_lists (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'General',
  campaign_id uuid references public.campaigns(id) on delete set null,
  description text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.target_lists enable row level security;

drop policy if exists "Authenticated manage target_lists" on public.target_lists;
create policy "Authenticated manage target_lists"
  on public.target_lists
  for all
  to authenticated
  using (true)
  with check (true);

-- 3. Target List Entries (Links Leads, Contacts, Accounts with opt-out tracking)
create table if not exists public.target_list_entries (
  id uuid primary key default gen_random_uuid(),
  target_list_id uuid not null references public.target_lists(id) on delete cascade,
  entity_type text not null check (entity_type in ('Lead', 'Contact', 'Account')),
  entity_id uuid not null,
  opted_out boolean not null default false,
  created_at timestamptz not null default now(),
  unique (target_list_id, entity_type, entity_id)
);

create index if not exists idx_target_list_entries_list on public.target_list_entries (target_list_id);

alter table public.target_list_entries enable row level security;

drop policy if exists "Authenticated manage target_list_entries" on public.target_list_entries;
create policy "Authenticated manage target_list_entries"
  on public.target_list_entries
  for all
  to authenticated
  using (true)
  with check (true);

-- Add to Realtime publication safely
do $$
begin
  if not exists (
    select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'products'
  ) then
    alter publication supabase_realtime add table public.products;
  end if;
  if not exists (
    select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'target_lists'
  ) then
    alter publication supabase_realtime add table public.target_lists;
  end if;
  if not exists (
    select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'target_list_entries'
  ) then
    alter publication supabase_realtime add table public.target_list_entries;
  end if;
end $$;
