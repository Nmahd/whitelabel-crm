-- Migration 011: Per-Account Private Client Portal Magic Link Tokens
-- Adds unguessable 256-bit (64 hex chars) portal_token and portal_enabled toggle on public.accounts.
-- Clients access /portal/c/<token> without CRM login; server-side API strictly scopes all data to account_id.

alter table public.accounts
  add column if not exists portal_token text unique,
  add column if not exists portal_enabled boolean not null default false;

create index if not exists idx_accounts_portal_token
  on public.accounts (portal_token)
  where portal_token is not null and portal_enabled = true;
