-- Batch 12: Enable Supabase Realtime on Core CRM Tables + Email Inbox Metadata & Update RLS (Idempotent)

-- 1. Email Inbox Flags (Read/Unread, Starred/Important, Archived)
alter table public.emails
  add column if not exists is_read boolean not null default false,
  add column if not exists is_starred boolean not null default false,
  add column if not exists is_archived boolean not null default false;

-- Mark existing outbound emails as read
update public.emails
set is_read = true
where direction = 'Outbound' and is_read = false;

-- Automatically mark newly inserted Outbound emails as read
create or replace function public.emails_default_read_state()
returns trigger
language plpgsql
as $$
begin
  if new.direction = 'Outbound' then
    new.is_read := true;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_emails_default_read_state on public.emails;
create trigger trg_emails_default_read_state
  before insert on public.emails
  for each row
  execute function public.emails_default_read_state();

create index if not exists idx_emails_folder_state
  on public.emails(direction, status, is_archived, is_read, created_at desc);

-- Allow members (owner) and super admins to update email flags (is_read, is_starred, is_archived, drafts)
drop policy if exists "emails_update_member_or_superadmin" on public.emails;
create policy "emails_update_member_or_superadmin" on public.emails
  for update to authenticated
  using (
    created_by = auth.uid()
    or exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.role = 'super_admin'
    )
  )
  with check (
    created_by = auth.uid()
    or exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.role = 'super_admin'
    )
  );

-- 2. Enable Supabase Realtime Publication on Core CRM Tables
do $$
declare
  tbl text;
  realtime_tables text[] := array[
    'emails',
    'leads',
    'opportunities',
    'accounts',
    'contacts',
    'cases',
    'tasks',
    'meetings',
    'calls',
    'notes',
    'invoices',
    'quotes',
    'notifications'
  ];
begin
  foreach tbl in array realtime_tables loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    exception
      when duplicate_object then null;
      when undefined_table then null;
    end;
  end loop;
end;
$$;
