-- Batch 2 Completion: Documents (Supabase Storage) & Campaigns (Idempotent)

-- 1. Documents Metadata Table
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  file_path text not null,
  mime_type text,
  size_bytes bigint not null default 0,
  folder text default 'General',
  description text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.documents enable row level security;
drop policy if exists "documents_all_authenticated" on public.documents;
create policy "documents_all_authenticated" on public.documents
  for all to authenticated using (true) with check (true);

-- 2. Private Storage Bucket for CRM Documents
insert into storage.buckets (id, name, public)
values ('crm-documents', 'crm-documents', false)
on conflict (id) do nothing;

drop policy if exists "crm_docs_select_auth" on storage.objects;
create policy "crm_docs_select_auth" on storage.objects
  for select to authenticated using (bucket_id = 'crm-documents');

drop policy if exists "crm_docs_insert_auth" on storage.objects;
create policy "crm_docs_insert_auth" on storage.objects
  for insert to authenticated with check (bucket_id = 'crm-documents');

drop policy if exists "crm_docs_delete_auth" on storage.objects;
create policy "crm_docs_delete_auth" on storage.objects
  for delete to authenticated using (bucket_id = 'crm-documents');

-- 3. Campaigns Table
create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  status text not null default 'Planning' check (
    status in ('Planning', 'Active', 'Inactive', 'Complete')
  ),
  type text not null default 'Email' check (
    type in ('Email', 'Web', 'Social', 'Referral', 'Event', 'Other')
  ),
  budget numeric(14,2) not null default 0,
  start_date date,
  end_date date,
  description text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_campaigns_updated on public.campaigns;
create trigger trg_campaigns_updated before update on public.campaigns for each row execute function public.set_updated_at();

alter table public.campaigns enable row level security;
drop policy if exists "campaigns_all_authenticated" on public.campaigns;
create policy "campaigns_all_authenticated" on public.campaigns
  for all to authenticated using (true) with check (true);
