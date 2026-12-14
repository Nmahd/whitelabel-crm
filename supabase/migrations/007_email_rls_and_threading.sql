-- Batch 7: Email Threading Columns, Selective Member/SuperAdmin RLS & Indexes (Idempotent)

alter table public.emails
  add column if not exists reply_to_email text,
  add column if not exists message_id text,
  add column if not exists in_reply_to text;

create index if not exists idx_emails_created_by on public.emails(created_by);
create index if not exists idx_emails_to_email on public.emails(lower(to_email));
create index if not exists idx_emails_from_email on public.emails(lower(from_email));
create index if not exists idx_emails_message_id on public.emails(message_id);

-- Replace permissive policy with Member-scoped + Super Admin visibility
drop policy if exists "emails_all_authenticated" on public.emails;
drop policy if exists "emails_select_member_or_superadmin" on public.emails;
drop policy if exists "emails_insert_authenticated" on public.emails;
drop policy if exists "emails_delete_member_or_superadmin" on public.emails;

create policy "emails_select_member_or_superadmin" on public.emails
  for select to authenticated
  using (
    created_by = auth.uid()
    or exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.role = 'super_admin'
    )
  );

create policy "emails_insert_authenticated" on public.emails
  for insert to authenticated
  with check (created_by = auth.uid());

create policy "emails_delete_member_or_superadmin" on public.emails
  for delete to authenticated
  using (
    created_by = auth.uid()
    or exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.role = 'super_admin'
    )
  );
