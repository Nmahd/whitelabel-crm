'use client';

import { useEffect, useState, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useRealtimeRefresh } from '@/lib/supabase/use-realtime';
import type { Account, Profile } from '@/types/crm';
import {
  Plus,
  Search,
  Loader2,
  AlertCircle,
  X,
  Trash2,
  Globe,
  Users,
  Briefcase,
  Sparkles,
  CheckCircle2,
  ArrowLeft,
  ShieldCheck,
  Download,
  Upload,
} from 'lucide-react';
import { downloadCsvFile, parseCsvRecords } from '@/lib/csv-utils';
import CompanyLogo from '@/components/crm/CompanyLogo';
import { normalizeWebsiteUrl } from '@/lib/company-logo';

type ProfileLite = Pick<Profile, 'id' | 'full_name' | 'email'>;
interface AccountWithCounts extends Account {
  contacts?: { count: number }[];
  opportunities?: { count: number }[];
}

function AccountsContent() {
  const searchParams = useSearchParams();
  const [accounts, setAccounts] = useState<AccountWithCounts[]>([]);
  const [profiles, setProfiles] = useState<ProfileLite[]>([]);
  const [status, setStatus] = useState<'loading' | 'idle' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(searchParams.get('new') === '1');
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [website, setWebsite] = useState('');
  const [industry, setIndustry] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [description, setDescription] = useState('');
  const [assignedUserId, setAssignedUserId] = useState('');

  const [modalStep, setModalStep] = useState<'edit' | 'verify'>('edit');
  const [enrichStatus, setEnrichStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [enrichNote, setEnrichNote] = useState('');
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  const fetchAccounts = useCallback(async (silent = false) => {
    if (!silent) setStatus('loading');
    setErrorMsg('');
    try {
      const supabase = createClient();
      const [accRes, profRes] = await Promise.all([
        supabase
          .from('accounts')
          .select('*, contacts(count), opportunities(count)')
          .order('created_at', { ascending: false }),
        supabase.from('profiles').select('id, full_name, email').order('full_name', { ascending: true }),
      ]);
      if (accRes.error) throw accRes.error;
      if (profRes.error) throw profRes.error;
      setAccounts((accRes.data as unknown as AccountWithCounts[]) || []);
      setProfiles((profRes.data as ProfileLite[]) || []);
      setStatus('idle');
    } catch (err) {
      if (!silent) setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load accounts.');
    }
  }, []);

  const handleRealtimeAccounts = useCallback(() => {
    void fetchAccounts(true);
  }, [fetchAccounts]);

  useRealtimeRefresh({
    tables: ['accounts'],
    onRefresh: handleRealtimeAccounts,
    channelKey: 'accounts-page',
  });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const [accRes, profRes] = await Promise.all([
          supabase
            .from('accounts')
            .select('*, contacts(count), opportunities(count)')
            .order('created_at', { ascending: false }),
          supabase.from('profiles').select('id, full_name, email').order('full_name', { ascending: true }),
        ]);
        if (!active) return;
        if (accRes.error) throw accRes.error;
        if (profRes.error) throw profRes.error;
        setAccounts((accRes.data as unknown as AccountWithCounts[]) || []);
        setProfiles((profRes.data as ProfileLite[]) || []);
        setStatus('idle');
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load accounts.');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  function resetCreateModal() {
    setName('');
    setWebsite('');
    setIndustry('');
    setPhone('');
    setEmail('');
    setDescription('');
    setAssignedUserId('');
    setModalStep('edit');
    setEnrichStatus('idle');
    setEnrichNote('');
    setLogoPreviewUrl(null);
    setModalOpen(false);
  }

  async function handleFetchWebsiteDetails() {
    const trimmed = website.trim();
    if (!trimmed) {
      setEnrichStatus('error');
      setEnrichNote('Please enter a website URL first, or fill details manually below.');
      return;
    }

    setEnrichStatus('loading');
    setEnrichNote('');
    try {
      const res = await fetch('/api/accounts/enrich', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ website: trimmed }),
      });
      const data = await res.json();

      if (data.website) setWebsite(data.website);
      if (data.logoUrl) setLogoPreviewUrl(data.logoUrl);

      if (!res.ok) {
        setEnrichStatus('error');
        setEnrichNote(
          data.error || 'Could not auto-fetch from website. You can continue filling manually.'
        );
        return;
      }

      if (data.name && !name.trim()) setName(data.name);
      if (data.industry && !industry.trim()) setIndustry(data.industry);
      if (data.phone && !phone.trim()) setPhone(data.phone);
      if (data.email && !email.trim()) setEmail(data.email);
      if (data.description && !description.trim()) setDescription(data.description);

      setEnrichStatus('success');
      setEnrichNote('Details fetched! Review or edit any field, then verify before saving.');
    } catch {
      setEnrichStatus('error');
      setEnrichNote('Network error while fetching website. You can continue filling manually.');
    }
  }

  function handleProceedToVerify(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setModalStep('verify');
  }

  async function handleConfirmCreate() {
    setSaving(true);
    setErrorMsg('');
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const cleanedWebsite = normalizeWebsiteUrl(website) || website.trim() || null;

      const { error } = await supabase.from('accounts').insert({
        name: name.trim(),
        website: cleanedWebsite,
        industry: industry.trim() || null,
        phone: phone.trim() || null,
        email: email.trim() || null,
        description: description.trim() || null,
        created_by: user?.id ?? null,
        assigned_user_id: assignedUserId || user?.id || null,
      });
      if (error) throw error;
      resetCreateModal();
      await fetchAccounts();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create account.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this account? Linked contacts and deals will be unlinked.')) return;
    const supabase = createClient();
    const { error } = await supabase.from('accounts').delete().eq('id', id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setAccounts((cur) => cur.filter((a) => a.id !== id));
  }

  const profileMap = new Map(profiles.map((p) => [p.id, p]));

  const filtered = accounts.filter((a) => {
    const q = query.trim().toLowerCase();
    return (
      !q ||
      a.name.toLowerCase().includes(q) ||
      (a.industry || '').toLowerCase().includes(q) ||
      (a.email || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-800">Accounts / Companies</h1>
          <p className="text-xs text-slate-500">
            Client companies — click any company to manage its contacts, deals, invoices, cases &amp; synced tasks
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              downloadCsvFile(
                `crm-companies-${new Date().toISOString().slice(0, 10)}.csv`,
                ['Company Name', 'Industry', 'Website', 'Email', 'Phone'],
                filtered.map((a) => [
                  a.name,
                  a.industry || '',
                  a.website || '',
                  a.email || '',
                  a.phone || '',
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
                  const existingNames = new Set(
                    accounts.map((a) => a.name.trim().toLowerCase())
                  );
                  const supabase = createClient();
                  const {
                    data: { user },
                  } = await supabase.auth.getUser();
                  const toInsert: Record<string, unknown>[] = [];
                  let skipped = 0;
                  for (const row of rows) {
                    const compName = (row.company_name || row.name || row.company || '').trim();
                    if (!compName || existingNames.has(compName.toLowerCase())) {
                      skipped += 1;
                      continue;
                    }
                    existingNames.add(compName.toLowerCase());
                    toInsert.push({
                      name: compName,
                      industry: (row.industry || '').trim() || null,
                      website: normalizeWebsiteUrl(row.website || ''),
                      email: (row.email || '').trim() || null,
                      phone: (row.phone || '').trim() || null,
                      created_by: user?.id ?? null,
                      assigned_user_id: user?.id ?? null,
                    });
                  }
                  if (toInsert.length > 0) {
                    const { error } = await supabase.from('accounts').insert(toInsert);
                    if (error) throw error;
                  }
                  setImportNotice(
                    `Imported ${toInsert.length} companies (${skipped} duplicate/empty rows skipped).`
                  );
                  await fetchAccounts(true);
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
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-medium px-3 py-2 rounded"
          >
            <Plus className="h-3.5 w-3.5" />
            Create Account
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
            placeholder="Search accounts / companies..."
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
          <button type="button" onClick={() => fetchAccounts(false)} className="underline font-medium">
            Retry
          </button>
        </div>
      )}

      {status === 'loading' ? (
        <div className="bg-white border border-slate-200 rounded p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#337ab7]" />
          Loading accounts...
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded shadow-xs overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-2.5 px-4">Name</th>
                <th className="py-2.5 px-4">Industry</th>
                <th className="py-2.5 px-4">Linked</th>
                <th className="py-2.5 px-4">Website</th>
                <th className="py-2.5 px-4">Owner</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-slate-400">
                    No accounts found.
                  </td>
                </tr>
              ) : (
                filtered.map((acc) => {
                  const contactCount = acc.contacts?.[0]?.count ?? 0;
                  const oppCount = acc.opportunities?.[0]?.count ?? 0;
                  const owner = acc.assigned_user_id ? profileMap.get(acc.assigned_user_id) : null;

                  return (
                    <tr key={acc.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-4 font-medium">
                        <div className="flex items-center gap-2.5">
                          <CompanyLogo name={acc.name} website={acc.website} sizeClass="h-8 w-8" />
                          <div>
                            <Link
                              href={`/accounts/${acc.id}`}
                              className="text-[#337ab7] hover:underline"
                            >
                              {acc.name}
                            </Link>
                            {(acc.phone || acc.email) && (
                              <p className="text-[11px] text-slate-400 font-normal">
                                {acc.phone || ''} {acc.email ? `${acc.phone ? '· ' : ''}${acc.email}` : ''}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">{acc.industry || '—'}</td>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2 text-[11px] text-slate-600">
                          <Link
                            href={`/accounts/${acc.id}`}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200"
                            title="Linked contacts"
                          >
                            <Users className="h-3 w-3 text-slate-500" />
                            {contactCount}
                          </Link>
                          <Link
                            href={`/accounts/${acc.id}`}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200"
                            title="Linked opportunities"
                          >
                            <Briefcase className="h-3 w-3 text-slate-500" />
                            {oppCount}
                          </Link>
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-xs">
                        {acc.website ? (
                          <a
                            href={acc.website.startsWith('http') ? acc.website : `https://${acc.website}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#337ab7] hover:underline inline-flex items-center gap-1"
                          >
                            <Globe className="h-3 w-3" />
                            {acc.website}
                          </a>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">
                        {owner ? owner.full_name || owner.email : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(acc.id)}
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
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-800">
                  {modalStep === 'edit' ? 'Create Account' : 'Verify Account Details'}
                </h2>
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                  {modalStep === 'edit' ? 'Step 1 of 2' : 'Step 2 of 2'}
                </span>
              </div>
              <button
                type="button"
                onClick={resetCreateModal}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {modalStep === 'edit' ? (
              <form onSubmit={handleProceedToVerify} className="p-5 space-y-3 text-sm">
                <div className="bg-slate-50 border border-slate-200 rounded-md p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-medium text-slate-700">
                      Website (Optional Auto-Fill)
                    </label>
                    <span className="text-[11px] text-slate-400">Logo not uploaded to DB</span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={website}
                      onChange={(e) => {
                        setWebsite(e.target.value);
                        setLogoPreviewUrl(null);
                        if (enrichStatus !== 'idle') setEnrichStatus('idle');
                      }}
                      placeholder="e.g. https://acme.com"
                      className="flex-1 px-3 py-1.5 border border-slate-300 rounded bg-white text-sm"
                    />
                    <button
                      type="button"
                      onClick={handleFetchWebsiteDetails}
                      disabled={enrichStatus === 'loading'}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-900 text-white rounded disabled:opacity-50 shrink-0"
                    >
                      {enrichStatus === 'loading' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      {enrichStatus === 'loading' ? 'Fetching...' : 'Fetch Details'}
                    </button>
                  </div>
                  {enrichStatus === 'success' && enrichNote && (
                    <p className="text-[11px] text-emerald-700 flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      {enrichNote}
                    </p>
                  )}
                  {enrichStatus === 'error' && enrichNote && (
                    <p className="text-[11px] text-amber-700 flex items-center gap-1.5">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      {enrichNote}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-3 pt-1">
                  <CompanyLogo
                    name={name}
                    website={website}
                    previewUrl={logoPreviewUrl}
                    sizeClass="h-11 w-11"
                  />
                  <div className="flex-1">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Company Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Enter company name manually or fetch from website"
                      className="w-full px-3 py-1.5 border border-slate-300 rounded"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Industry</label>
                    <input
                      type="text"
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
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
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Assigned Owner
                    </label>
                    <select
                      value={assignedUserId}
                      onChange={(e) => setAssignedUserId(e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
                    >
                      <option value="">Assign to me (default)</option>
                      {profiles.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.full_name || p.email} ({p.email})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={resetCreateModal}
                    className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded text-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium bg-[#337ab7] hover:bg-[#286090] text-white rounded"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Review &amp; Verify
                  </button>
                </div>
              </form>
            ) : (
              <div className="p-5 space-y-4 text-sm">
                <div className="flex items-center gap-3 p-3 bg-slate-50 border border-slate-200 rounded-md">
                  <CompanyLogo
                    name={name}
                    website={website}
                    previewUrl={logoPreviewUrl}
                    sizeClass="h-12 w-12"
                  />
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-800 truncate">{name.trim()}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {normalizeWebsiteUrl(website) || website.trim() || 'No website provided'}
                    </p>
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs border border-slate-200 rounded-md p-3">
                  <div>
                    <dt className="text-slate-400">Industry</dt>
                    <dd className="font-medium text-slate-700">{industry.trim() || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Phone</dt>
                    <dd className="font-medium text-slate-700">{phone.trim() || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Email</dt>
                    <dd className="font-medium text-slate-700 break-all">{email.trim() || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Assigned Owner</dt>
                    <dd className="font-medium text-slate-700">
                      {assignedUserId
                        ? profileMap.get(assignedUserId)?.full_name ||
                          profileMap.get(assignedUserId)?.email ||
                          'Selected user'
                        : 'Assign to me (default)'}
                    </dd>
                  </div>
                  {description.trim() && (
                    <div className="col-span-2 pt-1 border-t border-slate-100">
                      <dt className="text-slate-400">Website Description</dt>
                      <dd className="text-slate-600 mt-0.5 line-clamp-2">{description.trim()}</dd>
                    </div>
                  )}
                </dl>

                <p className="text-[11px] text-slate-500 bg-blue-50/70 border border-blue-100 rounded px-3 py-2">
                  Please confirm the details above are accurate. The company logo is loaded
                  dynamically from the website domain and is not uploaded to the database.
                </p>

                <div className="flex justify-between gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setModalStep('edit')}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 rounded text-slate-700 hover:bg-slate-50"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back to Edit
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmCreate}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium bg-[#337ab7] hover:bg-[#286090] text-white rounded disabled:opacity-50"
                  >
                    {saving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    {saving ? 'Saving...' : 'Confirm & Save Account'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function AccountsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading...</div>}>
      <AccountsContent />
    </Suspense>
  );
}
