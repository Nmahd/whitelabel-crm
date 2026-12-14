import { NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { getServerUniversalSession } from '@/lib/auth/session';
import { getDbAdapter, loadDbConfig } from '@/lib/db';
import type { QueryRequest } from '@/lib/db/types';

const BLOCKED_CLIENT_TABLES = new Set(['crm_users', 'organization_settings']);

async function getAuthenticatedUserId(): Promise<string | null> {
  const universal = await getServerUniversalSession();
  if (universal) return universal.id;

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
    return user?.id || null;
  }

  return null;
}

export async function POST(request: Request) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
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
