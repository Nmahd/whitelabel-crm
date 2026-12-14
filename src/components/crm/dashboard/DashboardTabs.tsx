'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw, LayoutDashboard, TrendingUp, BarChart3 } from 'lucide-react';

type TabId = 'homepage' | 'sales' | 'analytics';

interface DashboardTabsProps {
  kpiRow: React.ReactNode;
  pipelineRow: React.ReactNode;
  calendarRow: React.ReactNode;
  tasksRow: React.ReactNode;
}

const TABS: Array<{ id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }> =
  [
    { id: 'homepage', label: 'Homepage', icon: LayoutDashboard },
    { id: 'sales', label: 'Sales', icon: TrendingUp },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  ];

export default function DashboardTabs({
  kpiRow,
  pipelineRow,
  calendarRow,
  tasksRow,
}: DashboardTabsProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabId>('homepage');
  const [isPending, startTransition] = useTransition();

  function handleRefresh() {
    startTransition(() => {
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {/* EspoCRM-style Dashboard Tab Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dce1e7] pb-2">
        <div className="inline-flex items-center gap-1" role="tablist" aria-label="Dashboard tabs">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#286090] text-white shadow-xs'
                    : 'text-[#5f6c7b] hover:bg-white hover:text-[#1e293b]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={isPending}
          title="Refresh dashboard"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-[#5f6c7b] bg-white border border-[#dce1e7] hover:text-[#286090] hover:border-[#bfd5ec] transition-colors cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isPending ? 'animate-spin text-[#286090]' : ''}`} />
          Refresh
        </button>
      </div>

      {activeTab === 'homepage' && (
        <div className="space-y-4">
          {kpiRow}
          {pipelineRow}
          {calendarRow}
          {tasksRow}
        </div>
      )}

      {activeTab === 'sales' && (
        <div className="space-y-4">
          {kpiRow}
          {pipelineRow}
        </div>
      )}

      {activeTab === 'analytics' && (
        <div className="space-y-4">
          {kpiRow}
          {pipelineRow}
          {tasksRow}
        </div>
      )}
    </div>
  );
}
