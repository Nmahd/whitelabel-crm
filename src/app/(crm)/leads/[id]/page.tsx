'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { convertLeadToDeal, syncLeadStatusChange } from '@/lib/crm-sync';
import ActivityStream from '@/components/crm/ActivityStream';
import RecordFollowStarBar from '@/components/crm/RecordFollowStarBar';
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
  ArrowLeft,
  ArrowRightLeft,
  Loader2,
  Save,
  AlertCircle,
  CheckCircle2,
  Phone,
  Mail,
} from 'lucide-react';

export default function LeadDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [lead, setLead] = useState<Lead | null>(null);
  const [profiles, setProfiles] = useState<Pick<Profile, 'id' | 'full_name' | 'email'>[]>([]);
  const [campaigns, setCampaigns] = useState<Pick<Campaign, 'id' | 'name'>[]>([]);
  const [status, setStatus] = useState<'loading' | 'idle' | 'error'>('loading');
  const [saving, setSaving] = useState(false);
  const [converting, setConverting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const loadLead = useCallback(async () => {
    setStatus('loading');
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('leads')
        .select('*')
        .eq('id', params.id)
        .single();
      if (error) throw error;
      setLead(data as Lead);
      setStatus('idle');
    } catch (err) {
      setStatus('error');
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Lead not found.',
      });
    }
  }, [params.id]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const [leadRes, profRes, campRes] = await Promise.all([
          supabase.from('leads').select('*').eq('id', params.id).single(),
          supabase.from('profiles').select('id, full_name, email').order('full_name', { ascending: true }),
          supabase.from('campaigns').select('id, name').order('name', { ascending: true }),
        ]);
        if (!active) return;
        if (leadRes.error) throw leadRes.error;
        setLead(leadRes.data as Lead);
        setProfiles((profRes.data as Pick<Profile, 'id' | 'full_name' | 'email'>[]) || []);
        setCampaigns((campRes.data as Pick<Campaign, 'id' | 'name'>[]) || []);
        setStatus('idle');
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setFeedback({
          type: 'error',
          text: err instanceof Error ? err.message : 'Lead not found.',
        });
      }
    })();
    return () => {
      active = false;
    };
  }, [params.id]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!lead) return;
    setSaving(true);
    setFeedback(null);
    try {
      const supabase = createClient();
      const updatePayload: Record<string, unknown> = {
        first_name: lead.first_name,
        last_name: lead.last_name,
        email: lead.email,
        phone: lead.phone,
        company: lead.company,
        website: lead.website,
        status: lead.status,
        source: lead.source,
        opportunity_amount: Number(lead.opportunity_amount || 0),
        description: lead.description,
        assigned_user_id: lead.assigned_user_id || null,
      };
      if (lead.campaign_id !== undefined) {
        updatePayload.campaign_id = lead.campaign_id || null;
      }
      const { error } = await supabase.from('leads').update(updatePayload).eq('id', lead.id);

      if (error) throw error;

      const {
        data: { user },
      } = await supabase.auth.getUser();
      const convResult = await syncLeadStatusChange(supabase, lead, lead.status, user?.id ?? null);
      if (convResult) {
        await loadLead();
      }

      setFeedback({ type: 'success', text: 'Lead updated successfully.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update lead.',
      });
    } finally {
      setSaving(false);
    }
  }

  /**
   * EspoCRM-style 1-click Lead Conversion:
   * Creates Account (if company set) + Contact + Opportunity, or reopens existing linked Opportunity without duplicating.
   */
  async function handleConvert() {
    if (!lead || lead.status === 'Converted') return;
    setConverting(true);
    setFeedback(null);

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const result = await convertLeadToDeal(supabase, lead, user?.id ?? null);
      await loadLead();
      setFeedback({
        type: 'success',
        text: result.reopened
          ? 'Lead re-converted and linked Opportunity reopened!'
          : 'Lead converted into Account, Contact, and Opportunity!',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Lead conversion failed.',
      });
    } finally {
      setConverting(false);
    }
  }

  if (status === 'loading') {
    return (
      <div className="p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-[#337ab7]" />
        Loading lead...
      </div>
    );
  }

  if (!lead) {
    return (
      <div className="bg-white border border-slate-200 rounded p-6 text-center space-y-3">
        <p className="text-sm text-rose-600">{feedback?.text || 'Lead not found.'}</p>
        <button
          type="button"
          onClick={() => router.push('/leads')}
          className="text-xs text-[#337ab7] underline"
        >
          Back to Leads
        </button>
      </div>
    );
  }

  const whatsappNumber = lead.phone?.replace(/[^\d]/g, '') || '';

  return (
    <div className="space-y-4">
      {/* Breadcrumb & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link href="/leads" className="text-slate-500 hover:text-slate-800">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <h1 className="text-lg font-semibold text-slate-800">
            {lead.first_name} {lead.last_name}
          </h1>
          <span
            className={`text-xs font-medium px-2 py-0.5 rounded border ${
              LEAD_STATUS_COLORS[lead.status]
            }`}
          >
            {lead.status}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <RecordFollowStarBar
            entityType="Lead"
            entityId={lead.id}
            entityLabel={`${lead.first_name} ${lead.last_name}`.trim() || lead.company || 'Lead'}
          />
          {whatsappNumber && (
            <a
              href={`https://wa.me/${whatsappNumber}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium px-3 py-1.5 rounded"
            >
              <Phone className="h-3.5 w-3.5" />
              WhatsApp
            </a>
          )}
          {lead.email && (
            <a
              href={`mailto:${lead.email}`}
              className="inline-flex items-center gap-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium px-3 py-1.5 rounded"
            >
              <Mail className="h-3.5 w-3.5" />
              Email
            </a>
          )}
          {lead.status !== 'Converted' && (
            <button
              type="button"
              onClick={handleConvert}
              disabled={converting}
              className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-medium px-3 py-1.5 rounded"
            >
              {converting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ArrowRightLeft className="h-3.5 w-3.5" />
              )}
              Convert Lead
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 text-xs rounded p-3 border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left: Lead Details Form */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-2 bg-white border border-slate-200 rounded shadow-xs p-5 space-y-4 text-sm"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="font-semibold text-slate-800">Overview</h2>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-medium px-3 py-1.5 rounded disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Save Changes
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">First Name</label>
              <input
                type="text"
                value={lead.first_name}
                onChange={(e) => setLead({ ...lead, first_name: e.target.value })}
                className="w-full px-3 py-1.5 border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Last Name</label>
              <input
                type="text"
                required
                value={lead.last_name}
                onChange={(e) => setLead({ ...lead, last_name: e.target.value })}
                className="w-full px-3 py-1.5 border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Email</label>
              <input
                type="email"
                value={lead.email || ''}
                onChange={(e) => setLead({ ...lead, email: e.target.value })}
                className="w-full px-3 py-1.5 border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Phone</label>
              <input
                type="text"
                value={lead.phone || ''}
                onChange={(e) => setLead({ ...lead, phone: e.target.value })}
                className="w-full px-3 py-1.5 border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Company</label>
              <input
                type="text"
                value={lead.company || ''}
                onChange={(e) => setLead({ ...lead, company: e.target.value })}
                className="w-full px-3 py-1.5 border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Website</label>
              <input
                type="text"
                value={lead.website || ''}
                onChange={(e) => setLead({ ...lead, website: e.target.value })}
                className="w-full px-3 py-1.5 border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Status</label>
              <select
                value={lead.status}
                onChange={(e) => setLead({ ...lead, status: e.target.value as LeadStatus })}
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
              <label className="block text-xs font-medium text-slate-500 mb-1">Source</label>
              <select
                value={lead.source}
                onChange={(e) => setLead({ ...lead, source: e.target.value as LeadSource })}
                className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
              >
                {LEAD_SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Opportunity Amount ($)
              </label>
              <input
                type="number"
                min="0"
                value={lead.opportunity_amount ?? 0}
                onChange={(e) =>
                  setLead({ ...lead, opportunity_amount: Number(e.target.value) })
                }
                className="w-full px-3 py-1.5 border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Marketing Campaign
              </label>
              <select
                value={lead.campaign_id || ''}
                onChange={(e) => setLead({ ...lead, campaign_id: e.target.value || null })}
                className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
              >
                <option value="">No campaign linked</option>
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Assigned Owner</label>
              <select
                value={lead.assigned_user_id || ''}
                onChange={(e) => setLead({ ...lead, assigned_user_id: e.target.value || null })}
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
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Description</label>
            <textarea
              rows={3}
              value={lead.description || ''}
              onChange={(e) => setLead({ ...lead, description: e.target.value })}
              className="w-full px-3 py-1.5 border border-slate-300 rounded"
            />
          </div>

          {(lead.converted_account_id || lead.converted_opportunity_id) && (
            <div className="bg-emerald-50 border border-emerald-200 rounded p-3 text-xs text-emerald-800 flex flex-wrap items-center justify-between gap-2">
              <span>This lead was converted into CRM records:</span>
              <div className="flex items-center gap-3">
                {lead.converted_account_id && (
                  <Link
                    href={`/accounts/${lead.converted_account_id}`}
                    className="font-semibold underline"
                  >
                    Open Account →
                  </Link>
                )}
                {lead.converted_opportunity_id && (
                  <Link
                    href={`/opportunities/${lead.converted_opportunity_id}`}
                    className="font-semibold underline"
                  >
                    Open Opportunity →
                  </Link>
                )}
              </div>
            </div>
          )}
        </form>

        {/* Right: EspoCRM Stream */}
        <div>
          <ActivityStream parentType="Lead" parentId={lead.id} />
        </div>
      </div>
    </div>
  );
}
