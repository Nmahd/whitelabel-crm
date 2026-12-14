import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getServerUniversalSession, hashPassword } from '@/lib/auth/session';
import { getDbAdapter, loadDbConfig } from '@/lib/db';
import { createClient as createSupabaseServerClient } from '@/lib/supabase/server';

const schema = z.object({
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Password must be at least 6 characters.' }, { status: 400 });
    }

    const cfg = await loadDbConfig();
    if (cfg?.engine === 'supabase') {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ success: true });
    }

    const session = await getServerUniversalSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = await getDbAdapter();
    if (!db) {
      return NextResponse.json({ error: 'Database unavailable' }, { status: 500 });
    }

    await db.execute({
      table: 'crm_users',
      action: 'update',
      filters: [{ op: 'eq', column: 'id', value: session.id }],
      data: { password_hash: hashPassword(parsed.data.password) },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update password' },
      { status: 500 }
    );
  }
}
