import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { createUniversalAdminClient } from '@/lib/supabase/server';

function timingSafeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Scheduled Cron endpoint for overdue tasks & stale New leads.
 * Fail-closed: requires CRON_SECRET to be configured and matched via Bearer token.
 */
export async function GET(request: Request) {
  try {
    const secret = process.env.CRON_SECRET?.trim();
    if (!secret) {
      return NextResponse.json(
        { error: 'Cron secret not configured.' },
        { status: 503 }
      );
    }

    const auth = request.headers.get('authorization') || '';
    const expected = `Bearer ${secret}`;
    if (!timingSafeMatch(auth, expected)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const admin = await createUniversalAdminClient();
    const nowIso = new Date().toISOString();
    const staleCutoffIso = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();

    const [{ data: overdueTasks }, { data: staleLeads }] = await Promise.all([
      admin
        .from('tasks')
        .select('id, name, assigned_user_id')
        .lt('date_end', nowIso)
        .neq('status', 'Completed')
        .limit(10),
      admin
        .from('leads')
        .select('id, first_name, last_name, assigned_user_id, created_by')
        .eq('status', 'New')
        .lt('created_at', staleCutoffIso)
        .limit(10),
    ]);

    let createdCount = 0;
    for (const task of overdueTasks || []) {
      await admin.from('notifications').insert({
        user_id: task.assigned_user_id,
        title: 'Overdue Task Reminder',
        message: `Task "${task.name}" is past its due date.`,
        link: '/tasks',
      });
      createdCount += 1;
    }

    for (const lead of staleLeads || []) {
      const leadName = `${lead.first_name || ''} ${lead.last_name || ''}`.trim() || 'Lead';
      await admin.from('notifications').insert({
        user_id: lead.assigned_user_id || lead.created_by,
        title: 'Stale Lead Reminder',
        message: `Lead "${leadName}" has been in New status for over 48 hours.`,
        link: `/leads/${lead.id}`,
      });
      createdCount += 1;
    }

    return NextResponse.json({ success: true, notificationsCreated: createdCount });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Cron failed' },
      { status: 500 }
    );
  }
}
