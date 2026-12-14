import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createUniversalBrowserClient } from '@/lib/db/fluent-client';

let browserClient: SupabaseClient | null = null;

/**
 * Singleton browser-side client.
 * Uses native Supabase client when Supabase public env is configured;
 * otherwise automatically routes queries & auth through the Universal Multi-DB Gateway.
 */
export function createClient(): SupabaseClient {
  if (browserClient) return browserClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    browserClient = createUniversalBrowserClient() as unknown as SupabaseClient;
    return browserClient;
  }

  browserClient = createBrowserClient(url, anonKey);
  return browserClient;
}
