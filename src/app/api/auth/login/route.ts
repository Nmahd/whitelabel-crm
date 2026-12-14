import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDbAdapter, loadDbConfig } from '@/lib/db';
import { createClient as createSupabaseServerClient } from '@/lib/supabase/server';
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyPassword,
} from '@/lib/auth/session';
import { checkRateLimit, getClientIp } from '@/lib/security/master-key';

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Valid email and password are required.' }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase();
    const { password } = parsed.data;
    const ip = getClientIp(request);
    const rl = checkRateLimit(`login:${ip}:${email}`, 10, 5 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many login attempts. Try again in ${rl.retryAfterSec}s.` },
        { status: 429 }
      );
    }
    const cfg = await loadDbConfig();

    if (!cfg) {
      return NextResponse.json(
        { error: 'Database is not configured. Complete /setup first.' },
        { status: 503 }
      );
    }

    if (cfg.engine === 'supabase') {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error || !data.user) {
        return NextResponse.json(
          { error: error?.message || 'Invalid credentials' },
          { status: 401 }
        );
      }
      return NextResponse.json({
        user: {
          id: data.user.id,
          email: data.user.email,
          fullName: (data.user.user_metadata?.full_name as string) || email.split('@')[0],
        },
      });
    }

    const db = await getDbAdapter();
    if (!db) {
      return NextResponse.json({ error: 'Database adapter unavailable.' }, { status: 500 });
    }

    const res = await db.execute<{
      id: string;
      email: string;
      password_hash: string;
      full_name: string;
      role: 'super_admin' | 'admin' | 'user';
    }>({
      table: 'crm_users',
      action: 'select',
      filters: [{ op: 'eq', column: 'email', value: email }],
      maybeSingle: true,
    });

    const user = res.data as {
      id: string;
      email: string;
      password_hash: string;
      full_name: string;
      role: 'super_admin' | 'admin' | 'user';
    } | null;

    if (!user || !verifyPassword(password, user.password_hash)) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    await db.execute({
      table: 'crm_users',
      action: 'update',
      filters: [{ op: 'eq', column: 'id', value: user.id }],
      data: { last_sign_in_at: new Date().toISOString() },
    });

    const token = signSessionToken({
      id: user.id,
      email: user.email,
      role: user.role || 'user',
      fullName: user.full_name || user.email.split('@')[0],
    });

    const response = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        fullName: user.full_name,
      },
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Login failed' },
      { status: 500 }
    );
  }
}
