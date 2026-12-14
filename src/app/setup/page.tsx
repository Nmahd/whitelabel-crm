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
} from 'lucide-react';

type DbEngine = 'supabase' | 'postgres' | 'mariadb' | 'mongodb' | 'firebase';

const ENGINE_OPTIONS: Array<{ id: DbEngine; label: string; sub: string }> = [
  { id: 'postgres', label: 'PostgreSQL', sub: 'Neon, RDS, Railway, Local' },
  { id: 'mariadb', label: 'MariaDB / MySQL', sub: 'MySQL 8, MariaDB, VPS' },
  { id: 'mongodb', label: 'MongoDB', sub: 'Atlas or Self-Hosted' },
  { id: 'firebase', label: 'Firebase Firestore', sub: 'Google Cloud NoSQL' },
  { id: 'supabase', label: 'Supabase', sub: 'Cloud or Self-Hosted' },
];

export default function SetupWizardPage() {
  const [checking, setChecking] = useState(true);
  const [alreadySetup, setAlreadySetup] = useState(false);

  const [engine, setEngine] = useState<DbEngine>('postgres');
  // Supabase
  const [supabaseUrl, setSupabaseUrl] = useState('');
  const [anonKey, setAnonKey] = useState('');
  const [serviceRoleKey, setServiceRoleKey] = useState('');
  // Postgres
  const [postgresUri, setPostgresUri] = useState('');
  // MariaDB
  const [mariadbUri, setMariadbUri] = useState('');
  // MongoDB
  const [mongoUri, setMongoUri] = useState('');
  const [mongoDbName, setMongoDbName] = useState('whitelabel_crm');
  // Firebase
  const [firebaseJson, setFirebaseJson] = useState('');

  // Org & Admin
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
      const json = await res.json();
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
          companyName,
          appDomain,
          adminName,
          adminEmail,
          adminPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Setup failed');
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

  if (checking) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-blue-400" />
      </div>
    );
  }

  if (alreadySetup && !result) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-xl border border-slate-800 bg-slate-900/90 p-6 text-center space-y-4">
          <CheckCircle2 className="h-10 w-10 text-emerald-400 mx-auto" />
          <h1 className="text-xl font-semibold">CRM Setup Already Completed</h1>
          <p className="text-sm text-slate-400">
            Your database, branding, and Super Admin account are already initialized. Sign in to
            manage branding, domains, and emails in Administration Settings.
          </p>
          <Link
            href="/login"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-500 px-4 py-2.5 text-sm font-medium text-white transition"
          >
            Go to Login <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-10 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1 text-xs font-medium text-blue-300">
            <Sparkles className="h-3.5 w-3.5" /> 1-Click Multi-DB White-Label CRM Installer
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Connect Any Database &amp; Launch CRM</h1>
          <p className="text-sm text-slate-400">
            Choose PostgreSQL, MariaDB/MySQL, MongoDB, Firebase Firestore, or Supabase — we
            auto-create the schema and provision your Super Admin.
          </p>
        </div>

        {result ? (
          <div className="rounded-xl border border-emerald-500/30 bg-slate-900 p-6 space-y-5">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-6 w-6 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-lg font-semibold text-emerald-300">
                  Setup Complete on {result.engine.toUpperCase()} ({result.migrationsCount} tables/collections)
                </h2>
                <p className="text-sm text-slate-300 mt-1">
                  Super Admin account <span className="font-mono text-white">{result.adminEmail}</span>{' '}
                  is ready.
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-950 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-300">
                  Optional: Set these Environment Variables in stateless/container hosting:
                </span>
                <button
                  type="button"
                  onClick={handleCopyEnv}
                  className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300"
                >
                  {copiedEnv ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedEnv ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre className="text-xs font-mono text-slate-400 overflow-x-auto whitespace-pre-wrap">
                {result.envSnippet}
              </pre>
            </div>

            <div className="flex justify-end">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-500 px-5 py-2.5 text-sm font-medium text-white transition"
              >
                Continue to Login <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="rounded-xl border border-slate-800 bg-slate-900/90 p-6 space-y-6"
          >
            {error && (
              <div className="flex items-start gap-2.5 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                  <Database className="h-4 w-4 text-blue-400" />
                  1. Select Database Engine
                </div>
                <button
                  type="button"
                  onClick={handleTestConnection}
                  disabled={testing}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3 py-1 text-xs font-medium text-slate-200 disabled:opacity-50"
                >
                  {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PlugZap className="h-3.5 w-3.5 text-emerald-400" />}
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
                    className={`rounded-lg border p-2.5 text-left transition ${
                      engine === opt.id
                        ? 'border-blue-500 bg-blue-500/15 text-white'
                        : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700'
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
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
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
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    PostgreSQL Connection URI
                  </label>
                  <input
                    type="password"
                    required
                    value={postgresUri}
                    onChange={(e) => setPostgresUri(e.target.value)}
                    placeholder="postgresql://user:password@host:5432/dbname"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              )}

              {engine === 'mariadb' && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    MariaDB / MySQL Connection URI
                  </label>
                  <input
                    type="password"
                    required
                    value={mariadbUri}
                    onChange={(e) => setMariadbUri(e.target.value)}
                    placeholder="mysql://user:password@host:3306/whitelabel_crm"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              )}

              {engine === 'mongodb' && (
                <div className="grid sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      MongoDB Connection URI
                    </label>
                    <input
                      type="password"
                      required
                      value={mongoUri}
                      onChange={(e) => setMongoUri(e.target.value)}
                      placeholder="mongodb+srv://user:pass@cluster.mongodb.net/"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Database Name
                    </label>
                    <input
                      type="text"
                      required
                      value={mongoDbName}
                      onChange={(e) => setMongoDbName(e.target.value)}
                      placeholder="whitelabel_crm"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {engine === 'firebase' && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Firebase Service Account JSON
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={firebaseJson}
                    onChange={(e) => setFirebaseJson(e.target.value)}
                    placeholder='{"type":"service_account","project_id":"...","private_key":"...","client_email":"..."}'
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-mono text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              )}

              {engine === 'supabase' && (
                <div className="grid gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Supabase Project URL
                    </label>
                    <input
                      type="url"
                      required
                      value={supabaseUrl}
                      onChange={(e) => setSupabaseUrl(e.target.value)}
                      placeholder="https://xxxxx.supabase.co"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">
                        Supabase Anon Key
                      </label>
                      <input
                        type="password"
                        required
                        value={anonKey}
                        onChange={(e) => setAnonKey(e.target.value)}
                        placeholder="eyJ..."
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">
                        Supabase Service Role Key
                      </label>
                      <input
                        type="password"
                        required
                        value={serviceRoleKey}
                        onChange={(e) => setServiceRoleKey(e.target.value)}
                        placeholder="eyJ..."
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Postgres Connection URI (for automatic SQL migrations)
                    </label>
                    <input
                      type="password"
                      required
                      value={postgresUri}
                      onChange={(e) => setPostgresUri(e.target.value)}
                      placeholder="postgresql://postgres.[ref]:[password]@aws-0-xx.pooler.supabase.com:6543/postgres"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-200 border-b border-slate-800 pb-2">
                <Building2 className="h-4 w-4 text-indigo-400" />
                2. Organization &amp; Domain
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Company / CRM Name
                  </label>
                  <input
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Acme Corp"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    CRM Domain (optional)
                  </label>
                  <input
                    type="text"
                    value={appDomain}
                    onChange={(e) => setAppDomain(e.target.value)}
                    placeholder="crm.acmecorp.com"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-200 border-b border-slate-800 pb-2">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                3. Super Admin Account
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="Alex Morgan"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="admin@acmecorp.com"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Password</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Min 8 chars"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-white transition"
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
