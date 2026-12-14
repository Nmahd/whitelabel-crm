import { NextResponse } from 'next/server';
import { getServerUniversalSession } from '@/lib/auth/session';
import { loadDbConfig } from '@/lib/db';
import { createClient as createSupabaseServerClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const universal = await getServerUniversalSession();
  if (universal) {
    return NextResponse.json({
      user: {
        id: universal.id,
        email: universal.email,
        user_metadata: {
          full_name: universal.fullName,
          role: universal.role,
        },
      },
    });
  }

  try {
    const cfg = await loadDbConfig();
    if (cfg?.engine === 'supabase') {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        return NextResponse.json({ user });
      }
    }
  } catch {
    // Ignore
  }

  return NextResponse.json({ user: null }, { status: 401 });
}
