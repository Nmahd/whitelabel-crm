'use client';

import { useEffect, useState } from 'react';
import {
  Database,
  PlugZap,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ChevronDown,
  ChevronUp,
  RefreshCw,
} from 'lucide-react';

type DbEngine = 'postgres' | 'mariadb' | 'mongodb' | 'firebase' | 'supabase';

const ENGINE_OPTIONS: Array<{ id: DbEngine; label: string; sub: string }> = [
  { id: 'postgres', label: 'PostgreSQL', sub: 'Neon, RDS, Railway' },
  { id: 'mariadb', label: 'MariaDB / MySQL', sub: 'MySQL 8, MariaDB' },
  { id: 'mongodb', label: 'MongoDB', sub: 'Atlas / Self-Hosted' },
  { id: 'firebase', label: 'Firebase', sub: 'Cloud Firestore' },
  { id: 'supabase', label: 'Supabase', sub: 'Cloud / Self-Hosted' },
];

export default function DatabaseSettingsPanel() {
  const [activeEngine, setActiveEngine] = useState<string>('postgres');
  const [summary, setSummary] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);

  const [engine, setEngine] = useState<DbEngine>('postgres');
  const [supabaseUrl, setSupabaseUrl] = useState('');
  const [anonKey, setAnonKey] = useState('');
  const [serviceRoleKey, setServiceRoleKey] = useState('');
  const [postgresUri, setPostgresUri] = useState('');
  const [mariadbUri, setMariadbUri] = useState('');
  const [mongoUri, setMongoUri] = useState('');
  const [mongoDbName, setMongoDbName] = useState('whitelabel_crm');
  const [firebaseJson, setFirebaseJson] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  const [testing, setTesting] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    fetch('/api/admin/database', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (d?.engine) {
          setActiveEngine(d.engine);
          setEngine(d.engine as DbEngine);
        }
        if (d?.summary) setSummary(d.summary);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  function buildPayload(action: 'test' | 'switch') {
    return {
      action,
      engine,
      supabaseUrl,
      anonKey,
      serviceRoleKey,
      postgresUri,
      mariadbUri,
      mongoUri,
      mongoDbName,
      firebaseServiceAccountJson: firebaseJson,
      adminPassword,
    };
  }

  async function handleTest() {
    setTesting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/database', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildPayload('test')),
      });
      const json = await res.json();
      setFeedback({ ok: Boolean(json.ok), text: json.message || json.error || 'Checked' });
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Test failed' });
    } finally {
      setTesting(false);
    }
  }

  async function handleSwitch(e: React.FormEvent) {
    e.preventDefault();
    setSwitching(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/database', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildPayload('switch')),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Switch failed');

      setActiveEngine(json.engine);
      setSummary(json.summary);
      setExpanded(false);
      setFeedback({
        ok: true,
        text: `Switched to ${json.engine.toUpperCase()} (${json.tablesInitialized} tables/collections ready).`,
      });
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Switch failed' });
    } finally {
      setSwitching(false);
    }
  }

  return (
    <div className="espo-panel p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Database className="h-5 w-5 text-[var(--espo-primary)]" />
          <div>
            <h3 className="text-sm font-semibold flex items-center gap-2">
              Database Connection (Super Admin)
              {!loading && (
                <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-500 uppercase">
                  {activeEngine}
                </span>
              )}
            </h3>
            <p className="text-xs text-slate-500 font-mono truncate max-w-md">
              {loading ? 'Checking active database...' : summary}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--espo-border)] px-3 py-1.5 text-xs font-medium hover:bg-slate-800/20 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {expanded ? 'Hide DB Switcher' : 'Change / Connect Database'}
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs ${
            feedback.ok
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-500'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-500'
          }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {expanded && (
        <form onSubmit={handleSwitch} className="pt-3 border-t border-[var(--espo-border)] space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {ENGINE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setEngine(opt.id);
                  setFeedback(null);
                }}
                className={`rounded-md border p-2 text-left transition cursor-pointer ${
                  engine === opt.id
                    ? 'border-[var(--espo-primary)] bg-blue-500/10'
                    : 'border-[var(--espo-border)] opacity-80 hover:opacity-100'
                }`}
              >
                <div className="text-xs font-semibold">{opt.label}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">{opt.sub}</div>
              </button>
            ))}
          </div>

          {engine === 'postgres' && (
            <input
              type="password"
              required
              value={postgresUri}
              onChange={(e) => setPostgresUri(e.target.value)}
              placeholder="postgresql://user:password@host:5432/dbname"
              className="w-full rounded-md border px-3 py-2 text-xs"
            />
          )}

          {engine === 'mariadb' && (
            <input
              type="password"
              required
              value={mariadbUri}
              onChange={(e) => setMariadbUri(e.target.value)}
              placeholder="mysql://user:password@host:3306/whitelabel_crm"
              className="w-full rounded-md border px-3 py-2 text-xs"
            />
          )}

          {engine === 'mongodb' && (
            <div className="grid sm:grid-cols-3 gap-2">
              <input
                type="password"
                required
                value={mongoUri}
                onChange={(e) => setMongoUri(e.target.value)}
                placeholder="mongodb+srv://user:pass@cluster.mongodb.net/"
                className="sm:col-span-2 rounded-md border px-3 py-2 text-xs"
              />
              <input
                type="text"
                required
                value={mongoDbName}
                onChange={(e) => setMongoDbName(e.target.value)}
                placeholder="whitelabel_crm"
                className="rounded-md border px-3 py-2 text-xs"
              />
            </div>
          )}

          {engine === 'firebase' && (
            <textarea
              required
              rows={3}
              value={firebaseJson}
              onChange={(e) => setFirebaseJson(e.target.value)}
              placeholder='{"type":"service_account","project_id":"...","private_key":"...","client_email":"..."}'
              className="w-full rounded-md border px-3 py-2 text-xs font-mono"
            />
          )}

          {engine === 'supabase' && (
            <div className="grid sm:grid-cols-2 gap-2">
              <input
                type="url"
                required
                value={supabaseUrl}
                onChange={(e) => setSupabaseUrl(e.target.value)}
                placeholder="https://xxxxx.supabase.co"
                className="rounded-md border px-3 py-2 text-xs"
              />
              <input
                type="password"
                required
                value={postgresUri}
                onChange={(e) => setPostgresUri(e.target.value)}
                placeholder="Postgres URI (for SQL migrations)"
                className="rounded-md border px-3 py-2 text-xs"
              />
              <input
                type="password"
                required
                value={anonKey}
                onChange={(e) => setAnonKey(e.target.value)}
                placeholder="Supabase Anon Key"
                className="rounded-md border px-3 py-2 text-xs"
              />
              <input
                type="password"
                required
                value={serviceRoleKey}
                onChange={(e) => setServiceRoleKey(e.target.value)}
                placeholder="Supabase Service Role Key"
                className="rounded-md border px-3 py-2 text-xs"
              />
            </div>
          )}

          <div>
            <label className="block text-[11px] font-medium mb-1">
              Super Admin Password for New DB (optional if keeping current non-Supabase password)
            </label>
            <input
              type="password"
              minLength={8}
              value={adminPassword}
              onChange={(e) => setAdminPassword(e.target.value)}
              placeholder="Min 8 chars (required when switching to Supabase)"
              className="w-full sm:w-80 rounded-md border px-3 py-2 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleTest}
              disabled={testing || switching}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--espo-border)] px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-50"
            >
              {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PlugZap className="h-3.5 w-3.5 text-emerald-500" />}
              Test Connection
            </button>
            <button
              type="submit"
              disabled={switching || testing}
              style={{ backgroundColor: 'var(--espo-primary)' }}
              className="inline-flex items-center gap-1.5 rounded-md px-4 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
            >
              {switching && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Initialize &amp; Switch Database
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
