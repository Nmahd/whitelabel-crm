'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { useBranding } from '@/components/crm/BrandingThemeProvider';
import type { Account } from '@/types/crm';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Lock,
  Search,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';

type PortalAccountRow = Pick<
  Account,
  'id' | 'name' | 'email' | 'industry' | 'portal_enabled' | 'portal_token'
>;

export default function CustomerPortalDirectoryPage() {
  const { branding } = useBranding();
  const [accounts, setAccounts] = useState<PortalAccountRow[]>([]);
  const [status, setStatus] = useState<'loading' | 'idle' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [enablingId, setEnablingId] = useState<string | null>(null);

  const fetchAccounts = useCallback(async () => {
    setStatus('loading');
    setErrorMsg('');
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('accounts')
        .select('id, name, email, industry, portal_enabled, portal_token')
        .order('name', { ascending: true });
      if (error) throw error;
      setAccounts((data as PortalAccountRow[]) || []);
      setStatus('idle');
    } catch (err) {
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load company portals.');
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from('accounts')
          .select('id, name, email, industry, portal_enabled, portal_token')
          .order('name', { ascending: true });
        if (!active) return;
        if (error) throw error;
        setAccounts((data as PortalAccountRow[]) || []);
        setStatus('idle');
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load company portals.');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function handleEnablePortal(accountId: string) {
    setEnablingId(accountId);
    setErrorMsg('');
    try {
      const res = await fetch(`/api/accounts/${accountId}/portal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'enable' }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to enable client portal.');
      }
      setAccounts((cur) =>
        cur.map((a) =>
          a.id === accountId
            ? {
                ...a,
                portal_enabled: Boolean(json.portal_enabled),
                portal_token: json.portal_token ?? null,
              }
            : a
        )
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not enable portal.');
    } finally {
      setEnablingId(null);
    }
  }

  async function handleCopyLink(accountId: string, token: string) {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/portal/c/${token}`);
      setCopiedId(accountId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setErrorMsg('Could not copy portal URL.');
    }
  }

  const filtered = accounts.filter((a) => {
    const q = query.trim().toLowerCase();
    return (
      !q ||
      a.name.toLowerCase().includes(q) ||
      (a.email || '').toLowerCase().includes(q) ||
      (a.industry || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-[#f2f2f2]">
      <header className="bg-white border-b border-[#e2e6ea] px-6 py-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {branding.logoUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={branding.logoUrl}
              alt={`${branding.companyName} CRM`}
              className="h-9 w-auto object-contain"
            />
          ) : (
            <span className="text-sm font-bold text-[#2b303a]">{branding.companyName}</span>
          )}
          <div className="border-l border-[#e2e6ea] pl-3">
            <h1 className="text-[13px] font-semibold text-[#2b303a]">
              Client Portals (Isolated Per Company)
            </h1>
            <p className="text-[11px] text-[#6c7a89]">
              Every company only sees its own invoices, quotes, requests &amp; synced tasks
            </p>
          </div>
        </div>
        <Link
          href="/accounts"
          className="inline-flex items-center gap-1.5 text-xs text-[#2b303a] hover:text-[#286090] border border-[#d6dbe0] bg-[#f8f9fb] px-2.5 py-1.5 rounded-[3px]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Accounts / Companies
        </Link>
      </header>

      <main className="max-w-5xl mx-auto p-5 space-y-4">
        <div className="bg-emerald-50 border border-emerald-200 rounded p-3.5 flex items-start gap-2.5 text-xs text-emerald-900">
          <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Strict Multi-Company Isolation Active</p>
            <p className="text-emerald-800 mt-0.5">
              Shared cross-company portal views are disabled. Share each company&apos;s unique
              private portal link below so clients only access their own invoices, quotes, and
              change requests.
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded p-3">
          <div className="relative max-w-md">
            <Search className="h-4 w-4 text-slate-400 absolute left-2.5 top-2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search company portals..."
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
            <button type="button" onClick={fetchAccounts} className="underline font-medium">
              Retry
            </button>
          </div>
        )}

        {status === 'loading' ? (
          <div className="bg-white border border-slate-200 rounded p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-[#337ab7]" />
            Loading company portals...
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
            <div className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  No companies found. Create a company under Accounts / Companies first.
                </div>
              ) : (
                filtered.map((acc) => {
                  const active = Boolean(acc.portal_enabled && acc.portal_token);
                  return (
                    <div
                      key={acc.id}
                      className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Building2 className="h-4 w-4 text-[#e5a93b] shrink-0" />
                          <Link
                            href={`/accounts/${acc.id}`}
                            className="text-sm font-semibold text-[#337ab7] hover:underline truncate"
                          >
                            {acc.name}
                          </Link>
                          <span
                            className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                              active
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                            }`}
                          >
                            {active ? 'Portal Active' : 'Portal Disabled'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {acc.email || 'No email'}
                          {acc.industry ? ` · ${acc.industry}` : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {active && acc.portal_token ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleCopyLink(acc.id, acc.portal_token!)}
                              className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                            >
                              {copiedId === acc.id ? (
                                <>
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  Copy Link
                                </>
                              )}
                            </button>
                            <Link
                              href={`/portal/c/${acc.portal_token}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded bg-[#337ab7] hover:bg-[#286090] text-white"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              Open Private Portal
                            </Link>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={enablingId === acc.id}
                            onClick={() => handleEnablePortal(acc.id)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
                          >
                            {enablingId === acc.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Lock className="h-3.5 w-3.5" />
                            )}
                            Enable Private Portal
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
