import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  createClient,
  createAdminClient,
  createUniversalAdminClient,
} from '@/lib/supabase/server';
import { isSuperAdminUser } from '@/lib/auth/super-admin';
import { hashPassword } from '@/lib/auth/session';
import { loadDbConfig } from '@/lib/db';

const createUserSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  fullName: z.string().trim().min(1).max(120),
  role: z.enum(['admin', 'user']).default('user'),
});

const updateRoleSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(['admin', 'user']),
});

async function requireSuperAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const admin = await createUniversalAdminClient();
  const { data: profile } = await admin
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (!isSuperAdminUser({ role: profile?.role, email: user.email })) {
    return null;
  }
  return user;
}

export async function GET() {
  try {
    const caller = await requireSuperAdmin();
    if (!caller) {
      return NextResponse.json({ error: 'Forbidden: Super Admin only' }, { status: 403 });
    }

    const cfg = await loadDbConfig();
    if (cfg && cfg.engine !== 'supabase') {
      const admin = await createUniversalAdminClient();
      const { data: crmUsers, error } = await admin
        .from('crm_users')
        .select('id, email, full_name, role, created_at, last_sign_in_at')
        .order('created_at', { ascending: true });
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });

      const users = (crmUsers || []).map((u) => ({
        id: u.id,
        email: u.email,
        fullName: u.full_name || '',
        role: isSuperAdminUser({ role: u.role, email: u.email }) ? 'super_admin' : u.role || 'user',
        createdAt: u.created_at,
        lastSignInAt: u.last_sign_in_at || null,
      }));
      return NextResponse.json({ users });
    }

    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.listUsers({ perPage: 100 });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const { data: profiles } = await admin.from('profiles').select('id, full_name, role');
    const profileMap = new Map(
      (profiles || []).map((p: { id: string; full_name: string; role: string }) => [p.id, p])
    );

    const users = (data.users || []).map((u) => {
      const prof = profileMap.get(u.id);
      return {
        id: u.id,
        email: u.email || '',
        fullName: prof?.full_name || (u.user_metadata?.full_name as string) || '',
        role: isSuperAdminUser({ role: prof?.role, email: u.email }) ? 'super_admin' : prof?.role || 'user',
        createdAt: u.created_at,
        lastSignInAt: u.last_sign_in_at,
      };
    });

    return NextResponse.json({ users });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const caller = await requireSuperAdmin();
    if (!caller) {
      return NextResponse.json({ error: 'Forbidden: Super Admin only' }, { status: 403 });
    }

    const body = await request.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { email, password, fullName, role } = parsed.data;
    const normalizedEmail = email.toLowerCase();
    const cfg = await loadDbConfig();

    if (cfg && cfg.engine !== 'supabase') {
      const admin = await createUniversalAdminClient();
      const { data: existing } = await admin
        .from('crm_users')
        .select('id')
        .eq('email', normalizedEmail)
        .maybeSingle();

      if (existing) {
        return NextResponse.json({ error: 'User with this email already exists.' }, { status: 400 });
      }

      const newId = crypto.randomUUID();
      const assignedRole = isSuperAdminUser({ email: normalizedEmail }) ? 'super_admin' : role;

      const { error: uErr } = await admin.from('crm_users').insert({
        id: newId,
        email: normalizedEmail,
        password_hash: hashPassword(password),
        full_name: fullName,
        role: assignedRole,
      });
      if (uErr) return NextResponse.json({ error: uErr.message }, { status: 400 });

      await admin.from('profiles').upsert({
        id: newId,
        email: normalizedEmail,
        full_name: fullName,
        role: assignedRole,
      });

      return NextResponse.json({ success: true, userId: newId }, { status: 201 });
    }

    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.createUser({
      email: normalizedEmail,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });

    if (error || !data.user) {
      return NextResponse.json(
        { error: error?.message || 'Failed to create user' },
        { status: 400 }
      );
    }

    await admin.from('profiles').upsert({
      id: data.user.id,
      email: normalizedEmail,
      full_name: fullName,
      role: isSuperAdminUser({ email: normalizedEmail }) ? 'super_admin' : role,
    });

    return NextResponse.json({ success: true, userId: data.user.id }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Server error' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const caller = await requireSuperAdmin();
    if (!caller) {
      return NextResponse.json({ error: 'Forbidden: Super Admin only' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('id');
    if (!userId) {
      return NextResponse.json({ error: 'Missing user id' }, { status: 400 });
    }
    if (userId === caller.id) {
      return NextResponse.json(
        { error: 'Super Admin cannot delete their own account.' },
        { status: 400 }
      );
    }

    const cfg = await loadDbConfig();
    if (cfg && cfg.engine !== 'supabase') {
      const admin = await createUniversalAdminClient();
      await admin.from('crm_users').delete().eq('id', userId);
      await admin.from('profiles').delete().eq('id', userId);
      return NextResponse.json({ success: true });
    }

    const admin = createAdminClient();
    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Server error' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const caller = await requireSuperAdmin();
    if (!caller) {
      return NextResponse.json({ error: 'Forbidden: Super Admin only' }, { status: 403 });
    }

    const body = await request.json();
    const parsed = updateRoleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { userId, role } = parsed.data;
    if (userId === caller.id) {
      return NextResponse.json(
        { error: 'Super Admin role cannot be changed.' },
        { status: 400 }
      );
    }

    const admin = await createUniversalAdminClient();
    const { error } = await admin.from('profiles').update({ role }).eq('id', userId);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const cfg = await loadDbConfig();
    if (cfg && cfg.engine !== 'supabase') {
      await admin.from('crm_users').update({ role }).eq('id', userId);
    }

    return NextResponse.json({ success: true, role });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Server error' },
      { status: 500 }
    );
  }
}
