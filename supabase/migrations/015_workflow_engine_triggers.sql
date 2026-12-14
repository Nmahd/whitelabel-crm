-- Batch 15: Database-Level Workflow Engine Triggers + Custom Entity Realtime (Idempotent)

-- 1. Trigger Function: Executes active rules in public.workflows on Lead, Opportunity, and Case events
create or replace function public.execute_crm_workflows()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_entity_type text;
  v_trigger_event text;
  v_new_status text;
  v_record_name text;
  v_target_user_id uuid;
  v_link text;
  v_parent_type text;
  v_parent_id uuid;
  v_case_id uuid;
  v_rule record;
begin
  if tg_table_name = 'leads' then
    v_entity_type := 'Lead';
    v_new_status := new.status;
    v_record_name := btrim(coalesce(new.first_name, '') || ' ' || coalesce(new.last_name, ''));
    v_link := '/leads/' || new.id::text;
    v_parent_type := 'Lead';
    v_parent_id := new.id;
    v_case_id := null;
  elsif tg_table_name = 'opportunities' then
    v_entity_type := 'Opportunity';
    v_new_status := new.stage;
    v_record_name := coalesce(new.name, 'Opportunity');
    v_link := '/opportunities/' || new.id::text;
    v_parent_type := 'Opportunity';
    v_parent_id := new.id;
    v_case_id := null;
  elsif tg_table_name = 'cases' then
    v_entity_type := 'Case';
    v_new_status := new.status;
    v_record_name := coalesce(new.name, 'Case');
    v_link := '/cases';
    v_parent_type := case when new.account_id is not null then 'Account' else null end;
    v_parent_id := new.account_id;
    v_case_id := new.id;
  else
    return new;
  end if;

  if tg_op = 'INSERT' then
    v_trigger_event := 'on_create';
  elsif tg_op = 'UPDATE' then
    if tg_table_name = 'opportunities' then
      if new.stage is not distinct from old.stage then
        return new;
      end if;
    else
      if new.status is not distinct from old.status then
        return new;
      end if;
    end if;
    v_trigger_event := 'on_status_change';
  else
    return new;
  end if;

  if v_record_name = '' then
    v_record_name := v_entity_type;
  end if;

  v_target_user_id := coalesce(new.assigned_user_id, new.created_by);
  if v_target_user_id is null then
    select id into v_target_user_id
    from public.profiles
    where role = 'super_admin'
    order by created_at asc
    limit 1;
  end if;

  for v_rule in
    select id, name, condition_value, action_type
    from public.workflows
    where is_active = true
      and entity_type = v_entity_type
      and trigger_event = v_trigger_event
  loop
    if v_rule.condition_value is not null and btrim(v_rule.condition_value) <> '' then
      if lower(btrim(coalesce(v_new_status, ''))) <> lower(btrim(v_rule.condition_value)) then
        continue;
      end if;
    end if;

    if v_rule.action_type = 'send_notification' then
      insert into public.notifications (user_id, title, message, link)
      values (
        v_target_user_id,
        'Workflow: ' || v_rule.name,
        v_entity_type || ' "' || v_record_name || '" (' || coalesce(v_new_status, v_trigger_event) || ').',
        v_link
      );
    elsif v_rule.action_type = 'create_task' then
      insert into public.tasks (
        name,
        status,
        priority,
        date_end,
        parent_type,
        parent_id,
        case_id,
        assigned_user_id,
        created_by,
        description
      )
      values (
        'Follow-up: ' || v_record_name,
        'Not Started',
        'Normal',
        now() + interval '1 day',
        v_parent_type,
        v_parent_id,
        v_case_id,
        v_target_user_id,
        coalesce(new.created_by, v_target_user_id),
        'Auto-created by workflow rule "' || v_rule.name || '".'
      );
    end if;
  end loop;

  return new;
end;
$$;

-- 2. Attach Triggers to Leads, Opportunities, and Cases
drop trigger if exists trg_workflows_leads on public.leads;
create trigger trg_workflows_leads
  after insert or update on public.leads
  for each row
  execute function public.execute_crm_workflows();

drop trigger if exists trg_workflows_opportunities on public.opportunities;
create trigger trg_workflows_opportunities
  after insert or update on public.opportunities
  for each row
  execute function public.execute_crm_workflows();

drop trigger if exists trg_workflows_cases on public.cases;
create trigger trg_workflows_cases
  after insert or update on public.cases
  for each row
  execute function public.execute_crm_workflows();

-- 3. Enable Realtime on Custom Entity Manager & Workflows tables
do $$
declare
  tbl text;
  rt_tables text[] := array[
    'workflows',
    'custom_entities',
    'custom_fields',
    'custom_records'
  ];
begin
  foreach tbl in array rt_tables loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    exception
      when duplicate_object then null;
      when undefined_table then null;
    end;
  end loop;
end;
$$;
