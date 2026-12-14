-- Batch 4: Emails, Workflows, and Realtime Notifications (Idempotent)

-- 1. Emails Table (Sent & Inbound)
create table if not exists public.emails (
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  from_email text not null,
  to_email text not null,
  body text not null,
  status text not null default 'Sent' check (status in ('Sent', 'Received', 'Draft', 'Failed')),
  direction text not null default 'Outbound' check (direction in ('Outbound', 'Inbound')),
  parent_type text check (parent_type in ('Lead', 'Account', 'Contact', 'Opportunity', 'Case')),
  parent_id uuid,
  campaign_id uuid references public.campaigns(id) on delete set null,
  error_message text,
  sent_at timestamptz default now(),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.emails enable row level security;
drop policy if exists "emails_all_authenticated" on public.emails;
create policy "emails_all_authenticated" on public.emails
  for all to authenticated using (true) with check (true);

-- 2. Workflows (Automation Rules)
create table if not exists public.workflows (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  entity_type text not null default 'Lead' check (entity_type in ('Lead', 'Opportunity', 'Case')),
  trigger_event text not null default 'on_create' check (trigger_event in ('on_create', 'on_status_change')),
  condition_value text,
  action_type text not null default 'create_task' check (action_type in ('create_task', 'send_notification')),
  action_config jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.workflows enable row level security;
drop policy if exists "workflows_all_authenticated" on public.workflows;
create policy "workflows_all_authenticated" on public.workflows
  for all to authenticated using (true) with check (true);

-- 3. Notifications (Supabase Realtime enabled)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  title text not null,
  message text not null,
  link text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.notifications enable row level security;
drop policy if exists "notifications_all_authenticated" on public.notifications;
create policy "notifications_all_authenticated" on public.notifications
  for all to authenticated using (true) with check (true);

-- Enable Realtime on notifications (ignore if already added)
do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception
  when duplicate_object then null;
end;
$$;
