'use client';

import { useEffect, useState, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { Profile, Team, TeamMemberRole } from '@/types/crm';
import { isSuperAdminUser } from '@/lib/auth/super-admin';
import { CRM_MODULE_OPTIONS, TEAM_ACCESS_PRESETS } from '@/lib/auth/team-access';
import {
  Plus,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Trash2,
  Users,
  UserPlus,
  UserMinus,
  Shield,
  Lock,
  Save,
} from 'lucide-react';

type ProfileLite = Pick<Profile, 'id' | 'full_name' | 'email' | 'role' | 'avatar_url'>;

export default function TeamsPage() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [profiles, setProfiles] = useState<ProfileLite[]>([]);
  const [status, setStatus] = useState<'loading' | 'idle' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);

  // Per-team "add member" selection state
  const [selectedUserByTeam, setSelectedUserByTeam] = useState<Record<string, string>>({});
  const [selectedRoleByTeam, setSelectedRoleByTeam] = useState<Record<string, TeamMemberRole>>({});
  const [busyTeamId, setBusyTeamId] = useState<string | null>(null);
  const [busyMemberId, setBusyMemberId] = useState<string | null>(null);
  const [currentUserEmail, setCurrentUserEmail] = useState<string | null>(null);
  const [draftModulesByTeam, setDraftModulesByTeam] = useState<Record<string, string[]>>({});
  const [savingModulesTeamId, setSavingModulesTeamId] = useState<string | null>(null);

  const isSuperAdmin = isSuperAdminUser({
    role: profiles.find((p) => p.email === currentUserEmail)?.role,
    email: currentUserEmail,
  });

  const syncModuleDrafts = useCallback((loadedTeams: Team[]) => {
    const next: Record<string, string[]> = {};
    for (const t of loadedTeams) {
      next[t.id] = Array.isArray(t.allowed_modules) ? [...t.allowed_modules] : [];
    }
    setDraftModulesByTeam(next);
  }, []);

  const fetchData = useCallback(async () => {
    setStatus('loading');
    setErrorMsg('');
    try {
      const supabase = createClient();
      const [teamsRes, profilesRes] = await Promise.all([
        supabase
          .from('teams')
          .select(
            '*, team_members(id, team_id, user_id, role, created_at, user:profiles(id, full_name, email, role, avatar_url))'
          )
          .order('created_at', { ascending: false }),
        supabase
          .from('profiles')
          .select('id, full_name, email, role, avatar_url')
          .order('full_name', { ascending: true }),
      ]);

      if (teamsRes.error) throw teamsRes.error;
      if (profilesRes.error) throw profilesRes.error;

      const loaded = (teamsRes.data as unknown as Team[]) || [];
      setTeams(loaded);
      syncModuleDrafts(loaded);
      setProfiles((profilesRes.data as ProfileLite[]) || []);
      setStatus('idle');
    } catch (err) {
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load teams.');
    }
  }, [syncModuleDrafts]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const [authRes, teamsRes, profilesRes] = await Promise.all([
          supabase.auth.getUser(),
          supabase
            .from('teams')
            .select(
              '*, team_members(id, team_id, user_id, role, created_at, user:profiles(id, full_name, email, role, avatar_url))'
            )
            .order('created_at', { ascending: false }),
          supabase
            .from('profiles')
            .select('id, full_name, email, role, avatar_url')
            .order('full_name', { ascending: true }),
        ]);
        if (!active) return;
        setCurrentUserEmail(authRes.data.user?.email ?? null);
        if (teamsRes.error) throw teamsRes.error;
        if (profilesRes.error) throw profilesRes.error;

        const loaded = (teamsRes.data as unknown as Team[]) || [];
        setTeams(loaded);
        syncModuleDrafts(loaded);
        setProfiles((profilesRes.data as ProfileLite[]) || []);
        setStatus('idle');
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load teams.');
      }
    })();
    return () => {
      active = false;
    };
  }, [syncModuleDrafts]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const { error } = await supabase.from('teams').insert({
        name: name.trim(),
        description: description.trim() || null,
        created_by: user?.id ?? null,
      });
      if (error) throw error;
      setName('');
      setDescription('');
      setSuccessMsg('Team created successfully.');
      await fetchData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create team.');
    } finally {
      setCreating(false);
    }
  }

  async function handleDeleteTeam(id: string) {
    if (!confirm('Delete this team and remove all its member assignments?')) return;
    setErrorMsg('');
    setSuccessMsg('');
    const supabase = createClient();
    const { error } = await supabase.from('teams').delete().eq('id', id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setTeams((cur) => cur.filter((t) => t.id !== id));
    setSuccessMsg('Team deleted.');
  }

  async function handleAddMember(teamId: string) {
    const userId = selectedUserByTeam[teamId];
    if (!userId) return;
    const role: TeamMemberRole = selectedRoleByTeam[teamId] || 'member';

    setBusyTeamId(teamId);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const supabase = createClient();
      const { error } = await supabase.from('team_members').insert({
        team_id: teamId,
        user_id: userId,
        role,
      });
      if (error) throw error;

      setSelectedUserByTeam((prev) => ({ ...prev, [teamId]: '' }));
      setSelectedRoleByTeam((prev) => ({ ...prev, [teamId]: 'member' }));
      setSuccessMsg('Member added to team.');
      await fetchData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to add member to team.');
    } finally {
      setBusyTeamId(null);
    }
  }

  async function handleRoleChange(teamId: string, memberId: string, nextRole: TeamMemberRole) {
    setBusyMemberId(memberId);
    setErrorMsg('');
    setSuccessMsg('');
    const prev = teams;
    setTeams((cur) =>
      cur.map((t) =>
        t.id === teamId
          ? {
              ...t,
              team_members: (t.team_members || []).map((m) =>
                m.id === memberId ? { ...m, role: nextRole } : m
              ),
            }
          : t
      )
    );

    const supabase = createClient();
    const { error } = await supabase
      .from('team_members')
      .update({ role: nextRole })
      .eq('id', memberId);

    if (error) {
      setTeams(prev);
      setErrorMsg(error.message);
    } else {
      setSuccessMsg('Member role updated.');
    }
    setBusyMemberId(null);
  }

  async function handleRemoveMember(teamId: string, memberId: string) {
    setBusyMemberId(memberId);
    setErrorMsg('');
    setSuccessMsg('');
    const supabase = createClient();
    const { error } = await supabase.from('team_members').delete().eq('id', memberId);
    if (error) {
      setErrorMsg(error.message);
      setBusyMemberId(null);
      return;
    }
    setTeams((cur) =>
      cur.map((t) =>
        t.id === teamId
          ? { ...t, team_members: (t.team_members || []).filter((m) => m.id !== memberId) }
          : t
      )
    );
    setSuccessMsg('Member removed from team.');
    setBusyMemberId(null);
  }

  function handleToggleModule(teamId: string, href: string) {
    setDraftModulesByTeam((prev) => {
      const current = prev[teamId] || [];
      const exists = current.includes(href);
      return {
        ...prev,
        [teamId]: exists ? current.filter((m) => m !== href) : [...current, href],
      };
    });
  }

  function handleApplyPreset(teamId: string, modules: string[]) {
    setDraftModulesByTeam((prev) => ({ ...prev, [teamId]: [...modules] }));
  }

  async function handleSaveModules(teamId: string) {
    if (!isSuperAdmin) return;
    setSavingModulesTeamId(teamId);
    setErrorMsg('');
    setSuccessMsg('');
    const allowedModules = draftModulesByTeam[teamId] || [];
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('teams')
        .update({ allowed_modules: allowedModules })
        .eq('id', teamId);
      if (error) throw error;
      setTeams((cur) =>
        cur.map((t) => (t.id === teamId ? { ...t, allowed_modules: allowedModules } : t))
      );
      setSuccessMsg('Access permissions updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update access permissions.');
    } finally {
      setSavingModulesTeamId(null);
    }
  }

  return (
    <div className="space-y-4 max-w-5xl">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold text-slate-800">Teams &amp; Access Groups</h1>
          <p className="text-xs text-slate-500">
            Organize sales, support &amp; delivery teams and control module access per team
          </p>
        </div>
        {!isSuperAdmin && (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-1 rounded">
            <Lock className="h-3 w-3" />
            View-only: Only Super Admin can edit teams &amp; access
          </span>
        )}
      </div>

      {isSuperAdmin && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-slate-200 rounded p-4 flex flex-wrap gap-2"
        >
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Team Name (e.g. Sales, Support)"
            className="px-3 py-1.5 text-sm border border-slate-300 rounded flex-1 min-w-[180px]"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description (optional)"
            className="px-3 py-1.5 text-sm border border-slate-300 rounded flex-1 min-w-[200px]"
          />
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center gap-1.5 bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-medium px-3 py-1.5 rounded disabled:opacity-50"
          >
            {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            Create Team
          </button>
        </form>
      )}

      {successMsg && (
        <div className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded p-3">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {successMsg}
          </span>
          <button
            type="button"
            onClick={() => setSuccessMsg('')}
            className="underline font-medium"
          >
            Dismiss
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center justify-between gap-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded p-3">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </span>
          <button type="button" onClick={fetchData} className="underline font-medium">
            Retry
          </button>
        </div>
      )}

      {status === 'loading' ? (
        <div className="bg-white border border-slate-200 rounded p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#337ab7]" />
          Loading teams &amp; members...
        </div>
      ) : (
        <div className="space-y-4">
          {teams.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded p-8 text-center text-xs text-slate-400">
              No teams created yet.
            </div>
          ) : (
            teams.map((t) => {
              const members = t.team_members || [];
              const assignedIds = new Set(members.map((m) => m.user_id));
              const availableProfiles = profiles.filter((p) => !assignedIds.has(p.id));
              const selectedUser = selectedUserByTeam[t.id] || '';
              const selectedRole = selectedRoleByTeam[t.id] || 'member';

              return (
                <div
                  key={t.id}
                  className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden"
                >
                  {/* Team Header */}
                  <div className="p-4 flex items-center justify-between gap-3 bg-slate-50/70 border-b border-slate-200">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-8 w-8 rounded bg-[#337ab7]/10 text-[#337ab7] flex items-center justify-center shrink-0">
                        <Users className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-semibold text-slate-800">{t.name}</p>
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-200/80 text-slate-700">
                            {members.length} {members.length === 1 ? 'member' : 'members'}
                          </span>
                        </div>
                        {t.description && (
                          <p className="text-xs text-slate-500 truncate">{t.description}</p>
                        )}
                      </div>
                    </div>
                    {isSuperAdmin && (
                      <button
                        type="button"
                        onClick={() => handleDeleteTeam(t.id)}
                        title="Delete team"
                        className="text-slate-400 hover:text-rose-600 p-1.5 rounded hover:bg-rose-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {/* Assigned Members List */}
                  <div className="divide-y divide-slate-100">
                    {members.length === 0 ? (
                      <p className="px-4 py-4 text-xs text-slate-400">
                        No members assigned to this team yet. Add an existing CRM user below.
                      </p>
                    ) : (
                      members.map((m) => {
                        const displayName = m.user?.full_name || m.user?.email || 'Unknown User';
                        const initials = displayName
                          .split(' ')
                          .map((part) => part[0])
                          .join('')
                          .slice(0, 2)
                          .toUpperCase();

                        return (
                          <div
                            key={m.id}
                            className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/60"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="h-7 w-7 rounded-full bg-slate-200 text-slate-700 text-[11px] font-semibold flex items-center justify-center shrink-0">
                                {initials}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-slate-800 truncate flex items-center gap-1.5">
                                  {displayName}
                                  {m.role === 'lead' && (
                                    <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200">
                                      <Shield className="h-2.5 w-2.5" />
                                      Lead
                                    </span>
                                  )}
                                </p>
                                {m.user?.email && (
                                  <p className="text-[11px] text-slate-500 truncate">{m.user.email}</p>
                                )}
                              </div>
                            </div>

                            {isSuperAdmin ? (
                              <div className="flex items-center gap-2">
                                <select
                                  value={m.role}
                                  disabled={busyMemberId === m.id}
                                  onChange={(e) =>
                                    handleRoleChange(t.id, m.id, e.target.value as TeamMemberRole)
                                  }
                                  className="text-xs border border-slate-300 rounded px-2 py-1 bg-white text-slate-700 disabled:opacity-50"
                                >
                                  <option value="member">Member</option>
                                  <option value="lead">Team Lead</option>
                                </select>
                                <button
                                  type="button"
                                  disabled={busyMemberId === m.id}
                                  onClick={() => handleRemoveMember(t.id, m.id)}
                                  title="Remove from team"
                                  className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-rose-600 px-2 py-1 rounded hover:bg-rose-50 disabled:opacity-50"
                                >
                                  {busyMemberId === m.id ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <UserMinus className="h-3.5 w-3.5" />
                                  )}
                                  Remove
                                </button>
                              </div>
                            ) : (
                              <span className="text-[11px] font-medium text-slate-500 capitalize">
                                {m.role === 'lead' ? 'Team Lead' : 'Member'}
                              </span>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Add Existing Member Bar (Super Admin only) */}
                  {isSuperAdmin && (
                    <div className="px-4 py-3 bg-slate-50/50 border-t border-slate-100 flex flex-wrap items-center gap-2">
                      <select
                        value={selectedUser}
                        onChange={(e) =>
                          setSelectedUserByTeam((prev) => ({ ...prev, [t.id]: e.target.value }))
                        }
                        disabled={availableProfiles.length === 0 || busyTeamId === t.id}
                        className="text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white text-slate-700 flex-1 min-w-[200px] disabled:opacity-60"
                      >
                        <option value="">
                          {availableProfiles.length === 0
                            ? 'All CRM users are already in this team'
                            : 'Select existing user to add...'}
                        </option>
                        {availableProfiles.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.full_name || p.email} ({p.email})
                          </option>
                        ))}
                      </select>

                      <select
                        value={selectedRole}
                        onChange={(e) =>
                          setSelectedRoleByTeam((prev) => ({
                            ...prev,
                            [t.id]: e.target.value as TeamMemberRole,
                          }))
                        }
                        disabled={availableProfiles.length === 0 || busyTeamId === t.id}
                        className="text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white text-slate-700 disabled:opacity-60"
                      >
                        <option value="member">Role: Member</option>
                        <option value="lead">Role: Team Lead</option>
                      </select>

                      <button
                        type="button"
                        disabled={!selectedUser || busyTeamId === t.id}
                        onClick={() => handleAddMember(t.id)}
                        className="inline-flex items-center gap-1.5 bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-medium px-3 py-1.5 rounded disabled:opacity-50"
                      >
                        {busyTeamId === t.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <UserPlus className="h-3.5 w-3.5" />
                        )}
                        Add Member
                      </button>
                    </div>
                  )}

                  {/* Module Access Permissions */}
                  {(() => {
                    const selectedModules = draftModulesByTeam[t.id] || [];
                    const savedModules = t.allowed_modules || [];
                    const isDirty =
                      selectedModules.length !== savedModules.length ||
                      selectedModules.some((m) => !savedModules.includes(m));

                    return (
                      <div className="px-4 py-3 bg-slate-50/70 border-t border-slate-200 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <Lock className="h-3.5 w-3.5 text-[#337ab7]" />
                            <span className="text-xs font-semibold text-slate-700">
                              Allowed CRM Modules ({selectedModules.length})
                            </span>
                            <span className="text-[11px] text-slate-400">
                              (Home &amp; Profile are always accessible)
                            </span>
                          </div>
                          {isSuperAdmin && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleApplyPreset(t.id, TEAM_ACCESS_PRESETS.sales)}
                                className="text-[11px] px-2 py-0.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700"
                              >
                                Sales Preset
                              </button>
                              <button
                                type="button"
                                onClick={() => handleApplyPreset(t.id, TEAM_ACCESS_PRESETS.support)}
                                className="text-[11px] px-2 py-0.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700"
                              >
                                Support Preset
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleApplyPreset(
                                    t.id,
                                    CRM_MODULE_OPTIONS.map((m) => m.href)
                                  )
                                }
                                className="text-[11px] px-2 py-0.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700"
                              >
                                All
                              </button>
                              <button
                                type="button"
                                onClick={() => handleApplyPreset(t.id, [])}
                                className="text-[11px] px-2 py-0.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-500"
                              >
                                Clear
                              </button>
                              <button
                                type="button"
                                disabled={!isDirty || savingModulesTeamId === t.id}
                                onClick={() => handleSaveModules(t.id)}
                                className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-40"
                              >
                                {savingModulesTeamId === t.id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Save className="h-3 w-3" />
                                )}
                                Save Access
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5">
                          {CRM_MODULE_OPTIONS.map((mod) => {
                            const checked = selectedModules.includes(mod.href);
                            return (
                              <label
                                key={mod.href}
                                className={`flex items-center gap-1.5 text-xs px-2 py-1 rounded border ${
                                  checked
                                    ? 'bg-sky-50/80 border-sky-200 text-sky-900 font-medium'
                                    : 'bg-white border-slate-200 text-slate-500'
                                } ${isSuperAdmin ? 'cursor-pointer hover:border-sky-300' : 'opacity-80'}`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={!isSuperAdmin}
                                  onChange={() => handleToggleModule(t.id, mod.href)}
                                  className="rounded border-slate-300 text-[#337ab7] focus:ring-[#337ab7]"
                                />
                                <span className="truncate">{mod.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
