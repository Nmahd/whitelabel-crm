import { NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME } from '@/lib/auth/session';
import { loadDbConfig } from '@/lib/db';
import { createClient as createSupabaseServerClient } from '@/lib/supabase/server';

export async function POST() {
  try {
    const cfg = await loadDbConfig();
    if (cfg?.engine === 'supabase') {
      const supabase = await createSupabaseServerClient();
      await supabase.auth.signOut().catch(() => undefined);
    }
  } catch {
    // Ignore
  }

  const response = NextResponse.json({ success: true });
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return response;
}
