import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createUniversalAdminClient } from '@/lib/supabase/server';
import { resolvePortalRequestStatus } from '@/lib/crm-sync';

const TOKEN_REGEX = /^[a-f0-9]{32,128}$/i;

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  'X-Robots-Tag': 'noindex, nofollow',
};

const createCaseSchema = z.object({
  subject: z.string().trim().min(2, 'Subject must be at least 2 characters').max(160),
  description: z.string().trim().max(3000).optional().default(''),
  type: z
    .enum(['Question', 'Incident', 'Problem', 'Feature Request'])
    .optional()
    .default('Feature Request'),
  priority: z.enum(['Low', 'Normal', 'High', 'Urgent']).optional().default('Normal'),
});

/**
 * Public client request/task submission endpoint scoped to a valid Account portal token:
 * POST /api/portal/<portal_token>/cases
 * Automatically creates a Case AND a synced CRM Task linked to the Account.
 */
export async function POST(
  request: Request,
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
      .select('id, name, assigned_user_id, portal_enabled')
      .eq('portal_token', token)
      .eq('portal_enabled', true)
      .maybeSingle();

    if (accErr || !account) {
      return NextResponse.json(
        { error: 'This client portal link is invalid or has been disabled.' },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    const body = await request.json();
    const parsed = createCaseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten() },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const { subject, description, type, priority } = parsed.data;
    const { data: createdCase, error: insertErr } = await admin
      .from('cases')
      .insert({
        name: subject,
        description: description || null,
        type,
        status: 'New',
        priority,
        account_id: account.id,
        assigned_user_id: account.assigned_user_id ?? null,
      })
      .select('id, name, status, priority, type, description, created_at, updated_at')
      .single();

    if (insertErr || !createdCase) {
      return NextResponse.json(
        { error: insertErr?.message || 'Failed to submit request.' },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    // Automatically convert into a synced CRM Task scoped strictly to this Account
    let createdTask: { id: string; status: string } | null = null;
    const taskRes = await admin
      .from('tasks')
      .insert({
        name: subject,
        status: 'Not Started',
        priority,
        parent_type: 'Account',
        parent_id: account.id,
        case_id: createdCase.id,
        description: description || null,
        assigned_user_id: account.assigned_user_id ?? null,
      })
      .select('id, status')
      .single();

    if (!taskRes.error && taskRes.data) {
      createdTask = taskRes.data;
    } else if (taskRes.error && taskRes.error.message.toLowerCase().includes('case_id')) {
      // Fallback if migration 013 hasn't been applied yet
      const fallbackTask = await admin
        .from('tasks')
        .insert({
          name: subject,
          status: 'Not Started',
          priority,
          parent_type: 'Account',
          parent_id: account.id,
          description: description || null,
          assigned_user_id: account.assigned_user_id ?? null,
        })
        .select('id, status')
        .single();
      if (!fallbackTask.error && fallbackTask.data) {
        createdTask = fallbackTask.data;
      }
    }

    // Notify account owner in CRM if assigned
    if (account.assigned_user_id) {
      await admin.from('notifications').insert({
        user_id: account.assigned_user_id,
        title: `New Client Request · ${account.name}`,
        message: `${subject} (synced to Tasks)`,
        link: `/accounts/${account.id}`,
      });
    }

    return NextResponse.json(
      {
        case: {
          ...createdCase,
          linked_task_id: createdTask?.id ?? null,
          linked_task_status: createdTask?.status ?? null,
          display_status: resolvePortalRequestStatus(createdCase.status, createdTask?.status),
        },
        task: createdTask,
      },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Server error' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
