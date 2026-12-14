import { NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { getServerUniversalSession } from '@/lib/auth/session';
import { getDbAdapter, loadDbConfig } from '@/lib/db';
import { isSuperAdminUser } from '@/lib/auth/super-admin';
import type { QueryRequest } from '@/lib/db/types';

const BLOCKED_CLIENT_TABLES = new Set(['crm_users', 'organization_settings']);
const ADMIN_WRITE_TABLES = new Set([
  'teams',
  'team_members',
  'lead_capture_keys',
  'workflows',
  'custom_entities',
]);
const MAX_SELECT_LIMIT = 500;

interface CallerContext {
  id: string;
  email: string;
  role: string;
}

async function getCallerContext(): Promise<CallerContext | null> {
  const universal = await getServerUniversalSession();
  if (universal) {
    return { id: universal.id, email: universal.email, role: universal.role };
  }

  const cfg = await loadDbConfig();
  if (cfg?.engine === 'supabase' && cfg.supabaseUrl && cfg.supabaseAnonKey) {
    const cookieStore = await cookies();
    const supabase = createServerClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: () => {},
      },
    });
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;

    const { data: prof } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    return {
      id: user.id,
      email: user.email || '',
      role: prof?.role || 'user',
    };
  }

  return null;
}

export async function POST(request: Request) {
  try {
    const caller = await getCallerContext();
    if (!caller) {
      return NextResponse.json(
        { data: null, error: { message: 'Unauthorized' } },
        { status: 401 }
      );
    }

    const body = (await request.json()) as QueryRequest;
    if (!body?.table || !body?.action) {
      return NextResponse.json(
        { data: null, error: { message: 'Missing table or action' } },
        { status: 400 }
      );
    }

    if (BLOCKED_CLIENT_TABLES.has(body.table)) {
      return NextResponse.json(
        { data: null, error: { message: 'Access to restricted table denied' } },
        { status: 403 }
      );
    }

    const isSuperAdmin = isSuperAdminUser({ role: caller.role, email: caller.email });
    const isAdminOrAbove = isSuperAdmin || caller.role === 'admin';
    const isWrite = body.action !== 'select';

    // RBAC enforcement for non-Supabase & gateway queries
    if (isWrite && ADMIN_WRITE_TABLES.has(body.table) && !isAdminOrAbove) {
      return NextResponse.json(
        { data: null, error: { message: 'Forbidden: Admin role required' } },
        { status: 403 }
      );
    }

    if (isWrite && body.table === 'profiles') {
      const rows = Array.isArray(body.data) ? body.data : body.data ? [body.data] : [];
      const touchesRole = rows.some((r) => 'role' in r);
      if (touchesRole && !isSuperAdmin) {
        return NextResponse.json(
          { data: null, error: { message: 'Forbidden: Only Super Admin can modify roles' } },
          { status: 403 }
        );
      }
      if (!isSuperAdmin) {
        // Non-super-admins can only update their own profile
        const targetsSelfOnly =
          body.action === 'update' &&
          (body.filters || []).some(
            (f) => f.op === 'eq' && f.column === 'id' && f.value === caller.id
          );
        if (!targetsSelfOnly) {
          return NextResponse.json(
            { data: null, error: { message: 'Forbidden: Cannot modify other user profiles' } },
            { status: 403 }
          );
        }
      }
    }

    // Enforce safe query limit cap
    if (body.action === 'select' && !body.head && !body.range) {
      body.limit = Math.min(body.limit || MAX_SELECT_LIMIT, MAX_SELECT_LIMIT);
    }

    const db = await getDbAdapter();
    if (!db) {
      return NextResponse.json(
        { data: null, error: { message: 'Database not configured' } },
        { status: 503 }
      );
    }

    const result = await db.execute(body);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      {
        data: null,
        error: { message: err instanceof Error ? err.message : 'Query gateway error' },
      },
      { status: 500 }
    );
  }
}
