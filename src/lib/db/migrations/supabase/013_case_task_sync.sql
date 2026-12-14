-- Migration 013: Bidirectional Case <-> Task Synchronization
-- Links Client Portal Requests (cases) to internal CRM Tasks (tasks.case_id)
-- and keeps their statuses strictly synchronized in both directions.

alter table public.tasks
  add column if not exists case_id uuid references public.cases(id) on delete set null;

create index if not exists idx_tasks_case_id
  on public.tasks (case_id)
  where case_id is not null;

-- 1. Task status -> linked Case status
create or replace function public.sync_task_status_to_case()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  if new.case_id is null or new.status is not distinct from old.status then
    return new;
  end if;

  if new.status = 'Completed' then
    update public.cases
    set status = 'Closed',
        updated_at = now()
    where id = new.case_id
      and status is distinct from 'Closed';
  elsif new.status = 'Canceled' then
    update public.cases
    set status = 'Rejected',
        updated_at = now()
    where id = new.case_id
      and status is distinct from 'Rejected';
  elsif new.status = 'Started' then
    update public.cases
    set status = 'Pending',
        updated_at = now()
    where id = new.case_id
      and status is distinct from 'Pending';
  elsif new.status in ('Not Started', 'Deferred') then
    update public.cases
    set status = 'New',
        updated_at = now()
    where id = new.case_id
      and status in ('Closed', 'Rejected', 'Pending');
  end if;

  return new;
end;
$$;

drop trigger if exists trg_sync_task_status_to_case on public.tasks;
create trigger trg_sync_task_status_to_case
after update of status on public.tasks
for each row
execute function public.sync_task_status_to_case();

-- 2. Case status -> linked Task status
create or replace function public.sync_case_status_to_task()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  if new.status is not distinct from old.status then
    return new;
  end if;

  if new.status = 'Closed' then
    update public.tasks
    set status = 'Completed',
        updated_at = now()
    where case_id = new.id
      and status is distinct from 'Completed';
  elsif new.status in ('Rejected', 'Duplicate') then
    update public.tasks
    set status = 'Canceled',
        updated_at = now()
    where case_id = new.id
      and status is distinct from 'Canceled';
  elsif new.status in ('Pending', 'Assigned') then
    update public.tasks
    set status = 'Started',
        updated_at = now()
    where case_id = new.id
      and status is distinct from 'Started';
  elsif new.status = 'New' then
    update public.tasks
    set status = 'Not Started',
        updated_at = now()
    where case_id = new.id
      and status is distinct from 'Not Started';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_sync_case_status_to_task on public.cases;
create trigger trg_sync_case_status_to_task
after update of status on public.cases
for each row
execute function public.sync_case_status_to_task();
