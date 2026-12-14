import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { getServerSessionProfile } from '@/lib/supabase/auth-cache';
import DueDateBadge from '@/components/crm/DueDateBadge';
import SalesPipelineFunnel from '@/components/crm/dashboard/SalesPipelineFunnel';
import OpportunitiesBySourceChart from '@/components/crm/dashboard/OpportunitiesBySourceChart';
import WeeklyCalendarDashlet, {
  type CalendarEventItem,
} from '@/components/crm/dashboard/WeeklyCalendarDashlet';
import MemoDashlet from '@/components/crm/dashboard/MemoDashlet';
import DashboardTabs from '@/components/crm/dashboard/DashboardTabs';
import DashboardRealtimeListener from '@/components/crm/dashboard/DashboardRealtimeListener';
import { classifyDueDate } from '@/lib/due-date';
import {
  LEAD_STATUS_COLORS,
  OPPORTUNITY_STAGE_COLORS,
  type Lead,
  type Opportunity,
  type Task,
} from '@/types/crm';
import { ArrowRight, Plus, MoreHorizontal, AlarmClock } from 'lucide-react';

export default async function DashboardPage() {
  const [supabase, { user }] = await Promise.all([
    createClient(),
    getServerSessionProfile(),
  ]);

  const [
    leadsRes,
    newLeadsCountRes,
    oppsRes,
    tasksRes,
    meetingsRes,
    callsRes,
    emailsRes,
    profilesRes,
    memoRes,
  ] = await Promise.all([
    supabase
      .from('leads')
      .select('id, first_name, last_name, email, company, status, source, created_at')
      .order('created_at', { ascending: false })
      .limit(5),
    supabase
      .from('leads')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'New'),
    supabase
      .from('opportunities')
      .select('id, name, stage, amount, probability, close_date, lead_source, assigned_user_id, created_at')
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('tasks')
      .select('id, name, status, priority, date_end')
      .neq('status', 'Completed')
      .order('created_at', { ascending: false })
      .limit(8),
    supabase
      .from('meetings')
      .select('id, name, date_start, status')
      .order('date_start', { ascending: true })
      .limit(30),
    supabase
      .from('calls')
      .select('id, name, date_start, status')
      .order('date_start', { ascending: true })
      .limit(30),
    supabase
      .from('emails')
      .select('id, subject, from_email, to_email, direction, status, created_at')
      .order('created_at', { ascending: false })
      .limit(3),
    supabase.from('profiles').select('id, full_name').limit(50),
    user
      ? supabase
          .from('notes')
          .select('id, post')
          .eq('parent_type', 'Task')
          .eq('parent_id', user.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const leads = (leadsRes.data as Lead[]) || [];
  const newLeadsCount = newLeadsCountRes.count ?? leads.length;
  const opps = (oppsRes.data as Array<Opportunity & { lead_source?: string | null; assigned_user_id?: string | null }>) || [];
  const tasks = (tasksRes.data as Task[]) || [];
  const meetings = (meetingsRes.data as Array<{ id: string; name: string; date_start: string; status: string }>) || [];
  const calls = (callsRes.data as Array<{ id: string; name: string; date_start: string; status: string }>) || [];
  const emails = (emailsRes.data as Array<{ id: string; subject: string; from_email: string; to_email: string; direction: string }>) || [];
  const profileMap = new Map(
    ((profilesRes.data as Array<{ id: string; full_name: string | null }>) || []).map((p) => [
      p.id,
      p.full_name || 'Team',
    ]),
  );

  const closedWonOpps = opps.filter((o) => o.stage === 'Closed Won');
  const dealsClosedCount = closedWonOpps.length;
  const wonRevenue = closedWonOpps.reduce((sum, o) => sum + Number(o.amount || 0), 0);
  const formatCompactCurrency = (val: number) =>
    val >= 1000 ? `$${(val / 1000).toFixed(1)}k` : `$${Math.round(val).toLocaleString()}`;

  // Stage summary for Funnel Chart
  const stageMap = new Map<string, { count: number; amount: number }>();
  for (const o of opps) {
    const cur = stageMap.get(o.stage) ?? { count: 0, amount: 0 };
    cur.count += 1;
    cur.amount += Number(o.amount || 0);
    stageMap.set(o.stage, cur);
  }
  const stageSummary = Array.from(stageMap.entries()).map(([stage, v]) => ({
    stage,
    count: v.count,
    amount: v.amount,
  }));

  // Source & owner summary for Stacked Bar Chart
  const oppSourceItems = opps.map((o) => ({
    owner: o.assigned_user_id ? profileMap.get(o.assigned_user_id) || 'Team' : 'Unassigned',
    source: o.lead_source || 'Other',
    amount: Number(o.amount || 0),
    probability: Number(o.probability || 0),
  }));

  // Calendar events from Supabase Meetings, Calls & Tasks
  const calendarEvents: CalendarEventItem[] = [
    ...meetings.map((m) => ({
      id: `m-${m.id}`,
      title: m.name,
      kind: 'Meeting' as const,
      dateIso: m.date_start,
      href: '/meetings',
    })),
    ...calls.map((c) => ({
      id: `c-${c.id}`,
      title: c.name,
      kind: 'Call' as const,
      dateIso: c.date_start,
      href: '/calls',
    })),
    ...tasks
      .filter((t) => t.date_end)
      .map((t) => ({
        id: `t-${t.id}`,
        title: t.name,
        kind: 'Task' as const,
        dateIso: t.date_end as string,
        href: '/tasks',
      })),
  ];

  // Upcoming reminders from Supabase
  const upcomingReminders = [
    ...tasks
      .filter((t) => t.date_end)
      .map((t) => ({
        id: `rem-t-${t.id}`,
        title: t.name,
        module: 'Task',
        date: t.date_end as string,
        href: '/tasks',
      })),
    ...meetings
      .filter((m) => m.status === 'Planned')
      .map((m) => ({
        id: `rem-m-${m.id}`,
        title: m.name,
        module: 'Meeting',
        date: m.date_start,
        href: '/meetings',
      })),
    ...calls
      .filter((c) => c.status === 'Planned')
      .map((c) => ({
        id: `rem-c-${c.id}`,
        title: c.name,
        module: 'Call',
        date: c.date_start,
        href: '/calls',
      })),
  ]
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .slice(0, 5);

  const memoRecord = memoRes.data as { id: string; post: string } | null;

  const kpiRow = (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <Link
          href="/leads"
          className="bg-white border border-[#e2e6ea] rounded-[3px] p-3.5 flex flex-col justify-between min-h-[124px] hover:border-[#cbd5e1] transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-[#2b303a]">New Leads</span>
            <MoreHorizontal className="h-4 w-4 text-[#8a94a6]" />
          </div>
          <p className="text-4xl font-light text-[#5893d4] text-center my-auto">
            {newLeadsCount}
          </p>
        </Link>

        <Link
          href="/opportunities"
          className="bg-white border border-[#e2e6ea] rounded-[3px] p-3.5 flex flex-col justify-between min-h-[124px] hover:border-[#cbd5e1] transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-[#2b303a]">Deals Closed</span>
            <MoreHorizontal className="h-4 w-4 text-[#8a94a6]" />
          </div>
          <p className="text-4xl font-light text-[#5893d4] text-center my-auto">
            {dealsClosedCount}
          </p>
        </Link>

        <Link
          href="/opportunities"
          className="bg-white border border-[#e2e6ea] rounded-[3px] p-3.5 flex flex-col justify-between min-h-[124px] hover:border-[#cbd5e1] transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-[#2b303a]">Monthly Revenue</span>
            <MoreHorizontal className="h-4 w-4 text-[#8a94a6]" />
          </div>
          <p className="text-4xl font-light text-[#5893d4] text-center my-auto">
            {formatCompactCurrency(wonRevenue)}
          </p>
        </Link>

        <MemoDashlet
          initialMemoId={memoRecord?.id ?? null}
          initialText={memoRecord?.post ?? ''}
          userId={user?.id ?? null}
        />

        <div className="bg-white border border-[#e2e6ea] rounded-[3px] p-3.5 flex flex-col min-h-[124px]">
          <div className="flex items-center justify-between mb-2">
            <Link href="/emails" className="text-[13px] font-semibold text-[#2b303a] hover:text-[#286090]">
              My Inbox
            </Link>
            <Link href="/emails" title="Open Emails">
              <MoreHorizontal className="h-4 w-4 text-[#8a94a6]" />
            </Link>
          </div>
          {emails.length === 0 ? (
            <p className="text-xs text-slate-400 my-auto text-center">No emails yet.</p>
          ) : (
            <div className="divide-y divide-[#f0f2f5] text-[12px]">
              {emails.slice(0, 2).map((em) => (
                <Link key={em.id} href="/emails" className="block py-1.5 hover:bg-[#f8f9fb]">
                  <p className="font-medium text-[#286090] truncate">{em.subject}</p>
                  <p className="text-[11px] text-[#6c7a89] truncate">
                    {em.direction === 'Inbound' ? em.from_email : em.to_email}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
  );

  const pipelineRow = (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
        <div className="bg-white border border-[#e2e6ea] rounded-[3px] p-3.5 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-[13px] font-semibold text-[#2b303a]">Sales Pipeline</h2>
            <Link href="/opportunities" title="View Pipeline">
              <MoreHorizontal className="h-4 w-4 text-[#8a94a6]" />
            </Link>
          </div>
          <div className="flex-1">
            <SalesPipelineFunnel data={stageSummary} />
          </div>
        </div>

        <div className="bg-white border border-[#e2e6ea] rounded-[3px] p-3.5 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-[13px] font-semibold text-[#2b303a]">
              Opportunities by Source &amp; User
            </h2>
            <Link href="/opportunities" title="View Opportunities">
              <MoreHorizontal className="h-4 w-4 text-[#8a94a6]" />
            </Link>
          </div>
          <div className="flex-1">
            <OpportunitiesBySourceChart items={oppSourceItems} />
          </div>
        </div>

        <div className="bg-white border border-[#e2e6ea] rounded-[3px] overflow-hidden flex flex-col">
          <div className="px-3.5 py-2.5 border-b border-[#e2e6ea] flex items-center justify-between">
            <h2 className="text-[13px] font-semibold text-[#2b303a] flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-[1px] bg-[#d98cb3]" />
              Leads
            </h2>
            <Link href="/leads" className="text-xs text-[#286090] hover:underline flex items-center gap-1">
              View All <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          {leads.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400 my-auto">
              No leads in Supabase yet.
            </div>
          ) : (
            <div className="divide-y divide-[#f0f2f5] text-[12px]">
              {leads.map((lead) => (
                <Link
                  key={lead.id}
                  href={`/leads/${lead.id}`}
                  className="px-3.5 py-2 block hover:bg-[#f8f9fb] transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#286090] truncate">
                      {lead.first_name} {lead.last_name}
                    </span>
                    <span
                      className={`text-[10px] font-medium px-1.5 py-0.5 rounded-[2px] border shrink-0 ${
                        LEAD_STATUS_COLORS[lead.status]
                      }`}
                    >
                      {lead.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6c7a89] truncate mt-0.5">
                    {lead.source} · {lead.company || 'No company'}
                  </p>
                  {lead.email && (
                    <p className="text-[11px] text-[#4a5568] truncate">{lead.email}</p>
                  )}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
  );

  const calendarRow = (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
        <div className="bg-white border border-[#e2e6ea] rounded-[3px] overflow-hidden flex flex-col">
          <div className="px-3.5 py-2.5 border-b border-[#e2e6ea] flex items-center justify-between">
            <h2 className="text-[13px] font-semibold text-[#2b303a] flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-[1px] bg-[#6fcf97]" />
              My Opportunities
            </h2>
            <Link
              href="/opportunities?new=1"
              className="text-xs text-[#286090] hover:underline flex items-center gap-1"
            >
              <Plus className="h-3 w-3" /> New
            </Link>
          </div>
          {opps.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400 my-auto">
              No opportunities yet.
            </div>
          ) : (
            <div className="divide-y divide-[#f0f2f5] text-[12px]">
              {opps.slice(0, 4).map((opp) => (
                <Link
                  key={opp.id}
                  href={`/opportunities/${opp.id}`}
                  className="px-3.5 py-2.5 block hover:bg-[#f8f9fb] transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#286090] truncate">{opp.name}</span>
                    {opp.close_date && (
                      <DueDateBadge
                        date={opp.close_date}
                        completed={opp.stage === 'Closed Won' || opp.stage === 'Closed Lost'}
                        showDate={false}
                      />
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <span
                      className={`text-[10px] font-medium px-1.5 py-0.5 rounded-[2px] border ${
                        OPPORTUNITY_STAGE_COLORS[opp.stage]
                      }`}
                    >
                      {opp.stage}
                    </span>
                    <span className="font-mono text-[11px] text-[#2b303a]">
                      ${Number(opp.amount || 0).toLocaleString()}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-2">
          <WeeklyCalendarDashlet events={calendarEvents} />
        </div>
      </div>
  );

  const tasksRow = (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        <div className="bg-white border border-[#e2e6ea] rounded-[3px] overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-[#e2e6ea] flex items-center justify-between bg-[#fafbfc]">
            <h2 className="text-[13px] font-semibold text-[#2b303a] flex items-center gap-1.5">
              <AlarmClock className="h-4 w-4 text-[#286090]" />
              Upcoming Reminders
            </h2>
            <span className="text-[11px] text-[#6c7a89]">
              Red = Urgent · Blue = Not Urgent
            </span>
          </div>
          {upcomingReminders.length === 0 ? (
            <div className="p-5 text-center text-xs text-slate-400">
              No upcoming due dates or scheduled reminders.
            </div>
          ) : (
            <div className="divide-y divide-[#f0f2f5]">
              {upcomingReminders.map((rem) => {
                const cls = classifyDueDate(rem.date);
                return (
                  <Link
                    key={rem.id}
                    href={rem.href}
                    className="px-3.5 py-2 flex items-center justify-between gap-2 hover:bg-[#f8f9fb]"
                  >
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-[#286090] truncate">{rem.title}</p>
                      <p className="text-[11px] text-[#6c7a89]">
                        {rem.module} · {new Date(rem.date).toLocaleDateString()}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded-[2px] border ${cls.badgeClass}`}
                    >
                      {cls.label} · {cls.relativeText}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white border border-[#e2e6ea] rounded-[3px] overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-[#e2e6ea] flex items-center justify-between bg-[#fafbfc]">
            <h2 className="text-[13px] font-semibold text-[#2b303a]">My Open Tasks</h2>
            <Link href="/tasks" className="text-xs text-[#286090] hover:underline flex items-center gap-1">
              All Tasks <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          {tasks.length === 0 ? (
            <div className="p-5 text-center text-xs text-slate-400">
              All caught up! No pending tasks.
            </div>
          ) : (
            <div className="divide-y divide-[#f0f2f5]">
              {tasks.slice(0, 5).map((task) => (
                <div
                  key={task.id}
                  className="px-3.5 py-2 flex items-center justify-between gap-2 text-[13px]"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-[#2b303a] truncate">{task.name}</p>
                    <p className="text-[11px] text-[#6c7a89]">
                      {task.status} · {task.priority}
                    </p>
                  </div>
                  <DueDateBadge date={task.date_end} completed={task.status === 'Completed'} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
  );

  return (
    <>
      <DashboardRealtimeListener />
      <DashboardTabs
        kpiRow={kpiRow}
        pipelineRow={pipelineRow}
        calendarRow={calendarRow}
        tasksRow={tasksRow}
      />
    </>
  );
}
