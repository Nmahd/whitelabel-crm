'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import {
  CAMPAIGN_STATUSES,
  CAMPAIGN_TYPES,
  type Campaign,
  type CampaignStatus,
  type CampaignType,
} from '@/types/crm';
import { Plus, Loader2, AlertCircle, X, Trash2, Pencil, Users, Mail } from 'lucide-react';

interface CampaignStats {
  leadsCount: number;
  pipelineValue: number;
  emailsSent: number;
}

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [statsByCampaign, setStatsByCampaign] = useState<Record<string, CampaignStats>>({});
  const [status, setStatus] = useState<'loading' | 'idle' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [campStatus, setCampStatus] = useState<CampaignStatus>('Planning');
  const [campType, setCampType] = useState<CampaignType>('Email');
  const [budget, setBudget] = useState('');
  const [startDate, setStartDate] = useState('');
  const [description, setDescription] = useState('');

  const loadCampaignsAndStats = useCallback(async () => {
    const supabase = createClient();
    const [campRes, leadsRes, emailsRes] = await Promise.all([
      supabase.from('campaigns').select('*').order('created_at', { ascending: false }),
      supabase.from('leads').select('id, campaign_id, opportunity_amount'),
      supabase.from('emails').select('id, campaign_id, status'),
    ]);

    if (campRes.error) throw campRes.error;

    const map: Record<string, CampaignStats> = {};
    const ensure = (id: string) => {
      if (!map[id]) map[id] = { leadsCount: 0, pipelineValue: 0, emailsSent: 0 };
      return map[id];
    };

    if (!leadsRes.error && leadsRes.data) {
      for (const l of leadsRes.data as {
        id: string;
        campaign_id?: string | null;
        opportunity_amount?: number | null;
      }[]) {
        if (l.campaign_id) {
          const entry = ensure(l.campaign_id);
          entry.leadsCount += 1;
          entry.pipelineValue += Number(l.opportunity_amount || 0);
        }
      }
    }

    if (!emailsRes.error && emailsRes.data) {
      for (const em of emailsRes.data as {
        id: string;
        campaign_id?: string | null;
        status: string;
      }[]) {
        if (em.campaign_id && em.status === 'Sent') {
          ensure(em.campaign_id).emailsSent += 1;
        }
      }
    }

    return {
      campaigns: (campRes.data as Campaign[]) || [],
      stats: map,
    };
  }, []);

  const fetchCampaigns = useCallback(async () => {
    setStatus('loading');
    setErrorMsg('');
    try {
      const res = await loadCampaignsAndStats();
      setCampaigns(res.campaigns);
      setStatsByCampaign(res.stats);
      setStatus('idle');
    } catch (err) {
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load campaigns.');
    }
  }, [loadCampaignsAndStats]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await loadCampaignsAndStats();
        if (!active) return;
        setCampaigns(res.campaigns);
        setStatsByCampaign(res.stats);
        setStatus('idle');
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load campaigns.');
      }
    })();
    return () => {
      active = false;
    };
  }, [loadCampaignsAndStats]);

  function openCreateModal() {
    setEditingId(null);
    setName('');
    setCampStatus('Planning');
    setCampType('Email');
    setBudget('');
    setStartDate('');
    setDescription('');
    setModalOpen(true);
  }

  function openEditModal(c: Campaign) {
    setEditingId(c.id);
    setName(c.name);
    setCampStatus(c.status);
    setCampType(c.type);
    setBudget(String(c.budget ?? 0));
    setStartDate(c.start_date || '');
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
          .from('campaigns')
          .update({
            name: name.trim(),
            status: campStatus,
            type: campType,
            budget: budget ? Number(budget) : 0,
            start_date: startDate || null,
            description: description.trim() || null,
          })
          .eq('id', editingId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('campaigns').insert({
          name: name.trim(),
          status: campStatus,
          type: campType,
          budget: budget ? Number(budget) : 0,
          start_date: startDate || null,
          description: description.trim() || null,
          created_by: user?.id ?? null,
        });
        if (error) throw error;
      }

      setModalOpen(false);
      setEditingId(null);
      await fetchCampaigns();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : editingId
          ? 'Failed to update campaign.'
          : 'Failed to create campaign.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(id: string, next: CampaignStatus) {
    const prev = campaigns;
    setCampaigns((cur) => cur.map((c) => (c.id === id ? { ...c, status: next } : c)));
    const supabase = createClient();
    const { error } = await supabase.from('campaigns').update({ status: next }).eq('id', id);
    if (error) {
      setCampaigns(prev);
      setErrorMsg(error.message);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this campaign?')) return;
    const supabase = createClient();
    const { error } = await supabase.from('campaigns').delete().eq('id', id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setCampaigns((cur) => cur.filter((c) => c.id !== id));
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-slate-800">Campaigns</h1>
          <p className="text-xs text-slate-500">
            Marketing campaigns with live Lead attribution, pipeline value &amp; email reach
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-medium px-3 py-2 rounded"
        >
          <Plus className="h-3.5 w-3.5" />
          Create Campaign
        </button>
      </div>

      {errorMsg && (
        <div className="flex items-center justify-between gap-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded p-3">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </span>
          <button type="button" onClick={fetchCampaigns} className="underline font-medium">
            Retry
          </button>
        </div>
      )}

      {status === 'loading' ? (
        <div className="bg-white border border-slate-200 rounded p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#337ab7]" />
          Loading campaigns...
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded shadow-xs overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-2.5 px-4">Campaign</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Type</th>
                <th className="py-2.5 px-4">Attribution</th>
                <th className="py-2.5 px-4 text-right">Budget</th>
                <th className="py-2.5 px-4 text-right">Pipeline</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {campaigns.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-400">
                    No campaigns created yet.
                  </td>
                </tr>
              ) : (
                campaigns.map((c) => {
                  const st = statsByCampaign[c.id] || {
                    leadsCount: 0,
                    pipelineValue: 0,
                    emailsSent: 0,
                  };
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-4">
                        <p className="font-medium text-slate-800">{c.name}</p>
                        {c.start_date && (
                          <p className="text-[11px] text-slate-400">Starts {c.start_date}</p>
                        )}
                      </td>
                      <td className="py-2.5 px-4">
                        <select
                          value={c.status}
                          onChange={(e) =>
                            handleStatusChange(c.id, e.target.value as CampaignStatus)
                          }
                          className="text-xs border border-slate-300 rounded px-2 py-0.5 bg-white"
                        >
                          {CAMPAIGN_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">{c.type}</td>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2 text-[11px] text-slate-600">
                          <Link
                            href="/leads"
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200"
                            title="Leads linked to this campaign"
                          >
                            <Users className="h-3 w-3 text-slate-500" />
                            {st.leadsCount} leads
                          </Link>
                          <Link
                            href="/emails"
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200"
                            title="Emails sent for this campaign"
                          >
                            <Mail className="h-3 w-3 text-slate-500" />
                            {st.emailsSent} sent
                          </Link>
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-700">
                        ${Number(c.budget || 0).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs font-semibold text-emerald-700">
                        ${st.pipelineValue.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditModal(c)}
                          title="Edit campaign"
                          className="text-slate-400 hover:text-[#337ab7] p-1 mr-1"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(c.id)}
                          title="Delete campaign"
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
                {editingId ? 'Edit Campaign' : 'Create Campaign'}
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
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Campaign Name *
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
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={campStatus}
                    onChange={(e) => setCampStatus(e.target.value as CampaignStatus)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    {CAMPAIGN_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Type</label>
                  <select
                    value={campType}
                    onChange={(e) => setCampType(e.target.value as CampaignType)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    {CAMPAIGN_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Budget ($)</label>
                  <input
                    type="number"
                    min="0"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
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
