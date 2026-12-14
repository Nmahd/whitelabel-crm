import { createServerClient } from '@supabase/ssr';
import { createClient as createSupabaseClient, type SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { getDbAdapter, loadDbConfig } from '@/lib/db';
import { createUniversalServerClient } from '@/lib/db/fluent-client';
import { getServerUniversalSession } from '@/lib/auth/session';

/**
 * Server-side DB/Auth client for SSR and Route Handlers.
 * Automatically dispatches to Supabase OR PostgreSQL / MariaDB / MongoDB / Firebase.
 */
export async function createClient(): Promise<SupabaseClient> {
  const cfg = await loadDbConfig();

  if (cfg && cfg.engine !== 'supabase') {
    const adapter = await getDbAdapter();
    if (!adapter) {
      throw new Error(`Database adapter unavailable for engine: ${cfg.engine}`);
    }
    const session = await getServerUniversalSession();
    return createUniversalServerClient(adapter, session) as unknown as SupabaseClient;
  }

  const cookieStore = await cookies();
  const url = cfg?.supabaseUrl || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = cfg?.supabaseAnonKey || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      'Database is not configured. Open /setup to connect Supabase, PostgreSQL, MariaDB, MongoDB, or Firebase.'
    );
  }

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Called from a Server Component where cookies cannot be mutated.
        }
      },
    },
  });
}

/**
 * Server-only privileged client for /setup, Web-to-Lead, Portal, and Super Admin APIs.
 */
export function createAdminClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables.'
    );
  }

  return createSupabaseClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Async Multi-DB Admin Client that works across ALL 5 database engines.
 */
export async function createUniversalAdminClient(): Promise<SupabaseClient> {
  const cfg = await loadDbConfig();
  if (cfg && cfg.engine !== 'supabase') {
    const adapter = await getDbAdapter();
    if (!adapter) throw new Error('Database adapter unavailable');
    return createUniversalServerClient(adapter) as unknown as SupabaseClient;
  }

  const url = cfg?.supabaseUrl || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = cfg?.supabaseServiceRoleKey || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error('Missing Supabase URL or Service Role Key');
  }
  return createSupabaseClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
