-- Batch 2: Super Admin role, Cases, and Email Templates (Idempotent)

-- 1. Allow super_admin role on profiles
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (role in ('super_admin', 'admin', 'user'));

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
    coalesce(nullif(new.raw_user_meta_data ->> 'role', ''), 'user')
  )
  on conflict (id) do update
    set email = excluded.email;
  return new;
end;
$$;

-- 2. Cases (Support / Client Tickets)
create table if not exists public.cases (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  status text not null default 'New' check (
    status in ('New', 'Assigned', 'Pending', 'Closed', 'Rejected', 'Duplicate')
  ),
  priority text not null default 'Normal' check (
    priority in ('Low', 'Normal', 'High', 'Urgent')
  ),
  type text not null default 'Question' check (
    type in ('Question', 'Incident', 'Problem', 'Feature Request')
  ),
  account_id uuid references public.accounts(id) on delete set null,
  contact_id uuid references public.contacts(id) on delete set null,
  description text,
  assigned_user_id uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_cases_updated on public.cases;
create trigger trg_cases_updated before update on public.cases for each row execute function public.set_updated_at();

alter table public.cases enable row level security;
drop policy if exists "cases_all_authenticated" on public.cases;
create policy "cases_all_authenticated" on public.cases
  for all to authenticated using (true) with check (true);

-- 3. Email Templates
create table if not exists public.email_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  subject text not null,
  body text not null,
  category text default 'Outreach',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_email_templates_updated on public.email_templates;
create trigger trg_email_templates_updated before update on public.email_templates for each row execute function public.set_updated_at();

alter table public.email_templates enable row level security;
drop policy if exists "email_templates_all_authenticated" on public.email_templates;
create policy "email_templates_all_authenticated" on public.email_templates
  for all to authenticated using (true) with check (true);
