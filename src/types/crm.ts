export type LeadStatus =
  | 'New'
  | 'Assigned'
  | 'In Process'
  | 'Converted'
  | 'Recycled'
  | 'Dead';

export type LeadSource =
  | 'Web'
  | 'Call'
  | 'Email'
  | 'Referral'
  | 'Partner'
  | 'Campaign'
  | 'Other';

export type OpportunityStage =
  | 'Prospecting'
  | 'Qualification'
  | 'Proposal'
  | 'Negotiation'
  | 'Closed Won'
  | 'Closed Lost';

export type TaskStatus =
  | 'Not Started'
  | 'Started'
  | 'Completed'
  | 'Canceled'
  | 'Deferred';

export type TaskPriority = 'Low' | 'Normal' | 'High' | 'Urgent';

export type ActivityStatus = 'Planned' | 'Held' | 'Not Held';

export type ParentEntityType = 'Lead' | 'Account' | 'Contact' | 'Opportunity';

export const LEAD_STATUSES: LeadStatus[] = [
  'New',
  'Assigned',
  'In Process',
  'Converted',
  'Recycled',
  'Dead',
];

export const LEAD_SOURCES: LeadSource[] = [
  'Web',
  'Call',
  'Email',
  'Referral',
  'Partner',
  'Campaign',
  'Other',
];

export const OPPORTUNITY_STAGES: OpportunityStage[] = [
  'Prospecting',
  'Qualification',
  'Proposal',
  'Negotiation',
  'Closed Won',
  'Closed Lost',
];

export const OPPORTUNITY_STAGE_PROBABILITY: Record<OpportunityStage, number> = {
  Prospecting: 10,
  Qualification: 25,
  Proposal: 50,
  Negotiation: 75,
  'Closed Won': 100,
  'Closed Lost': 0,
};

export const TASK_STATUSES: TaskStatus[] = [
  'Not Started',
  'Started',
  'Completed',
  'Canceled',
  'Deferred',
];

export const TASK_PRIORITIES: TaskPriority[] = [
  'Low',
  'Normal',
  'High',
  'Urgent',
];

export const LEAD_STATUS_COLORS: Record<LeadStatus, string> = {
  New: 'bg-sky-100 text-sky-800 border-sky-200',
  Assigned: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  'In Process': 'bg-amber-100 text-amber-800 border-amber-200',
  Converted: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Recycled: 'bg-slate-100 text-slate-700 border-slate-200',
  Dead: 'bg-rose-100 text-rose-800 border-rose-200',
};

export const OPPORTUNITY_STAGE_COLORS: Record<OpportunityStage, string> = {
  Prospecting: 'bg-sky-100 text-sky-800 border-sky-200',
  Qualification: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  Proposal: 'bg-amber-100 text-amber-800 border-amber-200',
  Negotiation: 'bg-purple-100 text-purple-800 border-purple-200',
  'Closed Won': 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'Closed Lost': 'bg-rose-100 text-rose-800 border-rose-200',
};

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: 'super_admin' | 'admin' | 'user';
  avatar_url: string | null;
  title?: string | null;
  phone?: string | null;
  signature_enabled?: boolean;
}

export type CaseStatus = 'New' | 'Assigned' | 'Pending' | 'Closed' | 'Rejected' | 'Duplicate';
export type CaseType = 'Question' | 'Incident' | 'Problem' | 'Feature Request';

export const CASE_STATUSES: CaseStatus[] = [
  'New',
  'Assigned',
  'Pending',
  'Closed',
  'Rejected',
  'Duplicate',
];

export const CASE_TYPES: CaseType[] = [
  'Question',
  'Incident',
  'Problem',
  'Feature Request',
];

export interface CrmCase {
  id: string;
  name: string;
  status: CaseStatus;
  priority: TaskPriority;
  type: CaseType;
  account_id: string | null;
  account?: { id: string; name: string } | null;
  assigned_user_id?: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  category: string | null;
  created_at: string;
  updated_at: string;
}

export interface CrmDocument {
  id: string;
  name: string;
  file_path: string;
  mime_type: string | null;
  size_bytes: number;
  folder: string | null;
  description: string | null;
  account_id?: string | null;
  account?: { id: string; name: string } | null;
  opportunity_id?: string | null;
  opportunity?: { id: string; name: string } | null;
  created_at: string;
}

export type CampaignStatus = 'Planning' | 'Active' | 'Inactive' | 'Complete';
export type CampaignType = 'Email' | 'Web' | 'Social' | 'Referral' | 'Event' | 'Other';

export const CAMPAIGN_STATUSES: CampaignStatus[] = ['Planning', 'Active', 'Inactive', 'Complete'];
export const CAMPAIGN_TYPES: CampaignType[] = [
  'Email',
  'Web',
  'Social',
  'Referral',
  'Event',
  'Other',
];

export interface Campaign {
  id: string;
  name: string;
  status: CampaignStatus;
  type: CampaignType;
  budget: number;
  start_date: string | null;
  end_date: string | null;
  description: string | null;
  created_at: string;
}

export interface LineItem {
  description: string;
  qty: number;
  unitPrice: number;
  productId?: string | null;
}

export type QuoteStatus = 'Draft' | 'In Review' | 'Presented' | 'Approved' | 'Rejected';
export type InvoiceStatus = 'Draft' | 'Sent' | 'Paid' | 'Overdue' | 'Canceled';

export const QUOTE_STATUSES: QuoteStatus[] = [
  'Draft',
  'In Review',
  'Presented',
  'Approved',
  'Rejected',
];

export const INVOICE_STATUSES: InvoiceStatus[] = [
  'Draft',
  'Sent',
  'Paid',
  'Overdue',
  'Canceled',
];

export interface Quote {
  id: string;
  quote_number: string;
  name: string;
  status: QuoteStatus;
  account_id: string | null;
  account?: { id: string; name: string } | null;
  opportunity_id?: string | null;
  opportunity?: { id: string; name: string } | null;
  valid_until: string | null;
  subtotal: number;
  tax_rate: number;
  discount: number;
  total: number;
  items: LineItem[];
  notes: string | null;
  created_at: string;
}

export interface Invoice {
  id: string;
  invoice_number: string;
  name: string;
  status: InvoiceStatus;
  account_id: string | null;
  account?: { id: string; name: string } | null;
  quote_id: string | null;
  quote?: { id: string; quote_number: string; name: string } | null;
  due_date: string | null;
  subtotal: number;
  tax_rate: number;
  discount: number;
  total: number;
  items: LineItem[];
  notes: string | null;
  created_at: string;
}

export interface KbArticle {
  id: string;
  title: string;
  category: string;
  body: string;
  is_published: boolean;
  is_portal_visible: boolean;
  created_at: string;
  updated_at: string;
}

export type TeamMemberRole = 'lead' | 'member';

export interface TeamMember {
  id: string;
  team_id: string;
  user_id: string;
  role: TeamMemberRole;
  created_at: string;
  user?: Pick<Profile, 'id' | 'full_name' | 'email' | 'role' | 'avatar_url'> | null;
}

export interface Team {
  id: string;
  name: string;
  description: string | null;
  allowed_modules: string[];
  created_at: string;
  team_members?: TeamMember[];
}

export interface EmailRecord {
  id: string;
  subject: string;
  from_email: string;
  to_email: string;
  reply_to_email?: string | null;
  message_id?: string | null;
  in_reply_to?: string | null;
  body: string;
  status: 'Sent' | 'Received' | 'Draft' | 'Failed';
  direction: 'Outbound' | 'Inbound';
  parent_type?: string | null;
  parent_id?: string | null;
  campaign_id?: string | null;
  error_message: string | null;
  is_read?: boolean;
  is_starred?: boolean;
  is_archived?: boolean;
  created_by?: string | null;
  sent_at: string;
  created_at: string;
}

export interface MemberSalesStats {
  id: string;
  fullName: string;
  email: string;
  role: string;
  leadsCount: number;
  opportunitiesCount: number;
  wonDealsCount: number;
  lostDealsCount: number;
  wonRevenue: number;
  openPipelineValue: number;
  emailsSent: number;
  emailsFailed: number;
  emailsReceived: number;
}

export interface WorkflowRule {
  id: string;
  name: string;
  entity_type: 'Lead' | 'Opportunity' | 'Case';
  trigger_event: 'on_create' | 'on_status_change';
  condition_value: string | null;
  action_type: 'create_task' | 'send_notification';
  is_active: boolean;
  created_at: string;
}

export interface CrmNotification {
  id: string;
  user_id: string | null;
  title: string;
  message: string;
  link: string | null;
  is_read: boolean;
  created_at: string;
}

export type CustomFieldType = 'text' | 'number' | 'date' | 'select' | 'checkbox' | 'textarea';

export interface CustomEntity {
  id: string;
  name: string;
  label: string;
  plural_label: string;
  description: string | null;
  created_at: string;
}

export interface CustomField {
  id: string;
  entity_id: string;
  field_name: string;
  field_label: string;
  field_type: CustomFieldType;
  options: string[];
  is_required: boolean;
  sort_order: number;
}

export interface CustomRecord {
  id: string;
  entity_id: string;
  name: string;
  data: Record<string, string | number | boolean>;
  created_at: string;
}

export interface Lead {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  website: string | null;
  title: string | null;
  status: LeadStatus;
  source: LeadSource;
  industry: string | null;
  opportunity_amount: number | null;
  description: string | null;
  converted_account_id: string | null;
  converted_contact_id: string | null;
  converted_opportunity_id: string | null;
  campaign_id?: string | null;
  assigned_user_id: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Account {
  id: string;
  name: string;
  website: string | null;
  industry: string | null;
  phone: string | null;
  email: string | null;
  billing_address: string | null;
  description: string | null;
  portal_token?: string | null;
  portal_enabled?: boolean;
  assigned_user_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Contact {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  title: string | null;
  account_id: string | null;
  account?: { id: string; name: string } | null;
  description: string | null;
  assigned_user_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Opportunity {
  id: string;
  name: string;
  account_id: string | null;
  account?: { id: string; name: string } | null;
  contact_id: string | null;
  contact?: { id: string; first_name: string; last_name: string } | null;
  stage: OpportunityStage;
  amount: number;
  probability: number;
  close_date: string | null;
  lead_source: string | null;
  description: string | null;
  assigned_user_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: string;
  name: string;
  status: TaskStatus;
  priority: TaskPriority;
  date_start: string | null;
  date_end: string | null;
  parent_type: ParentEntityType | null;
  parent_id: string | null;
  case_id?: string | null;
  assigned_user_id?: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface Call {
  id: string;
  name: string;
  status: ActivityStatus;
  direction: 'Outbound' | 'Inbound';
  date_start: string;
  duration_minutes: number;
  parent_type: ParentEntityType | null;
  parent_id: string | null;
  assigned_user_id?: string | null;
  description: string | null;
  created_at: string;
}

export interface Meeting {
  id: string;
  name: string;
  status: ActivityStatus;
  date_start: string;
  date_end: string | null;
  location: string | null;
  parent_type: ParentEntityType | null;
  parent_id: string | null;
  assigned_user_id?: string | null;
  description: string | null;
  created_at: string;
}

export interface Note {
  id: string;
  parent_type: ParentEntityType | 'Task';
  parent_id: string;
  type: 'Post' | 'Status' | 'Create' | 'Update';
  post: string;
  created_by: string | null;
  created_at: string;
  author?: { full_name: string; email: string } | null;
}

export interface LeadCaptureKey {
  id: string;
  name: string;
  api_key: string;
  default_source: string;
  is_active: boolean;
  created_at: string;
}

export interface RecordFavorite {
  id: string;
  user_id: string;
  entity_type: ParentEntityType;
  entity_id: string;
  entity_label: string;
  created_at: string;
}

export interface RecordFollower {
  id: string;
  user_id: string;
  entity_type: ParentEntityType;
  entity_id: string;
  created_at: string;
}

export interface AuditLogEntry {
  id: string;
  entity_type: string;
  entity_id: string;
  action: 'create' | 'update' | 'delete';
  changes: Record<string, { old: unknown; new: unknown }>;
  actor_id: string | null;
  created_at: string;
  actor?: { full_name: string; email: string } | null;
}

export type ProductStatus = 'Available' | 'Unavailable';

export interface Product {
  id: string;
  name: string;
  sku: string | null;
  category: string;
  unit_price: number;
  tax_rate: number;
  status: ProductStatus;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface TargetList {
  id: string;
  name: string;
  category: string;
  campaign_id: string | null;
  campaign?: { id: string; name: string } | null;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface TargetListEntry {
  id: string;
  target_list_id: string;
  entity_type: 'Lead' | 'Contact' | 'Account';
  entity_id: string;
  opted_out: boolean;
  created_at: string;
}
