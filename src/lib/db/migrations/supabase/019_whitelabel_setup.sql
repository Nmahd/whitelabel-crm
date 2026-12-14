-- White-Label Organization Settings, Branding Storage & Dynamic Super Admin
-- Idempotent migration for OpenCRM / EspoCRM Next.js + Supabase Alternative

create table if not exists public.organization_settings (
  id integer primary key default 1 check (id = 1),
  company_name text not null default 'OpenCRM',
  logo_url text,
  theme_mode text not null default 'dark' check (theme_mode in ('dark', 'light')),
  primary_color text not null default '#3b82f6',
  accent_color text not null default '#6366f1',
  app_domain text,
  email_domain text,
  email_reply_domain text,
  smtp_host text,
  smtp_port integer default 587,
  smtp_user text,
  smtp_from text,
  encrypted_secrets text,
  dns_records jsonb not null default '[]'::jsonb,
  dns_verified boolean not null default false,
  setup_completed boolean not null default false,
  super_admin_email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Seed singleton row if absent
insert into public.organization_settings (id, company_name, theme_mode, primary_color, accent_color)
values (1, 'OpenCRM', 'dark', '#3b82f6', '#6366f1')
on conflict (id) do nothing;

-- Strict RLS: Never expose encrypted_secrets to client-side PostgREST queries.
-- Server routes use service_role / createAdminClient() to read & update settings.
alter table public.organization_settings enable row level security;

drop policy if exists "org_settings_no_direct_select" on public.organization_settings;
create policy "org_settings_no_direct_select"
  on public.organization_settings
  for select
  using (false);

-- Create public 'branding' storage bucket for company logos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'branding',
  'branding',
  true,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
)
on conflict (id) do update
set public = true,
    file_size_limit = 2097152,
    allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];

drop policy if exists "branding_public_read" on storage.objects;
create policy "branding_public_read"
  on storage.objects
  for select
  using (bucket_id = 'branding');

drop policy if exists "branding_admin_insert" on storage.objects;
create policy "branding_admin_insert"
  on storage.objects
  for insert
  with check (
    bucket_id = 'branding'
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('super_admin', 'admin')
    )
  );

drop policy if exists "branding_admin_update" on storage.objects;
create policy "branding_admin_update"
  on storage.objects
  for update
  using (
    bucket_id = 'branding'
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('super_admin', 'admin')
    )
  );

drop policy if exists "branding_admin_delete" on storage.objects;
create policy "branding_admin_delete"
  on storage.objects
  for delete
  using (
    bucket_id = 'branding'
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('super_admin', 'admin')
    )
  );
