'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { useRealtimeRefresh } from '@/lib/supabase/use-realtime';
import {
  CASE_STATUSES,
  CASE_TYPES,
  TASK_PRIORITIES,
  type Account,
  type CrmCase,
  type CaseStatus,
  type CaseType,
  type Profile,
  type TaskPriority,
} from '@/types/crm';
import { Plus, Loader2, AlertCircle, X, Trash2, Pencil, Search, CheckSquare, CheckCircle2 } from 'lucide-react';
import { convertCaseToTask, syncCaseStatusToTasks } from '@/lib/crm-sync';

type CasePreset = 'ALL' | 'OPEN' | 'CLOSED' | 'MINE';

const CASE_STATUS_COLORS: Record<CaseStatus, string> = {
  New: 'bg-sky-50 text-sky-700 border-sky-200',
  Assigned: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  Closed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  Duplicate: 'bg-slate-100 text-slate-600 border-slate-200',
};

const PRIORITY_COLORS: Record<TaskPriority, string> = {
  Low: 'bg-slate-100 text-slate-600 border-slate-200',
  Normal: 'bg-sky-50 text-sky-700 border-sky-200',
  High: 'bg-amber-50 text-amber-700 border-amber-200',
  Urgent: 'bg-rose-50 text-rose-700 border-rose-200',
};

type AccountOption = Pick<Account, 'id' | 'name'>;
type ProfileLite = Pick<Profile, 'id' | 'full_name' | 'email'>;

export default function CasesPage() {
  const [cases, setCases] = useState<CrmCase[]>([]);
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [profiles, setProfiles] = useState<ProfileLite[]>([]);
  const [status, setStatus] = useState<'loading' | 'idle' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [preset, setPreset] = useState<CasePreset>('ALL');
  const [query, setQuery] = useState('');
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [linkedCaseIds, setLinkedCaseIds] = useState<Set<string>>(new Set());
  const [convertingId, setConvertingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [accountId, setAccountId] = useState('');
  const [assignedUserId, setAssignedUserId] = useState('');
  const [caseStatus, setCaseStatus] = useState<CaseStatus>('New');
  const [priority, setPriority] = useState<TaskPriority>('Normal');
  const [caseType, setCaseType] = useState<CaseType>('Question');
  const [description, setDescription] = useState('');

  const fetchCases = useCallback(async (silent = false) => {
    if (!silent) setStatus('loading');
    setErrorMsg('');
    try {
      const supabase = createClient();
      const [casesRes, accRes, profRes, linkedTasksRes] = await Promise.all([
        supabase
          .from('cases')
          .select('*, account:accounts(id, name)')
          .order('created_at', { ascending: false }),
        supabase.from('accounts').select('id, name').order('name', { ascending: true }),
        supabase.from('profiles').select('id, full_name, email').order('full_name', { ascending: true }),
        supabase.from('tasks').select('case_id').not('case_id', 'is', null),
      ]);
      if (casesRes.error) throw casesRes.error;
      if (accRes.error) throw accRes.error;
      if (profRes.error) throw profRes.error;

      setCases((casesRes.data as unknown as CrmCase[]) || []);
      setAccounts((accRes.data as AccountOption[]) || []);
      setProfiles((profRes.data as ProfileLite[]) || []);
      if (!linkedTasksRes.error && linkedTasksRes.data) {
        setLinkedCaseIds(
          new Set(
            (linkedTasksRes.data as { case_id: string | null }[])
              .map((r) => r.case_id)
              .filter((id): id is string => Boolean(id))
          )
        );
      }
      setStatus('idle');
    } catch (err) {
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load cases.');
    }
  }, []);

  const handleRealtimeCases = useCallback(() => {
    void fetchCases(true);
  }, [fetchCases]);

  useRealtimeRefresh({
    tables: ['cases', 'tasks'],
    onRefresh: handleRealtimeCases,
    channelKey: 'cases-page',
  });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const [casesRes, accRes, profRes, userRes, linkedTasksRes] = await Promise.all([
          supabase
            .from('cases')
            .select('*, account:accounts(id, name)')
            .order('created_at', { ascending: false })
            .limit(200),
          supabase.from('accounts').select('id, name').order('name', { ascending: true }).limit(250),
          supabase.from('profiles').select('id, full_name, email').order('full_name', { ascending: true }).limit(100),
          supabase.auth.getUser(),
          supabase.from('tasks').select('case_id').not('case_id', 'is', null),
        ]);
        if (!active) return;
        if (casesRes.error) throw casesRes.error;
        if (accRes.error) throw accRes.error;
        if (profRes.error) throw profRes.error;

        setCases((casesRes.data as unknown as CrmCase[]) || []);
        setAccounts((accRes.data as AccountOption[]) || []);
        setProfiles((profRes.data as ProfileLite[]) || []);
        setCurrentUserId(userRes.data.user?.id ?? null);
        if (!linkedTasksRes.error && linkedTasksRes.data) {
          setLinkedCaseIds(
            new Set(
              (linkedTasksRes.data as { case_id: string | null }[])
                .map((r) => r.case_id)
                .filter((id): id is string => Boolean(id))
            )
          );
        }
        setStatus('idle');
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load cases.');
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
    setAssignedUserId('');
    setCaseStatus('New');
    setPriority('Normal');
    setCaseType('Question');
    setDescription('');
    setModalOpen(true);
  }

  function openEditModal(c: CrmCase) {
    setEditingId(c.id);
    setName(c.name);
    setAccountId(c.account_id || '');
    setAssignedUserId(c.assigned_user_id || '');
    setCaseStatus(c.status);
    setPriority(c.priority);
    setCaseType(c.type);
    setDescription(c.description || '');
    setModalOpen(true);
  }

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
          .from('cases')
          .update({
            name: name.trim(),
            account_id: accountId || null,
            assigned_user_id: assignedUserId || null,
            status: caseStatus,
            priority,
            type: caseType,
            description: description.trim() || null,
          })
          .eq('id', editingId);
        if (error) throw error;
        await syncCaseStatusToTasks(supabase, editingId, caseStatus);
      } else {
        const { error } = await supabase.from('cases').insert({
          name: name.trim(),
          account_id: accountId || null,
          status: caseStatus,
          priority,
          type: caseType,
          description: description.trim() || null,
          created_by: user?.id ?? null,
          assigned_user_id: assignedUserId || user?.id || null,
        });
        if (error) throw error;
      }

      setModalOpen(false);
      setEditingId(null);
      await fetchCases(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : editingId
          ? 'Failed to update case.'
          : 'Failed to create case.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(id: string, next: CaseStatus) {
    const prev = cases;
    setCases((cur) => cur.map((c) => (c.id === id ? { ...c, status: next } : c)));
    const supabase = createClient();
    const { error } = await supabase.from('cases').update({ status: next }).eq('id', id);
    if (error) {
      setCases(prev);
      setErrorMsg(error.message);
      return;
    }
    try {
      await syncCaseStatusToTasks(supabase, id, next);
    } catch {
      // Non-fatal if DB trigger already synced
    }
  }

  async function handleConvertToTask(c: CrmCase) {
    setConvertingId(c.id);
    setErrorMsg('');
    setNotice(null);
    try {
      const supabase = createClient();
      const { alreadyExisted } = await convertCaseToTask(supabase, c, currentUserId);
      setLinkedCaseIds((cur) => new Set(cur).add(c.id));
      setNotice(
        alreadyExisted
          ? `Task is already synced for "${c.name}".`
          : `Converted "${c.name}" to a synced CRM Task.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to convert case to task.');
    } finally {
      setConvertingId(null);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this case?')) return;
    const supabase = createClient();
    const { error } = await supabase.from('cases').delete().eq('id', id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setCases((cur) => cur.filter((c) => c.id !== id));
  }

  const profileMap = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles]);

  const presetCounts = useMemo(() => {
    let open = 0;
    let closed = 0;
    let mine = 0;
    for (const c of cases) {
      if (c.status === 'Closed' || c.status === 'Rejected' || c.status === 'Duplicate') {
        closed += 1;
      } else {
        open += 1;
      }
      if (currentUserId && c.assigned_user_id === currentUserId) mine += 1;
    }
    return { ALL: cases.length, OPEN: open, CLOSED: closed, MINE: mine };
  }, [cases, currentUserId]);

  const filteredCases = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cases.filter((c) => {
      const isClosed = c.status === 'Closed' || c.status === 'Rejected' || c.status === 'Duplicate';
      if (preset === 'OPEN' && isClosed) return false;
      if (preset === 'CLOSED' && !isClosed) return false;
      if (preset === 'MINE' && (!currentUserId || c.assigned_user_id !== currentUserId)) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.account?.name || '').toLowerCase().includes(q) ||
        c.status.toLowerCase().includes(q) ||
        c.priority.toLowerCase().includes(q)
      );
    });
  }, [cases, preset, currentUserId, query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-800">Cases</h1>
          <p className="text-xs text-slate-500">Client support tickets &amp; service requests</p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 bg-[#286090] hover:bg-[#204d74] text-white text-xs font-medium px-3 py-2 rounded-md cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Create Case
        </button>
      </div>

      {/* EspoCRM Preset Pills + Search */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'ALL', label: 'All' },
              { id: 'OPEN', label: 'Open' },
              { id: 'CLOSED', label: 'Closed' },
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

        <div className="relative w-full sm:w-64">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter cases..."
            className="w-full h-[30px] pl-8 pr-3 text-xs bg-white border border-slate-200 rounded-md focus:border-[#286090]"
          />
        </div>
      </div>

      {notice && (
        <div className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded p-3">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {notice}
          </span>
          <button type="button" onClick={() => setNotice(null)} className="text-emerald-700">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center justify-between gap-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded p-3">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </span>
          <button type="button" onClick={() => fetchCases(false)} className="underline font-medium">
            Retry
          </button>
        </div>
      )}

      {status === 'loading' ? (
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden animate-pulse">
          <div className="h-10 bg-slate-50 border-b border-slate-200 px-4 flex items-center gap-6">
            <div className="h-3 w-32 bg-slate-200 rounded" />
            <div className="h-3 w-24 bg-slate-200 rounded" />
            <div className="h-3 w-20 bg-slate-200 rounded ml-auto" />
          </div>
          <div className="divide-y divide-slate-100">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="px-4 py-3 flex items-center gap-6">
                <div className="h-3.5 w-44 bg-slate-200/80 rounded" />
                <div className="h-5 w-20 bg-slate-200/60 rounded" />
                <div className="h-3.5 w-24 bg-slate-200/60 rounded ml-auto" />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-md shadow-xs overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-2.5 px-4">Subject</th>
                <th className="py-2.5 px-4">Account</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Priority / Type</th>
                <th className="py-2.5 px-4">Owner</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCases.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-slate-400">
                    No cases match your filters.
                  </td>
                </tr>
              ) : (
                filteredCases.map((c) => {
                  const owner = c.assigned_user_id ? profileMap.get(c.assigned_user_id) : null;
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-4 font-medium text-slate-800">{c.name}</td>
                      <td className="py-2.5 px-4 text-xs">
                        {c.account ? (
                          <Link
                            href={`/accounts/${c.account.id}`}
                            className="text-[#286090] hover:underline font-medium"
                          >
                            {c.account.name}
                          </Link>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4">
                        <select
                          value={c.status}
                          onChange={(e) => handleStatusChange(c.id, e.target.value as CaseStatus)}
                          className={`text-xs font-medium border rounded px-2 py-0.5 cursor-pointer ${
                            CASE_STATUS_COLORS[c.status]
                          }`}
                        >
                          {CASE_STATUSES.map((s) => (
                            <option key={s} value={s} className="bg-white text-slate-800">
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-4 text-xs">
                        <span
                          className={`inline-block text-[11px] font-medium px-2 py-0.5 rounded border mr-1.5 ${
                            PRIORITY_COLORS[c.priority]
                          }`}
                        >
                          {c.priority}
                        </span>
                        <span className="text-slate-500">{c.type}</span>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">
                        {owner ? owner.full_name || owner.email : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        {linkedCaseIds.has(c.id) ? (
                          <Link
                            href="/tasks"
                            title="Synced with CRM Task"
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded mr-1.5"
                          >
                            <CheckSquare className="h-3 w-3" />
                            Task Synced
                          </Link>
                        ) : (
                          <button
                            type="button"
                            disabled={convertingId === c.id}
                            onClick={() => handleConvertToTask(c)}
                            title="Convert to synced Task"
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#286090] hover:bg-sky-50 border border-sky-200 px-2 py-0.5 rounded mr-1.5 disabled:opacity-50 cursor-pointer"
                          >
                            {convertingId === c.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <CheckSquare className="h-3 w-3" />
                            )}
                            Convert to Task
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditModal(c)}
                          title="Edit case"
                          className="text-slate-400 hover:text-[#337ab7] p-1 mr-1"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(c.id)}
                          title="Delete case"
                          className="text-slate-400 hover:text-rose-600 p-1"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h2 className="text-sm font-semibold text-slate-800">
                {editingId ? 'Edit Case' : 'Create Case'}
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
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Subject *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Account (Company)
                  </label>
                  <select
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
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
                    Assigned Owner
                  </label>
                  <select
                    value={assignedUserId}
                    onChange={(e) => setAssignedUserId(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="">{editingId ? 'Unassigned' : 'Assign to me'}</option>
                    {profiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.full_name || p.email}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={caseStatus}
                    onChange={(e) => setCaseStatus(e.target.value as CaseStatus)}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    {CASE_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    {TASK_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Type</label>
                  <select
                    value={caseType}
                    onChange={(e) => setCaseType(e.target.value as CaseType)}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    {CASE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded"
                />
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
                  {editingId ? 'Update' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
