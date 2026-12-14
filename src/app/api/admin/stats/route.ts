import { NextResponse } from 'next/server';
import { createClient, createUniversalAdminClient } from '@/lib/supabase/server';
import { isSuperAdminUser } from '@/lib/auth/super-admin';
import type { MemberSalesStats } from '@/types/crm';

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const admin = await createUniversalAdminClient();
    const { data: callerProfile } = await admin
      .from('profiles')
      .select('role')
      .eq('id', user?.id || '')
      .maybeSingle();

    if (!user || !isSuperAdminUser({ role: callerProfile?.role, email: user.email })) {
      return NextResponse.json({ error: 'Forbidden: Super Admin only' }, { status: 403 });
    }
    const [profilesRes, leadsRes, oppsRes, emailsRes] = await Promise.all([
      admin.from('profiles').select('id, full_name, email, role').order('created_at', { ascending: true }),
      admin.from('leads').select('id, assigned_user_id, created_by'),
      admin.from('opportunities').select('id, stage, amount, assigned_user_id, created_by'),
      admin.from('emails').select('id, status, direction, created_by'),
    ]);

    if (profilesRes.error) throw profilesRes.error;

    const statsMap = new Map<string, MemberSalesStats>();

    for (const p of profilesRes.data || []) {
      statsMap.set(p.id, {
        id: p.id,
        fullName: p.full_name || p.email || 'Unknown',
        email: p.email || '',
        role: isSuperAdminUser({ role: p.role, email: p.email }) ? 'super_admin' : p.role || 'user',
        leadsCount: 0,
        opportunitiesCount: 0,
        wonDealsCount: 0,
        lostDealsCount: 0,
        wonRevenue: 0,
        openPipelineValue: 0,
        emailsSent: 0,
        emailsFailed: 0,
        emailsReceived: 0,
      });
    }

    for (const lead of leadsRes.data || []) {
      const ownerId = lead.assigned_user_id || lead.created_by;
      if (ownerId && statsMap.has(ownerId)) {
        statsMap.get(ownerId)!.leadsCount += 1;
      }
    }

    for (const opp of oppsRes.data || []) {
      const ownerId = opp.assigned_user_id || opp.created_by;
      if (!ownerId || !statsMap.has(ownerId)) continue;
      const entry = statsMap.get(ownerId)!;
      const amount = Number(opp.amount || 0);
      entry.opportunitiesCount += 1;
      if (opp.stage === 'Closed Won') {
        entry.wonDealsCount += 1;
        entry.wonRevenue += amount;
      } else if (opp.stage === 'Closed Lost') {
        entry.lostDealsCount += 1;
      } else {
        entry.openPipelineValue += amount;
      }
    }

    for (const em of emailsRes.data || []) {
      const ownerId = em.created_by;
      if (!ownerId || !statsMap.has(ownerId)) continue;
      const entry = statsMap.get(ownerId)!;
      if (em.direction === 'Inbound' && em.status === 'Received') {
        entry.emailsReceived += 1;
      } else if (em.direction === 'Outbound' && em.status === 'Sent') {
        entry.emailsSent += 1;
      } else if (em.status === 'Failed') {
        entry.emailsFailed += 1;
      }
    }

    const members = Array.from(statsMap.values()).sort(
      (a, b) => b.wonRevenue - a.wonRevenue || b.openPipelineValue - a.openPipelineValue
    );

    const totals = members.reduce(
      (acc, m) => ({
        totalRevenue: acc.totalRevenue + m.wonRevenue,
        totalOpenPipeline: acc.totalOpenPipeline + m.openPipelineValue,
        totalWonDeals: acc.totalWonDeals + m.wonDealsCount,
        totalLeads: acc.totalLeads + m.leadsCount,
        totalEmailsSent: acc.totalEmailsSent + m.emailsSent,
        totalEmailsReceived: acc.totalEmailsReceived + m.emailsReceived,
      }),
      {
        totalRevenue: 0,
        totalOpenPipeline: 0,
        totalWonDeals: 0,
        totalLeads: 0,
        totalEmailsSent: 0,
        totalEmailsReceived: 0,
      }
    );

    return NextResponse.json({ members, totals });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load sales stats' },
      { status: 500 }
    );
  }
}
