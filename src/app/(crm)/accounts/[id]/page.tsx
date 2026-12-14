'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import ActivityStream from '@/components/crm/ActivityStream';
import RecordFollowStarBar from '@/components/crm/RecordFollowStarBar';
import CompanyLogo from '@/components/crm/CompanyLogo';
import {
  OPPORTUNITY_STAGES,
  OPPORTUNITY_STAGE_COLORS,
  OPPORTUNITY_STAGE_PROBABILITY,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type Account,
  type Contact,
  type Opportunity,
  type OpportunityStage,
  type Quote,
  type Invoice,
  type CrmCase,
  type Profile,
  type Task,
  type TaskPriority,
  type TaskStatus,
} from '@/types/crm';
import {
  convertCaseToTask,
  resolvePortalRequestStatus,
  syncTaskStatusToCase,
} from '@/lib/crm-sync';
import {
  ArrowLeft,
  Loader2,
  Save,
  AlertCircle,
  CheckCircle2,
  CheckSquare,
  Plus,
  Users,
  Briefcase,
  FileText,
  Receipt,
  LifeBuoy,
  Link2,
  Unlink,
  X,
  Globe,
  ShieldCheck,
  Copy,
  RefreshCw,
  ExternalLink,
} from 'lucide-react';

type ProfileLite = Pick<Profile, 'id' | 'full_name' | 'email'>;
type ContactOption = Pick<Contact, 'id' | 'first_name' | 'last_name' | 'email' | 'account_id'>;

export default function AccountDetailPage() {
  const params = useParams<{ id: string }>();
  const [account, setAccount] = useState<Account | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [allContacts, setAllContacts] = useState<ContactOption[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [cases, setCases] = useState<CrmCase[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [profiles, setProfiles] = useState<ProfileLite[]>([]);
  const [convertingCaseId, setConvertingCaseId] = useState<string | null>(null);

  // Quick Create Task modal
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [tName, setTName] = useState('');
  const [tPriority, setTPriority] = useState<TaskPriority>('Normal');
  const [tDueDate, setTDueDate] = useState('');
  const [tAssignedUserId, setTAssignedUserId] = useState('');
  const [tDescription, setTDescription] = useState('');
  const [savingTask, setSavingTask] = useState(false);

  const [status, setStatus] = useState<'loading' | 'idle' | 'error'>('loading');
  const [saving, setSaving] = useState(false);
  const [portalBusy, setPortalBusy] = useState(false);
  const [copiedPortal, setCopiedPortal] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Link existing contact state
  const [linkContactId, setLinkContactId] = useState('');
  const [linkingContact, setLinkingContact] = useState(false);

  // Quick Create Contact modal
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [cFirstName, setCFirstName] = useState('');
  const [cLastName, setCLastName] = useState('');
  const [cTitle, setCTitle] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [savingContact, setSavingContact] = useState(false);

  // Quick Create Opportunity modal
  const [oppModalOpen, setOppModalOpen] = useState(false);
  const [oName, setOName] = useState('');
  const [oStage, setOStage] = useState<OpportunityStage>('Prospecting');
  const [oAmount, setOAmount] = useState('');
  const [oContactId, setOContactId] = useState('');
  const [oCloseDate, setOCloseDate] = useState('');
  const [savingOpp, setSavingOpp] = useState(false);

  const loadAccount360 = useCallback(async () => {
    setStatus('loading');
    try {
      const supabase = createClient();
      const [
        accRes,
        contactsRes,
        allContactsRes,
        oppsRes,
        quotesRes,
        invoicesRes,
        casesRes,
        tasksRes,
        profilesRes,
      ] = await Promise.all([
        supabase.from('accounts').select('*').eq('id', params.id).single(),
        supabase
          .from('contacts')
          .select('*')
          .eq('account_id', params.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('contacts')
          .select('id, first_name, last_name, email, account_id')
          .order('last_name', { ascending: true }),
        supabase
          .from('opportunities')
          .select('*')
          .eq('account_id', params.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('quotes')
          .select('*')
          .eq('account_id', params.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('invoices')
          .select('*')
          .eq('account_id', params.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('cases')
          .select('*')
          .eq('account_id', params.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('tasks')
          .select('*')
          .eq('parent_type', 'Account')
          .eq('parent_id', params.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('profiles')
          .select('id, full_name, email')
          .order('full_name', { ascending: true }),
      ]);

      if (accRes.error) throw accRes.error;
      setAccount(accRes.data as Account);
      setContacts((contactsRes.data as Contact[]) || []);
      setAllContacts((allContactsRes.data as ContactOption[]) || []);
      setOpportunities((oppsRes.data as Opportunity[]) || []);
      setQuotes((quotesRes.data as Quote[]) || []);
      setInvoices((invoicesRes.data as Invoice[]) || []);
      setCases((casesRes.data as CrmCase[]) || []);
      setTasks((tasksRes.data as Task[]) || []);
      setProfiles((profilesRes.data as ProfileLite[]) || []);
      setStatus('idle');
    } catch (err) {
      setStatus('error');
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Account not found.',
      });
    }
  }, [params.id]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const [
          accRes,
          contactsRes,
          allContactsRes,
          oppsRes,
          quotesRes,
          invoicesRes,
          casesRes,
          tasksRes,
          profilesRes,
        ] = await Promise.all([
          supabase.from('accounts').select('*').eq('id', params.id).single(),
          supabase
            .from('contacts')
            .select('*')
            .eq('account_id', params.id)
            .order('created_at', { ascending: false }),
          supabase
            .from('contacts')
            .select('id, first_name, last_name, email, account_id')
            .order('last_name', { ascending: true }),
          supabase
            .from('opportunities')
            .select('*')
            .eq('account_id', params.id)
            .order('created_at', { ascending: false }),
          supabase
            .from('quotes')
            .select('*')
            .eq('account_id', params.id)
            .order('created_at', { ascending: false }),
          supabase
            .from('invoices')
            .select('*')
            .eq('account_id', params.id)
            .order('created_at', { ascending: false }),
          supabase
            .from('cases')
            .select('*')
            .eq('account_id', params.id)
            .order('created_at', { ascending: false }),
          supabase
            .from('tasks')
            .select('*')
            .eq('parent_type', 'Account')
            .eq('parent_id', params.id)
            .order('created_at', { ascending: false }),
          supabase
            .from('profiles')
            .select('id, full_name, email')
            .order('full_name', { ascending: true }),
        ]);

        if (!active) return;
        if (accRes.error) throw accRes.error;
        setAccount(accRes.data as Account);
        setContacts((contactsRes.data as Contact[]) || []);
        setAllContacts((allContactsRes.data as ContactOption[]) || []);
        setOpportunities((oppsRes.data as Opportunity[]) || []);
        setQuotes((quotesRes.data as Quote[]) || []);
        setInvoices((invoicesRes.data as Invoice[]) || []);
        setCases((casesRes.data as CrmCase[]) || []);
        setTasks((tasksRes.data as Task[]) || []);
        setProfiles((profilesRes.data as ProfileLite[]) || []);
        setStatus('idle');
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setFeedback({
          type: 'error',
          text: err instanceof Error ? err.message : 'Account not found.',
        });
      }
    })();
    return () => {
      active = false;
    };
  }, [params.id]);

  async function handleSaveAccount(e: React.FormEvent) {
    e.preventDefault();
    if (!account) return;
    setSaving(true);
    setFeedback(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('accounts')
        .update({
          name: account.name.trim(),
          industry: account.industry || null,
          website: account.website || null,
          phone: account.phone || null,
          email: account.email || null,
          billing_address: account.billing_address || null,
          description: account.description || null,
          assigned_user_id: account.assigned_user_id || null,
        })
        .eq('id', account.id);
      if (error) throw error;
      setFeedback({ type: 'success', text: 'Account updated successfully.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update account.',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleLinkExistingContact() {
    if (!linkContactId || !account) return;
    setLinkingContact(true);
    setFeedback(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('contacts')
        .update({ account_id: account.id })
        .eq('id', linkContactId);
      if (error) throw error;
      setLinkContactId('');
      setFeedback({ type: 'success', text: 'Contact linked to this account.' });
      await loadAccount360();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to link contact.',
      });
    } finally {
      setLinkingContact(false);
    }
  }

  async function handleUnlinkContact(contactId: string) {
    setFeedback(null);
    const supabase = createClient();
    const { error } = await supabase
      .from('contacts')
      .update({ account_id: null })
      .eq('id', contactId);
    if (error) {
      setFeedback({ type: 'error', text: error.message });
      return;
    }
    setContacts((cur) => cur.filter((c) => c.id !== contactId));
    setAllContacts((cur) =>
      cur.map((c) => (c.id === contactId ? { ...c, account_id: null } : c))
    );
    setFeedback({ type: 'success', text: 'Contact unlinked from this account.' });
  }

  async function handleCreateContact(e: React.FormEvent) {
    e.preventDefault();
    if (!account) return;
    setSavingContact(true);
    setFeedback(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const { error } = await supabase.from('contacts').insert({
        first_name: cFirstName.trim(),
        last_name: cLastName.trim(),
        title: cTitle.trim() || null,
        email: cEmail.trim() || null,
        phone: cPhone.trim() || null,
        account_id: account.id,
        created_by: user?.id ?? null,
        assigned_user_id: user?.id ?? null,
      });
      if (error) throw error;
      setCFirstName('');
      setCLastName('');
      setCTitle('');
      setCEmail('');
      setCPhone('');
      setContactModalOpen(false);
      setFeedback({ type: 'success', text: 'Contact created and linked to this account.' });
      await loadAccount360();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to create contact.',
      });
    } finally {
      setSavingContact(false);
    }
  }

  async function handleCreateOpportunity(e: React.FormEvent) {
    e.preventDefault();
    if (!account) return;
    setSavingOpp(true);
    setFeedback(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const { error } = await supabase.from('opportunities').insert({
        name: oName.trim(),
        account_id: account.id,
        contact_id: oContactId || null,
        stage: oStage,
        amount: oAmount ? Number(oAmount) : 0,
        probability: OPPORTUNITY_STAGE_PROBABILITY[oStage],
        close_date: oCloseDate || null,
        created_by: user?.id ?? null,
        assigned_user_id: user?.id ?? null,
      });
      if (error) throw error;
      setOName('');
      setOAmount('');
      setOContactId('');
      setOCloseDate('');
      setOppModalOpen(false);
      setFeedback({ type: 'success', text: 'Opportunity created and linked to this account.' });
      await loadAccount360();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to create opportunity.',
      });
    } finally {
      setSavingOpp(false);
    }
  }

  async function handlePortalAction(action: 'enable' | 'disable' | 'regenerate') {
    if (!account) return;
    if (
      action === 'regenerate' &&
      !confirm('Regenerate portal link? The previous link will stop working immediately.')
    ) {
      return;
    }
    setPortalBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/accounts/${account.id}/portal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to update client portal settings.');
      }
      setAccount((cur) =>
        cur
          ? {
              ...cur,
              portal_enabled: Boolean(json.portal_enabled),
              portal_token: json.portal_token ?? null,
            }
          : cur
      );
      setFeedback({
        type: 'success',
        text:
          action === 'disable'
            ? 'Client portal access disabled.'
            : action === 'regenerate'
            ? 'New private portal link generated. Previous link is now revoked.'
            : 'Client portal enabled! You can now copy and share the private link.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Portal update failed.',
      });
    } finally {
      setPortalBusy(false);
    }
  }

  async function handleCopyPortalLink() {
    if (!account?.portal_token) return;
    const url = `${window.location.origin}/portal/c/${account.portal_token}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedPortal(true);
      setTimeout(() => setCopiedPortal(false), 2000);
    } catch {
      setFeedback({ type: 'error', text: 'Could not copy link to clipboard.' });
    }
  }

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    if (!account || !tName.trim()) return;
    setSavingTask(true);
    setFeedback(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const { error } = await supabase.from('tasks').insert({
        name: tName.trim(),
        status: 'Not Started',
        priority: tPriority,
        date_end: tDueDate || null,
        parent_type: 'Account',
        parent_id: account.id,
        description: tDescription.trim() || null,
        created_by: user?.id ?? null,
        assigned_user_id: tAssignedUserId || account.assigned_user_id || user?.id || null,
      });
      if (error) throw error;
      setTName('');
      setTPriority('Normal');
      setTDueDate('');
      setTAssignedUserId('');
      setTDescription('');
      setTaskModalOpen(false);
      setFeedback({ type: 'success', text: 'Task created and linked to this company.' });
      await loadAccount360();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to create task.',
      });
    } finally {
      setSavingTask(false);
    }
  }

  async function handleTaskStatusChange(task: Task, nextStatus: TaskStatus) {
    const prevTasks = tasks;
    setTasks((cur) => cur.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t)));
    try {
      const supabase = createClient();
      const { error } = await supabase.from('tasks').update({ status: nextStatus }).eq('id', task.id);
      if (error) throw error;
      if (task.case_id) {
        await syncTaskStatusToCase(supabase, task, nextStatus);
        await loadAccount360();
      }
      setFeedback({
        type: 'success',
        text: task.case_id
          ? `Task marked "${nextStatus}" and synced to the Client Portal.`
          : `Task marked "${nextStatus}".`,
      });
    } catch (err) {
      setTasks(prevTasks);
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update task status.',
      });
    }
  }

  async function handleConvertCaseToTask(crmCase: CrmCase) {
    setConvertingCaseId(crmCase.id);
    setFeedback(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const { alreadyExisted } = await convertCaseToTask(supabase, crmCase, user?.id ?? null);
      setFeedback({
        type: 'success',
        text: alreadyExisted
          ? `A synced task already exists for "${crmCase.name}".`
          : `Converted "${crmCase.name}" into a synced Task for this company.`,
      });
      await loadAccount360();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to convert case to task.',
      });
    } finally {
      setConvertingCaseId(null);
    }
  }

  if (status === 'loading') {
    return (
      <div className="p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-[#337ab7]" />
        Loading account 360° view...
      </div>
    );
  }

  if (!account) {
    return (
      <div className="bg-white border border-slate-200 rounded p-6 text-center space-y-3">
        <p className="text-sm text-rose-600">{feedback?.text || 'Account not found.'}</p>
        <div className="flex items-center justify-center gap-3 text-xs">
          <button type="button" onClick={loadAccount360} className="text-[#337ab7] underline">
            Retry
          </button>
          <Link href="/accounts" className="text-slate-600 underline">
            Back to Accounts
          </Link>
        </div>
      </div>
    );
  }

  const linkableContacts = allContacts.filter((c) => c.account_id !== account.id);
  const totalPipeline = opportunities.reduce((sum, o) => sum + Number(o.amount || 0), 0);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Link href="/accounts" className="text-slate-500 hover:text-slate-800">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <CompanyLogo name={account.name} website={account.website} sizeClass="h-10 w-10" />
          <div>
            <h1 className="text-lg font-semibold text-slate-800">{account.name}</h1>
            <div className="flex items-center gap-3 text-xs text-slate-500">
              {account.industry && <span>{account.industry}</span>}
              {account.website && (
                <a
                  href={account.website.startsWith('http') ? account.website : `https://${account.website}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#337ab7] hover:underline inline-flex items-center gap-1"
                >
                  <Globe className="h-3 w-3" />
                  {account.website}
                </a>
              )}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <RecordFollowStarBar
            entityType="Account"
            entityId={account.id}
            entityLabel={account.name}
          />
          <span className="px-2.5 py-1 rounded bg-slate-100 text-slate-700 font-medium">
            {contacts.length} Contacts
          </span>
          <span className="px-2.5 py-1 rounded bg-sky-50 text-sky-800 border border-sky-200 font-medium">
            {opportunities.length} Deals (${totalPipeline.toLocaleString()})
          </span>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-2 text-xs rounded p-3 border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            {feedback.text}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="underline font-medium"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-4">
          {/* Private Client Portal Access */}
          <div className="bg-white border border-slate-200 rounded shadow-xs p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#337ab7]" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-800">Private Client Portal</h2>
                  <p className="text-[11px] text-slate-500">
                    Share a no-login private URL so this client can view only their own invoices, quotes &amp; tickets.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={portalBusy}
                onClick={() =>
                  handlePortalAction(account.portal_enabled ? 'disable' : 'enable')
                }
                className={`text-xs font-medium px-3 py-1.5 rounded disabled:opacity-50 ${
                  account.portal_enabled
                    ? 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
              >
                {portalBusy
                  ? 'Updating...'
                  : account.portal_enabled
                  ? 'Disable Portal'
                  : 'Enable Portal Link'}
              </button>
            </div>

            {account.portal_enabled && account.portal_token ? (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <code className="flex-1 min-w-[220px] text-xs bg-slate-50 border border-slate-200 rounded px-3 py-2 text-slate-700 truncate">
                    {typeof window !== 'undefined'
                      ? `${window.location.origin}/portal/c/${account.portal_token}`
                      : `/portal/c/${account.portal_token}`}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyPortalLink}
                    className="inline-flex items-center gap-1.5 bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-medium px-3 py-2 rounded"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {copiedPortal ? 'Copied!' : 'Copy Link'}
                  </button>
                  <a
                    href={`/portal/c/${account.portal_token}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium px-3 py-2 rounded"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Preview
                  </a>
                  <button
                    type="button"
                    disabled={portalBusy}
                    onClick={() => handlePortalAction('regenerate')}
                    className="inline-flex items-center gap-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium px-3 py-2 rounded disabled:opacity-50"
                    title="Revoke old link and generate a new token"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Regenerate
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Portal access is currently disabled for this account. Click{' '}
                <span className="font-medium text-slate-700">Enable Portal Link</span> to generate a
                unique private URL.
              </p>
            )}
          </div>

          {/* Editable Account Details */}
          <form
            onSubmit={handleSaveAccount}
            className="bg-white border border-slate-200 rounded shadow-xs p-5 space-y-4 text-sm"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="font-semibold text-slate-800">Account Details</h2>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-medium px-3 py-1.5 rounded disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                Save Changes
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Company Name</label>
                <input
                  type="text"
                  required
                  value={account.name}
                  onChange={(e) => setAccount({ ...account, name: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Industry</label>
                <input
                  type="text"
                  value={account.industry || ''}
                  onChange={(e) => setAccount({ ...account, industry: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Website</label>
                <input
                  type="text"
                  value={account.website || ''}
                  onChange={(e) => setAccount({ ...account, website: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Assigned Owner</label>
                <select
                  value={account.assigned_user_id || ''}
                  onChange={(e) =>
                    setAccount({ ...account, assigned_user_id: e.target.value || null })
                  }
                  className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
                >
                  <option value="">Unassigned</option>
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name || p.email}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Phone</label>
                <input
                  type="text"
                  value={account.phone || ''}
                  onChange={(e) => setAccount({ ...account, phone: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Email</label>
                <input
                  type="email"
                  value={account.email || ''}
                  onChange={(e) => setAccount({ ...account, email: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Billing Address</label>
              <input
                type="text"
                value={account.billing_address || ''}
                onChange={(e) => setAccount({ ...account, billing_address: e.target.value })}
                className="w-full px-3 py-1.5 border border-slate-300 rounded"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Description</label>
              <textarea
                rows={2}
                value={account.description || ''}
                onChange={(e) => setAccount({ ...account, description: e.target.value })}
                className="w-full px-3 py-1.5 border border-slate-300 rounded"
              />
            </div>
          </form>

          {/* Linked Contacts Panel */}
          <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-800 flex items-center gap-1.5">
                <Users className="h-4 w-4 text-[#337ab7]" />
                Contacts ({contacts.length})
              </h2>
              <button
                type="button"
                onClick={() => setContactModalOpen(true)}
                className="inline-flex items-center gap-1 bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-medium px-2.5 py-1 rounded"
              >
                <Plus className="h-3.5 w-3.5" />
                New Contact
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {contacts.length === 0 ? (
                <p className="px-4 py-5 text-xs text-slate-400">
                  No contacts linked to this company yet. Create a new contact or link an existing one below.
                </p>
              ) : (
                contacts.map((c) => (
                  <div
                    key={c.id}
                    className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 hover:bg-slate-50/60"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-800">
                        {c.first_name} {c.last_name}
                        {c.title && <span className="text-xs text-slate-500 font-normal"> · {c.title}</span>}
                      </p>
                      <p className="text-xs text-slate-500">
                        {c.email || '—'} {c.phone ? `· ${c.phone}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleUnlinkContact(c.id)}
                      title="Unlink from this account"
                      className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-rose-600 px-2 py-1 rounded hover:bg-rose-50"
                    >
                      <Unlink className="h-3.5 w-3.5" />
                      Unlink
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Link Existing Contact Bar */}
            <div className="px-4 py-2.5 bg-slate-50/50 border-t border-slate-100 flex flex-wrap items-center gap-2">
              <select
                value={linkContactId}
                onChange={(e) => setLinkContactId(e.target.value)}
                disabled={linkableContacts.length === 0 || linkingContact}
                className="text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white text-slate-700 flex-1 min-w-[200px]"
              >
                <option value="">
                  {linkableContacts.length === 0
                    ? 'No other contacts available to link'
                    : 'Link an existing contact to this company...'}
                </option>
                {linkableContacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.first_name} {c.last_name} {c.email ? `(${c.email})` : ''}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!linkContactId || linkingContact}
                onClick={handleLinkExistingContact}
                className="inline-flex items-center gap-1 bg-slate-700 hover:bg-slate-800 text-white text-xs font-medium px-3 py-1.5 rounded disabled:opacity-50"
              >
                {linkingContact ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Link2 className="h-3.5 w-3.5" />
                )}
                Link Contact
              </button>
            </div>
          </div>

          {/* Linked Opportunities Panel */}
          <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-800 flex items-center gap-1.5">
                <Briefcase className="h-4 w-4 text-[#337ab7]" />
                Opportunities ({opportunities.length})
              </h2>
              <button
                type="button"
                onClick={() => setOppModalOpen(true)}
                className="inline-flex items-center gap-1 bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-medium px-2.5 py-1 rounded"
              >
                <Plus className="h-3.5 w-3.5" />
                New Opportunity
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {opportunities.length === 0 ? (
                <p className="px-4 py-5 text-xs text-slate-400">
                  No opportunities linked to this account yet.
                </p>
              ) : (
                opportunities.map((o) => (
                  <div
                    key={o.id}
                    className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 hover:bg-slate-50/60"
                  >
                    <div>
                      <Link
                        href={`/opportunities/${o.id}`}
                        className="text-sm font-medium text-[#337ab7] hover:underline"
                      >
                        {o.name}
                      </Link>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span
                          className={`text-[11px] font-medium px-1.5 py-0.5 rounded border ${
                            OPPORTUNITY_STAGE_COLORS[o.stage]
                          }`}
                        >
                          {o.stage}
                        </span>
                        {o.close_date && (
                          <span className="text-[11px] text-slate-400">Close: {o.close_date}</span>
                        )}
                      </div>
                    </div>
                    <span className="font-mono text-xs font-semibold text-slate-700">
                      ${Number(o.amount || 0).toLocaleString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Linked Tasks & Synced Client Requests Panel */}
          <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-800 flex items-center gap-1.5">
                <CheckSquare className="h-4 w-4 text-[#337ab7]" />
                Tasks &amp; Synced Requests ({tasks.length})
              </h2>
              <button
                type="button"
                onClick={() => setTaskModalOpen(true)}
                className="inline-flex items-center gap-1 bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-medium px-2.5 py-1 rounded"
              >
                <Plus className="h-3.5 w-3.5" />
                New Task
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {tasks.length === 0 ? (
                <p className="px-4 py-5 text-xs text-slate-400">
                  No tasks linked to this company yet. Tasks submitted via the Client Portal or
                  created here will appear exclusively for {account.name}.
                </p>
              ) : (
                tasks.map((t) => {
                  const portalLabel = resolvePortalRequestStatus('New', t.status);
                  return (
                    <div
                      key={t.id}
                      className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 hover:bg-slate-50/60"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-sm font-medium text-slate-800">{t.name}</p>
                          {t.case_id && (
                            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200">
                              Portal Synced ({portalLabel})
                            </span>
                          )}
                        </div>
                        {t.description && (
                          <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                            {t.description}
                          </p>
                        )}
                      </div>
                      <select
                        value={t.status}
                        onChange={(e) => handleTaskStatusChange(t, e.target.value as TaskStatus)}
                        className="text-xs font-medium border border-slate-300 rounded px-2 py-1 bg-white text-slate-700"
                      >
                        {TASK_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Linked Quotes, Invoices & Cases Summary Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded shadow-xs p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5 text-[#337ab7]" />
                  Quotes ({quotes.length})
                </h3>
                <Link href="/quotes" className="text-[11px] text-[#337ab7] hover:underline">
                  All Quotes
                </Link>
              </div>
              {quotes.length === 0 ? (
                <p className="text-xs text-slate-400">None linked.</p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {quotes.map((q) => (
                    <li key={q.id} className="flex items-center justify-between gap-2">
                      <span className="truncate text-slate-700">{q.name}</span>
                      <span className="font-mono text-slate-500 shrink-0">
                        ${Number(q.total || 0).toLocaleString()}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded shadow-xs p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <Receipt className="h-3.5 w-3.5 text-[#337ab7]" />
                  Invoices ({invoices.length})
                </h3>
                <Link href="/invoices" className="text-[11px] text-[#337ab7] hover:underline">
                  All Invoices
                </Link>
              </div>
              {invoices.length === 0 ? (
                <p className="text-xs text-slate-400">None linked.</p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {invoices.map((inv) => (
                    <li key={inv.id} className="flex items-center justify-between gap-2">
                      <span className="truncate text-slate-700">{inv.name}</span>
                      <span className="font-mono text-slate-500 shrink-0">
                        ${Number(inv.total || 0).toLocaleString()}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded shadow-xs p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <LifeBuoy className="h-3.5 w-3.5 text-[#337ab7]" />
                  Cases ({cases.length})
                </h3>
                <Link href="/cases" className="text-[11px] text-[#337ab7] hover:underline">
                  All Cases
                </Link>
              </div>
              {cases.length === 0 ? (
                <p className="text-xs text-slate-400">None linked.</p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {cases.map((cs) => {
                    const linkedTask = tasks.find((t) => t.case_id === cs.id);
                    const portalStatus = resolvePortalRequestStatus(cs.status, linkedTask?.status);
                    return (
                      <li key={cs.id} className="flex items-center justify-between gap-2">
                        <span className="truncate text-slate-700">{cs.name}</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                            {portalStatus}
                          </span>
                          {!linkedTask && (
                            <button
                              type="button"
                              disabled={convertingCaseId === cs.id}
                              onClick={() => handleConvertCaseToTask(cs)}
                              className="text-[10px] font-medium text-[#337ab7] hover:underline disabled:opacity-50"
                            >
                              {convertingCaseId === cs.id ? '...' : '→ Task'}
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Activity Stream */}
        <div>
          <ActivityStream parentType="Account" parentId={account.id} />
        </div>
      </div>

      {/* Quick Create Contact Modal */}
      {contactModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h2 className="text-sm font-semibold text-slate-800">
                Add Contact to {account.name}
              </h2>
              <button
                type="button"
                onClick={() => setContactModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateContact} className="p-5 space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">First Name</label>
                  <input
                    type="text"
                    value={cFirstName}
                    onChange={(e) => setCFirstName(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Last Name *</label>
                  <input
                    type="text"
                    required
                    value={cLastName}
                    onChange={(e) => setCLastName(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Job Title</label>
                <input
                  type="text"
                  value={cTitle}
                  onChange={(e) => setCTitle(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={cEmail}
                    onChange={(e) => setCEmail(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                  <input
                    type="text"
                    value={cPhone}
                    onChange={(e) => setCPhone(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setContactModalOpen(false)}
                  className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingContact}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium bg-[#337ab7] hover:bg-[#286090] text-white rounded disabled:opacity-50"
                >
                  {savingContact && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Contact
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Create Opportunity Modal */}
      {oppModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h2 className="text-sm font-semibold text-slate-800">
                Add Opportunity for {account.name}
              </h2>
              <button
                type="button"
                onClick={() => setOppModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateOpportunity} className="p-5 space-y-3 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Opportunity Name *
                </label>
                <input
                  type="text"
                  required
                  value={oName}
                  onChange={(e) => setOName(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Stage</label>
                  <select
                    value={oStage}
                    onChange={(e) => setOStage(e.target.value as OpportunityStage)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    {OPPORTUNITY_STAGES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Amount ($)</label>
                  <input
                    type="number"
                    min="0"
                    value={oAmount}
                    onChange={(e) => setOAmount(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Primary Contact</label>
                  <select
                    value={oContactId}
                    onChange={(e) => setOContactId(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="">None</option>
                    {contacts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.first_name} {c.last_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Close Date</label>
                  <input
                    type="date"
                    value={oCloseDate}
                    onChange={(e) => setOCloseDate(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setOppModalOpen(false)}
                  className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingOpp}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium bg-[#337ab7] hover:bg-[#286090] text-white rounded disabled:opacity-50"
                >
                  {savingOpp && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Opportunity
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Create Task Modal */}
      {taskModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h2 className="text-sm font-semibold text-slate-800">
                Add Task for {account.name}
              </h2>
              <button
                type="button"
                onClick={() => setTaskModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateTask} className="p-5 space-y-3 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Task Title *
                </label>
                <input
                  type="text"
                  required
                  value={tName}
                  onChange={(e) => setTName(e.target.value)}
                  placeholder="e.g. Update client homepage copy"
                  className="w-full px-3 py-1.5 border border-slate-300 rounded"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
                  <select
                    value={tPriority}
                    onChange={(e) => setTPriority(e.target.value as TaskPriority)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    {TASK_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Due Date</label>
                  <input
                    type="date"
                    value={tDueDate}
                    onChange={(e) => setTDueDate(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Assigned To
                </label>
                <select
                  value={tAssignedUserId}
                  onChange={(e) => setTAssignedUserId(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
                >
                  <option value="">Default Owner</option>
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name || p.email}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Details</label>
                <textarea
                  rows={3}
                  value={tDescription}
                  onChange={(e) => setTDescription(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setTaskModalOpen(false)}
                  className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTask}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium bg-[#337ab7] hover:bg-[#286090] text-white rounded disabled:opacity-50"
                >
                  {savingTask && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
