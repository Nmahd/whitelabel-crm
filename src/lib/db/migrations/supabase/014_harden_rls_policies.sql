-- ============================================================
-- 014_harden_rls_policies.sql
-- Tightens admin-only configuration tables and notification privacy
-- while preserving full team CRM CRUD operations.
-- ============================================================

-- Helper function: checks if current authenticated user is Admin or Super Admin
create or replace function public.is_crm_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and (
        p.role in ('admin', 'super_admin')
      )
  );
$$;

-- 1. lead_capture_keys: readable by authenticated team, writable ONLY by Admin / Super Admin
drop policy if exists "lead_capture_keys_all_authenticated" on public.lead_capture_keys;
create policy "lead_capture_keys_select_authenticated"
  on public.lead_capture_keys for select to authenticated using (true);
create policy "lead_capture_keys_admin_write"
  on public.lead_capture_keys for all to authenticated
  using (public.is_crm_admin())
  with check (public.is_crm_admin());

-- 2. workflows: readable by authenticated team, writable ONLY by Admin / Super Admin
drop policy if exists "workflows_all_authenticated" on public.workflows;
create policy "workflows_select_authenticated"
  on public.workflows for select to authenticated using (true);
create policy "workflows_admin_write"
  on public.workflows for all to authenticated
  using (public.is_crm_admin())
  with check (public.is_crm_admin());

-- 3. custom_entities & custom_fields: readable by authenticated team, writable ONLY by Admin / Super Admin
drop policy if exists "custom_entities_all_authenticated" on public.custom_entities;
create policy "custom_entities_select_authenticated"
  on public.custom_entities for select to authenticated using (true);
create policy "custom_entities_admin_write"
  on public.custom_entities for all to authenticated
  using (public.is_crm_admin())
  with check (public.is_crm_admin());

drop policy if exists "custom_fields_all_authenticated" on public.custom_fields;
create policy "custom_fields_select_authenticated"
  on public.custom_fields for select to authenticated using (true);
create policy "custom_fields_admin_write"
  on public.custom_fields for all to authenticated
  using (public.is_crm_admin())
  with check (public.is_crm_admin());

-- 4. notifications: users can only read/update/delete their own notifications (or admin)
drop policy if exists "notifications_all_authenticated" on public.notifications;
create policy "notifications_select_own"
  on public.notifications for select to authenticated
  using (user_id = auth.uid() or public.is_crm_admin());
create policy "notifications_insert_authenticated"
  on public.notifications for insert to authenticated
  with check (true);
create policy "notifications_update_own"
  on public.notifications for update to authenticated
  using (user_id = auth.uid() or public.is_crm_admin())
  with check (user_id = auth.uid() or public.is_crm_admin());
create policy "notifications_delete_own"
  on public.notifications for delete to authenticated
  using (user_id = auth.uid() or public.is_crm_admin());
