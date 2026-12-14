-- Migration 017: Star/Favorite Records, Record Followers & Automatic Field-Level Audit Log
-- Provides EspoCRM-style Favorites, Follow notifications, and immutable Audit History across core entities.

-- 1. User-scoped Starred / Favorite Records
create table if not exists public.record_favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  entity_type text not null check (entity_type in ('Lead', 'Account', 'Contact', 'Opportunity')),
  entity_id uuid not null,
  entity_label text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, entity_type, entity_id)
);

create index if not exists idx_record_favorites_user on public.record_favorites (user_id, created_at desc);

alter table public.record_favorites enable row level security;

drop policy if exists "Users manage own favorites" on public.record_favorites;
create policy "Users manage own favorites"
  on public.record_favorites
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 2. Record Followers (Users subscribed to live updates on a record)
create table if not exists public.record_followers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  entity_type text not null check (entity_type in ('Lead', 'Account', 'Contact', 'Opportunity')),
  entity_id uuid not null,
  created_at timestamptz not null default now(),
  unique (user_id, entity_type, entity_id)
);

create index if not exists idx_record_followers_entity on public.record_followers (entity_type, entity_id);

alter table public.record_followers enable row level security;

drop policy if exists "Authenticated read followers" on public.record_followers;
create policy "Authenticated read followers"
  on public.record_followers
  for select
  to authenticated
  using (true);

drop policy if exists "Users manage own follows" on public.record_followers;
create policy "Users manage own follows"
  on public.record_followers
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users delete own follows" on public.record_followers;
create policy "Users delete own follows"
  on public.record_followers
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- 3. Automatic Field-Level Audit Log
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null,
  entity_id uuid not null,
  action text not null check (action in ('create', 'update', 'delete')),
  changes jsonb not null default '{}'::jsonb,
  actor_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_entity on public.audit_logs (entity_type, entity_id, created_at desc);

alter table public.audit_logs enable row level security;

drop policy if exists "Authenticated read audit logs" on public.audit_logs;
create policy "Authenticated read audit logs"
  on public.audit_logs
  for select
  to authenticated
  using (true);

-- 4. Generic Audit + Follower Notification Trigger Function
create or replace function public.log_crm_audit_and_notify_followers()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_entity_type text := tg_argv[0];
  v_entity_id uuid;
  v_actor uuid := auth.uid();
  v_old_json jsonb;
  v_new_json jsonb;
  v_changes jsonb := '{}'::jsonb;
  v_key text;
  v_summary text := '';
  v_link text;
  v_follower record;
  v_ignored_keys text[] := array['updated_at', 'created_at', 'portal_token'];
begin
  if tg_op = 'INSERT' then
    v_entity_id := new.id;
    insert into public.audit_logs (entity_type, entity_id, action, changes, actor_id)
    values (v_entity_type, v_entity_id, 'create', '{}'::jsonb, v_actor);
    return new;
  elsif tg_op = 'DELETE' then
    v_entity_id := old.id;
    insert into public.audit_logs (entity_type, entity_id, action, changes, actor_id)
    values (v_entity_type, v_entity_id, 'delete', '{}'::jsonb, v_actor);
    return old;
  elsif tg_op = 'UPDATE' then
    v_entity_id := new.id;
    v_old_json := to_jsonb(old);
    v_new_json := to_jsonb(new);

    for v_key in select jsonb_object_keys(v_new_json)
    loop
      if v_key = any(v_ignored_keys) then
        continue;
      end if;
      if (v_old_json -> v_key) is distinct from (v_new_json -> v_key) then
        v_changes := v_changes || jsonb_build_object(
          v_key,
          jsonb_build_object('old', v_old_json -> v_key, 'new', v_new_json -> v_key)
        );
        if v_summary = '' then
          v_summary := v_key || ' updated';
        end if;
      end if;
    end loop;

    if v_changes = '{}'::jsonb then
      return new;
    end if;

    insert into public.audit_logs (entity_type, entity_id, action, changes, actor_id)
    values (v_entity_type, v_entity_id, 'update', v_changes, v_actor);

    -- Notify all followers (except the user who made the change)
    if v_entity_type in ('Lead', 'Account', 'Contact', 'Opportunity') then
      v_link := case v_entity_type
        when 'Lead' then '/leads/' || v_entity_id::text
        when 'Account' then '/accounts/' || v_entity_id::text
        when 'Contact' then '/contacts/' || v_entity_id::text
        when 'Opportunity' then '/opportunities/' || v_entity_id::text
        else '/'
      end;

      for v_follower in
        select user_id
        from public.record_followers
        where entity_type = v_entity_type
          and entity_id = v_entity_id
          and (v_actor is null or user_id <> v_actor)
      loop
        insert into public.notifications (user_id, title, message, link)
        values (
          v_follower.user_id,
          v_entity_type || ' Updated',
          coalesce(nullif(v_new_json ->> 'name', ''), v_entity_type) || ' · ' || v_summary,
          v_link
        );
      end loop;
    end if;

    return new;
  end if;

  return null;
end;
$$;

-- Attach Audit Triggers to Core CRM Entities
drop trigger if exists trg_audit_leads on public.leads;
create trigger trg_audit_leads after insert or update or delete on public.leads
  for each row execute function public.log_crm_audit_and_notify_followers('Lead');

drop trigger if exists trg_audit_accounts on public.accounts;
create trigger trg_audit_accounts after insert or update or delete on public.accounts
  for each row execute function public.log_crm_audit_and_notify_followers('Account');

drop trigger if exists trg_audit_contacts on public.contacts;
create trigger trg_audit_contacts after insert or update or delete on public.contacts
  for each row execute function public.log_crm_audit_and_notify_followers('Contact');

drop trigger if exists trg_audit_opportunities on public.opportunities;
create trigger trg_audit_opportunities after insert or update or delete on public.opportunities
  for each row execute function public.log_crm_audit_and_notify_followers('Opportunity');

drop trigger if exists trg_audit_cases on public.cases;
create trigger trg_audit_cases after insert or update or delete on public.cases
  for each row execute function public.log_crm_audit_and_notify_followers('Case');

drop trigger if exists trg_audit_tasks on public.tasks;
create trigger trg_audit_tasks after insert or update or delete on public.tasks
  for each row execute function public.log_crm_audit_and_notify_followers('Task');

-- Add to Realtime publication safely
do $$
begin
  if not exists (
    select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'audit_logs'
  ) then
    alter publication supabase_realtime add table public.audit_logs;
  end if;
  if not exists (
    select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'record_favorites'
  ) then
    alter publication supabase_realtime add table public.record_favorites;
  end if;
end $$;
