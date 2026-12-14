'use client';

import { useEffect, useState, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useRealtimeRefresh } from '@/lib/supabase/use-realtime';
import type { Account, Contact, Profile } from '@/types/crm';
import { Plus, Search, Loader2, AlertCircle, X, Trash2, Pencil, Download, Upload, CheckCircle2 } from 'lucide-react';
import { downloadCsvFile, parseCsvRecords } from '@/lib/csv-utils';

type AccountOption = Pick<Account, 'id' | 'name'>;
type ProfileLite = Pick<Profile, 'id' | 'full_name' | 'email'>;

function ContactsContent() {
  const searchParams = useSearchParams();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [profiles, setProfiles] = useState<ProfileLite[]>([]);
  const [status, setStatus] = useState<'loading' | 'idle' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(searchParams.get('new') === '1');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [title, setTitle] = useState('');
  const [accountId, setAccountId] = useState('');
  const [assignedUserId, setAssignedUserId] = useState('');

  const fetchData = useCallback(async (silent = false) => {
    if (!silent) setStatus('loading');
    setErrorMsg('');
    try {
      const supabase = createClient();
      const [contactsRes, accountsRes, profilesRes] = await Promise.all([
        supabase
          .from('contacts')
          .select('*, account:accounts(id, name)')
          .order('created_at', { ascending: false }),
        supabase.from('accounts').select('id, name').order('name', { ascending: true }),
        supabase.from('profiles').select('id, full_name, email').order('full_name', { ascending: true }),
      ]);
      if (contactsRes.error) throw contactsRes.error;
      if (accountsRes.error) throw accountsRes.error;
      if (profilesRes.error) throw profilesRes.error;

      setContacts((contactsRes.data as unknown as Contact[]) || []);
      setAccounts((accountsRes.data as AccountOption[]) || []);
      setProfiles((profilesRes.data as ProfileLite[]) || []);
      setStatus('idle');
    } catch (err) {
      if (!silent) setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load contacts.');
    }
  }, []);

  const handleRealtimeContacts = useCallback(() => {
    void fetchData(true);
  }, [fetchData]);

  useRealtimeRefresh({
    tables: ['contacts'],
    onRefresh: handleRealtimeContacts,
    channelKey: 'contacts-page',
  });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const [contactsRes, accountsRes, profilesRes] = await Promise.all([
          supabase
            .from('contacts')
            .select('*, account:accounts(id, name)')
            .order('created_at', { ascending: false }),
          supabase.from('accounts').select('id, name').order('name', { ascending: true }),
          supabase.from('profiles').select('id, full_name, email').order('full_name', { ascending: true }),
        ]);
        if (!active) return;
        if (contactsRes.error) throw contactsRes.error;
        if (accountsRes.error) throw accountsRes.error;
        if (profilesRes.error) throw profilesRes.error;

        setContacts((contactsRes.data as unknown as Contact[]) || []);
        setAccounts((accountsRes.data as AccountOption[]) || []);
        setProfiles((profilesRes.data as ProfileLite[]) || []);
        setStatus('idle');
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load contacts.');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  function openCreateModal() {
    setEditingId(null);
    setFirstName('');
    setLastName('');
    setEmail('');
    setPhone('');
    setTitle('');
    setAccountId('');
    setAssignedUserId('');
    setModalOpen(true);
  }

  function openEditModal(c: Contact) {
    setEditingId(c.id);
    setFirstName(c.first_name || '');
    setLastName(c.last_name || '');
    setEmail(c.email || '');
    setPhone(c.phone || '');
    setTitle(c.title || '');
    setAccountId(c.account_id || '');
    setAssignedUserId(c.assigned_user_id || '');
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
          .from('contacts')
          .update({
            first_name: firstName.trim(),
            last_name: lastName.trim(),
            email: email.trim() || null,
            phone: phone.trim() || null,
            title: title.trim() || null,
            account_id: accountId || null,
            assigned_user_id: assignedUserId || null,
          })
          .eq('id', editingId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('contacts').insert({
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          email: email.trim() || null,
          phone: phone.trim() || null,
          title: title.trim() || null,
          account_id: accountId || null,
          created_by: user?.id ?? null,
          assigned_user_id: assignedUserId || user?.id || null,
        });
        if (error) throw error;
      }

      setModalOpen(false);
      setEditingId(null);
      await fetchData();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : editingId
          ? 'Failed to update contact.'
          : 'Failed to create contact.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this contact?')) return;
    const supabase = createClient();
    const { error } = await supabase.from('contacts').delete().eq('id', id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setContacts((cur) => cur.filter((c) => c.id !== id));
  }

  const profileMap = new Map(profiles.map((p) => [p.id, p]));

  const filtered = contacts.filter((c) => {
    const q = query.trim().toLowerCase();
    return (
      !q ||
      `${c.first_name} ${c.last_name}`.toLowerCase().includes(q) ||
      (c.email || '').toLowerCase().includes(q) ||
      (c.account?.name || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-800">Contacts</h1>
          <p className="text-xs text-slate-500">
            People associated with your companies and deals — click any contact for 360° view
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              downloadCsvFile(
                `crm-contacts-${new Date().toISOString().slice(0, 10)}.csv`,
                ['First Name', 'Last Name', 'Title', 'Email', 'Phone', 'Company'],
                filtered.map((c) => [
                  c.first_name,
                  c.last_name,
                  c.title || '',
                  c.email || '',
                  c.phone || '',
                  c.account?.name || '',
                ])
              )
            }
            className="inline-flex items-center gap-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium px-2.5 py-2 rounded"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <label className="inline-flex items-center gap-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium px-2.5 py-2 rounded cursor-pointer">
            {importing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5" />
            )}
            Import CSV
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              disabled={importing}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                setImporting(true);
                setErrorMsg('');
                setImportNotice(null);
                try {
                  const text = await file.text();
                  const rows = parseCsvRecords(text);
                  if (rows.length === 0) throw new Error('CSV file has no data rows.');
                  const existingEmails = new Set(
                    contacts.map((c) => (c.email || '').trim().toLowerCase()).filter(Boolean)
                  );
                  const supabase = createClient();
                  const {
                    data: { user },
                  } = await supabase.auth.getUser();
                  const toInsert: Record<string, unknown>[] = [];
                  let skipped = 0;
                  for (const row of rows) {
                    const last = row.last_name || row.lastname || row.name || '';
                    if (!last.trim()) {
                      skipped += 1;
                      continue;
                    }
                    const em = (row.email || '').trim().toLowerCase();
                    if (em && existingEmails.has(em)) {
                      skipped += 1;
                      continue;
                    }
                    if (em) existingEmails.add(em);
                    toInsert.push({
                      first_name: (row.first_name || row.firstname || '').trim(),
                      last_name: last.trim(),
                      title: (row.title || row.role || '').trim() || null,
                      email: em || null,
                      phone: (row.phone || '').trim() || null,
                      created_by: user?.id ?? null,
                      assigned_user_id: user?.id ?? null,
                    });
                  }
                  if (toInsert.length > 0) {
                    const { error } = await supabase.from('contacts').insert(toInsert);
                    if (error) throw error;
                  }
                  setImportNotice(
                    `Imported ${toInsert.length} contacts (${skipped} duplicate/empty rows skipped).`
                  );
                  await fetchData(true);
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'CSV import failed.');
                } finally {
                  setImporting(false);
                }
              }}
            />
          </label>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-medium px-3 py-2 rounded"
          >
            <Plus className="h-3.5 w-3.5" />
            Create Contact
          </button>
        </div>
      </div>

      {importNotice && (
        <div className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded p-3">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {importNotice}
          </span>
          <button type="button" onClick={() => setImportNotice(null)}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded p-3">
        <div className="relative max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-2.5 top-2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search contacts or companies..."
            className="w-full pl-8 pr-3 py-1.5 text-sm border border-slate-200 rounded"
          />
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center justify-between gap-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded p-3">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </span>
          <button type="button" onClick={() => fetchData(false)} className="underline font-medium">
            Retry
          </button>
        </div>
      )}

      {status === 'loading' ? (
        <div className="bg-white border border-slate-200 rounded p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#337ab7]" />
          Loading contacts...
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded shadow-xs overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-2.5 px-4">Name</th>
                <th className="py-2.5 px-4">Title</th>
                <th className="py-2.5 px-4">Account (Company)</th>
                <th className="py-2.5 px-4">Email / Phone</th>
                <th className="py-2.5 px-4">Owner</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-slate-400">
                    No contacts found.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => {
                  const owner = c.assigned_user_id ? profileMap.get(c.assigned_user_id) : null;
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-4 font-medium text-slate-800">
                        <Link
                          href={`/contacts/${c.id}`}
                          className="text-[#337ab7] hover:underline font-medium"
                        >
                          {c.first_name} {c.last_name}
                        </Link>
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">{c.title || '—'}</td>
                      <td className="py-2.5 px-4">
                        {c.account ? (
                          <Link
                            href={`/accounts/${c.account.id}`}
                            className="text-[#337ab7] hover:underline font-medium"
                          >
                            {c.account.name}
                          </Link>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">
                        {c.email || '—'} {c.phone ? `· ${c.phone}` : ''}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">
                        {owner ? owner.full_name || owner.email : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditModal(c)}
                          title="Edit contact"
                          className="text-slate-400 hover:text-[#337ab7] p-1 mr-1"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(c.id)}
                          title="Delete contact"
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
                {editingId ? 'Edit Contact' : 'Create Contact'}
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
                  <label className="block text-xs font-medium text-slate-700 mb-1">First Name</label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Last Name *</label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Account (Company)
                </label>
                <select
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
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
                <label className="block text-xs font-medium text-slate-700 mb-1">Job Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded"
                />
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
                  <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Assigned Owner</label>
                <select
                  value={assignedUserId}
                  onChange={(e) => setAssignedUserId(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
                >
                  <option value="">{editingId ? 'Unassigned' : 'Assign to me (default)'}</option>
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name || p.email} ({p.email})
                    </option>
                  ))}
                </select>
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

export default function ContactsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading...</div>}>
      <ContactsContent />
    </Suspense>
  );
}
