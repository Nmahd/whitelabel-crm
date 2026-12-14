import type { SupabaseClient } from '@supabase/supabase-js';
import {
  OPPORTUNITY_STAGE_PROBABILITY,
  type CaseStatus,
  type CrmCase,
  type InvoiceStatus,
  type Lead,
  type LeadStatus,
  type OpportunityStage,
  type QuoteStatus,
  type Task,
  type TaskStatus,
} from '@/types/crm';
import { invalidateActivityRelationsCache } from '@/lib/crm-relations';

export interface LeadConversionResult {
  accountId: string | null;
  contactId: string | null;
  opportunityId: string | null;
  reopened: boolean;
}

/**
 * Converts a Lead into Account (if company set) + Contact + Opportunity.
 * Prevents duplicate records if the Lead was previously converted and later marked Dead/Recycled.
 */
export async function convertLeadToDeal(
  supabase: SupabaseClient,
  lead: Pick<
    Lead,
    | 'id'
    | 'first_name'
    | 'last_name'
    | 'email'
    | 'phone'
    | 'company'
    | 'website'
    | 'title'
    | 'industry'
    | 'source'
    | 'opportunity_amount'
    | 'description'
    | 'assigned_user_id'
    | 'converted_account_id'
    | 'converted_contact_id'
    | 'converted_opportunity_id'
  >,
  currentUserId?: string | null
): Promise<LeadConversionResult> {
  const ownerId = lead.assigned_user_id || currentUserId || null;

  // Already has a linked Opportunity: reopen it if it was Closed Lost instead of duplicating.
  if (lead.converted_opportunity_id) {
    const { error: oppReopenErr } = await supabase
      .from('opportunities')
      .update({
        stage: 'Qualification',
        probability: OPPORTUNITY_STAGE_PROBABILITY.Qualification,
      })
      .eq('id', lead.converted_opportunity_id)
      .eq('stage', 'Closed Lost');
    if (oppReopenErr) throw oppReopenErr;

    const { error: leadUpdErr } = await supabase
      .from('leads')
      .update({ status: 'Converted' })
      .eq('id', lead.id);
    if (leadUpdErr) throw leadUpdErr;

    invalidateActivityRelationsCache();
    return {
      accountId: lead.converted_account_id,
      contactId: lead.converted_contact_id,
      opportunityId: lead.converted_opportunity_id,
      reopened: true,
    };
  }

  let accountId: string | null = lead.converted_account_id || null;
  if (!accountId && lead.company?.trim()) {
    const { data: acc, error: accErr } = await supabase
      .from('accounts')
      .insert({
        name: lead.company.trim(),
        website: lead.website,
        phone: lead.phone,
        email: lead.email,
        industry: lead.industry,
        created_by: currentUserId ?? null,
        assigned_user_id: ownerId,
      })
      .select('id')
      .single();
    if (accErr) throw accErr;
    accountId = acc.id;
  }

  let contactId: string | null = lead.converted_contact_id || null;
  if (!contactId) {
    const { data: contact, error: conErr } = await supabase
      .from('contacts')
      .insert({
        first_name: lead.first_name,
        last_name: lead.last_name,
        email: lead.email,
        phone: lead.phone,
        title: lead.title,
        account_id: accountId,
        created_by: currentUserId ?? null,
        assigned_user_id: ownerId,
      })
      .select('id')
      .single();
    if (conErr) throw conErr;
    contactId = contact.id;
  }

  const dealName = `${lead.company?.trim() || `${lead.first_name} ${lead.last_name}`.trim() || 'Lead'} Deal`;
  const { data: opp, error: oppErr } = await supabase
    .from('opportunities')
    .insert({
      name: dealName,
      account_id: accountId,
      contact_id: contactId,
      stage: 'Qualification',
      amount: Number(lead.opportunity_amount || 0),
      probability: OPPORTUNITY_STAGE_PROBABILITY.Qualification,
      lead_source: lead.source,
      description: lead.description,
      created_by: currentUserId ?? null,
      assigned_user_id: ownerId,
    })
    .select('id')
    .single();
  if (oppErr) throw oppErr;

  const { error: updErr } = await supabase
    .from('leads')
    .update({
      status: 'Converted',
      converted_account_id: accountId,
      converted_contact_id: contactId,
      converted_opportunity_id: opp.id,
    })
    .eq('id', lead.id);
  if (updErr) throw updErr;

  invalidateActivityRelationsCache();
  return {
    accountId,
    contactId,
    opportunityId: opp.id,
    reopened: false,
  };
}

/**
 * Syncs a Lead status change to its linked Opportunity:
 * - Dead -> linked Opportunity becomes Closed Lost (0%)
 * - Converted -> auto-converts (or reopens existing Closed Lost Opportunity without duplicating)
 * - Other active status -> reopens linked Opportunity from Closed Lost to Qualification (25%)
 */
export async function syncLeadStatusChange(
  supabase: SupabaseClient,
  lead: Lead,
  nextStatus: LeadStatus,
  currentUserId?: string | null
): Promise<LeadConversionResult | null> {
  if (nextStatus === 'Converted') {
    return convertLeadToDeal(supabase, lead, currentUserId);
  }

  if (!lead.converted_opportunity_id) {
    return null;
  }

  if (nextStatus === 'Dead') {
    const { error } = await supabase
      .from('opportunities')
      .update({
        stage: 'Closed Lost',
        probability: OPPORTUNITY_STAGE_PROBABILITY['Closed Lost'],
      })
      .eq('id', lead.converted_opportunity_id);
    if (error) throw error;
    return null;
  }

  // Lead moved out of Dead to an active status: reopen linked Opportunity if it was Closed Lost.
  const { error } = await supabase
    .from('opportunities')
    .update({
      stage: 'Qualification',
      probability: OPPORTUNITY_STAGE_PROBABILITY.Qualification,
    })
    .eq('id', lead.converted_opportunity_id)
    .eq('stage', 'Closed Lost');
  if (error) throw error;
  return null;
}

/**
 * Syncs a bulk Lead status update to all linked Opportunities.
 */
export async function syncMassLeadStatusChange(
  supabase: SupabaseClient,
  selectedLeads: Lead[],
  nextStatus: LeadStatus,
  currentUserId?: string | null
): Promise<Map<string, LeadConversionResult>> {
  const conversions = new Map<string, LeadConversionResult>();

  if (nextStatus === 'Converted') {
    for (const lead of selectedLeads) {
      const res = await convertLeadToDeal(supabase, lead, currentUserId);
      conversions.set(lead.id, res);
    }
    return conversions;
  }

  const oppIds = selectedLeads
    .map((l) => l.converted_opportunity_id)
    .filter((id): id is string => Boolean(id));

  if (oppIds.length === 0) {
    return conversions;
  }

  if (nextStatus === 'Dead') {
    const { error } = await supabase
      .from('opportunities')
      .update({
        stage: 'Closed Lost',
        probability: OPPORTUNITY_STAGE_PROBABILITY['Closed Lost'],
      })
      .in('id', oppIds);
    if (error) throw error;
    return conversions;
  }

  const { error } = await supabase
    .from('opportunities')
    .update({
      stage: 'Qualification',
      probability: OPPORTUNITY_STAGE_PROBABILITY.Qualification,
    })
    .in('id', oppIds)
    .eq('stage', 'Closed Lost');
  if (error) throw error;
  return conversions;
}

/**
 * Syncs an Opportunity stage change back to its linked Lead(s):
 * - Closed Lost -> linked Lead becomes Dead
 * - Any other stage -> linked Dead Lead returns to Converted
 */
export async function syncOpportunityStageChange(
  supabase: SupabaseClient,
  opportunityId: string,
  nextStage: OpportunityStage
): Promise<void> {
  if (nextStage === 'Closed Lost') {
    const { error } = await supabase
      .from('leads')
      .update({ status: 'Dead' })
      .eq('converted_opportunity_id', opportunityId);
    if (error) throw error;
    return;
  }

  const { error } = await supabase
    .from('leads')
    .update({ status: 'Converted' })
    .eq('converted_opportunity_id', opportunityId)
    .eq('status', 'Dead');
  if (error) throw error;
}

/**
 * Syncs a Quote status change to its linked Opportunity (and transitively to the linked Lead):
 * - Presented -> Opportunity in Prospecting/Qualification advances to Proposal (50%)
 * - Approved -> Opportunity becomes Closed Won (100%) and Dead Lead becomes Converted
 * - Rejected -> Opportunity becomes Closed Lost (0%) and Lead becomes Dead (if no other Approved quote exists)
 */
export async function syncQuoteStatusChange(
  supabase: SupabaseClient,
  quote: { id: string; opportunity_id?: string | null },
  nextStatus: QuoteStatus
): Promise<void> {
  const oppId = quote.opportunity_id;
  if (!oppId) return;

  if (nextStatus === 'Presented') {
    const { error } = await supabase
      .from('opportunities')
      .update({
        stage: 'Proposal',
        probability: OPPORTUNITY_STAGE_PROBABILITY.Proposal,
      })
      .eq('id', oppId)
      .in('stage', ['Prospecting', 'Qualification']);
    if (error) throw error;
    return;
  }

  if (nextStatus === 'Approved') {
    const { error } = await supabase
      .from('opportunities')
      .update({
        stage: 'Closed Won',
        probability: OPPORTUNITY_STAGE_PROBABILITY['Closed Won'],
      })
      .eq('id', oppId);
    if (error) throw error;
    await syncOpportunityStageChange(supabase, oppId, 'Closed Won');
    return;
  }

  if (nextStatus === 'Rejected') {
    const { data: approvedQuotes, error: checkErr } = await supabase
      .from('quotes')
      .select('id')
      .eq('opportunity_id', oppId)
      .eq('status', 'Approved')
      .neq('id', quote.id)
      .limit(1);
    if (checkErr) throw checkErr;

    if (!approvedQuotes || approvedQuotes.length === 0) {
      const { error } = await supabase
        .from('opportunities')
        .update({
          stage: 'Closed Lost',
          probability: OPPORTUNITY_STAGE_PROBABILITY['Closed Lost'],
        })
        .eq('id', oppId);
      if (error) throw error;
      await syncOpportunityStageChange(supabase, oppId, 'Closed Lost');
    }
  }
}

/**
 * Syncs an Invoice status change to its linked Quote -> Opportunity -> Lead:
 * - Paid -> marks linked Quote Approved, linked Opportunity Closed Won (100%), and linked Dead Lead Converted
 */
export async function syncInvoiceStatusChange(
  supabase: SupabaseClient,
  invoice: { quote_id?: string | null },
  nextStatus: InvoiceStatus
): Promise<void> {
  if (nextStatus !== 'Paid' || !invoice.quote_id) return;

  const { data: quote, error: fetchErr } = await supabase
    .from('quotes')
    .select('id, status, opportunity_id')
    .eq('id', invoice.quote_id)
    .maybeSingle();
  if (fetchErr) throw fetchErr;
  if (!quote) return;

  if (quote.status !== 'Approved') {
    const { error: quoteUpdErr } = await supabase
      .from('quotes')
      .update({ status: 'Approved' })
      .eq('id', quote.id);
    if (quoteUpdErr) throw quoteUpdErr;
  }

  if (quote.opportunity_id) {
    await syncQuoteStatusChange(
      supabase,
      { id: quote.id, opportunity_id: quote.opportunity_id },
      'Approved'
    );
  }
}

export function mapCaseStatusToTaskStatus(caseStatus: CaseStatus): TaskStatus {
  if (caseStatus === 'Closed') return 'Completed';
  if (caseStatus === 'Rejected' || caseStatus === 'Duplicate') return 'Canceled';
  if (caseStatus === 'Pending' || caseStatus === 'Assigned') return 'Started';
  return 'Not Started';
}

export function mapTaskStatusToCaseStatus(taskStatus: TaskStatus): CaseStatus {
  if (taskStatus === 'Completed') return 'Closed';
  if (taskStatus === 'Canceled') return 'Rejected';
  if (taskStatus === 'Started') return 'Pending';
  return 'New';
}

export type PortalTaskDisplayStatus = 'Pending' | 'In Progress' | 'Completed' | 'Canceled';

export function resolvePortalRequestStatus(
  caseStatus: string,
  taskStatus?: string | null
): PortalTaskDisplayStatus {
  const effectiveTask = taskStatus || null;
  if (effectiveTask === 'Completed' || caseStatus === 'Closed') return 'Completed';
  if (effectiveTask === 'Canceled' || caseStatus === 'Rejected' || caseStatus === 'Duplicate') {
    return 'Canceled';
  }
  if (effectiveTask === 'Started' || caseStatus === 'Pending' || caseStatus === 'Assigned') {
    return 'In Progress';
  }
  return 'Pending';
}

/**
 * Converts a Case (or Client Portal Request) into a linked CRM Task scoped to the Case's Account.
 * Idempotent: if a linked Task already exists for `case_id`, returns the existing Task without duplicating.
 */
export async function convertCaseToTask(
  supabase: SupabaseClient,
  crmCase: Pick<
    CrmCase,
    'id' | 'name' | 'status' | 'priority' | 'account_id' | 'assigned_user_id' | 'description'
  >,
  currentUserId?: string | null
): Promise<{ task: Task; alreadyExisted: boolean }> {
  const { data: existing, error: checkErr } = await supabase
    .from('tasks')
    .select('*')
    .eq('case_id', crmCase.id)
    .maybeSingle();

  if (checkErr && !checkErr.message.toLowerCase().includes('case_id')) {
    throw checkErr;
  }

  if (existing) {
    return { task: existing as Task, alreadyExisted: true };
  }

  const mappedStatus = mapCaseStatusToTaskStatus(crmCase.status);
  const { data: created, error: insertErr } = await supabase
    .from('tasks')
    .insert({
      name: crmCase.name,
      status: mappedStatus,
      priority: crmCase.priority || 'Normal',
      parent_type: crmCase.account_id ? 'Account' : null,
      parent_id: crmCase.account_id || null,
      case_id: crmCase.id,
      description: crmCase.description || null,
      assigned_user_id: crmCase.assigned_user_id || currentUserId || null,
      created_by: currentUserId ?? null,
    })
    .select('*')
    .single();

  if (insertErr) throw insertErr;
  return { task: created as Task, alreadyExisted: false };
}

/**
 * Syncs a Case status change to any linked CRM Task(s).
 */
export async function syncCaseStatusToTasks(
  supabase: SupabaseClient,
  caseId: string,
  nextStatus: CaseStatus
): Promise<void> {
  const mappedTaskStatus = mapCaseStatusToTaskStatus(nextStatus);
  const { error } = await supabase
    .from('tasks')
    .update({ status: mappedTaskStatus })
    .eq('case_id', caseId);
  if (error && !error.message.toLowerCase().includes('case_id')) {
    throw error;
  }
}

/**
 * Syncs a Task status change back to its linked Case (which also updates the Client Portal status).
 */
export async function syncTaskStatusToCase(
  supabase: SupabaseClient,
  task: Pick<Task, 'id' | 'case_id'>,
  nextStatus: TaskStatus
): Promise<void> {
  if (!task.case_id) return;
  const mappedCaseStatus = mapTaskStatusToCaseStatus(nextStatus);
  const { error } = await supabase
    .from('cases')
    .update({ status: mappedCaseStatus })
    .eq('id', task.case_id);
  if (error) throw error;
}
