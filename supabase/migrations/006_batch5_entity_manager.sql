-- Batch 5: No-Code Entity & Custom Fields / Layout Manager (Idempotent)

-- 1. Custom Entities Registry
create table if not exists public.custom_entities (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  label text not null,
  plural_label text not null,
  description text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.custom_entities enable row level security;
drop policy if exists "custom_entities_all_authenticated" on public.custom_entities;
create policy "custom_entities_all_authenticated" on public.custom_entities
  for all to authenticated using (true) with check (true);

-- 2. Custom Fields & Layout Ordering
create table if not exists public.custom_fields (
  id uuid primary key default gen_random_uuid(),
  entity_id uuid not null references public.custom_entities(id) on delete cascade,
  field_name text not null,
  field_label text not null,
  field_type text not null default 'text' check (
    field_type in ('text', 'number', 'date', 'select', 'checkbox', 'textarea')
  ),
  options jsonb not null default '[]'::jsonb,
  is_required boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (entity_id, field_name)
);

alter table public.custom_fields enable row level security;
drop policy if exists "custom_fields_all_authenticated" on public.custom_fields;
create policy "custom_fields_all_authenticated" on public.custom_fields
  for all to authenticated using (true) with check (true);

-- 3. Dynamic Custom Entity Records
create table if not exists public.custom_records (
  id uuid primary key default gen_random_uuid(),
  entity_id uuid not null references public.custom_entities(id) on delete cascade,
  name text not null,
  data jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_custom_records_updated on public.custom_records;
create trigger trg_custom_records_updated before update on public.custom_records for each row execute function public.set_updated_at();

alter table public.custom_records enable row level security;
drop policy if exists "custom_records_all_authenticated" on public.custom_records;
create policy "custom_records_all_authenticated" on public.custom_records
  for all to authenticated using (true) with check (true);
