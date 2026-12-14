'use client';

import { useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export type RealtimeConnectionStatus = 'connecting' | 'live' | 'error';

export interface UseRealtimeRefreshOptions {
  /** PostgreSQL table names in public schema to subscribe to */
  tables: readonly string[];
  /** Called (debounced) whenever any subscribed table changes or tab regains focus */
  onRefresh: () => void | Promise<void>;
  /** Debounce window in ms to coalesce burst writes (default: 300ms) */
  debounceMs?: number;
  /** Optional unique channel suffix to avoid collisions */
  channelKey?: string;
  /** Optional Supabase postgres_changes filter (only applies when subscribing to 1 table) */
  filter?: string;
  /** Disable subscription conditionally */
  enabled?: boolean;
  /** Also silently refresh when the browser tab becomes visible or comes back online */
  refreshOnFocus?: boolean;
}

/**
 * Subscribes to Supabase Realtime `postgres_changes` for one or more tables
 * and triggers a debounced silent refresh callback without page reloads.
 */
export function useRealtimeRefresh({
  tables,
  onRefresh,
  debounceMs = 300,
  channelKey,
  filter,
  enabled = true,
  refreshOnFocus = true,
}: UseRealtimeRefreshOptions): RealtimeConnectionStatus {
  const [status, setStatus] = useState<RealtimeConnectionStatus>('connecting');
  const onRefreshRef = useRef(onRefresh);

  useEffect(() => {
    onRefreshRef.current = onRefresh;
  }, [onRefresh]);

  const tablesKey = tables.join(',');

  useEffect(() => {
    if (!enabled || !tablesKey) return;

    const tableList = tablesKey.split(',').filter(Boolean);
    if (tableList.length === 0) return;

    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | null = null;
    let active = true;

    const scheduleRefresh = () => {
      if (!active) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        if (!active) return;
        void onRefreshRef.current();
      }, debounceMs);
    };

    const isSupabaseBrowser = Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    );

    if (!isSupabaseBrowser) {
      void Promise.resolve().then(() => {
        if (active) setStatus('live');
      });
      const pollId = setInterval(() => {
        if (active && document.visibilityState === 'visible') {
          scheduleRefresh();
        }
      }, 15_000);

      const handleVisibility = () => {
        if (document.visibilityState === 'visible') scheduleRefresh();
      };
      if (refreshOnFocus) {
        document.addEventListener('visibilitychange', handleVisibility);
      }
      return () => {
        active = false;
        clearInterval(pollId);
        if (timer) clearTimeout(timer);
        if (refreshOnFocus) {
          document.removeEventListener('visibilitychange', handleVisibility);
        }
      };
    }

    const name = `crm-rt-${channelKey || tableList.join('-')}-${Math.random()
      .toString(36)
      .slice(2, 8)}`;

    let channel = supabase.channel(name);
    for (const table of tableList) {
      const config: {
        event: '*';
        schema: 'public';
        table: string;
        filter?: string;
      } = {
        event: '*',
        schema: 'public',
        table,
      };
      if (filter && tableList.length === 1) {
        config.filter = filter;
      }
      channel = channel.on('postgres_changes', config, scheduleRefresh);
    }

    channel.subscribe((subStatus) => {
      if (!active) return;
      if (subStatus === 'SUBSCRIBED') {
        setStatus('live');
      } else if (subStatus === 'CHANNEL_ERROR' || subStatus === 'TIMED_OUT') {
        setStatus('error');
      } else {
        setStatus('connecting');
      }
    });

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        scheduleRefresh();
      }
    };
    const handleOnline = () => {
      scheduleRefresh();
    };

    if (refreshOnFocus) {
      document.addEventListener('visibilitychange', handleVisibility);
      window.addEventListener('online', handleOnline);
    }

    return () => {
      active = false;
      if (timer) clearTimeout(timer);
      if (refreshOnFocus) {
        document.removeEventListener('visibilitychange', handleVisibility);
        window.removeEventListener('online', handleOnline);
      }
      void supabase.removeChannel(channel);
    };
  }, [tablesKey, debounceMs, channelKey, filter, enabled, refreshOnFocus]);

  return status;
}
