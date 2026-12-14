-- Batch C: Interconnect Documents (Account & Opportunity) and Campaigns (Leads) (Idempotent)

-- 1. Link Documents to Accounts & Opportunities
alter table public.documents
  add column if not exists account_id uuid references public.accounts(id) on delete set null,
  add column if not exists opportunity_id uuid references public.opportunities(id) on delete set null;

create index if not exists idx_documents_account on public.documents(account_id);
create index if not exists idx_documents_opportunity on public.documents(opportunity_id);

-- 2. Link Leads to Marketing Campaigns
alter table public.leads
  add column if not exists campaign_id uuid references public.campaigns(id) on delete set null;

create index if not exists idx_leads_campaign on public.leads(campaign_id);
