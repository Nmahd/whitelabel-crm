'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { syncOpportunityStageChange } from '@/lib/crm-sync';
import ActivityStream from '@/components/crm/ActivityStream';
import RecordFollowStarBar from '@/components/crm/RecordFollowStarBar';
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
import { ArrowLeft, Loader2, Save, CheckCircle2, AlertCircle, ExternalLink } from 'lucide-react';

type AccountOption = Pick<Account, 'id' | 'name'>;
type ContactOption = Pick<Contact, 'id' | 'first_name' | 'last_name' | 'account_id'>;
type ProfileLite = Pick<Profile, 'id' | 'full_name' | 'email'>;

export default function OpportunityDetailPage() {
  const params = useParams<{ id: string }>();
  const [opp, setOpp] = useState<Opportunity | null>(null);
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [contacts, setContacts] = useState<ContactOption[]>([]);
  const [profiles, setProfiles] = useState<ProfileLite[]>([]);
  const [status, setStatus] = useState<'loading' | 'idle' | 'error'>('loading');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const [oppRes, accountsRes, contactsRes, profilesRes] = await Promise.all([
          supabase
            .from('opportunities')
            .select('*, account:accounts(id, name), contact:contacts(id, first_name, last_name)')
            .eq('id', params.id)
            .single(),
          supabase.from('accounts').select('id, name').order('name', { ascending: true }),
          supabase
            .from('contacts')
            .select('id, first_name, last_name, account_id')
            .order('last_name', { ascending: true }),
          supabase.from('profiles').select('id, full_name, email').order('full_name', { ascending: true }),
        ]);
        if (!active) return;
        if (oppRes.error) throw oppRes.error;
        setOpp(oppRes.data as unknown as Opportunity);
        setAccounts((accountsRes.data as AccountOption[]) || []);
        setContacts((contactsRes.data as ContactOption[]) || []);
        setProfiles((profilesRes.data as ProfileLite[]) || []);
        setStatus('idle');
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setFeedback({
          type: 'error',
          text: err instanceof Error ? err.message : 'Opportunity not found.',
        });
      }
    })();
    return () => {
      active = false;
    };
  }, [params.id]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!opp) return;
    setSaving(true);
    setFeedback(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('opportunities')
        .update({
          name: opp.name,
          account_id: opp.account_id || null,
          contact_id: opp.contact_id || null,
          assigned_user_id: opp.assigned_user_id || null,
          stage: opp.stage,
          amount: Number(opp.amount || 0),
          probability: Number(opp.probability || 0),
          close_date: opp.close_date || null,
          description: opp.description,
        })
        .eq('id', opp.id);
      if (error) throw error;
      await syncOpportunityStageChange(supabase, opp.id, opp.stage);
      setFeedback({ type: 'success', text: 'Opportunity updated.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Update failed.',
      });
    } finally {
      setSaving(false);
    }
  }

  if (status === 'loading') {
    return (
      <div className="p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-[#337ab7]" />
        Loading opportunity...
      </div>
    );
  }

  if (!opp) {
    return (
      <div className="bg-white border border-slate-200 rounded p-6 text-center text-sm text-rose-600">
        {feedback?.text || 'Opportunity not found.'}
      </div>
    );
  }

  const filteredContacts = opp.account_id
    ? contacts.filter((c) => c.account_id === opp.account_id)
    : contacts;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Link href="/opportunities" className="text-slate-500 hover:text-slate-800">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <h1 className="text-lg font-semibold text-slate-800">{opp.name}</h1>
        <span
          className={`text-xs font-medium px-2 py-0.5 rounded border ${
            OPPORTUNITY_STAGE_COLORS[opp.stage]
          }`}
        >
          {opp.stage}
        </span>
        <div className="ml-auto">
          <RecordFollowStarBar
            entityType="Opportunity"
            entityId={opp.id}
            entityLabel={opp.name}
          />
        </div>
        {opp.account_id && (
          <Link
            href={`/accounts/${opp.account_id}`}
            className="ml-auto inline-flex items-center gap-1 text-xs text-[#337ab7] hover:underline"
          >
            View Linked Account
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        )}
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
        <form
          onSubmit={handleSave}
          className="lg:col-span-2 bg-white border border-slate-200 rounded shadow-xs p-5 space-y-4 text-sm"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="font-semibold text-slate-800">Deal Details</h2>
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
              <label className="block text-xs font-medium text-slate-500 mb-1">Name</label>
              <input
                type="text"
                required
                value={opp.name}
                onChange={(e) => setOpp({ ...opp, name: e.target.value })}
                className="w-full px-3 py-1.5 border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Stage</label>
              <select
                value={opp.stage}
                onChange={(e) => {
                  const next = e.target.value as OpportunityStage;
                  setOpp({
                    ...opp,
                    stage: next,
                    probability: OPPORTUNITY_STAGE_PROBABILITY[next],
                  });
                }}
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
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Account (Company)
              </label>
              <select
                value={opp.account_id || ''}
                onChange={(e) => {
                  const nextAcc = e.target.value || null;
                  const keepContact =
                    !nextAcc ||
                    !opp.contact_id ||
                    contacts.some((c) => c.id === opp.contact_id && c.account_id === nextAcc);
                  setOpp({
                    ...opp,
                    account_id: nextAcc,
                    contact_id: keepContact ? opp.contact_id : null,
                  });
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
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Primary Contact
              </label>
              <select
                value={opp.contact_id || ''}
                onChange={(e) => setOpp({ ...opp, contact_id: e.target.value || null })}
                className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
              >
                <option value="">
                  {opp.account_id && filteredContacts.length === 0
                    ? 'No contacts linked to this company'
                    : 'No contact linked'}
                </option>
                {filteredContacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.first_name} {c.last_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Amount ($)</label>
              <input
                type="number"
                min="0"
                value={opp.amount}
                onChange={(e) => setOpp({ ...opp, amount: Number(e.target.value) })}
                className="w-full px-3 py-1.5 border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Probability (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={opp.probability}
                onChange={(e) => setOpp({ ...opp, probability: Number(e.target.value) })}
                className="w-full px-3 py-1.5 border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Close Date</label>
              <input
                type="date"
                value={opp.close_date || ''}
                onChange={(e) => setOpp({ ...opp, close_date: e.target.value })}
                className="w-full px-3 py-1.5 border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Assigned Owner</label>
              <select
                value={opp.assigned_user_id || ''}
                onChange={(e) => setOpp({ ...opp, assigned_user_id: e.target.value || null })}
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
              value={opp.description || ''}
              onChange={(e) => setOpp({ ...opp, description: e.target.value })}
              className="w-full px-3 py-1.5 border border-slate-300 rounded"
            />
          </div>
        </form>

        <div>
          <ActivityStream parentType="Opportunity" parentId={opp.id} />
        </div>
      </div>
    </div>
  );
}
