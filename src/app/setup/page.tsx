'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Database,
  ShieldCheck,
  Building2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Copy,
  Check,
  ArrowRight,
  Sparkles,
  PlugZap,
  Sun,
  Moon,
} from 'lucide-react';

type DbEngine = 'supabase' | 'postgres' | 'mariadb' | 'mongodb' | 'firebase';

const ENGINE_OPTIONS: Array<{ id: DbEngine; label: string; sub: string }> = [
  { id: 'postgres', label: 'PostgreSQL', sub: 'Neon, RDS, Railway' },
  { id: 'mariadb', label: 'MariaDB / MySQL', sub: 'MySQL 8, MariaDB' },
  { id: 'mongodb', label: 'MongoDB', sub: 'Atlas / Self-Hosted' },
  { id: 'firebase', label: 'Firebase', sub: 'Cloud Firestore' },
  { id: 'supabase', label: 'Supabase', sub: 'Cloud / Self-Hosted' },
];

export default function SetupWizardPage() {
  const [checking, setChecking] = useState(true);
  const [alreadySetup, setAlreadySetup] = useState(false);
  const [themeMode, setThemeMode] = useState<'light' | 'dark'>('light');

  const [engine, setEngine] = useState<DbEngine>('postgres');
  const [supabaseUrl, setSupabaseUrl] = useState('');
  const [anonKey, setAnonKey] = useState('');
  const [serviceRoleKey, setServiceRoleKey] = useState('');
  const [postgresUri, setPostgresUri] = useState('');
  const [mariadbUri, setMariadbUri] = useState('');
  const [mongoUri, setMongoUri] = useState('');
  const [mongoDbName, setMongoDbName] = useState('whitelabel_crm');
  const [firebaseJson, setFirebaseJson] = useState('');

  const [companyName, setCompanyName] = useState('');
  const [appDomain, setAppDomain] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{
    engine: string;
    migrationsCount: number;
    adminEmail: string;
    savedConfigFile: boolean;
    envSnippet: string;
  } | null>(null);
  const [copiedEnv, setCopiedEnv] = useState(false);

  const isDark = themeMode === 'dark';

  useEffect(() => {
    fetch('/api/setup')
      .then((r) => r.json())
      .then((data) => {
        if (data?.setupCompleted) setAlreadySetup(true);
        if (data?.supabaseUrl) setSupabaseUrl(data.supabaseUrl);
      })
      .catch(() => undefined)
      .finally(() => setChecking(false));
  }, []);

  function buildDbPayload() {
    return {
      engine,
      supabaseUrl,
      anonKey,
      serviceRoleKey,
      postgresUri,
      mariadbUri,
      mongoUri,
      mongoDbName,
      firebaseServiceAccountJson: firebaseJson,
    };
  }

  async function handleTestConnection() {
    setTesting(true);
    setTestResult(null);
    setError('');
    try {
      const res = await fetch('/api/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'test', ...buildDbPayload() }),
      });
      const rawText = await res.text();
      let json: { ok?: boolean; message?: string; error?: string } = {};
      try {
        json = JSON.parse(rawText);
      } catch {
        json = {
          ok: false,
          error: `Server returned HTTP ${res.status} (timeout or gateway error). Check DB Network Access / URI.`,
        };
      }
      setTestResult({ ok: Boolean(json.ok), message: json.message || json.error || 'Done' });
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : 'Connection test failed',
      });
    } finally {
      setTesting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'install',
          ...buildDbPayload(),
          themeMode,
          companyName,
          appDomain,
          adminName,
          adminEmail,
          adminPassword,
        }),
      });
      const rawText = await res.text();
      let json: {
        error?: string;
        engine: string;
        migrationsCount: number;
        adminEmail: string;
        savedConfigFile: boolean;
        envSnippet: string;
      } | null = null;
      try {
        json = JSON.parse(rawText);
      } catch {
        setError(
          `Server returned HTTP ${res.status} (timeout or gateway error). Ensure your DB allows external connections (e.g. 0.0.0.0/0 in Atlas).`
        );
        setSubmitting(false);
        return;
      }
      if (!res.ok || !json) {
        setError(json?.error || 'Setup failed');
        setSubmitting(false);
        return;
      }
      setResult(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error');
    } finally {
      setSubmitting(false);
    }
  }

  function handleCopyEnv() {
    if (!result?.envSnippet) return;
    navigator.clipboard.writeText(result.envSnippet);
    setCopiedEnv(true);
    setTimeout(() => setCopiedEnv(false), 2000);
  }

  const pageCls = isDark
    ? 'min-h-screen bg-[#17181c] text-[#f4f4f6] transition-colors'
    : 'min-h-screen bg-[#f2f4f7] text-[#2b303a] transition-colors';

  const cardCls = isDark
    ? 'rounded-xl border border-[#363842] bg-[#25262c] shadow-lg'
    : 'rounded-xl border border-[#e2e6ea] bg-white shadow-sm';

  const inputCls = isDark
    ? 'w-full rounded-lg border border-[#3a3d47] bg-[#1c1d22] px-3 py-2 text-sm text-[#f4f4f6] placeholder:text-[#8b909e] focus:border-[#3b82f6] focus:outline-none'
    : 'w-full rounded-lg border border-[#d6dbe0] bg-white px-3 py-2 text-sm text-[#2b303a] placeholder:text-slate-400 focus:border-[#286090] focus:outline-none';

  const labelCls = isDark ? 'block text-xs font-medium text-[#b4b8c4] mb-1' : 'block text-xs font-medium text-slate-600 mb-1';

  const primaryBtnCls = isDark
    ? 'bg-[#3b82f6] hover:bg-[#2563eb] text-white'
    : 'bg-[#286090] hover:bg-[#204d74] text-white';

  if (checking) {
    return (
      <div className={`${pageCls} flex items-center justify-center`}>
        <Loader2 className="h-6 w-6 animate-spin text-[#3b82f6]" />
      </div>
    );
  }

  if (alreadySetup && !result) {
    return (
      <div className={`${pageCls} flex items-center justify-center p-6`}>
        <div className={`max-w-md w-full p-6 text-center space-y-4 ${cardCls}`}>
          <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto" />
          <h1 className="text-xl font-semibold">CRM Setup Already Completed</h1>
          <p className={`text-sm ${isDark ? 'text-[#b4b8c4]' : 'text-slate-500'}`}>
            Your database, branding, and Super Admin account are already initialized. Sign in to
            manage branding, domains, and databases in Administration Settings.
          </p>
          <Link
            href="/login"
            className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition ${primaryBtnCls}`}
          >
            Go to Login <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={`${pageCls} py-8 px-4`}>
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Top Theme Toggle */}
        <div className="flex justify-end">
          <div
            className={`inline-flex rounded-lg border p-0.5 text-xs ${
              isDark ? 'border-[#363842] bg-[#202127]' : 'border-[#e2e6ea] bg-white'
            }`}
          >
            <button
              type="button"
              onClick={() => setThemeMode('light')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium cursor-pointer transition ${
                !isDark
                  ? 'bg-[#286090] text-white'
                  : 'text-[#b4b8c4] hover:text-white'
              }`}
            >
              <Sun className="h-3.5 w-3.5" /> Light
            </button>
            <button
              type="button"
              onClick={() => setThemeMode('dark')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium cursor-pointer transition ${
                isDark
                  ? 'bg-[#3b82f6] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Moon className="h-3.5 w-3.5" /> Dark
            </button>
          </div>
        </div>

        <div className="text-center space-y-2">
          <div
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${
              isDark
                ? 'border-[#3b82f6]/40 bg-[#3b82f6]/15 text-[#60a5fa]'
                : 'border-[#286090]/30 bg-[#286090]/10 text-[#286090]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" /> 1-Click Multi-DB White-Label CRM Installer
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Connect Any Database &amp; Launch CRM</h1>
          <p className={`text-sm ${isDark ? 'text-[#b4b8c4]' : 'text-slate-500'}`}>
            Choose PostgreSQL, MariaDB/MySQL, MongoDB, Firebase Firestore, or Supabase — we
            auto-create the schema and provision your Super Admin.
          </p>
        </div>

        {result ? (
          <div className={`${cardCls} p-6 space-y-5`}>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-6 w-6 text-emerald-500 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-lg font-semibold text-emerald-500">
                  Setup Complete on {result.engine.toUpperCase()} ({result.migrationsCount} tables/collections)
                </h2>
                <p className={`text-sm mt-1 ${isDark ? 'text-[#b4b8c4]' : 'text-slate-600'}`}>
                  Super Admin account <span className="font-mono font-semibold">{result.adminEmail}</span>{' '}
                  is ready.
                </p>
              </div>
            </div>

            <div
              className={`rounded-lg border p-4 space-y-2 ${
                isDark ? 'border-[#363842] bg-[#1c1d22]' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium">
                  Set these Environment Variables in your hosting dashboard (Netlify / Vercel / Docker):
                </span>
                <button
                  type="button"
                  onClick={handleCopyEnv}
                  className="inline-flex items-center gap-1 text-xs text-[#3b82f6] hover:underline cursor-pointer"
                >
                  {copiedEnv ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedEnv ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre className="text-xs font-mono opacity-80 overflow-x-auto whitespace-pre-wrap">
                {result.envSnippet}
              </pre>
            </div>

            <div className="flex justify-end">
              <Link
                href="/login"
                className={`inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium transition ${primaryBtnCls}`}
              >
                Continue to Login <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className={`${cardCls} p-6 space-y-6`}>
            {error && (
              <div className="flex items-start gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-500">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-4">
              <div
                className={`flex items-center justify-between border-b pb-2 ${
                  isDark ? 'border-[#363842]' : 'border-[#e2e6ea]'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Database className="h-4 w-4 text-[#3b82f6]" />
                  1. Select Database Engine
                </div>
                <button
                  type="button"
                  onClick={handleTestConnection}
                  disabled={testing}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1 text-xs font-medium cursor-pointer disabled:opacity-50 ${
                    isDark
                      ? 'border-[#3a3d47] bg-[#2d2f36] hover:bg-[#363842] text-[#f4f4f6]'
                      : 'border-[#d6dbe0] bg-[#f8f9fb] hover:bg-[#edf1f5] text-[#2b303a]'
                  }`}
                >
                  {testing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <PlugZap className="h-3.5 w-3.5 text-emerald-500" />
                  )}
                  Test Connection
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {ENGINE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setEngine(opt.id);
                      setTestResult(null);
                    }}
                    className={`rounded-lg border p-2.5 text-left transition cursor-pointer ${
                      engine === opt.id
                        ? isDark
                          ? 'border-[#3b82f6] bg-[#3b82f6]/15 text-white'
                          : 'border-[#286090] bg-[#286090]/10 text-[#286090]'
                        : isDark
                          ? 'border-[#363842] bg-[#202127] text-[#b4b8c4] hover:border-[#4b4e5b]'
                          : 'border-[#e2e6ea] bg-[#f8f9fb] text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <div className="text-xs font-semibold">{opt.label}</div>
                    <div className="text-[10px] opacity-75 mt-0.5">{opt.sub}</div>
                  </button>
                ))}
              </div>

              {testResult && (
                <div
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                    testResult.ok
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-500'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-500'
                  }`}
                >
                  {testResult.ok ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0" />
                  )}
                  <span>{testResult.message}</span>
                </div>
              )}

              {engine === 'postgres' && (
                <div>
                  <label className={labelCls}>PostgreSQL Connection URI</label>
                  <input
                    type="password"
                    required
                    value={postgresUri}
                    onChange={(e) => setPostgresUri(e.target.value)}
                    placeholder="postgresql://user:password@host:5432/dbname"
                    className={inputCls}
                  />
                </div>
              )}

              {engine === 'mariadb' && (
                <div>
                  <label className={labelCls}>MariaDB / MySQL Connection URI</label>
                  <input
                    type="password"
                    required
                    value={mariadbUri}
                    onChange={(e) => setMariadbUri(e.target.value)}
                    placeholder="mysql://user:password@host:3306/whitelabel_crm"
                    className={inputCls}
                  />
                </div>
              )}

              {engine === 'mongodb' && (
                <div className="grid sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className={labelCls}>MongoDB Connection URI</label>
                    <input
                      type="password"
                      required
                      value={mongoUri}
                      onChange={(e) => setMongoUri(e.target.value)}
                      placeholder="mongodb+srv://user:pass@cluster.mongodb.net/"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Database Name</label>
                    <input
                      type="text"
                      required
                      value={mongoDbName}
                      onChange={(e) => setMongoDbName(e.target.value)}
                      placeholder="whitelabel_crm"
                      className={inputCls}
                    />
                  </div>
                </div>
              )}

              {engine === 'firebase' && (
                <div>
                  <label className={labelCls}>Firebase Service Account JSON</label>
                  <textarea
                    required
                    rows={4}
                    value={firebaseJson}
                    onChange={(e) => setFirebaseJson(e.target.value)}
                    placeholder='{"type":"service_account","project_id":"...","private_key":"...","client_email":"..."}'
                    className={`${inputCls} font-mono text-xs`}
                  />
                </div>
              )}

              {engine === 'supabase' && (
                <div className="grid gap-3">
                  <div>
                    <label className={labelCls}>Supabase Project URL</label>
                    <input
                      type="url"
                      required
                      value={supabaseUrl}
                      onChange={(e) => setSupabaseUrl(e.target.value)}
                      placeholder="https://xxxxx.supabase.co"
                      className={inputCls}
                    />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Supabase Anon Key</label>
                      <input
                        type="password"
                        required
                        value={anonKey}
                        onChange={(e) => setAnonKey(e.target.value)}
                        placeholder="eyJ..."
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Supabase Service Role Key</label>
                      <input
                        type="password"
                        required
                        value={serviceRoleKey}
                        onChange={(e) => setServiceRoleKey(e.target.value)}
                        placeholder="eyJ..."
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>
                      Postgres Connection URI (for automatic SQL migrations)
                    </label>
                    <input
                      type="password"
                      required
                      value={postgresUri}
                      onChange={(e) => setPostgresUri(e.target.value)}
                      placeholder="postgresql://postgres.[ref]:[password]@aws-0-xx.pooler.supabase.com:6543/postgres"
                      className={inputCls}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-4">
              <div
                className={`flex items-center gap-2 text-sm font-semibold border-b pb-2 ${
                  isDark ? 'border-[#363842]' : 'border-[#e2e6ea]'
                }`}
              >
                <Building2 className="h-4 w-4 text-[#3b82f6]" />
                2. Organization &amp; Domain
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Company / CRM Name</label>
                  <input
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Acme Corp"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>CRM Domain (optional)</label>
                  <input
                    type="text"
                    value={appDomain}
                    onChange={(e) => setAppDomain(e.target.value)}
                    placeholder="crm.acmecorp.com"
                    className={inputCls}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div
                className={`flex items-center gap-2 text-sm font-semibold border-b pb-2 ${
                  isDark ? 'border-[#363842]' : 'border-[#e2e6ea]'
                }`}
              >
                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                3. Super Admin Account
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className={labelCls}>Full Name</label>
                  <input
                    type="text"
                    required
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="Alex Morgan"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Email</label>
                  <input
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="admin@acmecorp.com"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Password</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Min 8 chars"
                    className={inputCls}
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className={`w-full flex items-center justify-center gap-2 rounded-lg disabled:opacity-60 px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${primaryBtnCls}`}
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Initializing Database &amp; Super Admin...
                </>
              ) : (
                'Run 1-Click Multi-DB Setup'
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
