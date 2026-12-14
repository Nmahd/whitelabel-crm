'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { useRealtimeRefresh } from '@/lib/supabase/use-realtime';
import { syncQuoteStatusChange } from '@/lib/crm-sync';
import {
  QUOTE_STATUSES,
  type Account,
  type Opportunity,
  type Quote,
  type QuoteStatus,
  type LineItem,
  type Product,
} from '@/types/crm';
import {
  Plus,
  Loader2,
  AlertCircle,
  CheckCircle2,
  X,
  Trash2,
  Printer,
  ArrowRightLeft,
  Pencil,
} from 'lucide-react';

type AccountOption = Pick<Account, 'id' | 'name'>;
type OppOption = Pick<Opportunity, 'id' | 'name' | 'account_id'>;
type ProductOption = Pick<Product, 'id' | 'name' | 'sku' | 'unit_price' | 'status'>;

export default function QuotesPage() {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [opportunities, setOpportunities] = useState<OppOption[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [status, setStatus] = useState<'loading' | 'idle' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [printQuote, setPrintQuote] = useState<Quote | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [accountId, setAccountId] = useState('');
  const [opportunityId, setOpportunityId] = useState('');
  const [quoteStatus, setQuoteStatus] = useState<QuoteStatus>('Draft');
  const [validUntil, setValidUntil] = useState('');
  const [taxRate, setTaxRate] = useState('0');
  const [discount, setDiscount] = useState('0');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<LineItem[]>([
    { description: 'Service Package', qty: 1, unitPrice: 1000 },
  ]);

  const fetchQuotes = useCallback(async (silent = false) => {
    if (!silent) setStatus('loading');
    setErrorMsg('');
    try {
      const supabase = createClient();
      const [quotesRes, accRes, oppRes, prodRes] = await Promise.all([
        supabase
          .from('quotes')
          .select('*, account:accounts(id, name), opportunity:opportunities(id, name)')
          .order('created_at', { ascending: false }),
        supabase.from('accounts').select('id, name').order('name', { ascending: true }),
        supabase
          .from('opportunities')
          .select('id, name, account_id')
          .order('name', { ascending: true }),
        supabase
          .from('products')
          .select('id, name, sku, unit_price, status')
          .eq('status', 'Available')
          .order('name', { ascending: true }),
      ]);
      if (quotesRes.error) throw quotesRes.error;
      if (accRes.error) throw accRes.error;
      if (oppRes.error) throw oppRes.error;

      setQuotes((quotesRes.data as unknown as Quote[]) || []);
      setAccounts((accRes.data as AccountOption[]) || []);
      setOpportunities((oppRes.data as OppOption[]) || []);
      if (!prodRes.error && prodRes.data) {
        setProducts(prodRes.data as ProductOption[]);
      }
      setStatus('idle');
    } catch (err) {
      if (!silent) setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load quotes.');
    }
  }, []);

  const handleRealtimeQuotes = useCallback(() => {
    void fetchQuotes(true);
  }, [fetchQuotes]);

  useRealtimeRefresh({
    tables: ['quotes'],
    onRefresh: handleRealtimeQuotes,
    channelKey: 'quotes-page',
  });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const [quotesRes, accRes, oppRes, prodRes] = await Promise.all([
          supabase
            .from('quotes')
            .select('*, account:accounts(id, name), opportunity:opportunities(id, name)')
            .order('created_at', { ascending: false }),
          supabase.from('accounts').select('id, name').order('name', { ascending: true }),
          supabase
            .from('opportunities')
            .select('id, name, account_id')
            .order('name', { ascending: true }),
          supabase
            .from('products')
            .select('id, name, sku, unit_price, status')
            .eq('status', 'Available')
            .order('name', { ascending: true }),
        ]);
        if (!active) return;
        if (quotesRes.error) throw quotesRes.error;
        if (accRes.error) throw accRes.error;
        if (oppRes.error) throw oppRes.error;

        setQuotes((quotesRes.data as unknown as Quote[]) || []);
        setAccounts((accRes.data as AccountOption[]) || []);
        setOpportunities((oppRes.data as OppOption[]) || []);
        if (!prodRes.error && prodRes.data) {
          setProducts(prodRes.data as ProductOption[]);
        }
        setStatus('idle');
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load quotes.');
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
    setOpportunityId('');
    setQuoteStatus('Draft');
    setValidUntil('');
    setTaxRate('0');
    setDiscount('0');
    setNotes('');
    setItems([{ description: 'Service Package', qty: 1, unitPrice: 1000 }]);
    setModalOpen(true);
  }

  function openEditModal(q: Quote) {
    setEditingId(q.id);
    setName(q.name);
    setAccountId(q.account_id || '');
    setOpportunityId(q.opportunity_id || '');
    setQuoteStatus(q.status);
    setValidUntil(q.valid_until || '');
    setTaxRate(String(q.tax_rate ?? 0));
    setDiscount(String(q.discount ?? 0));
    setNotes(q.notes || '');
    setItems(
      q.items && q.items.length > 0
        ? q.items.map((it) => ({ ...it }))
        : [{ description: '', qty: 1, unitPrice: 0 }]
    );
    setModalOpen(true);
  }

  const filteredOpps = accountId
    ? opportunities.filter((o) => o.account_id === accountId)
    : opportunities;

  const subtotal = items.reduce((s, it) => s + Number(it.qty || 0) * Number(it.unitPrice || 0), 0);
  const taxAmount = subtotal * (Number(taxRate || 0) / 100);
  const total = Math.max(0, subtotal + taxAmount - Number(discount || 0));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (editingId) {
        const { error } = await supabase
          .from('quotes')
          .update({
            name: name.trim(),
            account_id: accountId || null,
            opportunity_id: opportunityId || null,
            status: quoteStatus,
            valid_until: validUntil || null,
            subtotal,
            tax_rate: Number(taxRate || 0),
            discount: Number(discount || 0),
            total,
            items,
            notes: notes.trim() || null,
          })
          .eq('id', editingId);
        if (error) throw error;
        await syncQuoteStatusChange(
          supabase,
          { id: editingId, opportunity_id: opportunityId || null },
          quoteStatus
        );
        setSuccessMsg('Quote updated successfully.');
      } else {
        const quoteNumber = `QT-${Date.now().toString().slice(-6)}`;
        const { data: createdQuote, error } = await supabase
          .from('quotes')
          .insert({
            quote_number: quoteNumber,
            name: name.trim(),
            account_id: accountId || null,
            opportunity_id: opportunityId || null,
            status: quoteStatus,
            valid_until: validUntil || null,
            subtotal,
            tax_rate: Number(taxRate || 0),
            discount: Number(discount || 0),
            total,
            items,
            notes: notes.trim() || null,
            created_by: user?.id ?? null,
          })
          .select('id')
          .single();
        if (error) throw error;
        if (createdQuote?.id) {
          await syncQuoteStatusChange(
            supabase,
            { id: createdQuote.id, opportunity_id: opportunityId || null },
            quoteStatus
          );
        }
        setSuccessMsg('Quote created successfully.');
      }

      setModalOpen(false);
      setEditingId(null);
      await fetchQuotes();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : editingId
          ? 'Failed to update quote.'
          : 'Failed to create quote.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleConvertToInvoice(q: Quote) {
    setErrorMsg('');
    setSuccessMsg('');
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const invoiceNumber = `INV-${Date.now().toString().slice(-6)}`;
    const { error } = await supabase.from('invoices').insert({
      invoice_number: invoiceNumber,
      name: q.name,
      status: 'Draft',
      account_id: q.account_id,
      quote_id: q.id,
      subtotal: q.subtotal,
      tax_rate: q.tax_rate,
      discount: q.discount,
      total: q.total,
      items: q.items,
      notes: q.notes,
      created_by: user?.id ?? null,
    });
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    try {
      if (q.status !== 'Approved') {
        const { error: approveErr } = await supabase
          .from('quotes')
          .update({ status: 'Approved' })
          .eq('id', q.id);
        if (approveErr) throw approveErr;
        setQuotes((cur) =>
          cur.map((item) => (item.id === q.id ? { ...item, status: 'Approved' } : item))
        );
      }
      await syncQuoteStatusChange(supabase, q, 'Approved');
    } catch (syncErr) {
      setErrorMsg(
        syncErr instanceof Error
          ? `Invoice created, but sync failed: ${syncErr.message}`
          : 'Invoice created, but pipeline sync failed.'
      );
      return;
    }
    setSuccessMsg(`Invoice ${invoiceNumber} created from ${q.quote_number}!`);
  }

  async function handleStatusChange(id: string, next: QuoteStatus) {
    const targetQuote = quotes.find((q) => q.id === id);
    if (!targetQuote || targetQuote.status === next) return;

    const prev = quotes;
    setErrorMsg('');
    setQuotes((cur) => cur.map((q) => (q.id === id ? { ...q, status: next } : q)));
    try {
      const supabase = createClient();
      const { error } = await supabase.from('quotes').update({ status: next }).eq('id', id);
      if (error) throw error;
      await syncQuoteStatusChange(supabase, targetQuote, next);
    } catch (err) {
      setQuotes(prev);
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update quote status.');
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this quote?')) return;
    const supabase = createClient();
    const { error } = await supabase.from('quotes').delete().eq('id', id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setQuotes((cur) => cur.filter((q) => q.id !== id));
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between print:hidden">
        <div>
          <h1 className="text-lg font-semibold text-slate-800">Quotes</h1>
          <p className="text-xs text-slate-500">
            Create client proposals linked to Accounts &amp; Opportunities, export PDF, or convert to Invoice
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-medium px-3 py-2 rounded"
        >
          <Plus className="h-3.5 w-3.5" />
          Create Quote
        </button>
      </div>

      {successMsg && (
        <div className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded p-3 print:hidden">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {successMsg}
          </span>
          <button type="button" onClick={() => setSuccessMsg('')} className="underline font-medium">
            Dismiss
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center justify-between gap-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded p-3 print:hidden">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </span>
          <button type="button" onClick={() => fetchQuotes(false)} className="underline font-medium">
            Retry
          </button>
        </div>
      )}

      {status === 'loading' ? (
        <div className="bg-white border border-slate-200 rounded p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#337ab7]" />
          Loading quotes...
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded shadow-xs overflow-x-auto print:hidden">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-2.5 px-4">Number</th>
                <th className="py-2.5 px-4">Title</th>
                <th className="py-2.5 px-4">Account</th>
                <th className="py-2.5 px-4">Opportunity</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Total</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {quotes.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-400">
                    No quotes yet.
                  </td>
                </tr>
              ) : (
                quotes.map((q) => (
                  <tr key={q.id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-600">{q.quote_number}</td>
                    <td className="py-2.5 px-4 font-medium text-slate-800">{q.name}</td>
                    <td className="py-2.5 px-4 text-xs">
                      {q.account ? (
                        <Link
                          href={`/accounts/${q.account.id}`}
                          className="text-[#337ab7] hover:underline font-medium"
                        >
                          {q.account.name}
                        </Link>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-xs">
                      {q.opportunity ? (
                        <Link
                          href={`/opportunities/${q.opportunity.id}`}
                          className="text-[#337ab7] hover:underline"
                        >
                          {q.opportunity.name}
                        </Link>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4">
                      <select
                        value={q.status}
                        onChange={(e) => handleStatusChange(q.id, e.target.value as QuoteStatus)}
                        className="text-xs border border-slate-300 rounded px-2 py-0.5 bg-white"
                      >
                        {QUOTE_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs font-semibold text-slate-800">
                      ${Number(q.total || 0).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-right space-x-1 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditModal(q)}
                        className="text-slate-400 hover:text-[#337ab7] p-1"
                        title="Edit Quote"
                      >
                        <Pencil className="h-4 w-4 inline" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPrintQuote(q)}
                        className="text-[#337ab7] hover:text-[#286090] p-1"
                        title="Print / Save PDF"
                      >
                        <Printer className="h-4 w-4 inline" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleConvertToInvoice(q)}
                        className="text-indigo-600 hover:text-indigo-800 p-1"
                        title="Convert to Invoice"
                      >
                        <ArrowRightLeft className="h-4 w-4 inline" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(q.id)}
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

      {/* Printable PDF Preview Modal */}
      {printQuote && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 print:static print:bg-white print:p-0">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl p-8 space-y-6 print:shadow-none print:max-w-none">
            <div className="flex justify-between items-start border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-2xl font-bold text-[#2c3e50]">PROPOSAL / QUOTE</h2>
                <p className="text-xs text-slate-500">Official Quote · {printQuote.quote_number}</p>
              </div>
              <div className="flex items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 bg-[#337ab7] text-white text-xs font-medium px-3 py-1.5 rounded"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print / Save PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPrintQuote(null)}
                  className="text-slate-400 hover:text-slate-700 p-1"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex justify-between text-sm">
              <div>
                <p className="font-semibold text-slate-800">{printQuote.name}</p>
                {printQuote.account && (
                  <p className="text-xs text-slate-600">Client: {printQuote.account.name}</p>
                )}
                <p className="text-xs text-slate-500">Status: {printQuote.status}</p>
              </div>
              <div className="text-right text-xs text-slate-500">
                <p>Date: {new Date(printQuote.created_at).toLocaleDateString()}</p>
                {printQuote.valid_until && (
                  <p>Valid Until: {new Date(printQuote.valid_until).toLocaleDateString()}</p>
                )}
              </div>
            </div>

            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-300 text-xs text-slate-600 uppercase">
                  <th className="py-2 text-left">Description</th>
                  <th className="py-2 text-right">Qty</th>
                  <th className="py-2 text-right">Unit Price</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(printQuote.items || []).map((it, idx) => (
                  <tr key={idx}>
                    <td className="py-2 text-slate-800">{it.description}</td>
                    <td className="py-2 text-right">{it.qty}</td>
                    <td className="py-2 text-right">${Number(it.unitPrice).toLocaleString()}</td>
                    <td className="py-2 text-right font-medium">
                      ${(Number(it.qty) * Number(it.unitPrice)).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="border-t border-slate-200 pt-4 text-sm space-y-1 text-right">
              <p className="text-slate-600">
                Subtotal: <span className="font-mono">${Number(printQuote.subtotal).toLocaleString()}</span>
              </p>
              <p className="text-slate-600">
                Tax ({printQuote.tax_rate}%):{' '}
                <span className="font-mono">
                  ${(Number(printQuote.subtotal) * (Number(printQuote.tax_rate) / 100)).toLocaleString()}
                </span>
              </p>
              <p className="text-slate-600">
                Discount: <span className="font-mono">-${Number(printQuote.discount).toLocaleString()}</span>
              </p>
              <p className="text-base font-bold text-slate-900 pt-1">
                Total: <span className="font-mono">${Number(printQuote.total).toLocaleString()}</span>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Quote Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-xl overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h2 className="text-sm font-semibold text-slate-800">
                {editingId ? 'Edit Quote' : 'Create Quote'}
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
                  <label className="block text-xs font-medium text-slate-700 mb-1">Quote Title *</label>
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
                    value={quoteStatus}
                    onChange={(e) => setQuoteStatus(e.target.value as QuoteStatus)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    {QUOTE_STATUSES.map((s) => (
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
                        opportunityId &&
                        !opportunities.some((o) => o.id === opportunityId && o.account_id === nextAcc)
                      ) {
                        setOpportunityId('');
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
                    Linked Opportunity
                  </label>
                  <select
                    value={opportunityId}
                    onChange={(e) => setOpportunityId(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="">
                      {accountId && filteredOpps.length === 0
                        ? 'No deals in this company'
                        : 'Select opportunity'}
                    </option>
                    {filteredOpps.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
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
                      placeholder="Item description"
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
                  <label className="block text-xs font-medium text-slate-700 mb-1">Valid Until</label>
                  <input
                    type="date"
                    value={validUntil}
                    onChange={(e) => setValidUntil(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded"
                />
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
                  {editingId ? 'Update Quote' : 'Save Quote'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
