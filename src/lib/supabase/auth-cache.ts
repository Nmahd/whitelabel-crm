import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import { isSuperAdminUser } from '@/lib/auth/super-admin';
import { getServerUniversalSession } from '@/lib/auth/session';
import { getDbAdapter, loadDbConfig } from '@/lib/db';
import type { Profile } from '@/types/crm';

/**
 * Per-request memoized auth + profile + team access lookup.
 * Works across ALL 5 DB engines (Supabase Auth OR Universal JWT Session).
 * `allowedModules === null` indicates unrestricted Super Admin access.
 */
export const getServerSessionProfile = cache(async () => {
  const cfg = await loadDbConfig();
  const universal = await getServerUniversalSession();

  if (universal && cfg && cfg.engine !== 'supabase') {
    const db = await getDbAdapter();
    if (!db) {
      return { user: null, profile: null, allowedModules: [] as string[] };
    }

    const profRes = await db.execute<Profile>({
      table: 'profiles',
      action: 'select',
      filters: [{ op: 'eq', column: 'id', value: universal.id }],
      maybeSingle: true,
    });

    const resolvedProfile: Profile = (profRes.data as Profile | null) || {
      id: universal.id,
      full_name: universal.fullName || universal.email.split('@')[0] || 'User',
      email: universal.email,
      role: universal.role,
      avatar_url: null,
    };

    const userObj = {
      id: universal.id,
      email: universal.email,
      user_metadata: { full_name: resolvedProfile.full_name },
    };

    if (isSuperAdminUser({ role: resolvedProfile.role, email: resolvedProfile.email })) {
      return { user: userObj, profile: resolvedProfile, allowedModules: null as string[] | null };
    }

    const memRes = await db.execute<{
      team?: { allowed_modules?: string[] | null } | null;
    }>({
      table: 'team_members',
      action: 'select',
      columns: 'team:teams(allowed_modules)',
      filters: [{ op: 'eq', column: 'user_id', value: universal.id }],
    });

    const memberships = Array.isArray(memRes.data) ? memRes.data : [];
    const moduleSet = new Set<string>();
    for (const row of memberships) {
      for (const mod of row.team?.allowed_modules || []) {
        if (mod) moduleSet.add(mod);
      }
    }

    return { user: userObj, profile: resolvedProfile, allowedModules: Array.from(moduleSet) };
  }

  // Supabase Auth path
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { user: null, profile: null, allowedModules: [] as string[] };
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('id, full_name, email, role, avatar_url')
      .eq('id', user.id)
      .maybeSingle();

    const resolvedProfile: Profile = profile || {
      id: user.id,
      full_name: user.email?.split('@')[0] || 'User',
      email: user.email || '',
      role: 'user',
      avatar_url: null,
    };

    if (isSuperAdminUser({ role: resolvedProfile.role, email: resolvedProfile.email })) {
      return { user, profile: resolvedProfile, allowedModules: null as string[] | null };
    }

    const { data: memberships, error: memError } = await supabase
      .from('team_members')
      .select('team:teams(allowed_modules)')
      .eq('user_id', user.id);

    if (memError || !memberships) {
      return { user, profile: resolvedProfile, allowedModules: [] as string[] };
    }

    const moduleSet = new Set<string>();
    for (const row of memberships as unknown as Array<{
      team: { allowed_modules?: string[] | null } | Array<{ allowed_modules?: string[] | null }> | null;
    }>) {
      const teamObj = Array.isArray(row.team) ? row.team[0] : row.team;
      for (const mod of teamObj?.allowed_modules || []) {
        if (mod) moduleSet.add(mod);
      }
    }

    return { user, profile: resolvedProfile, allowedModules: Array.from(moduleSet) };
  } catch {
    return { user: null, profile: null, allowedModules: [] as string[] };
  }
});
