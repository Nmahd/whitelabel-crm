'use client';

import { useEffect, useState, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import { isSuperAdminUser } from '@/lib/auth/super-admin';
import WhiteLabelSettingsPanel from '@/components/crm/WhiteLabelSettingsPanel';
import DatabaseSettingsPanel from '@/components/crm/DatabaseSettingsPanel';
import type { LeadCaptureKey, MemberSalesStats } from '@/types/crm';
import {
  KeyRound,
  Plus,
  Trash2,
  Loader2,
  Copy,
  Check,
  ShieldCheck,
  UserPlus,
  AlertCircle,
  BarChart3,
  RefreshCw,
} from 'lucide-react';

interface ManagedUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  createdAt: string;
  lastSignInAt: string | null;
}

export default function SettingsPage() {
  const [currentUserEmail, setCurrentUserEmail] = useState<string>('');
  const [currentUserRole, setCurrentUserRole] = useState<string>('');
  const [keys, setKeys] = useState<LeadCaptureKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Super Admin Team Management
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userError, setUserError] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<'user' | 'admin'>('user');
  const [addingUser, setAddingUser] = useState(false);
  const [updatingRoleId, setUpdatingRoleId] = useState<string | null>(null);

  // Super Admin Sales & Email Stats
  const [memberStats, setMemberStats] = useState<MemberSalesStats[]>([]);
  const [statsTotals, setStatsTotals] = useState<{
    totalRevenue: number;
    totalOpenPipeline: number;
    totalWonDeals: number;
    totalLeads: number;
    totalEmailsSent: number;
    totalEmailsReceived: number;
  } | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState('');

  const isSuperAdmin = isSuperAdminUser({ role: currentUserRole, email: currentUserEmail });

  const loadKeys = useCallback(async () => {
    setLoading(true);
    const supabase = createClient();
    const { data } = await supabase
      .from('lead_capture_keys')
      .select('*')
      .order('created_at', { ascending: false });
    setKeys((data as LeadCaptureKey[]) || []);
    setLoading(false);
  }, []);

  const loadUsers = useCallback(async () => {
    setUsersLoading(true);
    setUserError('');
    try {
      const res = await fetch('/api/admin/users');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load users.');
      setUsers(json.users || []);
    } catch (err) {
      setUserError(err instanceof Error ? err.message : 'Failed to load users.');
    } finally {
      setUsersLoading(false);
    }
  }, []);

  const loadStats = useCallback(async () => {
    setStatsLoading(true);
    setStatsError('');
    try {
      const res = await fetch('/api/admin/stats');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load sales stats.');
      setMemberStats(json.members || []);
      setStatsTotals(json.totals || null);
    } catch (err) {
      setStatsError(err instanceof Error ? err.message : 'Failed to load sales stats.');
    } finally {
      setStatsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const supabase = createClient();
      const [{ data: authData }, { data: keysData }] = await Promise.all([
        supabase.auth.getUser(),
        supabase.from('lead_capture_keys').select('*').order('created_at', { ascending: false }),
      ]);
      if (!active) return;

      const email = authData.user?.email || '';
      const userId = authData.user?.id || '';
      setCurrentUserEmail(email);
      setKeys((keysData as LeadCaptureKey[]) || []);
      setLoading(false);

      let role = '';
      if (userId) {
        const { data: prof } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', userId)
          .maybeSingle();
        role = prof?.role || '';
        if (active) setCurrentUserRole(role);
      }

      if (isSuperAdminUser({ role, email })) {
        setUsersLoading(true);
        setStatsLoading(true);
        try {
          const [usersRes, statsRes] = await Promise.all([
            fetch('/api/admin/users'),
            fetch('/api/admin/stats'),
          ]);
          const [usersJson, statsJson] = await Promise.all([usersRes.json(), statsRes.json()]);
          if (!active) return;
          if (!usersRes.ok) throw new Error(usersJson.error || 'Failed to load users.');
          setUsers(usersJson.users || []);
          if (statsRes.ok) {
            setMemberStats(statsJson.members || []);
            setStatsTotals(statsJson.totals || null);
          } else {
            setStatsError(statsJson.error || 'Failed to load sales stats.');
          }
        } catch (err) {
          if (!active) return;
          setUserError(err instanceof Error ? err.message : 'Failed to load users.');
        } finally {
          if (active) {
            setUsersLoading(false);
            setStatsLoading(false);
          }
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function handleAddUser(e: React.FormEvent) {
    e.preventDefault();
    setAddingUser(true);
    setUserError('');
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: newEmail.trim(),
          fullName: newName.trim(),
          password: newPassword,
          role: newRole,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not add user.');
      setNewEmail('');
      setNewName('');
      setNewPassword('');
      await loadUsers();
    } catch (err) {
      setUserError(err instanceof Error ? err.message : 'Could not add user.');
    } finally {
      setAddingUser(false);
    }
  }

  async function handleRoleChange(userId: string, nextRole: 'admin' | 'user') {
    setUpdatingRoleId(userId);
    setUserError('');
    const prev = users;
    setUsers((cur) => cur.map((u) => (u.id === userId ? { ...u, role: nextRole } : u)));
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, role: nextRole }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not update role.');
    } catch (err) {
      setUsers(prev);
      setUserError(err instanceof Error ? err.message : 'Could not update role.');
    } finally {
      setUpdatingRoleId(null);
    }
  }

  async function handleRemoveUser(id: string, email: string) {
    if (!confirm(`Remove user ${email} permanently?`)) return;
    setUserError('');
    try {
      const res = await fetch(`/api/admin/users?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not remove user.');
      setUsers((cur) => cur.filter((u) => u.id !== id));
    } catch (err) {
      setUserError(err instanceof Error ? err.message : 'Could not remove user.');
    }
  }

  async function handleCreateKey(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const generatedKey = `grw_${crypto.randomUUID().replace(/-/g, '')}`;
    await supabase.from('lead_capture_keys').insert({
      name: name.trim(),
      api_key: generatedKey,
      default_source: 'Web',
      is_active: true,
      created_by: user?.id ?? null,
    });
    setName('');
    setCreating(false);
    await loadKeys();
  }

  async function handleDeleteKey(id: string) {
    if (!confirm('Revoke this Lead Capture key?')) return;
    const supabase = createClient();
    await supabase.from('lead_capture_keys').delete().eq('id', id);
    setKeys((cur) => cur.filter((k) => k.id !== id));
  }

  function handleCopy(id: string, text: string) {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  }

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h1 className="text-lg font-semibold text-slate-800">Admin &amp; Web-to-Lead API</h1>
        <p className="text-xs text-slate-500">
          Manage branding, domain email DNS, team access, and website Lead Capture integrations
        </p>
      </div>

      {isSuperAdmin && (
        <>
          <WhiteLabelSettingsPanel />
          <DatabaseSettingsPanel />
        </>
      )}

      {/* Super Admin Only: Team Sales & Email Performance */}
      {isSuperAdmin && (
        <div className="bg-white border border-slate-200 rounded shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#337ab7]" />
              <h2 className="text-sm font-semibold text-slate-800">
                Team Sales &amp; Email Performance (Super Admin)
              </h2>
            </div>
            <button
              type="button"
              onClick={loadStats}
              disabled={statsLoading}
              className="inline-flex items-center gap-1 text-xs border border-slate-300 rounded px-2.5 py-1 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3 w-3 ${statsLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {statsError && (
            <div className="flex items-center justify-between gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded p-2.5">
              <span className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {statsError}
              </span>
              <button type="button" onClick={loadStats} className="underline font-medium">
                Retry
              </button>
            </div>
          )}

          {statsTotals && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-emerald-50/70 border border-emerald-200 rounded p-3">
                <p className="text-[11px] font-medium text-emerald-700 uppercase">Total Won Sales</p>
                <p className="text-lg font-bold text-emerald-900 mt-0.5">
                  ${statsTotals.totalRevenue.toLocaleString()}
                </p>
              </div>
              <div className="bg-sky-50/70 border border-sky-200 rounded p-3">
                <p className="text-[11px] font-medium text-sky-700 uppercase">Open Pipeline</p>
                <p className="text-lg font-bold text-sky-900 mt-0.5">
                  ${statsTotals.totalOpenPipeline.toLocaleString()}
                </p>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded p-3">
                <p className="text-[11px] font-medium text-slate-600 uppercase">Deals Won / Leads</p>
                <p className="text-lg font-bold text-slate-800 mt-0.5">
                  {statsTotals.totalWonDeals} / {statsTotals.totalLeads}
                </p>
              </div>
              <div className="bg-indigo-50/70 border border-indigo-200 rounded p-3">
                <p className="text-[11px] font-medium text-indigo-700 uppercase">Emails Sent / Recv</p>
                <p className="text-lg font-bold text-indigo-900 mt-0.5">
                  {statsTotals.totalEmailsSent} / {statsTotals.totalEmailsReceived}
                </p>
              </div>
            </div>
          )}

          {statsLoading ? (
            <div className="py-6 text-center text-xs text-slate-400">Loading performance stats...</div>
          ) : memberStats.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">No team member stats available yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600 uppercase">
                    <th className="py-2 px-3">Member</th>
                    <th className="py-2 px-3 text-right">Leads</th>
                    <th className="py-2 px-3 text-right">Won / Lost</th>
                    <th className="py-2 px-3 text-right">Won Sales</th>
                    <th className="py-2 px-3 text-right">Open Pipeline</th>
                    <th className="py-2 px-3 text-right">Emails (S / R / F)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {memberStats.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/80">
                      <td className="py-2 px-3">
                        <p className="font-medium text-slate-800">{m.fullName}</p>
                        <p className="text-[11px] text-slate-500">{m.email}</p>
                      </td>
                      <td className="py-2 px-3 text-right text-slate-700">{m.leadsCount}</td>
                      <td className="py-2 px-3 text-right">
                        <span className="text-emerald-700 font-medium">{m.wonDealsCount}</span>
                        {' / '}
                        <span className="text-rose-600">{m.lostDealsCount}</span>
                      </td>
                      <td className="py-2 px-3 text-right font-semibold text-emerald-700">
                        ${m.wonRevenue.toLocaleString()}
                      </td>
                      <td className="py-2 px-3 text-right text-slate-700">
                        ${m.openPipelineValue.toLocaleString()}
                      </td>
                      <td className="py-2 px-3 text-right text-slate-600">
                        {m.emailsSent} / {m.emailsReceived} /{' '}
                        <span className={m.emailsFailed > 0 ? 'text-rose-600 font-medium' : ''}>
                          {m.emailsFailed}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Super Admin Only: User Management */}
      {isSuperAdmin && (
        <div className="bg-white border border-slate-200 rounded shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <h2 className="text-sm font-semibold text-slate-800">
                Team &amp; User Management (Super Admin)
              </h2>
            </div>
            <span className="text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded font-medium">
              {currentUserEmail}
            </span>
          </div>

          {userError && (
            <div className="flex items-center gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded p-2.5">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{userError}</span>
            </div>
          )}

          <form onSubmit={handleAddUser} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Full Name"
              className="px-3 py-1.5 text-sm border border-slate-300 rounded"
            />
            <input
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="user@yourcompany.com"
              className="px-3 py-1.5 text-sm border border-slate-300 rounded"
            />
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Password (min 6)"
              className="px-3 py-1.5 text-sm border border-slate-300 rounded"
            />
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as 'user' | 'admin')}
              className="px-3 py-1.5 text-sm border border-slate-300 rounded bg-white"
            >
              <option value="user">Sales Rep</option>
              <option value="admin">Admin</option>
            </select>
            <button
              type="submit"
              disabled={addingUser}
              className="inline-flex items-center justify-center gap-1.5 bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-medium px-3 py-1.5 rounded disabled:opacity-50"
            >
              {addingUser ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <UserPlus className="h-3.5 w-3.5" />
              )}
              Add User
            </button>
          </form>

          {usersLoading ? (
            <div className="py-6 text-center text-xs text-slate-400">Loading users...</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {users.map((u) => (
                <div key={u.id} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                  <div>
                    <p className="font-medium text-slate-800">
                      {u.fullName || u.email}{' '}
                      <span className="text-[11px] font-normal px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 ml-1">
                        {u.role}
                      </span>
                    </p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </div>
                  {!isSuperAdminUser({ role: u.role, email: u.email }) && (
                    <div className="flex items-center gap-2">
                      <select
                        value={u.role === 'admin' ? 'admin' : 'user'}
                        disabled={updatingRoleId === u.id}
                        onChange={(e) =>
                          handleRoleChange(u.id, e.target.value as 'admin' | 'user')
                        }
                        aria-label={`Change role for ${u.email}`}
                        className="text-xs border border-slate-300 rounded px-2 py-1 bg-white text-slate-700 disabled:opacity-50"
                      >
                        <option value="user">Sales Rep (user)</option>
                        <option value="admin">Admin (admin)</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => handleRemoveUser(u.id, u.email)}
                        className="inline-flex items-center gap-1 text-xs text-rose-600 hover:bg-rose-50 px-2 py-1 rounded"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Web-to-Lead Keys */}
      <div className="bg-white border border-slate-200 rounded shadow-xs p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <KeyRound className="h-4 w-4 text-[#337ab7]" />
          <h2 className="text-sm font-semibold text-slate-800">Lead Capture Keys</h2>
        </div>

        <form onSubmit={handleCreateKey} className="flex gap-2">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Website Contact Form"
            className="flex-1 px-3 py-1.5 text-sm border border-slate-300 rounded"
          />
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center gap-1.5 bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-medium px-3 py-1.5 rounded disabled:opacity-50"
          >
            {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            Generate Key
          </button>
        </form>

        {loading ? (
          <div className="py-6 text-center text-xs text-slate-400">Loading keys...</div>
        ) : keys.length === 0 ? (
          <p className="text-xs text-slate-400 py-4">No capture keys yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {keys.map((k) => {
              const endpoint = `/api/lead-capture/${k.api_key}`;
              return (
                <div key={k.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-slate-800">{k.name}</p>
                    <p className="text-xs font-mono text-slate-500 mt-0.5">{endpoint}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopy(k.id, endpoint)}
                      className="inline-flex items-center gap-1 text-xs border border-slate-300 rounded px-2.5 py-1 hover:bg-slate-50"
                    >
                      {copiedId === k.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      Copy Endpoint
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteKey(k.id)}
                      className="text-slate-400 hover:text-rose-600 p-1"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="bg-slate-900 text-slate-100 rounded p-4 text-xs font-mono overflow-x-auto">
        <p className="text-slate-400 mb-2"># Example POST Request from your Website:</p>
        <pre>{`fetch("https://crm.yourcompany.com/api/lead-capture/YOUR_API_KEY", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    firstName: "Ali",
    lastName: "Khan",
    email: "ali@example.com",
    phone: "+923001234567",
    company: "Acme Corp",
    opportunityAmount: 2500,
    description: "Interested in your services"
  })
});`}</pre>
      </div>
    </div>
  );
}
