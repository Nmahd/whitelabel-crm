'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import ActivityStream from '@/components/crm/ActivityStream';
import RecordFollowStarBar from '@/components/crm/RecordFollowStarBar';
import {
  OPPORTUNITY_STAGE_COLORS,
  type Account,
  type Call,
  type Contact,
  type Meeting,
  type Opportunity,
  type Profile,
  type Task,
} from '@/types/crm';
import {
  ArrowLeft,
  AlertCircle,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Loader2,
  Mail,
  Phone,
  Save,
} from 'lucide-react';

type AccountOption = Pick<Account, 'id' | 'name'>;
type ProfileLite = Pick<Profile, 'id' | 'full_name' | 'email'>;

export default function ContactDetailPage() {
  const params = useParams<{ id: string }>();
  const [contact, setContact] = useState<Contact | null>(null);
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [profiles, setProfiles] = useState<ProfileLite[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [calls, setCalls] = useState<Call[]>([]);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [status, setStatus] = useState<'loading' | 'idle' | 'error'>('loading');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const loadContact360 = useCallback(async () => {
    setStatus('loading');
    try {
      const supabase = createClient();
      const [contactRes, accRes, profRes, oppRes, taskRes, callRes, meetRes] = await Promise.all([
        supabase
          .from('contacts')
          .select('*, account:accounts(id, name)')
          .eq('id', params.id)
          .single(),
        supabase.from('accounts').select('id, name').order('name', { ascending: true }),
        supabase.from('profiles').select('id, full_name, email').order('full_name', { ascending: true }),
        supabase
          .from('opportunities')
          .select('*')
          .eq('contact_id', params.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('tasks')
          .select('*')
          .eq('parent_type', 'Contact')
          .eq('parent_id', params.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('calls')
          .select('*')
          .eq('parent_type', 'Contact')
          .eq('parent_id', params.id)
          .order('date_start', { ascending: false }),
        supabase
          .from('meetings')
          .select('*')
          .eq('parent_type', 'Contact')
          .eq('parent_id', params.id)
          .order('date_start', { ascending: false }),
      ]);

      if (contactRes.error) throw contactRes.error;
      setContact(contactRes.data as unknown as Contact);
      setAccounts((accRes.data as AccountOption[]) || []);
      setProfiles((profRes.data as ProfileLite[]) || []);
      setOpportunities((oppRes.data as Opportunity[]) || []);
      setTasks((taskRes.data as Task[]) || []);
      setCalls((callRes.data as Call[]) || []);
      setMeetings((meetRes.data as Meeting[]) || []);
      setStatus('idle');
    } catch (err) {
      setStatus('error');
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Contact not found.',
      });
    }
  }, [params.id]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const [contactRes, accRes, profRes, oppRes, taskRes, callRes, meetRes] = await Promise.all([
          supabase
            .from('contacts')
            .select('*, account:accounts(id, name)')
            .eq('id', params.id)
            .single(),
          supabase.from('accounts').select('id, name').order('name', { ascending: true }),
          supabase.from('profiles').select('id, full_name, email').order('full_name', { ascending: true }),
          supabase
            .from('opportunities')
            .select('*')
            .eq('contact_id', params.id)
            .order('created_at', { ascending: false }),
          supabase
            .from('tasks')
            .select('*')
            .eq('parent_type', 'Contact')
            .eq('parent_id', params.id)
            .order('created_at', { ascending: false }),
          supabase
            .from('calls')
            .select('*')
            .eq('parent_type', 'Contact')
            .eq('parent_id', params.id)
            .order('date_start', { ascending: false }),
          supabase
            .from('meetings')
            .select('*')
            .eq('parent_type', 'Contact')
            .eq('parent_id', params.id)
            .order('date_start', { ascending: false }),
        ]);

        if (!active) return;
        if (contactRes.error) throw contactRes.error;
        setContact(contactRes.data as unknown as Contact);
        setAccounts((accRes.data as AccountOption[]) || []);
        setProfiles((profRes.data as ProfileLite[]) || []);
        setOpportunities((oppRes.data as Opportunity[]) || []);
        setTasks((taskRes.data as Task[]) || []);
        setCalls((callRes.data as Call[]) || []);
        setMeetings((meetRes.data as Meeting[]) || []);
        setStatus('idle');
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setFeedback({
          type: 'error',
          text: err instanceof Error ? err.message : 'Contact not found.',
        });
      }
    })();
    return () => {
      active = false;
    };
  }, [params.id]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!contact) return;
    setSaving(true);
    setFeedback(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('contacts')
        .update({
          first_name: contact.first_name.trim(),
          last_name: contact.last_name.trim(),
          title: contact.title?.trim() || null,
          email: contact.email?.trim() || null,
          phone: contact.phone?.trim() || null,
          account_id: contact.account_id || null,
          assigned_user_id: contact.assigned_user_id || null,
          description: contact.description?.trim() || null,
        })
        .eq('id', contact.id);
      if (error) throw error;
      setFeedback({ type: 'success', text: 'Contact updated successfully.' });
      await loadContact360();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update contact.',
      });
    } finally {
      setSaving(false);
    }
  }

  if (status === 'loading') {
    return (
      <div className="p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-[#337ab7]" />
        Loading contact 360° view...
      </div>
    );
  }

  if (!contact) {
    return (
      <div className="bg-white border border-slate-200 rounded p-6 text-center space-y-3">
        <p className="text-sm text-rose-600">{feedback?.text || 'Contact not found.'}</p>
        <div className="flex items-center justify-center gap-3 text-xs">
          <button type="button" onClick={loadContact360} className="text-[#337ab7] underline">
            Retry
          </button>
          <Link href="/contacts" className="text-slate-600 underline">
            Back to Contacts
          </Link>
        </div>
      </div>
    );
  }

  const fullName = `${contact.first_name} ${contact.last_name}`.trim();
  const whatsappNumber = contact.phone?.replace(/[^\d]/g, '') || '';

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link href="/contacts" className="text-slate-500 hover:text-slate-800">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-lg font-semibold text-slate-800">{fullName}</h1>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              {contact.title && <span>{contact.title}</span>}
              {contact.account && (
                <Link
                  href={`/accounts/${contact.account.id}`}
                  className="inline-flex items-center gap-1 text-[#337ab7] hover:underline font-medium"
                >
                  <Building2 className="h-3.5 w-3.5" />
                  {contact.account.name}
                </Link>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <RecordFollowStarBar
            entityType="Contact"
            entityId={contact.id}
            entityLabel={fullName}
          />
          {whatsappNumber && (
            <a
              href={`https://wa.me/${whatsappNumber}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium px-2.5 py-1 rounded"
            >
              <Phone className="h-3.5 w-3.5" />
              WhatsApp
            </a>
          )}
          {contact.email && (
            <a
              href={`mailto:${contact.email}`}
              className="inline-flex items-center gap-1 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium px-2.5 py-1 rounded"
            >
              <Mail className="h-3.5 w-3.5" />
              Email
            </a>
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
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          {/* Contact Details Form */}
          <form
            onSubmit={handleSave}
            className="bg-white border border-slate-200 rounded shadow-xs p-5 space-y-4 text-sm"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h2 className="font-semibold text-slate-800">Contact Details</h2>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-medium px-3 py-1.5 rounded disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Save Changes
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">First Name</label>
                <input
                  type="text"
                  value={contact.first_name || ''}
                  onChange={(e) => setContact({ ...contact, first_name: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Last Name *</label>
                <input
                  type="text"
                  required
                  value={contact.last_name || ''}
                  onChange={(e) => setContact({ ...contact, last_name: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Job Title / Role
                </label>
                <input
                  type="text"
                  placeholder="e.g. Founder, Manager, HR"
                  value={contact.title || ''}
                  onChange={(e) => setContact({ ...contact, title: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Account / Company
                </label>
                <select
                  value={contact.account_id || ''}
                  onChange={(e) => setContact({ ...contact, account_id: e.target.value || null })}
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
                <label className="block text-xs font-medium text-slate-500 mb-1">Email</label>
                <input
                  type="email"
                  value={contact.email || ''}
                  onChange={(e) => setContact({ ...contact, email: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Phone</label>
                <input
                  type="text"
                  value={contact.phone || ''}
                  onChange={(e) => setContact({ ...contact, phone: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-500 mb-1">Assigned Owner</label>
                <select
                  value={contact.assigned_user_id || ''}
                  onChange={(e) =>
                    setContact({ ...contact, assigned_user_id: e.target.value || null })
                  }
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
                rows={2}
                value={contact.description || ''}
                onChange={(e) => setContact({ ...contact, description: e.target.value })}
                className="w-full px-3 py-1.5 border border-slate-300 rounded"
              />
            </div>
          </form>

          {/* Linked Opportunities */}
          <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-800 flex items-center gap-1.5">
                <Briefcase className="h-4 w-4 text-[#337ab7]" />
                Opportunities ({opportunities.length})
              </h2>
              <Link href="/opportunities" className="text-xs text-[#337ab7] hover:underline">
                All Deals
              </Link>
            </div>
            <div className="divide-y divide-slate-100">
              {opportunities.length === 0 ? (
                <p className="px-4 py-5 text-xs text-slate-400">
                  No opportunities linked to this contact yet.
                </p>
              ) : (
                opportunities.map((o) => (
                  <div
                    key={o.id}
                    className="px-4 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50/60"
                  >
                    <div>
                      <Link
                        href={`/opportunities/${o.id}`}
                        className="text-sm font-medium text-[#337ab7] hover:underline"
                      >
                        {o.name}
                      </Link>
                      <div className="mt-0.5">
                        <span
                          className={`text-[11px] font-medium px-1.5 py-0.5 rounded border ${
                            OPPORTUNITY_STAGE_COLORS[o.stage]
                          }`}
                        >
                          {o.stage}
                        </span>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-semibold text-slate-700">
                      ${Number(o.amount || 0).toLocaleString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Linked Activities Summary Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded shadow-xs p-4 space-y-2">
              <h3 className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <CheckSquare className="h-3.5 w-3.5 text-[#337ab7]" />
                Tasks ({tasks.length})
              </h3>
              {tasks.length === 0 ? (
                <p className="text-xs text-slate-400">No linked tasks.</p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {tasks.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-2">
                      <span className="truncate text-slate-700">{t.name}</span>
                      <span className="text-[10px] text-slate-500 shrink-0">{t.status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded shadow-xs p-4 space-y-2">
              <h3 className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 text-[#337ab7]" />
                Calls ({calls.length})
              </h3>
              {calls.length === 0 ? (
                <p className="text-xs text-slate-400">No linked calls.</p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {calls.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-2">
                      <span className="truncate text-slate-700">{c.name}</span>
                      <span className="text-[10px] text-slate-500 shrink-0">{c.status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded shadow-xs p-4 space-y-2">
              <h3 className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-[#337ab7]" />
                Meetings ({meetings.length})
              </h3>
              {meetings.length === 0 ? (
                <p className="text-xs text-slate-400">No linked meetings.</p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {meetings.map((m) => (
                    <li key={m.id} className="flex items-center justify-between gap-2">
                      <span className="truncate text-slate-700">{m.name}</span>
                      <span className="text-[10px] text-slate-500 shrink-0">{m.status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Activity Stream + Audit Log */}
        <div>
          <ActivityStream parentType="Contact" parentId={contact.id} />
        </div>
      </div>
    </div>
  );
}
