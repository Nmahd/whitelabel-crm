import { NextResponse } from 'next/server';
import { createUniversalAdminClient } from '@/lib/supabase/server';
import { resolvePortalRequestStatus } from '@/lib/crm-sync';

const TOKEN_REGEX = /^[a-f0-9]{32,128}$/i;

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  'X-Robots-Tag': 'noindex, nofollow',
};

interface TaskRowLite {
  id: string;
  name: string;
  status: string;
  priority: string;
  date_end: string | null;
  case_id?: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Public read-only endpoint for a client's private portal magic link:
 * GET /api/portal/<portal_token>
 * Strictly scopes all data to the single Account matching the token.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    if (!token || !TOKEN_REGEX.test(token)) {
      return NextResponse.json(
        { error: 'Invalid portal link.' },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    const admin = await createUniversalAdminClient();
    const { data: account, error: accErr } = await admin
      .from('accounts')
      .select('id, name, email, phone, billing_address, portal_enabled')
      .eq('portal_token', token)
      .eq('portal_enabled', true)
      .maybeSingle();

    if (accErr) {
      return NextResponse.json(
        { error: 'Unable to verify portal access.' },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    if (!account) {
      return NextResponse.json(
        { error: 'This client portal link is invalid or has been disabled.' },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    const [invoicesRes, quotesRes, casesRes, tasksRes, kbRes] = await Promise.all([
      admin
        .from('invoices')
        .select(
          'id, invoice_number, name, status, due_date, subtotal, tax_rate, discount, total, items, notes, created_at'
        )
        .eq('account_id', account.id)
        .order('created_at', { ascending: false })
        .limit(100),
      admin
        .from('quotes')
        .select(
          'id, quote_number, name, status, valid_until, subtotal, tax_rate, discount, total, items, notes, created_at'
        )
        .eq('account_id', account.id)
        .order('created_at', { ascending: false })
        .limit(100),
      admin
        .from('cases')
        .select('id, name, status, priority, type, description, created_at, updated_at')
        .eq('account_id', account.id)
        .order('created_at', { ascending: false })
        .limit(50),
      admin
        .from('tasks')
        .select('id, name, status, priority, date_end, case_id, description, created_at, updated_at')
        .eq('parent_type', 'Account')
        .eq('parent_id', account.id)
        .order('created_at', { ascending: false })
        .limit(100),
      admin
        .from('kb_articles')
        .select('id, title, category, body, created_at')
        .eq('is_published', true)
        .eq('is_portal_visible', true)
        .order('created_at', { ascending: false })
        .limit(50),
    ]);

    let accountTasks: TaskRowLite[] = (tasksRes.data as TaskRowLite[] | null) || [];
    if (tasksRes.error && tasksRes.error.message.toLowerCase().includes('case_id')) {
      const fallbackRes = await admin
        .from('tasks')
        .select('id, name, status, priority, date_end, description, created_at, updated_at')
        .eq('parent_type', 'Account')
        .eq('parent_id', account.id)
        .order('created_at', { ascending: false })
        .limit(100);
      accountTasks = (fallbackRes.data as TaskRowLite[] | null) || [];
    }

    const taskByCaseId = new Map<string, TaskRowLite>();
    for (const t of accountTasks) {
      if (t.case_id) {
        taskByCaseId.set(t.case_id, t);
      }
    }

    const enrichedCases = (casesRes.data || []).map((c) => {
      const linkedTask = taskByCaseId.get(c.id) || null;
      return {
        ...c,
        linked_task_id: linkedTask?.id ?? null,
        linked_task_status: linkedTask?.status ?? null,
        display_status: resolvePortalRequestStatus(c.status, linkedTask?.status),
      };
    });

    return NextResponse.json(
      {
        account: {
          id: account.id,
          name: account.name,
          email: account.email,
          phone: account.phone,
          billing_address: account.billing_address,
        },
        invoices: invoicesRes.data || [],
        quotes: quotesRes.data || [],
        cases: enrichedCases,
        tasks: accountTasks.map((t) => ({
          ...t,
          display_status: resolvePortalRequestStatus('New', t.status),
        })),
        articles: kbRes.data || [],
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Server error' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
