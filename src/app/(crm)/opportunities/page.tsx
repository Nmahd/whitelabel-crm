'use client';

import { useEffect, useState, useCallback, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useRealtimeRefresh } from '@/lib/supabase/use-realtime';
import { invalidateActivityRelationsCache } from '@/lib/crm-relations';
import { syncOpportunityStageChange } from '@/lib/crm-sync';
import {
  OPPORTUNITY_STAGES,
  OPPORTUNITY_STAGE_COLORS,
  OPPORTUNITY_STAGE_PROBABILITY,
  type Account,
  type Contact,
  type Opportunity,
  type OpportunityStage,
  type Profile,
} from '@/types/crm';
import DueDateBadge from '@/components/crm/DueDateBadge';
import { Plus, LayoutList, Kanban, Loader2, AlertCircle, X, Trash2, Search, SlidersHorizontal } from 'lucide-react';

type OppPreset = 'ALL' | 'OPEN' | 'WON' | 'MINE';

type AccountOption = Pick<Account, 'id' | 'name'>;
type ContactOption = Pick<Contact, 'id' | 'first_name' | 'last_name' | 'account_id'>;
type ProfileLite = Pick<Profile, 'id' | 'full_name' | 'email'>;

function OpportunitiesContent() {
  const searchParams = useSearchParams();
  const [opps, setOpps] = useState<Opportunity[]>([]);
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [contacts, setContacts] = useState<ContactOption[]>([]);
  const [profiles, setProfiles] = useState<ProfileLite[]>([]);
  const [status, setStatus] = useState<'loading' | 'idle' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban');
  const [preset, setPreset] = useState<OppPreset>('ALL');
  const [query, setQuery] = useState('');
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<OpportunityStage | null>(null);
  const [fieldsMenuOpen, setFieldsMenuOpen] = useState(false);
  const [cardFields, setCardFields] = useState({
    account: true,
    contact: true,
    amount: true,
    closeDate: true,
  });
  const [modalOpen, setModalOpen] = useState(searchParams.get('new') === '1');
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [accountId, setAccountId] = useState('');
  const [contactId, setContactId] = useState('');
  const [assignedUserId, setAssignedUserId] = useState('');
  const [stage, setStage] = useState<OpportunityStage>('Prospecting');
  const [amount, setAmount] = useState('');
  const [closeDate, setCloseDate] = useState('');
  const [description, setDescription] = useState('');

  const fetchOpps = useCallback(async (silent = false) => {
    if (!silent) setStatus('loading');
    setErrorMsg('');
    try {
      const supabase = createClient();
      const [oppsRes, accountsRes, contactsRes, profilesRes] = await Promise.all([
        supabase
          .from('opportunities')
          .select('*, account:accounts(id, name), contact:contacts(id, first_name, last_name)')
          .order('created_at', { ascending: false })
          .limit(200),
        supabase.from('accounts').select('id, name').order('name', { ascending: true }).limit(250),
        supabase
          .from('contacts')
          .select('id, first_name, last_name, account_id')
          .order('last_name', { ascending: true })
          .limit(250),
        supabase.from('profiles').select('id, full_name, email').order('full_name', { ascending: true }).limit(100),
      ]);
      if (oppsRes.error) throw oppsRes.error;
      if (accountsRes.error) throw accountsRes.error;
      if (contactsRes.error) throw contactsRes.error;
      if (profilesRes.error) throw profilesRes.error;

      setOpps((oppsRes.data as unknown as Opportunity[]) || []);
      setAccounts((accountsRes.data as AccountOption[]) || []);
      setContacts((contactsRes.data as ContactOption[]) || []);
      setProfiles((profilesRes.data as ProfileLite[]) || []);
      setStatus('idle');
    } catch (err) {
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load opportunities.');
    }
  }, []);

  const handleRealtimeOpps = useCallback(() => {
    void fetchOpps(true);
  }, [fetchOpps]);

  useRealtimeRefresh({
    tables: ['opportunities'],
    onRefresh: handleRealtimeOpps,
    channelKey: 'opportunities-page',
  });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const [oppsRes, accountsRes, contactsRes, profilesRes, userRes] = await Promise.all([
          supabase
            .from('opportunities')
            .select('*, account:accounts(id, name), contact:contacts(id, first_name, last_name)')
            .order('created_at', { ascending: false })
            .limit(200),
          supabase.from('accounts').select('id, name').order('name', { ascending: true }).limit(250),
          supabase
            .from('contacts')
            .select('id, first_name, last_name, account_id')
            .order('last_name', { ascending: true })
            .limit(250),
          supabase.from('profiles').select('id, full_name, email').order('full_name', { ascending: true }).limit(100),
          supabase.auth.getUser(),
        ]);
        if (!active) return;
        if (oppsRes.error) throw oppsRes.error;
        if (accountsRes.error) throw accountsRes.error;
        if (contactsRes.error) throw contactsRes.error;
        if (profilesRes.error) throw profilesRes.error;

        setOpps((oppsRes.data as unknown as Opportunity[]) || []);
        setAccounts((accountsRes.data as AccountOption[]) || []);
        setContacts((contactsRes.data as ContactOption[]) || []);
        setProfiles((profilesRes.data as ProfileLite[]) || []);
        setCurrentUserId(userRes.data.user?.id ?? null);
        setStatus('idle');
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load opportunities.');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Cascading contact options based on selected account
  const filteredContacts = accountId
    ? contacts.filter((c) => c.account_id === accountId)
    : contacts;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const { error } = await supabase.from('opportunities').insert({
        name: name.trim(),
        account_id: accountId || null,
        contact_id: contactId || null,
        stage,
        amount: amount ? Number(amount) : 0,
        probability: OPPORTUNITY_STAGE_PROBABILITY[stage],
        close_date: closeDate || null,
        description: description.trim() || null,
        created_by: user?.id ?? null,
        assigned_user_id: assignedUserId || user?.id || null,
      });
      if (error) throw error;
      invalidateActivityRelationsCache();
      setName('');
      setAccountId('');
      setContactId('');
      setAssignedUserId('');
      setAmount('');
      setCloseDate('');
      setDescription('');
      setModalOpen(false);
      await fetchOpps(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create opportunity.');
    } finally {
      setSaving(false);
    }
  }

  async function handleStageChange(id: string, nextStage: OpportunityStage) {
    const nextProb = OPPORTUNITY_STAGE_PROBABILITY[nextStage];
    const prev = opps;
    setErrorMsg('');
    setOpps((cur) =>
      cur.map((o) => (o.id === id ? { ...o, stage: nextStage, probability: nextProb } : o))
    );
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('opportunities')
        .update({ stage: nextStage, probability: nextProb })
        .eq('id', id);
      if (error) throw error;
      await syncOpportunityStageChange(supabase, id, nextStage);
    } catch (err) {
      setOpps(prev);
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update stage.');
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this opportunity?')) return;
    const supabase = createClient();
    const { error } = await supabase.from('opportunities').delete().eq('id', id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    invalidateActivityRelationsCache();
    setOpps((cur) => cur.filter((o) => o.id !== id));
  }

  const presetCounts = useMemo(() => {
    let open = 0;
    let won = 0;
    let mine = 0;
    for (const o of opps) {
      if (o.stage === 'Closed Won') won += 1;
      else if (o.stage !== 'Closed Lost') open += 1;
      if (currentUserId && o.assigned_user_id === currentUserId) mine += 1;
    }
    return { ALL: opps.length, OPEN: open, WON: won, MINE: mine };
  }, [opps, currentUserId]);

  const filteredOpps = useMemo(() => {
    const q = query.trim().toLowerCase();
    return opps.filter((o) => {
      if (preset === 'OPEN' && (o.stage === 'Closed Won' || o.stage === 'Closed Lost')) return false;
      if (preset === 'WON' && o.stage !== 'Closed Won') return false;
      if (preset === 'MINE' && (!currentUserId || o.assigned_user_id !== currentUserId)) return false;
      if (!q) return true;
      return (
        o.name.toLowerCase().includes(q) ||
        (o.account?.name || '').toLowerCase().includes(q) ||
        o.stage.toLowerCase().includes(q)
      );
    });
  }, [opps, preset, currentUserId, query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-800">Opportunities</h1>
          <p className="text-xs text-slate-500">Track deals across your sales pipeline</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {viewMode === 'kanban' && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setFieldsMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium px-2.5 py-1.5 rounded-md cursor-pointer"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Fields
              </button>
              {fieldsMenuOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setFieldsMenuOpen(false)} />
                  <div className="animate-popover-in absolute right-0 mt-1.5 w-44 bg-white border border-slate-200 rounded-lg shadow-xl p-2 z-20 text-xs space-y-1">
                    {(
                      [
                        { key: 'account', label: 'Account' },
                        { key: 'contact', label: 'Contact' },
                        { key: 'amount', label: 'Amount & Prob %' },
                        { key: 'closeDate', label: 'Close Date' },
                      ] as const
                    ).map((f) => (
                      <label
                        key={f.key}
                        className="flex items-center gap-2 px-2 py-1 rounded hover:bg-slate-50 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={cardFields[f.key]}
                          onChange={(e) =>
                            setCardFields((prev) => ({ ...prev, [f.key]: e.target.checked }))
                          }
                          className="rounded border-slate-300"
                        />
                        <span className="text-slate-700">{f.label}</span>
                      </label>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          <div className="inline-flex rounded-md border border-slate-300 bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`px-2.5 py-1.5 text-xs font-medium flex items-center gap-1 cursor-pointer ${
                viewMode === 'kanban' ? 'bg-[#286090] text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Kanban className="h-3.5 w-3.5" />
              Kanban
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`px-2.5 py-1.5 text-xs font-medium flex items-center gap-1 cursor-pointer ${
                viewMode === 'list' ? 'bg-[#286090] text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <LayoutList className="h-3.5 w-3.5" />
              List
            </button>
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 bg-[#286090] hover:bg-[#204d74] text-white text-xs font-medium px-3 py-2 rounded-md cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Create Opportunity
          </button>
        </div>
      </div>

      {/* EspoCRM Preset Pills + Quick Search */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'ALL', label: 'All' },
              { id: 'OPEN', label: 'Open' },
              { id: 'WON', label: 'Won' },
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
            placeholder="Filter opportunities..."
            className="w-full h-[30px] pl-8 pr-3 text-xs bg-white border border-slate-200 rounded-md focus:border-[#286090]"
          />
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center justify-between gap-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded p-3">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </span>
          <button type="button" onClick={() => fetchOpps(false)} className="underline font-medium">
            Retry
          </button>
        </div>
      )}

      {status === 'loading' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-6 gap-3 animate-pulse">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="bg-white border border-slate-200 rounded-md p-3 h-[340px] space-y-2.5">
              <div className="h-4 w-24 bg-slate-200 rounded" />
              <div className="h-20 bg-slate-100 rounded" />
              <div className="h-20 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      ) : viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-6 gap-3">
          {OPPORTUNITY_STAGES.map((colStage) => {
            const colOpps = filteredOpps.filter((o) => o.stage === colStage);
            const colSum = colOpps.reduce((s, o) => s + Number(o.amount || 0), 0);
            const isDropTarget = dragOverStage === colStage;
            return (
              <div
                key={colStage}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverStage !== colStage) setDragOverStage(colStage);
                }}
                onDragLeave={() => setDragOverStage(null)}
                onDrop={(e) => {
                  setDragOverStage(null);
                  const id = e.dataTransfer.getData('text/plain');
                  if (id) handleStageChange(id, colStage);
                }}
                className={`border rounded-md p-2.5 min-h-[380px] flex flex-col gap-2 transition-colors ${
                  isDropTarget
                    ? 'bg-[#e8f1fb] border-[#286090] ring-2 ring-[#286090]/20'
                    : 'bg-slate-100/80 border-slate-200'
                }`}
              >
                <div className="pb-1.5 border-b border-slate-200">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">{colStage}</span>
                    <span className="text-[11px] bg-white px-1.5 py-0.5 rounded border border-slate-200 text-slate-600">
                      {colOpps.length}
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                    ${colSum.toLocaleString()}
                  </p>
                </div>

                <div className="space-y-2 flex-1">
                  {colOpps.map((opp) => (
                    <div
                      key={opp.id}
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData('text/plain', opp.id)}
                      onDragEnd={() => setDragOverStage(null)}
                      className="bg-white border border-slate-200 rounded-md p-2.5 shadow-xs cursor-grab active:cursor-grabbing hover:border-[#286090] transition-colors"
                    >
                      <Link
                        href={`/opportunities/${opp.id}`}
                        className="text-sm font-medium text-[#286090] hover:underline block truncate"
                      >
                        {opp.name}
                      </Link>
                      {cardFields.account && opp.account && (
                        <Link
                          href={`/accounts/${opp.account.id}`}
                          className="text-xs text-slate-500 hover:text-[#286090] hover:underline block truncate mt-0.5"
                        >
                          {opp.account.name}
                        </Link>
                      )}
                      {cardFields.contact && opp.contact && (
                        <p className="text-[11px] text-slate-400 truncate">
                          {opp.contact.first_name} {opp.contact.last_name}
                        </p>
                      )}
                      {cardFields.amount && (
                        <div className="flex items-center justify-between mt-2 text-[11px] text-slate-500">
                          <span className="font-mono font-medium text-slate-700">
                            ${Number(opp.amount || 0).toLocaleString()}
                          </span>
                          <span>{opp.probability}%</span>
                        </div>
                      )}
                      {cardFields.closeDate && opp.close_date && (
                        <div className="mt-1.5">
                          <DueDateBadge
                            date={opp.close_date}
                            completed={opp.stage === 'Closed Won' || opp.stage === 'Closed Lost'}
                            showDate={false}
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-md shadow-xs overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-2.5 px-4">Name</th>
                <th className="py-2.5 px-4">Account</th>
                <th className="py-2.5 px-4">Contact</th>
                <th className="py-2.5 px-4">Stage</th>
                <th className="py-2.5 px-4">Close Date</th>
                <th className="py-2.5 px-4 text-right">Amount</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredOpps.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-400">
                    No opportunities match your filters.
                  </td>
                </tr>
              ) : (
                filteredOpps.map((opp) => (
                  <tr key={opp.id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-4 font-medium">
                      <Link
                        href={`/opportunities/${opp.id}`}
                        className="text-[#337ab7] hover:underline"
                      >
                        {opp.name}
                      </Link>
                    </td>
                    <td className="py-2.5 px-4">
                      {opp.account ? (
                        <Link
                          href={`/accounts/${opp.account.id}`}
                          className="text-[#337ab7] hover:underline"
                        >
                          {opp.account.name}
                        </Link>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">
                      {opp.contact ? `${opp.contact.first_name} ${opp.contact.last_name}` : '—'}
                    </td>
                    <td className="py-2.5 px-4">
                      <select
                        value={opp.stage}
                        onChange={(e) =>
                          handleStageChange(opp.id, e.target.value as OpportunityStage)
                        }
                        className={`text-xs font-medium px-2 py-0.5 rounded border ${
                          OPPORTUNITY_STAGE_COLORS[opp.stage]
                        }`}
                      >
                        {OPPORTUNITY_STAGES.map((s) => (
                          <option key={s} value={s} className="bg-white text-slate-800">
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-500">
                      <DueDateBadge
                        date={opp.close_date}
                        completed={opp.stage === 'Closed Won' || opp.stage === 'Closed Lost'}
                      />
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-700">
                      ${Number(opp.amount || 0).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(opp.id)}
                        className="text-slate-400 hover:text-rose-600 p-1"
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
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h2 className="text-sm font-semibold text-slate-800">Create Opportunity</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-3 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Opportunity Name *
                </label>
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
                    onChange={(e) => {
                      const nextAcc = e.target.value;
                      setAccountId(nextAcc);
                      if (
                        nextAcc &&
                        contactId &&
                        !contacts.some((c) => c.id === contactId && c.account_id === nextAcc)
                      ) {
                        setContactId('');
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
                    Primary Contact
                  </label>
                  <select
                    value={contactId}
                    onChange={(e) => setContactId(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="">
                      {accountId && filteredContacts.length === 0
                        ? 'No contacts in this company'
                        : 'Select contact'}
                    </option>
                    {filteredContacts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.first_name} {c.last_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Stage</label>
                  <select
                    value={stage}
                    onChange={(e) => setStage(e.target.value as OpportunityStage)}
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
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Close Date</label>
                  <input
                    type="date"
                    value={closeDate}
                    onChange={(e) => setCloseDate(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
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
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function OpportunitiesPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading...</div>}>
      <OpportunitiesContent />
    </Suspense>
  );
}
