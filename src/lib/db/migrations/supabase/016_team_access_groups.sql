-- ============================================================
-- 016_team_access_groups.sql
-- Adds per-team allowed_modules for Access Groups (RBAC) and
-- locks teams / team_members write operations to Super Admin.
-- ============================================================

-- 1. Add allowed_modules column to public.teams
alter table public.teams
  add column if not exists allowed_modules text[] not null default '{}'::text[];

-- 2. Strict Super Admin helper (matches profiles.role = 'super_admin')
create or replace function public.is_super_admin()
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
      and p.role = 'super_admin'
  );
$$;

-- 3. Lock public.teams: authenticated can read, ONLY Super Admin can insert/update/delete
drop policy if exists "teams_all_authenticated" on public.teams;
drop policy if exists "teams_select_authenticated" on public.teams;
drop policy if exists "teams_super_admin_insert" on public.teams;
drop policy if exists "teams_super_admin_update" on public.teams;
drop policy if exists "teams_super_admin_delete" on public.teams;

create policy "teams_select_authenticated"
  on public.teams for select to authenticated
  using (true);

create policy "teams_super_admin_insert"
  on public.teams for insert to authenticated
  with check (public.is_super_admin());

create policy "teams_super_admin_update"
  on public.teams for update to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "teams_super_admin_delete"
  on public.teams for delete to authenticated
  using (public.is_super_admin());

-- 4. Lock public.team_members: authenticated can read, ONLY Super Admin can insert/update/delete
drop policy if exists "team_members_all_authenticated" on public.team_members;
drop policy if exists "team_members_select_authenticated" on public.team_members;
drop policy if exists "team_members_super_admin_insert" on public.team_members;
drop policy if exists "team_members_super_admin_update" on public.team_members;
drop policy if exists "team_members_super_admin_delete" on public.team_members;

create policy "team_members_select_authenticated"
  on public.team_members for select to authenticated
  using (true);

create policy "team_members_super_admin_insert"
  on public.team_members for insert to authenticated
  with check (public.is_super_admin());

create policy "team_members_super_admin_update"
  on public.team_members for update to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "team_members_super_admin_delete"
  on public.team_members for delete to authenticated
  using (public.is_super_admin());
