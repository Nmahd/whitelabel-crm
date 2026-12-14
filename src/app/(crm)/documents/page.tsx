'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import type { Account, CrmDocument, Opportunity } from '@/types/crm';
import { Upload, Loader2, AlertCircle, Download, Trash2, FileIcon, Pencil, X, Folder, Search } from 'lucide-react';

type AccountOption = Pick<Account, 'id' | 'name'>;
type OppOption = Pick<Opportunity, 'id' | 'name' | 'account_id'>;

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED_EXTENSIONS = new Set([
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'csv',
  'txt',
  'png',
  'jpg',
  'jpeg',
  'webp',
]);

export default function DocumentsPage() {
  const [docs, setDocs] = useState<CrmDocument[]>([]);
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [opportunities, setOpportunities] = useState<OppOption[]>([]);
  const [status, setStatus] = useState<'loading' | 'idle' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [uploading, setUploading] = useState(false);

  const [folder, setFolder] = useState('General');
  const [selectedFolder, setSelectedFolder] = useState<string>('ALL');
  const [query, setQuery] = useState('');
  const [accountId, setAccountId] = useState('');
  const [opportunityId, setOpportunityId] = useState('');

  // Edit link modal for existing documents
  const [editingDoc, setEditingDoc] = useState<CrmDocument | null>(null);
  const [editFolder, setEditFolder] = useState('General');
  const [editAccountId, setEditAccountId] = useState('');
  const [editOppId, setEditOppId] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const fetchDocs = useCallback(async (silent = false) => {
    if (!silent) setStatus('loading');
    setErrorMsg('');
    try {
      const supabase = createClient();
      const [docsRes, accRes, oppRes] = await Promise.all([
        supabase
          .from('documents')
          .select('*, account:accounts(id, name), opportunity:opportunities(id, name)')
          .order('created_at', { ascending: false }),
        supabase.from('accounts').select('id, name').order('name', { ascending: true }),
        supabase.from('opportunities').select('id, name, account_id').order('name', { ascending: true }),
      ]);

      if (docsRes.error) {
        // Fallback if migration 009 has not been run yet
        const fallback = await supabase
          .from('documents')
          .select('*')
          .order('created_at', { ascending: false });
        if (fallback.error) throw fallback.error;
        setDocs((fallback.data as CrmDocument[]) || []);
      } else {
        setDocs((docsRes.data as unknown as CrmDocument[]) || []);
      }

      setAccounts((accRes.data as AccountOption[]) || []);
      setOpportunities((oppRes.data as OppOption[]) || []);
      setStatus('idle');
    } catch (err) {
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load documents.');
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const [docsRes, accRes, oppRes] = await Promise.all([
          supabase
            .from('documents')
            .select('*, account:accounts(id, name), opportunity:opportunities(id, name)')
            .order('created_at', { ascending: false }),
          supabase.from('accounts').select('id, name').order('name', { ascending: true }),
          supabase.from('opportunities').select('id, name, account_id').order('name', { ascending: true }),
        ]);
        if (!active) return;

        if (docsRes.error) {
          const fallback = await supabase
            .from('documents')
            .select('*')
            .order('created_at', { ascending: false });
          if (!active) return;
          if (fallback.error) throw fallback.error;
          setDocs((fallback.data as CrmDocument[]) || []);
        } else {
          setDocs((docsRes.data as unknown as CrmDocument[]) || []);
        }

        setAccounts((accRes.data as AccountOption[]) || []);
        setOpportunities((oppRes.data as OppOption[]) || []);
        setStatus('idle');
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load documents.');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      setErrorMsg('Unsupported file type. Allowed: PDF, Office docs, CSV, TXT, PNG, JPG, WEBP.');
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setErrorMsg('File size must be under 10 MB.');
      return;
    }

    setUploading(true);
    setErrorMsg('');
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const filePath = `${user?.id || 'team'}/${Date.now()}-${safeName}`;

      const { error: uploadError } = await supabase.storage
        .from('crm-documents')
        .upload(filePath, file, { contentType: file.type, upsert: false });

      if (uploadError) throw uploadError;

      const payload: Record<string, unknown> = {
        name: file.name,
        file_path: filePath,
        mime_type: file.type || null,
        size_bytes: file.size,
        folder: folder.trim() || 'General',
        created_by: user?.id ?? null,
      };
      if (accountId) payload.account_id = accountId;
      if (opportunityId) payload.opportunity_id = opportunityId;

      const { error: dbError } = await supabase.from('documents').insert(payload);

      if (dbError) throw dbError;
      await fetchDocs(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  function openEditModal(doc: CrmDocument) {
    setEditingDoc(doc);
    setEditFolder(doc.folder || 'General');
    setEditAccountId(doc.account_id || '');
    setEditOppId(doc.opportunity_id || '');
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingDoc) return;
    setSavingEdit(true);
    setErrorMsg('');
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('documents')
        .update({
          folder: editFolder.trim() || 'General',
          account_id: editAccountId || null,
          opportunity_id: editOppId || null,
        })
        .eq('id', editingDoc.id);
      if (error) throw error;
      setEditingDoc(null);
      await fetchDocs();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update document links.');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDownload(doc: CrmDocument) {
    setErrorMsg('');
    const supabase = createClient();
    const { data, error } = await supabase.storage
      .from('crm-documents')
      .createSignedUrl(doc.file_path, 60);
    if (error || !data?.signedUrl) {
      setErrorMsg(error?.message || 'Could not generate download link.');
      return;
    }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  }

  async function handleDelete(doc: CrmDocument) {
    if (!confirm(`Delete "${doc.name}"?`)) return;
    const supabase = createClient();
    await supabase.storage.from('crm-documents').remove([doc.file_path]);
    const { error } = await supabase.from('documents').delete().eq('id', doc.id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setDocs((cur) => cur.filter((d) => d.id !== doc.id));
  }

  const filteredUploadOpps = accountId
    ? opportunities.filter((o) => o.account_id === accountId)
    : opportunities;
  const filteredEditOpps = editAccountId
    ? opportunities.filter((o) => o.account_id === editAccountId)
    : opportunities;

  const folders = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of docs) {
      const f = d.folder?.trim() || 'General';
      map.set(f, (map.get(f) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [docs]);

  const filteredDocs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return docs.filter((d) => {
      const f = d.folder?.trim() || 'General';
      if (selectedFolder !== 'ALL' && f !== selectedFolder) return false;
      if (!q) return true;
      return d.name.toLowerCase().includes(q) || f.toLowerCase().includes(q);
    });
  }, [docs, selectedFolder, query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-800">Documents</h1>
          <p className="text-xs text-slate-500">
            Proposals, contracts &amp; client files linked to Accounts &amp; Opportunities
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
            placeholder="Folder"
            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded w-28 bg-white"
          />
          <select
            value={accountId}
            onChange={(e) => {
              const nextAcc = e.target.value;
              setAccountId(nextAcc);
              if (
                nextAcc &&
                opportunityId &&
                !opportunities.some((o) => o.id === opportunityId && o.account_id === nextAcc)
              ) {
                setOpportunityId('');
              }
            }}
            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white max-w-[170px]"
          >
            <option value="">Account (Optional)</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <select
            value={opportunityId}
            onChange={(e) => setOpportunityId(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white max-w-[170px]"
          >
            <option value="">Opportunity (Optional)</option>
            {filteredUploadOpps.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
          <label className="inline-flex items-center gap-1.5 bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-medium px-3 py-2 rounded cursor-pointer">
            {uploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5" />
            )}
            Upload File
            <input type="file" onChange={handleUpload} disabled={uploading} className="hidden" />
          </label>
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center justify-between gap-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded p-3">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </span>
          <button type="button" onClick={() => fetchDocs(false)} className="underline font-medium">
            Retry
          </button>
        </div>
      )}

      {status === 'loading' ? (
        <div className="grid grid-cols-1 lg:grid-cols-[210px_1fr] gap-4 animate-pulse">
          <div className="bg-white border border-slate-200 rounded-md p-3 h-48 space-y-2">
            <div className="h-3.5 w-24 bg-slate-200 rounded" />
            <div className="h-7 bg-slate-100 rounded" />
            <div className="h-7 bg-slate-100 rounded" />
          </div>
          <div className="bg-white border border-slate-200 rounded-md p-4 h-64 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-6 bg-slate-100 rounded" />
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[210px_1fr] gap-4 items-start">
          {/* EspoCRM-style Left Folder Tree */}
          <aside className="bg-white border border-[#e2e6ea] rounded-md overflow-hidden">
            <div className="px-3 py-2 bg-[#f8f9fb] border-b border-[#e2e6ea] flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Folder className="h-3.5 w-3.5 text-[#286090]" />
              Folders
            </div>
            <div className="p-1.5 space-y-0.5 text-xs">
              <button
                type="button"
                onClick={() => setSelectedFolder('ALL')}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded transition-colors cursor-pointer ${
                  selectedFolder === 'ALL'
                    ? 'bg-[#eef4fb] text-[#1f4e78] font-semibold'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span>Top Level (All)</span>
                <span className="text-[10px] px-1.5 rounded-full bg-slate-100 text-slate-600">
                  {docs.length}
                </span>
              </button>
              {folders.map(([f, count]) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setSelectedFolder(f)}
                  className={`w-full flex items-center justify-between pl-5 pr-2.5 py-1.5 rounded transition-colors cursor-pointer ${
                    selectedFolder === f
                      ? 'bg-[#eef4fb] text-[#1f4e78] font-semibold'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span className="truncate">{f}</span>
                  <span className="text-[10px] px-1.5 rounded-full bg-slate-100 text-slate-600">
                    {count}
                  </span>
                </button>
              ))}
            </div>
          </aside>

          <div className="space-y-2.5 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500">
                Folder:{' '}
                <strong className="text-slate-800">
                  {selectedFolder === 'ALL' ? 'Top Level (All)' : selectedFolder}
                </strong>
              </span>
              <div className="relative w-56">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter files..."
                  className="w-full h-[30px] pl-8 pr-3 text-xs bg-white border border-slate-200 rounded-md focus:border-[#286090]"
                />
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-md shadow-xs overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                    <th className="py-2.5 px-4">File Name</th>
                    <th className="py-2.5 px-4">Folder</th>
                    <th className="py-2.5 px-4">Account</th>
                    <th className="py-2.5 px-4">Opportunity</th>
                    <th className="py-2.5 px-4">Size</th>
                    <th className="py-2.5 px-4">Uploaded</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDocs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-xs text-slate-400">
                        No documents in this folder.
                      </td>
                    </tr>
                  ) : (
                    filteredDocs.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-4 font-medium text-slate-800 flex items-center gap-2">
                      <FileIcon className="h-4 w-4 text-[#337ab7] shrink-0" />
                      <span className="truncate">{d.name}</span>
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">{d.folder || 'General'}</td>
                    <td className="py-2.5 px-4 text-xs">
                      {d.account ? (
                        <Link
                          href={`/accounts/${d.account.id}`}
                          className="text-[#337ab7] hover:underline font-medium"
                        >
                          {d.account.name}
                        </Link>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-xs">
                      {d.opportunity ? (
                        <Link
                          href={`/opportunities/${d.opportunity.id}`}
                          className="text-[#337ab7] hover:underline"
                        >
                          {d.opportunity.name}
                        </Link>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-500">
                      {(d.size_bytes / 1024).toFixed(1)} KB
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-500">
                      {new Date(d.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-2.5 px-4 text-right space-x-1 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditModal(d)}
                        className="text-slate-400 hover:text-[#337ab7] p-1"
                        title="Edit Folder & Links"
                      >
                        <Pencil className="h-4 w-4 inline" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownload(d)}
                        className="text-[#337ab7] hover:text-[#286090] p-1"
                        title="Download"
                      >
                        <Download className="h-4 w-4 inline" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(d)}
                        className="text-slate-400 hover:text-rose-600 p-1"
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4 inline" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
            </div>
          </div>
        </div>
      )}

      {editingDoc && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h2 className="text-sm font-semibold text-slate-800 truncate">
                Link Document: {editingDoc.name}
              </h2>
              <button
                type="button"
                onClick={() => setEditingDoc(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-5 space-y-3 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Folder</label>
                <input
                  type="text"
                  value={editFolder}
                  onChange={(e) => setEditFolder(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Account (Company)
                </label>
                <select
                  value={editAccountId}
                  onChange={(e) => {
                    const nextAcc = e.target.value;
                    setEditAccountId(nextAcc);
                    if (
                      nextAcc &&
                      editOppId &&
                      !opportunities.some((o) => o.id === editOppId && o.account_id === nextAcc)
                    ) {
                      setEditOppId('');
                    }
                  }}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
                >
                  <option value="">No company linked</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Linked Opportunity
                </label>
                <select
                  value={editOppId}
                  onChange={(e) => setEditOppId(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
                >
                  <option value="">No opportunity linked</option>
                  {filteredEditOpps.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingDoc(null)}
                  className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium bg-[#337ab7] hover:bg-[#286090] text-white rounded disabled:opacity-50"
                >
                  {savingEdit && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Links
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
