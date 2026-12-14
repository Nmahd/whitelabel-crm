'use client';

import { useEffect, useState, useCallback, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useRealtimeRefresh } from '@/lib/supabase/use-realtime';
import { invalidateActivityRelationsCache } from '@/lib/crm-relations';
import { syncLeadStatusChange, syncMassLeadStatusChange } from '@/lib/crm-sync';
import {
  LEAD_STATUSES,
  LEAD_SOURCES,
  LEAD_STATUS_COLORS,
  type Campaign,
  type Lead,
  type LeadStatus,
  type LeadSource,
  type Profile,
} from '@/types/crm';
import {
  Plus,
  Search,
  LayoutList,
  Kanban,
  Loader2,
  AlertCircle,
  X,
  Phone,
  Mail,
  Trash2,
  Download,
  Upload,
  ArrowUpDown,
} from 'lucide-react';

type LeadPreset = 'ALL' | 'OPEN' | 'CONVERTED' | 'MINE';
type LeadSortKey = 'name' | 'company' | 'status' | 'source' | 'amount' | 'created_at';

function LeadsContent() {
  const searchParams = useSearchParams();
  const initialQ = searchParams.get('q') || '';
  const initialNew = searchParams.get('new') === '1';

  const [leads, setLeads] = useState<Lead[]>([]);
  const [profiles, setProfiles] = useState<Pick<Profile, 'id' | 'full_name' | 'email'>[]>([]);
  const [campaigns, setCampaigns] = useState<Pick<Campaign, 'id' | 'name'>[]>([]);
  const [status, setStatus] = useState<'loading' | 'idle' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [query, setQuery] = useState(initialQ);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [preset, setPreset] = useState<LeadPreset>('ALL');
  const [sortKey, setSortKey] = useState<LeadSortKey>('created_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [dragOverStatus, setDragOverStatus] = useState<LeadStatus | null>(null);
  const [modalOpen, setModalOpen] = useState(initialNew);
  const [saving, setSaving] = useState(false);

  // Form state
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [company, setCompany] = useState('');
  const [leadStatus, setLeadStatus] = useState<LeadStatus>('New');
  const [source, setSource] = useState<LeadSource>('Web');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [assignedUserId, setAssignedUserId] = useState('');
  const [campaignId, setCampaignId] = useState('');

  const fetchLeads = useCallback(async (silent = false) => {
    if (!silent) setStatus('loading');
    setErrorMsg('');
    try {
      const supabase = createClient();
      const [leadsRes, profRes, campRes] = await Promise.all([
        supabase.from('leads').select('*').order('created_at', { ascending: false }).limit(200),
        supabase.from('profiles').select('id, full_name, email').order('full_name', { ascending: true }).limit(100),
        supabase.from('campaigns').select('id, name').order('name', { ascending: true }).limit(100),
      ]);
      if (leadsRes.error) throw leadsRes.error;
      setLeads((leadsRes.data as Lead[]) || []);
      setProfiles((profRes.data as Pick<Profile, 'id' | 'full_name' | 'email'>[]) || []);
      setCampaigns((campRes.data as Pick<Campaign, 'id' | 'name'>[]) || []);
      setStatus('idle');
    } catch (err) {
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load leads.');
    }
  }, []);

  const handleRealtimeLeads = useCallback(() => {
    void fetchLeads(true);
  }, [fetchLeads]);

  useRealtimeRefresh({
    tables: ['leads'],
    onRefresh: handleRealtimeLeads,
    channelKey: 'leads-page',
  });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const [leadsRes, profRes, campRes, userRes] = await Promise.all([
          supabase.from('leads').select('*').order('created_at', { ascending: false }).limit(200),
          supabase.from('profiles').select('id, full_name, email').order('full_name', { ascending: true }).limit(100),
          supabase.from('campaigns').select('id, name').order('name', { ascending: true }).limit(100),
          supabase.auth.getUser(),
        ]);
        if (!active) return;
        if (leadsRes.error) throw leadsRes.error;
        setLeads((leadsRes.data as Lead[]) || []);
        setProfiles((profRes.data as Pick<Profile, 'id' | 'full_name' | 'email'>[]) || []);
        setCampaigns((campRes.data as Pick<Campaign, 'id' | 'name'>[]) || []);
        setCurrentUserId(userRes.data.user?.id ?? null);
        setStatus('idle');
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load leads.');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const payload: Record<string, unknown> = {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim() || null,
        phone: phone.trim() || null,
        company: company.trim() || null,
        status: leadStatus,
        source,
        opportunity_amount: amount ? Number(amount) : 0,
        description: description.trim() || null,
        created_by: user?.id ?? null,
        assigned_user_id: assignedUserId || user?.id || null,
      };
      if (campaignId) {
        payload.campaign_id = campaignId;
      }

      const { error } = await supabase.from('leads').insert(payload);

      if (error) throw error;
      invalidateActivityRelationsCache();
      setAssignedUserId('');
      setCampaignId('');
      setFirstName('');
      setLastName('');
      setEmail('');
      setPhone('');
      setCompany('');
      setAmount('');
      setDescription('');
      setModalOpen(false);
      await fetchLeads(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create lead.');
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(id: string, nextStatus: LeadStatus) {
    const targetLead = leads.find((l) => l.id === id);
    if (!targetLead || targetLead.status === nextStatus) return;

    const prev = leads;
    setErrorMsg('');
    setLeads((cur) => cur.map((l) => (l.id === id ? { ...l, status: nextStatus } : l)));
    try {
      const supabase = createClient();
      if (nextStatus === 'Converted') {
        const res = await syncLeadStatusChange(supabase, targetLead, 'Converted', currentUserId);
        if (res) {
          setLeads((cur) =>
            cur.map((l) =>
              l.id === id
                ? {
                    ...l,
                    status: 'Converted',
                    converted_account_id: res.accountId,
                    converted_contact_id: res.contactId,
                    converted_opportunity_id: res.opportunityId,
                  }
                : l
            )
          );
        }
        return;
      }

      const { error } = await supabase
        .from('leads')
        .update({ status: nextStatus })
        .eq('id', id);
      if (error) throw error;

      await syncLeadStatusChange(supabase, targetLead, nextStatus, currentUserId);
    } catch (err) {
      setLeads(prev);
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update lead status.');
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this lead permanently?')) return;
    const supabase = createClient();
    const { error } = await supabase.from('leads').delete().eq('id', id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    invalidateActivityRelationsCache();
    setLeads((cur) => cur.filter((l) => l.id !== id));
  }

  async function handleMassStatusUpdate(nextStatus: LeadStatus) {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    const selectedLeads = leads.filter((l) => selectedIds.has(l.id));
    setBulkBusy(true);
    setErrorMsg('');
    const prev = leads;
    setLeads((cur) => cur.map((l) => (selectedIds.has(l.id) ? { ...l, status: nextStatus } : l)));
    try {
      const supabase = createClient();
      if (nextStatus === 'Converted') {
        const conversions = await syncMassLeadStatusChange(
          supabase,
          selectedLeads,
          'Converted',
          currentUserId
        );
        setLeads((cur) =>
          cur.map((l) => {
            const conv = conversions.get(l.id);
            if (!conv) return l;
            return {
              ...l,
              status: 'Converted',
              converted_account_id: conv.accountId,
              converted_contact_id: conv.contactId,
              converted_opportunity_id: conv.opportunityId,
            };
          })
        );
      } else {
        const { error } = await supabase.from('leads').update({ status: nextStatus }).in('id', ids);
        if (error) throw error;
        await syncMassLeadStatusChange(supabase, selectedLeads, nextStatus, currentUserId);
      }
      setSelectedIds(new Set());
    } catch (err) {
      setLeads(prev);
      setErrorMsg(err instanceof Error ? err.message : 'Mass update failed.');
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleMassDelete() {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    if (!confirm(`Delete ${ids.length} selected lead(s) permanently?`)) return;
    setBulkBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from('leads').delete().in('id', ids);
      if (error) throw error;
      invalidateActivityRelationsCache();
      setLeads((cur) => cur.filter((l) => !selectedIds.has(l.id)));
      setSelectedIds(new Set());
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Mass delete failed.');
    } finally {
      setBulkBusy(false);
    }
  }

  function toggleSort(key: LeadSortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  }

  const presetCounts = useMemo(() => {
    let open = 0;
    let converted = 0;
    let mine = 0;
    for (const l of leads) {
      if (l.status === 'Converted') converted += 1;
      else if (l.status !== 'Dead' && l.status !== 'Recycled') open += 1;
      if (currentUserId && l.assigned_user_id === currentUserId) mine += 1;
    }
    return { ALL: leads.length, OPEN: open, CONVERTED: converted, MINE: mine };
  }, [leads, currentUserId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = leads.filter((l) => {
      if (preset === 'OPEN' && (l.status === 'Converted' || l.status === 'Dead' || l.status === 'Recycled')) {
        return false;
      }
      if (preset === 'CONVERTED' && l.status !== 'Converted') return false;
      if (preset === 'MINE' && (!currentUserId || l.assigned_user_id !== currentUserId)) return false;

      const matchesStatus = statusFilter === 'ALL' || l.status === statusFilter;
      const matchesQuery =
        !q ||
        `${l.first_name} ${l.last_name}`.toLowerCase().includes(q) ||
        (l.company || '').toLowerCase().includes(q) ||
        (l.email || '').toLowerCase().includes(q) ||
        (l.phone || '').toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });

    const mult = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortKey === 'name') {
        return `${a.first_name} ${a.last_name}`.localeCompare(`${b.first_name} ${b.last_name}`) * mult;
      }
      if (sortKey === 'company') {
        return (a.company || '').localeCompare(b.company || '') * mult;
      }
      if (sortKey === 'status') {
        return a.status.localeCompare(b.status) * mult;
      }
      if (sortKey === 'source') {
        return a.source.localeCompare(b.source) * mult;
      }
      if (sortKey === 'amount') {
        return (Number(a.opportunity_amount || 0) - Number(b.opportunity_amount || 0)) * mult;
      }
      return (new Date(a.created_at).getTime() - new Date(b.created_at).getTime()) * mult;
    });
  }, [leads, preset, currentUserId, statusFilter, query, sortKey, sortDir]);

  const allVisibleSelected =
    filtered.length > 0 && filtered.every((l) => selectedIds.has(l.id));

  function toggleSelectAll() {
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((l) => l.id)));
    }
  }

  function toggleSelectRow(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleExportCsv() {
    const headers = ['First Name', 'Last Name', 'Company', 'Email', 'Phone', 'Status', 'Source', 'Amount'];
    const escape = (v: string | number | null | undefined) =>
      `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = filtered.map((l) =>
      [l.first_name, l.last_name, l.company, l.email, l.phone, l.status, l.source, l.opportunity_amount]
        .map(escape)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `crm-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImportCsv(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);
      if (lines.length < 2) {
        setErrorMsg('CSV file must include a header row and at least 1 lead.');
        return;
      }

      const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, '').toLowerCase());
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const rows = lines.slice(1).map((line) => {
        const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
        const get = (names: string[]) => {
          const idx = headers.findIndex((h) => names.includes(h));
          return idx >= 0 ? cols[idx] || '' : '';
        };
        const last = get(['last name', 'lastname', 'last_name', 'name']) || 'Lead';
        return {
          first_name: get(['first name', 'firstname', 'first_name']),
          last_name: last,
          company: get(['company']) || null,
          email: get(['email']) || null,
          phone: get(['phone', 'whatsapp']) || null,
          status: 'New' as LeadStatus,
          source: 'Other' as LeadSource,
          opportunity_amount: Number(get(['amount', 'opportunity_amount']) || 0) || 0,
          created_by: user?.id ?? null,
          assigned_user_id: user?.id ?? null,
        };
      });

      const { error } = await supabase.from('leads').insert(rows);
      if (error) throw error;
      await fetchLeads(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'CSV import failed.');
    }
  }

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-800">Leads</h1>
          <p className="text-xs text-slate-500">
            Manage incoming prospects, track status, and convert to Opportunities
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded border border-slate-300 bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`px-2.5 py-1.5 text-xs font-medium flex items-center gap-1 ${
                viewMode === 'list' ? 'bg-[#337ab7] text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <LayoutList className="h-3.5 w-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`px-2.5 py-1.5 text-xs font-medium flex items-center gap-1 ${
                viewMode === 'kanban' ? 'bg-[#337ab7] text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Kanban className="h-3.5 w-3.5" />
              Kanban
            </button>
          </div>
          <label className="inline-flex items-center gap-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium px-3 py-2 rounded transition-colors cursor-pointer">
            <Upload className="h-3.5 w-3.5" />
            Import CSV
            <input type="file" accept=".csv,text/csv" onChange={handleImportCsv} className="hidden" />
          </label>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs font-medium px-3 py-2 rounded transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-medium px-3 py-2 rounded transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            Create Lead
          </button>
        </div>
      </div>

      {/* EspoCRM Preset Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'ALL', label: 'All' },
            { id: 'OPEN', label: 'Open' },
            { id: 'CONVERTED', label: 'Converted' },
            { id: 'MINE', label: 'Only My' },
          ] as const
        ).map((item) => {
          const active = preset === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setPreset(item.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#286090] text-white border-[#286090]'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {item.label}
              <span
                className={`text-[10px] px-1.5 rounded-full ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {presetCounts[item.id]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filters Bar */}
      <div className="bg-white border border-slate-200 rounded-md p-3 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-2.5 top-2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by name, company, email, phone..."
            className="w-full pl-8 pr-3 py-1.5 text-sm border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-[#337ab7]/30"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="text-sm border border-slate-200 rounded px-2.5 py-1.5 bg-white"
        >
          <option value="ALL">All Statuses</option>
          {LEAD_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Mass Actions Bar */}
      {selectedIds.size > 0 && viewMode === 'list' && (
        <div className="animate-popover-in bg-[#eef4fb] border border-[#bfd5ec] rounded-md px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[#1f4e78]">
            {selectedIds.size} lead{selectedIds.size > 1 ? 's' : ''} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <select
              defaultValue=""
              disabled={bulkBusy}
              onChange={(e) => {
                if (e.target.value) {
                  void handleMassStatusUpdate(e.target.value as LeadStatus);
                  e.target.value = '';
                }
              }}
              className="text-xs border border-[#bfd5ec] bg-white rounded px-2 py-1 text-slate-700"
            >
              <option value="" disabled>
                Mass Update Status...
              </option>
              {LEAD_STATUSES.map((s) => (
                <option key={s} value={s}>
                  Set Status: {s}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleMassDelete()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-medium cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Selected
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="text-slate-600 hover:text-slate-900 px-1.5 py-1 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center justify-between gap-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded p-3">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </span>
          <button type="button" onClick={() => fetchLeads(false)} className="underline font-medium">
            Retry
          </button>
        </div>
      )}

      {status === 'loading' ? (
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden animate-pulse">
          <div className="h-10 bg-slate-50 border-b border-slate-200 px-4 flex items-center gap-6">
            <div className="h-3 w-32 rounded bg-slate-200" />
            <div className="h-3 w-24 rounded bg-slate-200" />
            <div className="h-3 w-20 rounded bg-slate-200" />
            <div className="h-3 w-20 rounded bg-slate-200 ml-auto" />
          </div>
          <div className="divide-y divide-slate-100">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="px-4 py-3 flex items-center gap-6">
                <div className="h-3.5 w-40 rounded bg-slate-200/80" />
                <div className="h-3.5 w-28 rounded bg-slate-200/60" />
                <div className="h-5 w-20 rounded bg-slate-200/70" />
                <div className="h-3.5 w-16 rounded bg-slate-200/60 ml-auto" />
              </div>
            ))}
          </div>
        </div>
      ) : viewMode === 'list' ? (
        <div className="bg-white border border-slate-200 rounded-md shadow-xs overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-2.5 pl-4 pr-2 w-8">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                    aria-label="Select all leads"
                    className="rounded border-slate-300"
                  />
                </th>
                <th className="py-2.5 px-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('name')}
                    className="inline-flex items-center gap-1 hover:text-[#286090] uppercase cursor-pointer"
                  >
                    Name <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('company')}
                    className="inline-flex items-center gap-1 hover:text-[#286090] uppercase cursor-pointer"
                  >
                    Company <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('status')}
                    className="inline-flex items-center gap-1 hover:text-[#286090] uppercase cursor-pointer"
                  >
                    Status <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('source')}
                    className="inline-flex items-center gap-1 hover:text-[#286090] uppercase cursor-pointer"
                  >
                    Source <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3">Contact</th>
                <th className="py-2.5 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('amount')}
                    className="inline-flex items-center gap-1 hover:text-[#286090] uppercase cursor-pointer"
                  >
                    Amount <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-xs text-slate-400">
                    No leads match your filters.
                  </td>
                </tr>
              ) : (
                filtered.map((lead) => (
                  <tr
                    key={lead.id}
                    className={`hover:bg-slate-50/80 ${selectedIds.has(lead.id) ? 'bg-[#eef4fb]/50' : ''}`}
                  >
                    <td className="py-2.5 pl-4 pr-2">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(lead.id)}
                        onChange={() => toggleSelectRow(lead.id)}
                        aria-label={`Select ${lead.first_name} ${lead.last_name}`}
                        className="rounded border-slate-300"
                      />
                    </td>
                    <td className="py-2.5 px-3 font-medium">
                      <Link href={`/leads/${lead.id}`} className="text-[#337ab7] hover:underline">
                        {lead.first_name} {lead.last_name}
                      </Link>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{lead.company || '—'}</td>
                    <td className="py-2.5 px-3">
                      <select
                        value={lead.status}
                        onChange={(e) => handleStatusChange(lead.id, e.target.value as LeadStatus)}
                        className={`text-xs font-medium px-2 py-0.5 rounded border cursor-pointer ${
                          LEAD_STATUS_COLORS[lead.status]
                        }`}
                      >
                        {LEAD_STATUSES.map((s) => (
                          <option key={s} value={s} className="bg-white text-slate-800">
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 text-xs">{lead.source}</td>
                    <td className="py-2.5 px-3 text-xs text-slate-600 space-y-0.5">
                      {lead.email && (
                        <div className="flex items-center gap-1">
                          <Mail className="h-3 w-3 text-slate-400" />
                          <span>{lead.email}</span>
                        </div>
                      )}
                      {lead.phone && (
                        <div className="flex items-center gap-1">
                          <Phone className="h-3 w-3 text-slate-400" />
                          <span>{lead.phone}</span>
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs text-slate-700">
                      ${Number(lead.opportunity_amount || 0).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(lead.id)}
                        className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        /* Kanban View */
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-6 gap-3 overflow-x-auto">
          {LEAD_STATUSES.map((colStatus) => {
            const colLeads = filtered.filter((l) => l.status === colStatus);
            const isDropTarget = dragOverStatus === colStatus;
            return (
              <div
                key={colStatus}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverStatus !== colStatus) setDragOverStatus(colStatus);
                }}
                onDragLeave={() => setDragOverStatus(null)}
                onDrop={(e) => {
                  setDragOverStatus(null);
                  const id = e.dataTransfer.getData('text/plain');
                  if (id) handleStatusChange(id, colStatus);
                }}
                className={`border rounded-md p-2.5 min-h-[360px] flex flex-col gap-2 transition-colors ${
                  isDropTarget
                    ? 'bg-[#e8f1fb] border-[#286090] ring-2 ring-[#286090]/20'
                    : 'bg-slate-100/80 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between pb-1.5 border-b border-slate-200">
                  <span className="text-xs font-semibold text-slate-700">{colStatus}</span>
                  <span className="text-[11px] bg-white px-1.5 py-0.5 rounded border border-slate-200 text-slate-600">
                    {colLeads.length}
                  </span>
                </div>
                <div className="space-y-2 flex-1">
                  {colLeads.map((lead) => (
                    <div
                      key={lead.id}
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData('text/plain', lead.id)}
                      className="bg-white border border-slate-200 rounded p-2.5 shadow-xs cursor-grab active:cursor-grabbing hover:border-[#337ab7]"
                    >
                      <Link
                        href={`/leads/${lead.id}`}
                        className="text-sm font-medium text-[#337ab7] hover:underline block truncate"
                      >
                        {lead.first_name} {lead.last_name}
                      </Link>
                      {lead.company && (
                        <p className="text-xs text-slate-500 truncate mt-0.5">{lead.company}</p>
                      )}
                      <div className="flex items-center justify-between mt-2 text-[11px] text-slate-400">
                        <span>{lead.source}</span>
                        <span className="font-mono text-slate-600">
                          ${Number(lead.opportunity_amount || 0).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Lead Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h2 className="text-sm font-semibold text-slate-800">Create Lead</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">First Name</label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Last Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Phone / WhatsApp</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Company</label>
                  <input
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Opportunity Amount ($)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={leadStatus}
                    onChange={(e) => setLeadStatus(e.target.value as LeadStatus)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    {LEAD_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Source</label>
                  <select
                    value={source}
                    onChange={(e) => setSource(e.target.value as LeadSource)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    {LEAD_SOURCES.map((s) => (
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
                    Marketing Campaign
                  </label>
                  <select
                    value={campaignId}
                    onChange={(e) => setCampaignId(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="">None</option>
                    {campaigns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Assigned Owner
                  </label>
                  <select
                    value={assignedUserId}
                    onChange={(e) => setAssignedUserId(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="">Assign to me</option>
                    {profiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.full_name || p.email}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium bg-[#337ab7] hover:bg-[#286090] text-white rounded disabled:opacity-50"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Lead
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function LeadsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-slate-500">Loading Leads...</div>
      }
    >
      <LeadsContent />
    </Suspense>
  );
}
