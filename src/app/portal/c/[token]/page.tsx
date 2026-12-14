'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { useBranding } from '@/components/crm/BrandingThemeProvider';
import type { CaseType, LineItem, TaskPriority } from '@/types/crm';
import {
  BookOpen,
  LifeBuoy,
  Receipt,
  FileText,
  Plus,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Printer,
  X,
  Lock,
  RefreshCw,
} from 'lucide-react';

interface PortalAccount {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  billing_address: string | null;
}

interface PortalInvoice {
  id: string;
  invoice_number: string;
  name: string;
  status: string;
  due_date: string | null;
  subtotal: number;
  tax_rate: number;
  discount: number;
  total: number;
  items: LineItem[];
  notes: string | null;
  created_at: string;
}

interface PortalQuote {
  id: string;
  quote_number: string;
  name: string;
  status: string;
  valid_until: string | null;
  subtotal: number;
  tax_rate: number;
  discount: number;
  total: number;
  items: LineItem[];
  notes: string | null;
  created_at: string;
}

interface PortalCase {
  id: string;
  name: string;
  status: string;
  priority: string;
  type: string;
  description: string | null;
  linked_task_id?: string | null;
  linked_task_status?: string | null;
  display_status?: 'Pending' | 'In Progress' | 'Completed' | 'Canceled';
  created_at: string;
  updated_at: string;
}

const REQUEST_STATUS_BADGE: Record<string, string> = {
  Pending: 'bg-amber-100 text-amber-800 border-amber-200',
  'In Progress': 'bg-sky-100 text-sky-800 border-sky-200',
  Completed: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Canceled: 'bg-rose-100 text-rose-800 border-rose-200',
};

interface PortalArticle {
  id: string;
  title: string;
  category: string;
  body: string;
  created_at: string;
}

interface PortalPayload {
  account: PortalAccount;
  invoices: PortalInvoice[];
  quotes: PortalQuote[];
  cases: PortalCase[];
  articles: PortalArticle[];
}

const INVOICE_BADGE: Record<string, string> = {
  Draft: 'bg-slate-100 text-slate-700',
  Sent: 'bg-sky-100 text-sky-800',
  Paid: 'bg-emerald-100 text-emerald-800',
  Overdue: 'bg-rose-100 text-rose-800',
  Canceled: 'bg-slate-200 text-slate-600',
};

const QUOTE_BADGE: Record<string, string> = {
  Draft: 'bg-slate-100 text-slate-700',
  'In Review': 'bg-amber-100 text-amber-800',
  Presented: 'bg-sky-100 text-sky-800',
  Approved: 'bg-emerald-100 text-emerald-800',
  Rejected: 'bg-rose-100 text-rose-800',
};

export default function PublicClientPortalPage() {
  const { branding } = useBranding();
  const params = useParams<{ token: string }>();
  const token = params?.token || '';

  const [data, setData] = useState<PortalPayload | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'not_found' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');

  // Support ticket / change request form
  const [subject, setSubject] = useState('');
  const [caseType, setCaseType] = useState<CaseType>('Feature Request');
  const [priority, setPriority] = useState<TaskPriority>('Normal');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [ticketFeedback, setTicketFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Printable Invoice preview
  const [activeInvoice, setActiveInvoice] = useState<PortalInvoice | null>(null);

  const fetchPortalData = useCallback(async (portalToken: string): Promise<
    | { ok: true; payload: PortalPayload }
    | { ok: false; notFound: boolean; message: string }
  > => {
    if (!portalToken) {
      return { ok: false, notFound: true, message: 'Invalid client portal link.' };
    }
    const res = await fetch(`/api/portal/${encodeURIComponent(portalToken)}`, {
      cache: 'no-store',
    });
    const json = await res.json();
    if (res.status === 404) {
      return {
        ok: false,
        notFound: true,
        message: json.error || 'This client portal link is invalid or disabled.',
      };
    }
    if (!res.ok) {
      return {
        ok: false,
        notFound: false,
        message: json.error || 'Failed to load client portal.',
      };
    }
    return { ok: true, payload: json as PortalPayload };
  }, []);

  const loadPortal = useCallback(async () => {
    setStatus('loading');
    setErrorMsg('');
    try {
      const result = await fetchPortalData(token);
      if (!result.ok) {
        setStatus(result.notFound ? 'not_found' : 'error');
        setErrorMsg(result.message);
        return;
      }
      setData(result.payload);
      setStatus('ready');
    } catch (err) {
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load portal.');
    }
  }, [fetchPortalData, token]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const result = await fetchPortalData(token);
        if (!active) return;
        if (!result.ok) {
          setStatus(result.notFound ? 'not_found' : 'error');
          setErrorMsg(result.message);
          return;
        }
        setData(result.payload);
        setStatus('ready');
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load portal.');
      }
    })();
    return () => {
      active = false;
    };
  }, [fetchPortalData, token]);

  async function handleSubmitTicket(e: React.FormEvent) {
    e.preventDefault();
    if (!subject.trim() || !token) return;
    setSubmitting(true);
    setTicketFeedback(null);
    try {
      const res = await fetch(`/api/portal/${encodeURIComponent(token)}/cases`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: subject.trim(),
          type: caseType,
          priority,
          description: description.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to submit support ticket.');
      }
      if (json.case) {
        setData((cur) =>
          cur ? { ...cur, cases: [json.case as PortalCase, ...cur.cases] } : cur
        );
      }
      setSubject('');
      setDescription('');
      setCaseType('Feature Request');
      setPriority('Normal');
      setTicketFeedback({
        type: 'success',
        text: 'Request submitted and synced to our task board! Status will update automatically as our team completes it.',
      });
    } catch (err) {
      setTicketFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not submit ticket.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-[#f2f2f2] flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-md px-8 py-6 flex items-center gap-3 text-sm text-slate-600 shadow-xs">
          <Loader2 className="h-5 w-5 animate-spin text-[#337ab7]" />
          Loading your client portal...
        </div>
      </div>
    );
  }

  if (status === 'not_found') {
    return (
      <div className="min-h-screen bg-[#f2f2f2] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-md p-8 text-center space-y-3 shadow-xs">
          <div className="mx-auto h-11 w-11 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="text-base font-semibold text-slate-800">Portal Access Unavailable</h1>
          <p className="text-xs text-slate-500 leading-relaxed">{errorMsg}</p>
          <p className="text-[11px] text-slate-400">
            Please contact your account manager for a fresh portal link.
          </p>
        </div>
      </div>
    );
  }

  if (status === 'error' || !data) {
    return (
      <div className="min-h-screen bg-[#f2f2f2] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-md p-8 text-center space-y-4 shadow-xs">
          <AlertCircle className="h-7 w-7 text-rose-500 mx-auto" />
          <p className="text-sm text-slate-700">{errorMsg || 'Something went wrong.'}</p>
          <button
            type="button"
            onClick={loadPortal}
            className="inline-flex items-center gap-1.5 bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-medium px-4 py-2 rounded"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  const paidTotal = data.invoices
    .filter((i) => i.status === 'Paid')
    .reduce((sum, i) => sum + Number(i.total || 0), 0);
  const outstandingTotal = data.invoices
    .filter((i) => i.status === 'Sent' || i.status === 'Overdue')
    .reduce((sum, i) => sum + Number(i.total || 0), 0);
  const pendingRequestsCount = data.cases.filter((c) => {
    const label = c.display_status || (c.status === 'Closed' ? 'Completed' : 'Pending');
    return label === 'Pending' || label === 'In Progress';
  }).length;
  const completedRequestsCount = data.cases.filter((c) => {
    const label = c.display_status || (c.status === 'Closed' ? 'Completed' : 'Pending');
    return label === 'Completed';
  }).length;

  return (
    <div className="min-h-screen bg-[#f2f2f2]">
      {/* Header (hidden during invoice print) */}
      <header className="bg-white border-b border-[#e2e6ea] px-6 py-3 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3">
          {branding.logoUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={branding.logoUrl}
              alt={branding.companyName}
              className="h-9 w-auto object-contain"
            />
          ) : (
            <span className="text-sm font-bold text-[#2b303a]">{branding.companyName}</span>
          )}
          <div className="border-l border-[#e2e6ea] pl-3">
            <h1 className="text-sm font-semibold text-[#2b303a]">
              {data.account.name} — Client Portal
            </h1>
            <p className="text-[11px] text-[#6c7a89]">
              Private workspace for Invoices, Proposals &amp; Support
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
          <Lock className="h-3 w-3" />
          Private Client Link
        </span>
      </header>

      <main className="max-w-6xl mx-auto p-5 space-y-6 print:hidden">
        {/* Summary KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded p-4">
            <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
              Outstanding Balance
            </p>
            <p className="text-xl font-bold text-slate-800 mt-1">
              ${outstandingTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded p-4">
            <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
              Total Paid
            </p>
            <p className="text-xl font-bold text-emerald-700 mt-1">
              ${paidTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded p-4">
            <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
              Requests &amp; Tasks
            </p>
            <p className="text-xl font-bold text-[#337ab7] mt-1">
              {pendingRequestsCount} Pending
              <span className="text-xs font-medium text-emerald-700 ml-2">
                · {completedRequestsCount} Completed
              </span>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left: Submit Task / Change Request */}
          <div className="bg-white border border-slate-200 rounded shadow-xs p-5 space-y-3 h-fit">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
              <LifeBuoy className="h-4 w-4 text-[#337ab7]" />
              <h2 className="text-sm font-semibold text-slate-800">
                Submit Task / Change Request
              </h2>
            </div>

            {ticketFeedback && (
              <div
                className={`flex items-start gap-2 text-xs rounded p-2.5 border ${
                  ticketFeedback.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
              >
                {ticketFeedback.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                )}
                <span>{ticketFeedback.text}</span>
              </div>
            )}

            <form onSubmit={handleSubmitTicket} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  What needs to be done or changed? *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={160}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Update homepage banner or fix invoice address"
                  className="w-full px-3 py-1.5 border border-slate-300 rounded text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Type</label>
                  <select
                    value={caseType}
                    onChange={(e) => setCaseType(e.target.value as CaseType)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white text-sm"
                  >
                    <option value="Feature Request">Change Request</option>
                    <option value="Question">Question</option>
                    <option value="Incident">Issue / Bug</option>
                    <option value="Problem">Problem</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white text-sm"
                  >
                    <option value="Low">Low</option>
                    <option value="Normal">Normal</option>
                    <option value="High">High</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Details</label>
                <textarea
                  rows={4}
                  maxLength={3000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Share any relevant details..."
                  className="w-full px-3 py-1.5 border border-slate-300 rounded text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-1.5 bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-medium py-2 rounded disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                Submit Request
              </button>
            </form>
          </div>

          {/* Right: Invoices, Quotes, Cases, Help Center */}
          <div className="lg:col-span-2 space-y-5">
            {/* Invoices */}
            <div className="bg-white border border-slate-200 rounded shadow-xs p-5">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5 mb-3">
                <Receipt className="h-4 w-4 text-[#337ab7]" />
                <h2 className="text-sm font-semibold text-slate-800">
                  Invoices ({data.invoices.length})
                </h2>
              </div>
              {data.invoices.length === 0 ? (
                <p className="text-xs text-slate-400">No invoices available yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 text-sm">
                  {data.invoices.map((inv) => (
                    <div
                      key={inv.id}
                      className="py-3 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-medium text-slate-800">{inv.name}</p>
                        <p className="text-xs text-slate-500">
                          {inv.invoice_number}
                          {inv.due_date ? ` · Due ${inv.due_date}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-semibold text-slate-800">
                          ${Number(inv.total || 0).toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                        <span
                          className={`text-xs px-2 py-0.5 rounded font-medium ${
                            INVOICE_BADGE[inv.status] || 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {inv.status}
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveInvoice(inv)}
                          className="inline-flex items-center gap-1 text-xs text-[#337ab7] hover:text-[#286090] border border-slate-200 hover:border-[#337ab7] px-2.5 py-1 rounded"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          View / PDF
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Quotes / Proposals */}
            {data.quotes.length > 0 && (
              <div className="bg-white border border-slate-200 rounded shadow-xs p-5">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5 mb-3">
                  <FileText className="h-4 w-4 text-[#337ab7]" />
                  <h2 className="text-sm font-semibold text-slate-800">
                    Proposals &amp; Quotes ({data.quotes.length})
                  </h2>
                </div>
                <div className="divide-y divide-slate-100 text-sm">
                  {data.quotes.map((q) => (
                    <div
                      key={q.id}
                      className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <p className="font-medium text-slate-800">{q.name}</p>
                        <p className="text-xs text-slate-500">
                          {q.quote_number}
                          {q.valid_until ? ` · Valid until ${q.valid_until}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-semibold text-slate-800">
                          ${Number(q.total || 0).toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                        <span
                          className={`text-xs px-2 py-0.5 rounded font-medium ${
                            QUOTE_BADGE[q.status] || 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {q.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Submitted Requests & Synced Task Status */}
            <div className="bg-white border border-slate-200 rounded shadow-xs p-5">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5 mb-3">
                <div className="flex items-center gap-2">
                  <LifeBuoy className="h-4 w-4 text-[#337ab7]" />
                  <h2 className="text-sm font-semibold text-slate-800">
                    Your Requests &amp; Task Status ({data.cases.length})
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={loadPortal}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-[#337ab7]"
                >
                  <RefreshCw className="h-3 w-3" />
                  Refresh
                </button>
              </div>
              {data.cases.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No requests submitted yet. Use the form on the left to submit a task or change request.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 text-sm">
                  {data.cases.map((c) => {
                    const statusLabel =
                      c.display_status || (c.status === 'Closed' ? 'Completed' : 'Pending');
                    return (
                      <div key={c.id} className="py-2.5 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-medium text-slate-800">{c.name}</p>
                          {c.description && (
                            <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                              {c.description}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-slate-400">
                            <span>{c.priority} priority</span>
                            {c.linked_task_id && (
                              <span className="text-[#337ab7] font-medium">· Synced to Team Task</span>
                            )}
                          </div>
                        </div>
                        <span
                          className={`text-xs font-medium px-2.5 py-0.5 rounded-full border shrink-0 ${
                            REQUEST_STATUS_BADGE[statusLabel] ||
                            'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {statusLabel}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Help Articles */}
            {data.articles.length > 0 && (
              <div className="bg-white border border-slate-200 rounded shadow-xs p-5">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5 mb-3">
                  <BookOpen className="h-4 w-4 text-[#337ab7]" />
                  <h2 className="text-sm font-semibold text-slate-800">Help Center</h2>
                </div>
                <div className="space-y-3">
                  {data.articles.map((art) => (
                    <details
                      key={art.id}
                      className="border border-slate-200 rounded p-3 group"
                    >
                      <summary className="cursor-pointer font-medium text-sm text-slate-800 flex items-center justify-between">
                        <span>{art.title}</span>
                        <span className="text-[11px] text-slate-400 font-normal">
                          {art.category}
                        </span>
                      </summary>
                      <p className="text-xs text-slate-600 mt-2 whitespace-pre-wrap leading-relaxed">
                        {art.body}
                      </p>
                    </details>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Printable Invoice Modal */}
      {activeInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 print:static print:bg-white print:p-0">
          <div className="bg-white rounded-md shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto print:shadow-none print:max-h-none print:max-w-none">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 print:hidden">
              <h3 className="text-sm font-semibold text-slate-800">
                Invoice {activeInvoice.invoice_number}
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-medium px-3 py-1.5 rounded"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print / Save PDF
                </button>
                <button
                  type="button"
                  onClick={() => setActiveInvoice(null)}
                  className="text-slate-400 hover:text-slate-700 p-1"
                  aria-label="Close invoice preview"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="p-8 space-y-6 text-sm text-slate-800">
              <div className="flex items-start justify-between border-b border-slate-200 pb-5">
                <div>
                  {branding.logoUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={branding.logoUrl}
                      alt={branding.companyName}
                      className="h-10 w-auto object-contain mb-2"
                    />
                  ) : (
                    <p className="text-base font-bold text-slate-900 mb-1">{branding.companyName}</p>
                  )}
                  <p className="text-xs text-slate-500">{branding.companyName} Client Billing</p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-slate-900">INVOICE</p>
                  <p className="text-xs text-slate-500 mt-0.5">{activeInvoice.invoice_number}</p>
                  <p className="text-xs text-slate-500">Status: {activeInvoice.status}</p>
                  {activeInvoice.due_date && (
                    <p className="text-xs text-slate-500">Due: {activeInvoice.due_date}</p>
                  )}
                </div>
              </div>

              <div>
                <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                  Billed To
                </p>
                <p className="font-semibold text-slate-900 mt-0.5">{data.account.name}</p>
                {data.account.email && (
                  <p className="text-xs text-slate-600">{data.account.email}</p>
                )}
                {data.account.phone && (
                  <p className="text-xs text-slate-600">{data.account.phone}</p>
                )}
                {data.account.billing_address && (
                  <p className="text-xs text-slate-600 whitespace-pre-line">
                    {data.account.billing_address}
                  </p>
                )}
              </div>

              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase">
                    <th className="py-2 text-left">Description</th>
                    <th className="py-2 text-right">Qty</th>
                    <th className="py-2 text-right">Unit Price</th>
                    <th className="py-2 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(activeInvoice.items || []).map((item, idx) => (
                    <tr key={idx}>
                      <td className="py-2 text-slate-800">{item.description}</td>
                      <td className="py-2 text-right text-slate-600">{item.qty}</td>
                      <td className="py-2 text-right text-slate-600">
                        ${Number(item.unitPrice || 0).toFixed(2)}
                      </td>
                      <td className="py-2 text-right font-medium text-slate-800">
                        ${(Number(item.qty || 0) * Number(item.unitPrice || 0)).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="flex justify-end border-t border-slate-200 pt-4">
                <div className="w-60 space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span>${Number(activeInvoice.subtotal || 0).toFixed(2)}</span>
                  </div>
                  {Number(activeInvoice.tax_rate || 0) > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Tax ({activeInvoice.tax_rate}%)</span>
                      <span>
                        $
                        {(
                          (Number(activeInvoice.subtotal || 0) * Number(activeInvoice.tax_rate || 0)) /
                          100
                        ).toFixed(2)}
                      </span>
                    </div>
                  )}
                  {Number(activeInvoice.discount || 0) > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Discount</span>
                      <span>-${Number(activeInvoice.discount || 0).toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold text-sm text-slate-900 border-t border-slate-200 pt-2">
                    <span>Total</span>
                    <span>${Number(activeInvoice.total || 0).toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {activeInvoice.notes && (
                <div className="border-t border-slate-100 pt-4 text-xs text-slate-600">
                  <p className="font-semibold text-slate-700 mb-1">Notes</p>
                  <p className="whitespace-pre-wrap">{activeInvoice.notes}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
