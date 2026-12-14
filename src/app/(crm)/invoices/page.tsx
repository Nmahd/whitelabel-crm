'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { useRealtimeRefresh } from '@/lib/supabase/use-realtime';
import { syncInvoiceStatusChange } from '@/lib/crm-sync';
import {
  INVOICE_STATUSES,
  type Account,
  type Invoice,
  type InvoiceStatus,
  type LineItem,
  type Product,
} from '@/types/crm';
import DueDateBadge from '@/components/crm/DueDateBadge';
import { Plus, Loader2, AlertCircle, X, Trash2, Printer, Pencil } from 'lucide-react';

type AccountOption = Pick<Account, 'id' | 'name'>;
type ProductOption = Pick<Product, 'id' | 'name' | 'sku' | 'unit_price' | 'status'>;
interface AccountDetail {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  billing_address?: string | null;
}
type InvoiceRecord = Omit<Invoice, 'account'> & {
  account?: AccountDetail | null;
};
interface QuoteOption {
  id: string;
  quote_number: string;
  name: string;
  account_id: string | null;
}

const INVOICE_STATUS_STYLES: Record<InvoiceStatus, string> = {
  Draft: 'bg-slate-100 text-slate-700 border-slate-200',
  Sent: 'bg-sky-50 text-sky-700 border-sky-200',
  Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Overdue: 'bg-rose-50 text-rose-700 border-rose-200',
  Canceled: 'bg-slate-100 text-slate-500 border-slate-200',
};

function formatCurrency(val: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(val || 0));
}

function formatDisplayDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [quotes, setQuotes] = useState<QuoteOption[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [status, setStatus] = useState<'loading' | 'idle' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [printInvoice, setPrintInvoice] = useState<InvoiceRecord | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [accountId, setAccountId] = useState('');
  const [quoteId, setQuoteId] = useState('');
  const [invStatus, setInvStatus] = useState<InvoiceStatus>('Draft');
  const [dueDate, setDueDate] = useState('');
  const [taxRate, setTaxRate] = useState('0');
  const [discount, setDiscount] = useState('0');
  const [items, setItems] = useState<LineItem[]>([
    { description: 'Professional Services', qty: 1, unitPrice: 1000 },
  ]);

  const fetchInvoices = useCallback(async (silent = false) => {
    if (!silent) setStatus('loading');
    setErrorMsg('');
    try {
      const supabase = createClient();
      const [invRes, accRes, quoteRes, prodRes] = await Promise.all([
        supabase
          .from('invoices')
          .select(
            '*, account:accounts(id, name, email, phone, billing_address), quote:quotes(id, quote_number, name)'
          )
          .order('created_at', { ascending: false })
          .limit(200),
        supabase.from('accounts').select('id, name').order('name', { ascending: true }).limit(250),
        supabase
          .from('quotes')
          .select('id, quote_number, name, account_id')
          .order('created_at', { ascending: false })
          .limit(200),
        supabase
          .from('products')
          .select('id, name, sku, unit_price, status')
          .eq('status', 'Available')
          .order('name', { ascending: true }),
      ]);
      if (invRes.error) throw invRes.error;
      if (accRes.error) throw accRes.error;
      if (quoteRes.error) throw quoteRes.error;

      setInvoices((invRes.data as unknown as InvoiceRecord[]) || []);
      setAccounts((accRes.data as AccountOption[]) || []);
      setQuotes((quoteRes.data as QuoteOption[]) || []);
      if (!prodRes.error && prodRes.data) {
        setProducts(prodRes.data as ProductOption[]);
      }
      setStatus('idle');
    } catch (err) {
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load invoices.');
    }
  }, []);

  const handleRealtimeInvoices = useCallback(() => {
    void fetchInvoices(true);
  }, [fetchInvoices]);

  useRealtimeRefresh({
    tables: ['invoices'],
    onRefresh: handleRealtimeInvoices,
    channelKey: 'invoices-page',
  });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const [invRes, accRes, quoteRes, prodRes] = await Promise.all([
          supabase
            .from('invoices')
            .select(
              '*, account:accounts(id, name, email, phone, billing_address), quote:quotes(id, quote_number, name)'
            )
            .order('created_at', { ascending: false })
            .limit(200),
          supabase.from('accounts').select('id, name').order('name', { ascending: true }).limit(250),
          supabase
            .from('quotes')
            .select('id, quote_number, name, account_id')
            .order('created_at', { ascending: false })
            .limit(200),
          supabase
            .from('products')
            .select('id, name, sku, unit_price, status')
            .eq('status', 'Available')
            .order('name', { ascending: true }),
        ]);
        if (!active) return;
        if (invRes.error) throw invRes.error;
        if (accRes.error) throw accRes.error;
        if (quoteRes.error) throw quoteRes.error;

        setInvoices((invRes.data as unknown as InvoiceRecord[]) || []);
        setAccounts((accRes.data as AccountOption[]) || []);
        setQuotes((quoteRes.data as QuoteOption[]) || []);
        if (!prodRes.error && prodRes.data) {
          setProducts(prodRes.data as ProductOption[]);
        }
        setStatus('idle');
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load invoices.');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  function openCreateModal() {
    setEditingId(null);
    setName('');
    setAccountId('');
    setQuoteId('');
    setInvStatus('Draft');
    setDueDate('');
    setTaxRate('0');
    setDiscount('0');
    setItems([{ description: 'Professional Services', qty: 1, unitPrice: 1000 }]);
    setModalOpen(true);
  }

  function openEditModal(inv: InvoiceRecord) {
    setEditingId(inv.id);
    setName(inv.name);
    setAccountId(inv.account_id || '');
    setQuoteId(inv.quote_id || '');
    setInvStatus(inv.status);
    setDueDate(inv.due_date || '');
    setTaxRate(String(inv.tax_rate ?? 0));
    setDiscount(String(inv.discount ?? 0));
    setItems(
      inv.items && inv.items.length > 0
        ? inv.items.map((it) => ({ ...it }))
        : [{ description: '', qty: 1, unitPrice: 0 }]
    );
    setModalOpen(true);
  }

  const filteredQuotes = accountId
    ? quotes.filter((q) => q.account_id === accountId)
    : quotes;

  const subtotal = items.reduce((s, it) => s + Number(it.qty || 0) * Number(it.unitPrice || 0), 0);
  const total = Math.max(
    0,
    subtotal + subtotal * (Number(taxRate || 0) / 100) - Number(discount || 0)
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (editingId) {
        const { error } = await supabase
          .from('invoices')
          .update({
            name: name.trim(),
            account_id: accountId || null,
            quote_id: quoteId || null,
            status: invStatus,
            due_date: dueDate || null,
            subtotal,
            tax_rate: Number(taxRate || 0),
            discount: Number(discount || 0),
            total,
            items,
          })
          .eq('id', editingId);
        if (error) throw error;
      } else {
        const invoiceNumber = `INV-${Date.now().toString().slice(-6)}`;
        const { error } = await supabase.from('invoices').insert({
          invoice_number: invoiceNumber,
          name: name.trim(),
          account_id: accountId || null,
          quote_id: quoteId || null,
          status: invStatus,
          due_date: dueDate || null,
          subtotal,
          tax_rate: Number(taxRate || 0),
          discount: Number(discount || 0),
          total,
          items,
          created_by: user?.id ?? null,
        });
        if (error) throw error;
      }

      await syncInvoiceStatusChange(supabase, { quote_id: quoteId || null }, invStatus);

      setModalOpen(false);
      setEditingId(null);
      await fetchInvoices(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : editingId
          ? 'Failed to update invoice.'
          : 'Failed to create invoice.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(id: string, next: InvoiceStatus) {
    const targetInvoice = invoices.find((inv) => inv.id === id);
    if (!targetInvoice || targetInvoice.status === next) return;

    const prev = invoices;
    setErrorMsg('');
    setInvoices((cur) => cur.map((inv) => (inv.id === id ? { ...inv, status: next } : inv)));
    try {
      const supabase = createClient();
      const { error } = await supabase.from('invoices').update({ status: next }).eq('id', id);
      if (error) throw error;
      await syncInvoiceStatusChange(supabase, targetInvoice, next);
    } catch (err) {
      setInvoices(prev);
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update invoice status.');
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this invoice?')) return;
    const supabase = createClient();
    const { error } = await supabase.from('invoices').delete().eq('id', id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setInvoices((cur) => cur.filter((inv) => inv.id !== id));
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between print:hidden">
        <div>
          <h1 className="text-lg font-semibold text-slate-800">Invoices</h1>
          <p className="text-xs text-slate-500">Client billing, payment status &amp; PDF export</p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-medium px-3 py-2 rounded"
        >
          <Plus className="h-3.5 w-3.5" />
          Create Invoice
        </button>
      </div>

      {errorMsg && (
        <div className="flex items-center justify-between gap-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded p-3 print:hidden">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </span>
          <button type="button" onClick={() => fetchInvoices(false)} className="underline font-medium">
            Retry
          </button>
        </div>
      )}

      {status === 'loading' ? (
        <div className="bg-white border border-slate-200 rounded p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#337ab7]" />
          Loading invoices...
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded shadow-xs overflow-x-auto print:hidden">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-2.5 px-4">Number</th>
                <th className="py-2.5 px-4">Title</th>
                <th className="py-2.5 px-4">Account</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Due Date</th>
                <th className="py-2.5 px-4 text-right">Total</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-400">
                    No invoices yet.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-600">
                      {inv.invoice_number}
                      {inv.quote && (
                        <p className="text-[10px] text-slate-400">From {inv.quote.quote_number}</p>
                      )}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-800">{inv.name}</td>
                    <td className="py-2.5 px-4 text-xs">
                      {inv.account ? (
                        <Link
                          href={`/accounts/${inv.account.id}`}
                          className="text-[#337ab7] hover:underline font-medium"
                        >
                          {inv.account.name}
                        </Link>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4">
                      <select
                        value={inv.status}
                        onChange={(e) =>
                          handleStatusChange(inv.id, e.target.value as InvoiceStatus)
                        }
                        className="text-xs border border-slate-300 rounded px-2 py-0.5 bg-white"
                      >
                        {INVOICE_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-500">
                      <DueDateBadge
                        date={inv.due_date}
                        completed={inv.status === 'Paid' || inv.status === 'Canceled'}
                      />
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs font-semibold text-slate-800">
                      ${Number(inv.total || 0).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-right space-x-1 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditModal(inv)}
                        className="text-slate-400 hover:text-[#337ab7] p-1"
                        title="Edit Invoice"
                      >
                        <Pencil className="h-4 w-4 inline" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPrintInvoice(inv)}
                        className="text-[#337ab7] hover:text-[#286090] p-1"
                        title="Print / Save PDF"
                      >
                        <Printer className="h-4 w-4 inline" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(inv.id)}
                        className="text-slate-400 hover:text-rose-600 p-1"
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4 inline" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {printInvoice && (() => {
        const invItems = printInvoice.items || [];
        const calcSubtotal =
          Number(printInvoice.subtotal) ||
          invItems.reduce((s, it) => s + Number(it.qty || 0) * Number(it.unitPrice || 0), 0);
        const invTaxRate = Number(printInvoice.tax_rate || 0);
        const invTaxAmount = calcSubtotal * (invTaxRate / 100);
        const invDiscount = Number(printInvoice.discount || 0);
        const invTotal = Number(printInvoice.total ?? Math.max(0, calcSubtotal + invTaxAmount - invDiscount));

        return (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-start justify-center p-4 sm:p-6 overflow-y-auto print:static print:bg-white print:p-0 print:overflow-visible">
            <div className="w-full max-w-[780px] my-auto space-y-3 print:max-w-none print:space-y-0">
              {/* Screen-Only Preview Toolbar */}
              <div className="flex items-center justify-between bg-white/95 border border-slate-200 rounded-lg px-4 py-2.5 shadow-sm print:hidden">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-mono text-xs font-semibold text-[#286090] bg-[#eef4fb] px-2 py-0.5 rounded">
                    {printInvoice.invoice_number}
                  </span>
                  <span className="text-xs text-slate-600 truncate">{printInvoice.name}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 bg-[#286090] hover:bg-[#204d74] text-white text-xs font-medium px-3.5 py-1.5 rounded-md shadow-xs transition-colors cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print / Save PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintInvoice(null)}
                    aria-label="Close invoice preview"
                    className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Printable A4 Invoice Document */}
              <article className="bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden print:rounded-none print:shadow-none print:border-0">
                {/* Top Brand Accent Bar */}
                <div className="h-1.5 bg-gradient-to-r from-[#286090] via-[#337ab7] to-[#5b9bd5]" />

                <div className="p-7 sm:p-10 print:p-2 space-y-8">
                  {/* Header: Logo & Company Info vs INVOICE Badge */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 pb-6 border-b border-slate-200">
                    <div className="space-y-2">
                      <div className="text-xs text-slate-500 leading-relaxed">
                        <p className="font-semibold text-base text-slate-800">Company Billing</p>
                      </div>
                    </div>

                    <div className="sm:text-right space-y-2">
                      <div className="inline-flex sm:justify-end items-center gap-2.5">
                        <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                          INVOICE
                        </h2>
                        <span
                          className={`text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                            INVOICE_STATUS_STYLES[printInvoice.status]
                          }`}
                        >
                          {printInvoice.status}
                        </span>
                      </div>
                      <p className="font-mono text-sm font-semibold text-[#286090]">
                        {printInvoice.invoice_number}
                      </p>
                      {printInvoice.quote && (
                        <p className="text-[11px] text-slate-500">
                          Ref Quote:{' '}
                          <span className="font-mono font-medium text-slate-700">
                            {printInvoice.quote.quote_number}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Billing Metadata Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 bg-[#f8fafc] border border-slate-200/80 rounded-lg p-5">
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Bill To
                      </p>
                      <p className="text-sm font-semibold text-slate-900">
                        {printInvoice.account?.name || 'Valued Client'}
                      </p>
                      {printInvoice.account?.email && (
                        <p className="text-xs text-slate-600">{printInvoice.account.email}</p>
                      )}
                      {printInvoice.account?.phone && (
                        <p className="text-xs text-slate-600">{printInvoice.account.phone}</p>
                      )}
                      {printInvoice.account?.billing_address && (
                        <p className="text-xs text-slate-500 whitespace-pre-line pt-0.5">
                          {printInvoice.account.billing_address}
                        </p>
                      )}
                      <div className="pt-2">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Subject / Project
                        </p>
                        <p className="text-xs font-medium text-slate-800">{printInvoice.name}</p>
                      </div>
                    </div>

                    <div className="sm:text-right flex flex-col justify-between gap-3">
                      <div className="grid grid-cols-2 sm:flex sm:flex-col gap-2">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Issue Date
                          </p>
                          <p className="text-xs font-medium text-slate-800">
                            {formatDisplayDate(printInvoice.created_at)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Due Date
                          </p>
                          <p className="text-xs font-semibold text-slate-900">
                            {formatDisplayDate(printInvoice.due_date)}
                          </p>
                        </div>
                      </div>

                      <div className="sm:ml-auto bg-white border border-slate-200 rounded-md px-3.5 py-2 inline-block">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {printInvoice.status === 'Paid' ? 'Amount Paid' : 'Balance Due'}
                        </p>
                        <p className="text-lg font-bold font-mono tabular-nums text-[#286090]">
                          {formatCurrency(invTotal)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Line Items Table */}
                  <div className="border border-slate-200 rounded-lg overflow-hidden">
                    <table className="w-full text-sm border-collapse">
                      <thead>
                        <tr className="bg-[#f1f5f9] border-b border-slate-200 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                          <th className="py-3 px-4 text-left w-10">#</th>
                          <th className="py-3 px-4 text-left">Description</th>
                          <th className="py-3 px-4 text-right w-20">Qty</th>
                          <th className="py-3 px-4 text-right w-32">Unit Price</th>
                          <th className="py-3 px-4 text-right w-32">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {invItems.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-6 text-center text-xs text-slate-400">
                              No line items listed.
                            </td>
                          </tr>
                        ) : (
                          invItems.map((it, idx) => {
                            const lineAmt = Number(it.qty || 0) * Number(it.unitPrice || 0);
                            return (
                              <tr key={idx} className="even:bg-slate-50/40">
                                <td className="py-3 px-4 text-xs text-slate-400 font-mono">
                                  {String(idx + 1).padStart(2, '0')}
                                </td>
                                <td className="py-3 px-4 font-medium text-slate-800">
                                  {it.description || 'Service Item'}
                                </td>
                                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                                  {it.qty}
                                </td>
                                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                                  {formatCurrency(Number(it.unitPrice))}
                                </td>
                                <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                                  {formatCurrency(lineAmt)}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Summary Totals Breakdown */}
                  <div className="flex flex-col sm:flex-row justify-between items-start gap-6">
                    <div className="flex-1 text-xs text-slate-500 space-y-1.5 max-w-sm">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Notes &amp; Payment Terms
                      </p>
                      <p className="leading-relaxed">
                        {printInvoice.notes ||
                          `Please reference invoice number ${printInvoice.invoice_number} when making payment. Payment is due by the due date listed above.`}
                      </p>
                    </div>

                    <div className="w-full sm:w-72 space-y-2 text-xs">
                      <div className="flex items-center justify-between text-slate-600 px-1">
                        <span>Subtotal</span>
                        <span className="font-mono tabular-nums font-medium text-slate-800">
                          {formatCurrency(calcSubtotal)}
                        </span>
                      </div>

                      {invTaxRate > 0 && (
                        <div className="flex items-center justify-between text-slate-600 px-1">
                          <span>Tax ({invTaxRate}%)</span>
                          <span className="font-mono tabular-nums font-medium text-slate-800">
                            +{formatCurrency(invTaxAmount)}
                          </span>
                        </div>
                      )}

                      {invDiscount > 0 && (
                        <div className="flex items-center justify-between text-emerald-700 px-1">
                          <span>Discount</span>
                          <span className="font-mono tabular-nums font-medium">
                            -{formatCurrency(invDiscount)}
                          </span>
                        </div>
                      )}

                      <div className="pt-2 border-t border-slate-200">
                        <div className="flex items-center justify-between bg-[#286090] text-white rounded-lg px-4 py-3">
                          <span className="text-xs font-semibold uppercase tracking-wide">
                            {printInvoice.status === 'Paid' ? 'Total Paid' : 'Total Due'}
                          </span>
                          <span className="text-base font-bold font-mono tabular-nums">
                            {formatCurrency(invTotal)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Clean Document Footer */}
                  <div className="pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-400">
                    <p>Thank you for your business.</p>
                    <p className="font-mono">
                      {printInvoice.invoice_number} · Generated via CRM
                    </p>
                  </div>
                </div>
              </article>
            </div>
          </div>
        );
      })()}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-xl overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h2 className="text-sm font-semibold text-slate-800">
                {editingId ? 'Edit Invoice' : 'Create Invoice'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Invoice Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={invStatus}
                    onChange={(e) => setInvStatus(e.target.value as InvoiceStatus)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    {INVOICE_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Account (Company)
                  </label>
                  <select
                    value={accountId}
                    onChange={(e) => {
                      const nextAcc = e.target.value;
                      setAccountId(nextAcc);
                      if (
                        nextAcc &&
                        quoteId &&
                        !quotes.some((q) => q.id === quoteId && q.account_id === nextAcc)
                      ) {
                        setQuoteId('');
                      }
                    }}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="">No company linked</option>
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Source Quote (Optional)
                  </label>
                  <select
                    value={quoteId}
                    onChange={(e) => setQuoteId(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="">None</option>
                    {filteredQuotes.map((q) => (
                      <option key={q.id} value={q.id}>
                        {q.quote_number} — {q.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-medium text-slate-700">Line Items</label>
                  <div className="flex items-center gap-2">
                    {products.length > 0 && (
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          const prod = products.find((p) => p.id === e.target.value);
                          if (prod) {
                            setItems((cur) => [
                              ...cur,
                              {
                                description: prod.sku ? `${prod.name} (${prod.sku})` : prod.name,
                                qty: 1,
                                unitPrice: Number(prod.unit_price || 0),
                                productId: prod.id,
                              },
                            ]);
                          }
                          e.target.value = '';
                        }}
                        className="text-xs border border-slate-300 rounded px-2 py-1 bg-white text-slate-700"
                      >
                        <option value="">+ Add from Products Catalog...</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} (${Number(p.unit_price || 0).toLocaleString()})
                          </option>
                        ))}
                      </select>
                    )}
                    <button
                      type="button"
                      onClick={() => setItems([...items, { description: '', qty: 1, unitPrice: 0 }])}
                      className="text-xs text-[#337ab7] hover:underline"
                    >
                      + Custom Item
                    </button>
                  </div>
                </div>
                {items.map((it, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2">
                    <input
                      type="text"
                      required
                      placeholder="Description"
                      value={it.description}
                      onChange={(e) => {
                        const copy = [...items];
                        copy[idx].description = e.target.value;
                        setItems(copy);
                      }}
                      className="col-span-6 px-2.5 py-1.5 border border-slate-300 rounded text-xs"
                    />
                    <input
                      type="number"
                      min="1"
                      value={it.qty}
                      onChange={(e) => {
                        const copy = [...items];
                        copy[idx].qty = Number(e.target.value);
                        setItems(copy);
                      }}
                      className="col-span-2 px-2 py-1.5 border border-slate-300 rounded text-xs"
                    />
                    <input
                      type="number"
                      min="0"
                      value={it.unitPrice}
                      onChange={(e) => {
                        const copy = [...items];
                        copy[idx].unitPrice = Number(e.target.value);
                        setItems(copy);
                      }}
                      className="col-span-3 px-2 py-1.5 border border-slate-300 rounded text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setItems(items.filter((_, i) => i !== idx))}
                      className="col-span-1 text-slate-400 hover:text-rose-600 flex items-center justify-center"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tax (%)</label>
                  <input
                    type="number"
                    min="0"
                    value={taxRate}
                    onChange={(e) => setTaxRate(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Discount ($)</label>
                  <input
                    type="number"
                    min="0"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Due Date</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
              </div>

              <div className="text-right text-sm font-semibold text-slate-800">
                Total: ${total.toLocaleString()}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium bg-[#337ab7] hover:bg-[#286090] text-white rounded disabled:opacity-50"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editingId ? 'Update Invoice' : 'Save Invoice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
