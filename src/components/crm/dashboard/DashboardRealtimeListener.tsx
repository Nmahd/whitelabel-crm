'use client';

import { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useRealtimeRefresh } from '@/lib/supabase/use-realtime';

const DASHBOARD_TABLES = [
  'emails',
  'leads',
  'opportunities',
  'tasks',
  'meetings',
  'calls',
  'notes',
] as const;

export default function DashboardRealtimeListener() {
  const router = useRouter();

  const handleRefresh = useCallback(() => {
    router.refresh();
  }, [router]);

  useRealtimeRefresh({
    tables: DASHBOARD_TABLES,
    onRefresh: handleRefresh,
    debounceMs: 500,
    channelKey: 'dashboard',
  });

  return null;
}
