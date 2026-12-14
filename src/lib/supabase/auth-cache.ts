import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import { isSuperAdminUser } from '@/lib/auth/super-admin';
import type { Profile } from '@/types/crm';

/**
 * Per-request memoized auth + profile + team access lookup so nested Server
 * Components never trigger duplicate Supabase Auth network round-trips.
 * `allowedModules === null` indicates unrestricted Super Admin access.
 */
export const getServerSessionProfile = cache(async () => {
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
});
