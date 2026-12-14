'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { useRealtimeRefresh } from '@/lib/supabase/use-realtime';
import { downloadCsvFile } from '@/lib/csv-utils';
import type { Campaign, TargetList, TargetListEntry } from '@/types/crm';
import {
  Plus,
  Loader2,
  AlertCircle,
  X,
  Trash2,
  ListChecks,
  UserPlus,
  Download,
  Megaphone,
  CheckCircle2,
  Ban,
} from 'lucide-react';

interface EntityOption {
  id: string;
  label: string;
  email: string | null;
  type: 'Lead' | 'Contact' | 'Account';
  href: string;
}

export default function TargetListsPage() {
  const [lists, setLists] = useState<TargetList[]>([]);
  const [entries, setEntries] = useState<TargetListEntry[]>([]);
  const [campaigns, setCampaigns] = useState<Pick<Campaign, 'id' | 'name'>[]>([]);
  const [entities, setEntities] = useState<EntityOption[]>([]);
  const [selectedListId, setSelectedListId] = useState<string | null>(null);
  const [status, setStatus] = useState<'loading' | 'idle' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  // Create Target List modal
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('General');
  const [campaignId, setCampaignId] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  // Add Member controls
  const [memberType, setMemberType] = useState<'Lead' | 'Contact' | 'Account'>('Lead');
  const [memberEntityId, setMemberEntityId] = useState('');
  const [addingMember, setAddingMember] = useState(false);

  const fetchAll = useCallback(async (silent = false) => {
    if (!silent) setStatus('loading');
    setErrorMsg('');
    try {
      const supabase = createClient();
      const [listsRes, entriesRes, campRes, leadsRes, contactsRes, accountsRes] = await Promise.all([
        supabase
          .from('target_lists')
          .select('*, campaign:campaigns(id, name)')
          .order('created_at', { ascending: false }),
        supabase.from('target_list_entries').select('*').order('created_at', { ascending: false }),
        supabase.from('campaigns').select('id, name').order('name', { ascending: true }),
        supabase.from('leads').select('id, first_name, last_name, company, email').limit(300),
        supabase.from('contacts').select('id, first_name, last_name, email').limit(300),
        supabase.from('accounts').select('id, name, email').limit(300),
      ]);

      if (listsRes.error) throw listsRes.error;
      if (entriesRes.error) throw entriesRes.error;

      const loadedLists = (listsRes.data as unknown as TargetList[]) || [];
      setLists(loadedLists);
      setEntries((entriesRes.data as TargetListEntry[]) || []);
      setCampaigns((campRes.data as Pick<Campaign, 'id' | 'name'>[]) || []);

      const pool: EntityOption[] = [
        ...((leadsRes.data || []) as {
          id: string;
          first_name: string;
          last_name: string;
          company: string | null;
          email: string | null;
        }[]).map((l) => ({
          id: l.id,
          label: `${l.first_name} ${l.last_name}`.trim() || l.company || 'Lead',
          email: l.email,
          type: 'Lead' as const,
          href: `/leads/${l.id}`,
        })),
        ...((contactsRes.data || []) as {
          id: string;
          first_name: string;
          last_name: string;
          email: string | null;
        }[]).map((c) => ({
          id: c.id,
          label: `${c.first_name} ${c.last_name}`.trim() || 'Contact',
          email: c.email,
          type: 'Contact' as const,
          href: `/contacts/${c.id}`,
        })),
        ...((accountsRes.data || []) as { id: string; name: string; email: string | null }[]).map(
          (a) => ({
            id: a.id,
            label: a.name,
            email: a.email,
            type: 'Account' as const,
            href: `/accounts/${a.id}`,
          })
        ),
      ];
      setEntities(pool);
      setSelectedListId((cur) => cur || loadedLists[0]?.id || null);
      setStatus('idle');
    } catch (err) {
      if (!silent) setStatus('error');
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to load target lists. Make sure migration 018 has been applied.'
      );
    }
  }, []);

  const handleRealtime = useCallback(() => {
    void fetchAll(true);
  }, [fetchAll]);

  useRealtimeRefresh({
    tables: ['target_lists', 'target_list_entries'],
    onRefresh: handleRealtime,
    channelKey: 'target-lists-page',
  });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const [listsRes, entriesRes, campRes, leadsRes, contactsRes, accountsRes] = await Promise.all([
          supabase
            .from('target_lists')
            .select('*, campaign:campaigns(id, name)')
            .order('created_at', { ascending: false }),
          supabase.from('target_list_entries').select('*').order('created_at', { ascending: false }),
          supabase.from('campaigns').select('id, name').order('name', { ascending: true }),
          supabase.from('leads').select('id, first_name, last_name, company, email').limit(300),
          supabase.from('contacts').select('id, first_name, last_name, email').limit(300),
          supabase.from('accounts').select('id, name, email').limit(300),
        ]);
        if (!active) return;
        if (listsRes.error) throw listsRes.error;
        if (entriesRes.error) throw entriesRes.error;

        const loadedLists = (listsRes.data as unknown as TargetList[]) || [];
        setLists(loadedLists);
        setEntries((entriesRes.data as TargetListEntry[]) || []);
        setCampaigns((campRes.data as Pick<Campaign, 'id' | 'name'>[]) || []);

        const pool: EntityOption[] = [
          ...((leadsRes.data || []) as {
            id: string;
            first_name: string;
            last_name: string;
            company: string | null;
            email: string | null;
          }[]).map((l) => ({
            id: l.id,
            label: `${l.first_name} ${l.last_name}`.trim() || l.company || 'Lead',
            email: l.email,
            type: 'Lead' as const,
            href: `/leads/${l.id}`,
          })),
          ...((contactsRes.data || []) as {
            id: string;
            first_name: string;
            last_name: string;
            email: string | null;
          }[]).map((c) => ({
            id: c.id,
            label: `${c.first_name} ${c.last_name}`.trim() || 'Contact',
            email: c.email,
            type: 'Contact' as const,
            href: `/contacts/${c.id}`,
          })),
          ...((accountsRes.data || []) as { id: string; name: string; email: string | null }[]).map(
            (a) => ({
              id: a.id,
              label: a.name,
              email: a.email,
              type: 'Account' as const,
              href: `/accounts/${a.id}`,
            })
          ),
        ];
        setEntities(pool);
        setSelectedListId((cur) => cur || loadedLists[0]?.id || null);
        setStatus('idle');
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Failed to load target lists. Make sure migration 018 has been applied.'
        );
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function handleCreateList(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setErrorMsg('');
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const { data, error } = await supabase
        .from('target_lists')
        .insert({
          name: name.trim(),
          category: category.trim() || 'General',
          campaign_id: campaignId || null,
          description: description.trim() || null,
          created_by: user?.id ?? null,
        })
        .select('id')
        .single();
      if (error) throw error;
      setName('');
      setCategory('General');
      setCampaignId('');
      setDescription('');
      setModalOpen(false);
      if (data?.id) setSelectedListId(data.id);
      await fetchAll(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create target list.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteList(id: string) {
    if (!confirm('Delete this target list and its memberships?')) return;
    const supabase = createClient();
    const { error } = await supabase.from('target_lists').delete().eq('id', id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setLists((cur) => cur.filter((l) => l.id !== id));
    if (selectedListId === id) setSelectedListId(null);
  }

  async function handleAddMember() {
    if (!selectedListId || !memberEntityId) return;
    setAddingMember(true);
    setErrorMsg('');
    setNotice(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.from('target_list_entries').upsert(
        {
          target_list_id: selectedListId,
          entity_type: memberType,
          entity_id: memberEntityId,
        },
        { onConflict: 'target_list_id,entity_type,entity_id' }
      );
      if (error) throw error;
      setMemberEntityId('');
      setNotice('Member synced to target list.');
      await fetchAll(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not add member.');
    } finally {
      setAddingMember(false);
    }
  }

  async function handleToggleOptOut(entry: TargetListEntry) {
    const next = !entry.opted_out;
    setEntries((cur) => cur.map((e) => (e.id === entry.id ? { ...e, opted_out: next } : e)));
    const supabase = createClient();
    const { error } = await supabase
      .from('target_list_entries')
      .update({ opted_out: next })
      .eq('id', entry.id);
    if (error) {
      setEntries((cur) => cur.map((e) => (e.id === entry.id ? { ...e, opted_out: !next } : e)));
      setErrorMsg(error.message);
    }
  }

  async function handleRemoveEntry(id: string) {
    const supabase = createClient();
    const { error } = await supabase.from('target_list_entries').delete().eq('id', id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setEntries((cur) => cur.filter((e) => e.id !== id));
  }

  const entityMap = useMemo(
    () => new Map(entities.map((e) => [`${e.type}:${e.id}`, e])),
    [entities]
  );

  const selectedList = lists.find((l) => l.id === selectedListId) || null;
  const selectedEntries = useMemo(
    () => entries.filter((e) => e.target_list_id === selectedListId),
    [entries, selectedListId]
  );

  const memberOptions = useMemo(
    () => entities.filter((e) => e.type === memberType),
    [entities, memberType]
  );

  function handleExportSelectedList() {
    if (!selectedList) return;
    const rows = selectedEntries.map((entry) => {
      const info = entityMap.get(`${entry.entity_type}:${entry.entity_id}`);
      return [
        entry.entity_type,
        info?.label || entry.entity_id,
        info?.email || '',
        entry.opted_out ? 'Opted Out' : 'Active',
      ];
    });
    downloadCsvFile(
      `target-list-${selectedList.name.toLowerCase().replace(/\s+/g, '-')}.csv`,
      ['Type', 'Name', 'Email', 'Status'],
      rows
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-800">Target Lists</h1>
          <p className="text-xs text-slate-500">
            Segment Leads, Contacts &amp; Accounts and sync directly with Campaigns &amp; opt-out tracking
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 bg-[#286090] hover:bg-[#204d74] text-white text-xs font-medium px-3 py-2 rounded-md cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Create Target List
        </button>
      </div>

      {notice && (
        <div className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded p-3">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {notice}
          </span>
          <button type="button" onClick={() => setNotice(null)}>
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
          <button type="button" onClick={() => fetchAll(false)} className="underline font-medium">
            Retry
          </button>
        </div>
      )}

      {status === 'loading' ? (
        <div className="bg-white border border-slate-200 rounded p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#337ab7]" />
          Loading target lists...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left: Lists */}
          <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden h-fit">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center gap-2">
              <ListChecks className="h-4 w-4 text-[#337ab7]" />
              <h2 className="text-sm font-semibold text-slate-800">Lists ({lists.length})</h2>
            </div>
            <div className="divide-y divide-slate-100">
              {lists.length === 0 ? (
                <p className="p-5 text-xs text-slate-400 text-center">
                  No target lists yet. Create one to start segmenting your audience.
                </p>
              ) : (
                lists.map((l) => {
                  const count = entries.filter((e) => e.target_list_id === l.id).length;
                  const active = l.id === selectedListId;
                  return (
                    <div
                      key={l.id}
                      onClick={() => setSelectedListId(l.id)}
                      className={`px-4 py-3 cursor-pointer flex items-start justify-between gap-2 transition-colors ${
                        active ? 'bg-sky-50/80 border-l-2 border-l-[#286090]' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-800 truncate">{l.name}</p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[11px] text-slate-500">
                          <span className="px-1.5 py-0.5 rounded bg-slate-100">{l.category}</span>
                          <span>{count} members</span>
                        </div>
                        {l.campaign && (
                          <p className="text-[11px] text-[#337ab7] flex items-center gap-1 mt-1">
                            <Megaphone className="h-3 w-3" />
                            {l.campaign.name}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDeleteList(l.id);
                        }}
                        title="Delete list"
                        className="text-slate-400 hover:text-rose-600 p-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Selected List Members */}
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
            {!selectedList ? (
              <div className="p-10 text-center text-xs text-slate-400">
                Select a target list on the left to manage its members.
              </div>
            ) : (
              <>
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-800">{selectedList.name}</h2>
                    {selectedList.description && (
                      <p className="text-xs text-slate-500">{selectedList.description}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleExportSelectedList}
                    disabled={selectedEntries.length === 0}
                    className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export CSV
                  </button>
                </div>

                {/* Add Member Bar */}
                <div className="px-4 py-3 bg-slate-50/50 border-b border-slate-100 flex flex-wrap items-center gap-2">
                  <select
                    value={memberType}
                    onChange={(e) => {
                      setMemberType(e.target.value as 'Lead' | 'Contact' | 'Account');
                      setMemberEntityId('');
                    }}
                    className="text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white text-slate-700"
                  >
                    <option value="Lead">Lead</option>
                    <option value="Contact">Contact</option>
                    <option value="Account">Account / Company</option>
                  </select>
                  <select
                    value={memberEntityId}
                    onChange={(e) => setMemberEntityId(e.target.value)}
                    className="text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white text-slate-700 flex-1 min-w-[200px]"
                  >
                    <option value="">Select {memberType} to add...</option>
                    {memberOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label} {opt.email ? `(${opt.email})` : ''}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!memberEntityId || addingMember}
                    onClick={handleAddMember}
                    className="inline-flex items-center gap-1.5 bg-[#286090] hover:bg-[#204d74] text-white text-xs font-medium px-3 py-1.5 rounded disabled:opacity-50"
                  >
                    {addingMember ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <UserPlus className="h-3.5 w-3.5" />
                    )}
                    Add Member
                  </button>
                </div>

                <div className="divide-y divide-slate-100">
                  {selectedEntries.length === 0 ? (
                    <p className="p-8 text-center text-xs text-slate-400">
                      No members in this target list yet. Add Leads, Contacts, or Companies above.
                    </p>
                  ) : (
                    selectedEntries.map((entry) => {
                      const info = entityMap.get(`${entry.entity_type}:${entry.entity_id}`);
                      return (
                        <div
                          key={entry.id}
                          className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 hover:bg-slate-50/60"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                {entry.entity_type}
                              </span>
                              {info ? (
                                <Link
                                  href={info.href}
                                  className="text-sm font-medium text-[#337ab7] hover:underline truncate"
                                >
                                  {info.label}
                                </Link>
                              ) : (
                                <span className="text-sm text-slate-500">{entry.entity_id}</span>
                              )}
                            </div>
                            {info?.email && (
                              <p className="text-xs text-slate-400 mt-0.5">{info.email}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleToggleOptOut(entry)}
                              className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded border cursor-pointer ${
                                entry.opted_out
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              }`}
                            >
                              <Ban className="h-3 w-3" />
                              {entry.opted_out ? 'Opted Out' : 'Subscribed'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveEntry(entry.id)}
                              title="Remove from list"
                              className="text-slate-400 hover:text-rose-600 p-1"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h2 className="text-sm font-semibold text-slate-800">Create Target List</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateList} className="p-5 space-y-3 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">List Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Q1 Enterprise Prospects"
                  className="w-full px-3 py-1.5 border border-slate-300 rounded"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="e.g. Newsletter, Outbound"
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Linked Campaign
                  </label>
                  <select
                    value={campaignId}
                    onChange={(e) => setCampaignId(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="">None</option>
                    {campaigns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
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
                  className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium bg-[#286090] hover:bg-[#204d74] text-white rounded disabled:opacity-50"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save List
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
