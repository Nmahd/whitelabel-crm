'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { createClient } from '@/lib/supabase/client';
import { downloadCsvFile } from '@/lib/csv-utils';
import {
  OPPORTUNITY_STAGES,
  type CrmCase,
  type Invoice,
  type Lead,
  type Opportunity,
  type Profile,
  type Task,
} from '@/types/crm';
import {
  BarChart3,
  Download,
  Loader2,
  AlertCircle,
  TrendingUp,
  DollarSign,
  CheckCircle2,
  Users,
  RefreshCw,
} from 'lucide-react';

export default function ReportsPage() {
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [cases, setCases] = useState<CrmCase[]>([]);
  const [profiles, setProfiles] = useState<Pick<Profile, 'id' | 'full_name' | 'email'>[]>([]);
  const [status, setStatus] = useState<'loading' | 'idle' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');

  const loadReports = useCallback(async () => {
    setStatus('loading');
    setErrorMsg('');
    try {
      const supabase = createClient();
      const [oppRes, invRes, leadRes, taskRes, caseRes, profRes] = await Promise.all([
        supabase.from('opportunities').select('*'),
        supabase.from('invoices').select('*'),
        supabase.from('leads').select('id, status, assigned_user_id, created_at'),
        supabase.from('tasks').select('id, status, assigned_user_id'),
        supabase.from('cases').select('id, status'),
        supabase.from('profiles').select('id, full_name, email').order('full_name', { ascending: true }),
      ]);
      if (oppRes.error) throw oppRes.error;
      if (invRes.error) throw invRes.error;
      setOpportunities((oppRes.data as Opportunity[]) || []);
      setInvoices((invRes.data as Invoice[]) || []);
      setLeads((leadRes.data as Lead[]) || []);
      setTasks((taskRes.data as Task[]) || []);
      setCases((caseRes.data as CrmCase[]) || []);
      setProfiles((profRes.data as Pick<Profile, 'id' | 'full_name' | 'email'>[]) || []);
      setStatus('idle');
    } catch (err) {
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load analytics.');
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const [oppRes, invRes, leadRes, taskRes, caseRes, profRes] = await Promise.all([
          supabase.from('opportunities').select('*'),
          supabase.from('invoices').select('*'),
          supabase.from('leads').select('id, status, assigned_user_id, created_at'),
          supabase.from('tasks').select('id, status, assigned_user_id'),
          supabase.from('cases').select('id, status'),
          supabase.from('profiles').select('id, full_name, email').order('full_name', { ascending: true }),
        ]);
        if (!active) return;
        if (oppRes.error) throw oppRes.error;
        if (invRes.error) throw invRes.error;
        setOpportunities((oppRes.data as Opportunity[]) || []);
        setInvoices((invRes.data as Invoice[]) || []);
        setLeads((leadRes.data as Lead[]) || []);
        setTasks((taskRes.data as Task[]) || []);
        setCases((caseRes.data as CrmCase[]) || []);
        setProfiles((profRes.data as Pick<Profile, 'id' | 'full_name' | 'email'>[]) || []);
        setStatus('idle');
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load analytics.');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const metrics = useMemo(() => {
    const wonOpps = opportunities.filter((o) => o.stage === 'Closed Won');
    const lostOpps = opportunities.filter((o) => o.stage === 'Closed Lost');
    const openOpps = opportunities.filter(
      (o) => o.stage !== 'Closed Won' && o.stage !== 'Closed Lost'
    );

    const wonRevenue = wonOpps.reduce((s, o) => s + Number(o.amount || 0), 0);
    const openPipeline = openOpps.reduce((s, o) => s + Number(o.amount || 0), 0);
    const weightedPipeline = openOpps.reduce(
      (s, o) => s + Number(o.amount || 0) * (Number(o.probability || 0) / 100),
      0
    );
    const winRate =
      wonOpps.length + lostOpps.length > 0
        ? Math.round((wonOpps.length / (wonOpps.length + lostOpps.length)) * 100)
        : 0;

    const paidInvoices = invoices
      .filter((i) => i.status === 'Paid')
      .reduce((s, i) => s + Number(i.total || 0), 0);
    const outstandingInvoices = invoices
      .filter((i) => i.status === 'Sent' || i.status === 'Overdue')
      .reduce((s, i) => s + Number(i.total || 0), 0);

    const completedTasks = tasks.filter((t) => t.status === 'Completed').length;
    const taskCompletionRate =
      tasks.length > 0 ? Math.round((completedTasks / tasks.length) * 100) : 0;

    const closedCases = cases.filter((c) => c.status === 'Closed').length;
    const caseCompletionRate =
      cases.length > 0 ? Math.round((closedCases / cases.length) * 100) : 0;

    return {
      wonRevenue,
      openPipeline,
      weightedPipeline,
      winRate,
      paidInvoices,
      outstandingInvoices,
      completedTasks,
      totalTasks: tasks.length,
      taskCompletionRate,
      closedCases,
      totalCases: cases.length,
      caseCompletionRate,
    };
  }, [opportunities, invoices, tasks, cases]);

  const stageBreakdown = useMemo(() => {
    const maxTotal = Math.max(
      1,
      ...OPPORTUNITY_STAGES.map((stage) =>
        opportunities
          .filter((o) => o.stage === stage)
          .reduce((s, o) => s + Number(o.amount || 0), 0)
      )
    );
    return OPPORTUNITY_STAGES.map((stage) => {
      const stageOpps = opportunities.filter((o) => o.stage === stage);
      const total = stageOpps.reduce((s, o) => s + Number(o.amount || 0), 0);
      const weighted = stageOpps.reduce(
        (s, o) => s + Number(o.amount || 0) * (Number(o.probability || 0) / 100),
        0
      );
      return {
        stage,
        count: stageOpps.length,
        total,
        weighted,
        pct: Math.round((total / maxTotal) * 100),
      };
    });
  }, [opportunities]);

  const leaderboard = useMemo(() => {
    return profiles
      .map((p) => {
        const repLeads = leads.filter((l) => l.assigned_user_id === p.id).length;
        const repOpps = opportunities.filter((o) => o.assigned_user_id === p.id);
        const repWon = repOpps.filter((o) => o.stage === 'Closed Won');
        const repOpen = repOpps.filter(
          (o) => o.stage !== 'Closed Won' && o.stage !== 'Closed Lost'
        );
        const repTasksDone = tasks.filter(
          (t) => t.assigned_user_id === p.id && t.status === 'Completed'
        ).length;
        return {
          id: p.id,
          name: p.full_name || p.email,
          leads: repLeads,
          wonDeals: repWon.length,
          wonRevenue: repWon.reduce((s, o) => s + Number(o.amount || 0), 0),
          openPipeline: repOpen.reduce((s, o) => s + Number(o.amount || 0), 0),
          tasksDone: repTasksDone,
        };
      })
      .sort((a, b) => b.wonRevenue - a.wonRevenue || b.openPipeline - a.openPipeline);
  }, [profiles, leads, opportunities, tasks]);

  function exportSalesReportCsv() {
    downloadCsvFile(
      `crm-sales-report-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Rep', 'Leads', 'Won Deals', 'Won Revenue ($)', 'Open Pipeline ($)', 'Completed Tasks'],
      leaderboard.map((r) => [
        r.name,
        r.leads,
        r.wonDeals,
        r.wonRevenue,
        r.openPipeline,
        r.tasksDone,
      ])
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-[#286090]" />
            Reports &amp; Sales Analytics
          </h1>
          <p className="text-xs text-slate-500">
            Live database-synced revenue, pipeline forecast, rep leaderboard &amp; SLA metrics
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadReports}
            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <button
            type="button"
            onClick={exportSalesReportCsv}
            disabled={status === 'loading'}
            className="inline-flex items-center gap-1.5 bg-[#286090] hover:bg-[#204d74] text-white text-xs font-medium px-3 py-1.5 rounded cursor-pointer disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export Sales CSV
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center justify-between gap-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded p-3">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </span>
          <button type="button" onClick={loadReports} className="underline font-medium">
            Retry
          </button>
        </div>
      )}

      {status === 'loading' ? (
        <div className="bg-white border border-slate-200 rounded p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#337ab7]" />
          Calculating live analytics...
        </div>
      ) : (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded p-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Closed Won Revenue</span>
                <DollarSign className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="text-xl font-bold text-emerald-700 mt-1">
                ${metrics.wonRevenue.toLocaleString()}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">Win rate: {metrics.winRate}%</p>
            </div>

            <div className="bg-white border border-slate-200 rounded p-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Open Pipeline</span>
                <TrendingUp className="h-4 w-4 text-[#286090]" />
              </div>
              <p className="text-xl font-bold text-slate-800 mt-1">
                ${metrics.openPipeline.toLocaleString()}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Weighted forecast: ${Math.round(metrics.weightedPipeline).toLocaleString()}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded p-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Invoices Collected</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="text-xl font-bold text-slate-800 mt-1">
                ${metrics.paidInvoices.toLocaleString()}
              </p>
              <p className="text-[11px] text-amber-700 mt-0.5">
                Outstanding: ${metrics.outstandingInvoices.toLocaleString()}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded p-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Tasks &amp; Cases SLA</span>
                <Users className="h-4 w-4 text-[#337ab7]" />
              </div>
              <p className="text-xl font-bold text-slate-800 mt-1">
                {metrics.taskCompletionRate}% Tasks
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {metrics.completedTasks}/{metrics.totalTasks} Tasks · {metrics.caseCompletionRate}% Cases
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Pipeline by Stage */}
            <div className="bg-white border border-slate-200 rounded shadow-xs p-5 space-y-3">
              <h2 className="text-sm font-semibold text-slate-800 border-b border-slate-100 pb-2">
                Pipeline Breakdown by Stage
              </h2>
              <div className="space-y-3">
                {stageBreakdown.map((row) => (
                  <div key={row.stage} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">
                        {row.stage}{' '}
                        <span className="text-slate-400 font-normal">({row.count} deals)</span>
                      </span>
                      <span className="font-mono font-semibold text-slate-800">
                        ${row.total.toLocaleString()}
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          row.stage === 'Closed Won'
                            ? 'bg-emerald-500'
                            : row.stage === 'Closed Lost'
                            ? 'bg-rose-400'
                            : 'bg-[#337ab7]'
                        }`}
                        style={{ width: `${Math.max(row.pct, row.count > 0 ? 4 : 0)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Team Performance Leaderboard */}
            <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100">
                <h2 className="text-sm font-semibold text-slate-800">
                  Team Performance Leaderboard
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                      <th className="py-2 px-4">Member</th>
                      <th className="py-2 px-3 text-right">Leads</th>
                      <th className="py-2 px-3 text-right">Won</th>
                      <th className="py-2 px-3 text-right">Revenue</th>
                      <th className="py-2 px-4 text-right">Tasks Done</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {leaderboard.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-slate-400">
                          No team members found.
                        </td>
                      </tr>
                    ) : (
                      leaderboard.map((rep) => (
                        <tr key={rep.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-4 font-medium text-slate-800">{rep.name}</td>
                          <td className="py-2.5 px-3 text-right text-slate-600">{rep.leads}</td>
                          <td className="py-2.5 px-3 text-right text-slate-600">{rep.wonDeals}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-700">
                            ${rep.wonRevenue.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-4 text-right text-slate-600">{rep.tasksDone}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
