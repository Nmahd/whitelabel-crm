-- Migration 010: Bidirectional CRM Entity Status Synchronization Triggers
-- Ensures Lead <-> Opportunity <-> Quote <-> Invoice stay synced even on direct DB/API updates.
-- Uses pg_trigger_depth() guard to guarantee zero infinite trigger recursion.

-- 1. Lead status -> linked Opportunity stage
create or replace function public.sync_lead_status_to_opportunity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  if new.converted_opportunity_id is null or new.status is not distinct from old.status then
    return new;
  end if;

  if new.status = 'Dead' then
    update public.opportunities
    set stage = 'Closed Lost',
        probability = 0
    where id = new.converted_opportunity_id
      and stage is distinct from 'Closed Lost';
  elsif old.status = 'Dead' and new.status <> 'Dead' then
    update public.opportunities
    set stage = 'Qualification',
        probability = 25
    where id = new.converted_opportunity_id
      and stage = 'Closed Lost';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_sync_lead_status_to_opportunity on public.leads;
create trigger trg_sync_lead_status_to_opportunity
after update of status on public.leads
for each row
execute function public.sync_lead_status_to_opportunity();

-- 2. Opportunity stage -> linked Lead status
create or replace function public.sync_opportunity_stage_to_lead()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  if new.stage is not distinct from old.stage then
    return new;
  end if;

  if new.stage = 'Closed Lost' then
    update public.leads
    set status = 'Dead'
    where converted_opportunity_id = new.id
      and status is distinct from 'Dead';
  elsif old.stage = 'Closed Lost' and new.stage <> 'Closed Lost' then
    update public.leads
    set status = 'Converted'
    where converted_opportunity_id = new.id
      and status = 'Dead';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_sync_opportunity_stage_to_lead on public.opportunities;
create trigger trg_sync_opportunity_stage_to_lead
after update of stage on public.opportunities
for each row
execute function public.sync_opportunity_stage_to_lead();

-- 3. Quote status -> linked Opportunity stage (+ linked Lead status)
create or replace function public.sync_quote_status_to_opportunity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  has_other_approved boolean;
begin
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  if new.opportunity_id is null or new.status is not distinct from old.status then
    return new;
  end if;

  if new.status = 'Presented' then
    update public.opportunities
    set stage = 'Proposal',
        probability = 50
    where id = new.opportunity_id
      and stage in ('Prospecting', 'Qualification');
  elsif new.status = 'Approved' then
    update public.opportunities
    set stage = 'Closed Won',
        probability = 100
    where id = new.opportunity_id;

    update public.leads
    set status = 'Converted'
    where converted_opportunity_id = new.opportunity_id
      and status = 'Dead';
  elsif new.status = 'Rejected' then
    select exists (
      select 1
      from public.quotes
      where opportunity_id = new.opportunity_id
        and status = 'Approved'
        and id <> new.id
    ) into has_other_approved;

    if not has_other_approved then
      update public.opportunities
      set stage = 'Closed Lost',
          probability = 0
      where id = new.opportunity_id;

      update public.leads
      set status = 'Dead'
      where converted_opportunity_id = new.opportunity_id
        and status is distinct from 'Dead';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_sync_quote_status_to_opportunity on public.quotes;
create trigger trg_sync_quote_status_to_opportunity
after update of status on public.quotes
for each row
execute function public.sync_quote_status_to_opportunity();

-- 4. Invoice Paid -> linked Quote Approved -> Opportunity Closed Won -> Lead Converted
create or replace function public.sync_invoice_paid_to_quote()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_opp_id uuid;
begin
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  if new.quote_id is null or new.status is not distinct from old.status then
    return new;
  end if;

  if new.status = 'Paid' then
    update public.quotes
    set status = 'Approved'
    where id = new.quote_id
      and status is distinct from 'Approved'
    returning opportunity_id into v_opp_id;

    if v_opp_id is null then
      select opportunity_id into v_opp_id
      from public.quotes
      where id = new.quote_id;
    end if;

    if v_opp_id is not null then
      update public.opportunities
      set stage = 'Closed Won',
          probability = 100
      where id = v_opp_id;

      update public.leads
      set status = 'Converted'
      where converted_opportunity_id = v_opp_id
        and status = 'Dead';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_sync_invoice_paid_to_quote on public.invoices;
create trigger trg_sync_invoice_paid_to_quote
after update of status on public.invoices
for each row
execute function public.sync_invoice_paid_to_quote();
