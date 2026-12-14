'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import {
  TASK_PRIORITIES,
  type ActivityStatus,
  type Call,
  type Meeting,
  type ParentEntityType,
  type Task,
  type TaskPriority,
  type TaskStatus,
} from '@/types/crm';
import {
  EMPTY_RELATED_MAP,
  PARENT_ENTITY_TYPES,
  fetchActivityRelations,
  resolveRelatedEntity,
  type ProfileOption,
  type RelatedRecordsMap,
} from '@/lib/crm-relations';
import {
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Plus,
  X,
  Calendar as CalendarIcon,
  Phone,
  CheckSquare,
  Clock,
  User,
  Trash2,
  ExternalLink,
  AlertCircle,
  Check,
  Loader2,
} from 'lucide-react';

type CalendarMode = 'month' | 'week' | 'day' | 'timeline';
type EventKind = 'Meeting' | 'Call' | 'Task';

interface CalendarItem {
  id: string;
  rawId: string;
  kind: EventKind;
  title: string;
  status: string;
  completed: boolean;
  start: Date;
  end: Date;
  allDay: boolean;
  assignedUserId: string | null;
  parentType: ParentEntityType | null;
  parentId: string | null;
  description: string | null;
  location?: string | null;
  direction?: 'Outbound' | 'Inbound';
  priority?: TaskPriority;
  href: string;
}

const HOURS = Array.from({ length: 14 }, (_, i) => i + 7); // 07:00 .. 20:00
const TIMELINE_HOURS = Array.from({ length: 12 }, (_, i) => i + 8); // 08:00 .. 19:00

const EVENT_COLORS: Record<EventKind, { active: string; muted: string; dot: string }> = {
  Meeting: {
    active: 'bg-[#4e91d4] text-white border-[#3b7ec2]',
    muted: 'bg-[#b7d1eb] text-[#1f3b5c] border-[#9abde0]',
    dot: 'bg-[#4e91d4]',
  },
  Call: {
    active: 'bg-[#d96b6b] text-white border-[#c45656]',
    muted: 'bg-[#ecc0bf] text-[#5c2323] border-[#dfa7a5]',
    dot: 'bg-[#d96b6b]',
  },
  Task: {
    active: 'bg-[#5bb360] text-white border-[#499d4e]',
    muted: 'bg-[#b9e1bc] text-[#1e4d22] border-[#a0d4a4]',
    dot: 'bg-[#5bb360]',
  },
};

function startOfDay(d: Date): Date {
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function startOfWeekMonday(d: Date): Date {
  const copy = startOfDay(d);
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function getIsoWeekNumber(date: Date): number {
  const tmp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  return Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

function toLocalDateInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toLocalDateTimeInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${toLocalDateInput(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatTimeShort(d: Date): string {
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
}

export default function CalendarPage() {
  const [mode, setMode] = useState<CalendarMode>('week');
  const [cursor, setCursor] = useState<Date>(() => startOfDay(new Date()));
  const [events, setEvents] = useState<CalendarItem[]>([]);
  const [related, setRelated] = useState<RelatedRecordsMap>(EMPTY_RELATED_MAP);
  const [profiles, setProfiles] = useState<ProfileOption[]>([]);
  const [status, setStatus] = useState<'loading' | 'idle' | 'error'>('loading');
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Scope & team filters (EspoCRM style)
  const [enabledScopes, setEnabledScopes] = useState<Record<EventKind, boolean>>({
    Meeting: true,
    Call: true,
    Task: true,
  });
  const [userFilter, setUserFilter] = useState<string>('ALL');

  // Quick View modal
  const [selectedEvent, setSelectedEvent] = useState<CalendarItem | null>(null);
  const [updatingEvent, setUpdatingEvent] = useState(false);

  // Quick Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createKind, setCreateKind] = useState<EventKind>('Meeting');
  const [createTitle, setCreateTitle] = useState('');
  const [createStart, setCreateStart] = useState('');
  const [createDuration, setCreateDuration] = useState('60');
  const [createPriority, setCreatePriority] = useState<TaskPriority>('Normal');
  const [createLocation, setCreateLocation] = useState('');
  const [createDirection, setCreateDirection] = useState<'Outbound' | 'Inbound'>('Outbound');
  const [createAssignedUserId, setCreateAssignedUserId] = useState('');
  const [createParentType, setCreateParentType] = useState<ParentEntityType | ''>('');
  const [createParentId, setCreateParentId] = useState('');
  const [createDescription, setCreateDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const loadCalendarFromDb = useCallback(async () => {
    const supabase = createClient();
    const [mRes, cRes, tRes, relData] = await Promise.all([
      supabase.from('meetings').select('*').order('date_start', { ascending: true }).limit(250),
      supabase.from('calls').select('*').order('date_start', { ascending: true }).limit(250),
      supabase
        .from('tasks')
        .select('*')
        .not('date_end', 'is', null)
        .order('date_end', { ascending: true })
        .limit(250),
      fetchActivityRelations(supabase),
    ]);

    if (mRes.error) throw mRes.error;
    if (cRes.error) throw cRes.error;
    if (tRes.error) throw tRes.error;

    const parsed: CalendarItem[] = [];

    for (const m of (mRes.data as Meeting[]) || []) {
      const s = new Date(m.date_start);
      if (Number.isNaN(s.getTime())) continue;
      const e = m.date_end ? new Date(m.date_end) : new Date(s.getTime() + 60 * 60 * 1000);
      parsed.push({
        id: `meeting-${m.id}`,
        rawId: m.id,
        kind: 'Meeting',
        title: m.name,
        status: m.status,
        completed: m.status === 'Held' || m.status === 'Not Held',
        start: s,
        end: Number.isNaN(e.getTime()) ? new Date(s.getTime() + 60 * 60 * 1000) : e,
        allDay: false,
        assignedUserId: m.assigned_user_id ?? null,
        parentType: m.parent_type,
        parentId: m.parent_id,
        description: m.description,
        location: m.location,
        href: '/meetings',
      });
    }

    for (const c of (cRes.data as Call[]) || []) {
      const s = new Date(c.date_start);
      if (Number.isNaN(s.getTime())) continue;
      const mins = Number(c.duration_minutes || 30);
      const e = new Date(s.getTime() + mins * 60 * 1000);
      parsed.push({
        id: `call-${c.id}`,
        rawId: c.id,
        kind: 'Call',
        title: c.name,
        status: c.status,
        completed: c.status === 'Held' || c.status === 'Not Held',
        start: s,
        end: e,
        allDay: false,
        assignedUserId: c.assigned_user_id ?? null,
        parentType: c.parent_type,
        parentId: c.parent_id,
        description: c.description,
        direction: c.direction,
        href: '/calls',
      });
    }

    for (const t of (tRes.data as Task[]) || []) {
      if (!t.date_end) continue;
      const due = new Date(t.date_end);
      if (Number.isNaN(due.getTime())) continue;
      parsed.push({
        id: `task-${t.id}`,
        rawId: t.id,
        kind: 'Task',
        title: t.name,
        status: t.status,
        completed: t.status === 'Completed' || t.status === 'Canceled',
        start: due,
        end: new Date(due.getTime() + 30 * 60 * 1000),
        allDay: true,
        assignedUserId: t.assigned_user_id ?? null,
        parentType: t.parent_type,
        parentId: t.parent_id,
        description: t.description,
        priority: t.priority,
        href: '/tasks',
      });
    }

    return { parsed, related: relData.related, profiles: relData.profiles };
  }, []);

  const fetchCalendarData = useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true);
      else setStatus('loading');
      setErrorMsg('');

      try {
        const res = await loadCalendarFromDb();
        setEvents(res.parsed);
        setRelated(res.related);
        setProfiles(res.profiles);
        setStatus('idle');
      } catch (err) {
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load calendar.');
      } finally {
        setRefreshing(false);
      }
    },
    [loadCalendarFromDb]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await loadCalendarFromDb();
        if (!active) return;
        setEvents(res.parsed);
        setRelated(res.related);
        setProfiles(res.profiles);
        setStatus('idle');
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load calendar.');
      }
    })();
    return () => {
      active = false;
    };
  }, [loadCalendarFromDb]);

  const profileMap = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles]);

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (!enabledScopes[ev.kind]) return false;
      if (userFilter !== 'ALL' && ev.assignedUserId !== userFilter) return false;
      return true;
    });
  }, [events, enabledScopes, userFilter]);

  const today = useMemo(() => startOfDay(new Date()), []);
  const nowMinutes = useMemo(() => {
    const n = new Date();
    return n.getHours() * 60 + n.getMinutes();
  }, []);

  function navigatePeriod(delta: number) {
    setCursor((prev) => {
      const next = new Date(prev);
      if (mode === 'month') next.setMonth(next.getMonth() + delta);
      else if (mode === 'week') next.setDate(next.getDate() + delta * 7);
      else next.setDate(next.getDate() + delta);
      return next;
    });
  }

  function openQuickCreate(prefillDate?: Date, defaultKind: EventKind = 'Meeting') {
    const dt = prefillDate ? new Date(prefillDate) : new Date();
    if (!prefillDate) {
      dt.setMinutes(0, 0, 0);
      dt.setHours(dt.getHours() + 1);
    }
    setCreateKind(defaultKind);
    setCreateTitle('');
    setCreateStart(toLocalDateTimeInput(dt));
    setCreateDuration('60');
    setCreatePriority('Normal');
    setCreateLocation('');
    setCreateDirection('Outbound');
    setCreateAssignedUserId(userFilter !== 'ALL' ? userFilter : '');
    setCreateParentType('');
    setCreateParentId('');
    setCreateDescription('');
    setCreateOpen(true);
  }

  async function handleQuickCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!createTitle.trim()) return;
    setSaving(true);
    setErrorMsg('');

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const startDt = new Date(createStart || new Date().toISOString());
      const resolvedParentType = createParentType && createParentId ? createParentType : null;
      const resolvedParentId = createParentType && createParentId ? createParentId : null;
      const ownerId = createAssignedUserId || user?.id || null;

      if (createKind === 'Meeting') {
        const endDt = new Date(startDt.getTime() + Number(createDuration || 60) * 60 * 1000);
        const { error } = await supabase.from('meetings').insert({
          name: createTitle.trim(),
          status: 'Planned' as ActivityStatus,
          date_start: startDt.toISOString(),
          date_end: endDt.toISOString(),
          location: createLocation.trim() || null,
          description: createDescription.trim() || null,
          parent_type: resolvedParentType,
          parent_id: resolvedParentId,
          created_by: user?.id ?? null,
          assigned_user_id: ownerId,
        });
        if (error) throw error;
      } else if (createKind === 'Call') {
        const { error } = await supabase.from('calls').insert({
          name: createTitle.trim(),
          status: 'Planned' as ActivityStatus,
          direction: createDirection,
          date_start: startDt.toISOString(),
          duration_minutes: Number(createDuration || 30),
          description: createDescription.trim() || null,
          parent_type: resolvedParentType,
          parent_id: resolvedParentId,
          created_by: user?.id ?? null,
          assigned_user_id: ownerId,
        });
        if (error) throw error;
      } else {
        const { error } = await supabase.from('tasks').insert({
          name: createTitle.trim(),
          status: 'Not Started' as TaskStatus,
          priority: createPriority,
          date_end: toLocalDateInput(startDt),
          description: createDescription.trim() || null,
          parent_type: resolvedParentType,
          parent_id: resolvedParentId,
          created_by: user?.id ?? null,
          assigned_user_id: ownerId,
        });
        if (error) throw error;
      }

      setCreateOpen(false);
      await fetchCalendarData(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create event.');
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickStatusToggle(ev: CalendarItem) {
    setUpdatingEvent(true);
    try {
      const supabase = createClient();
      const table =
        ev.kind === 'Meeting' ? 'meetings' : ev.kind === 'Call' ? 'calls' : 'tasks';
      const nextStatus =
        ev.kind === 'Task'
          ? ev.completed
            ? 'Not Started'
            : 'Completed'
          : ev.completed
          ? 'Planned'
          : 'Held';

      const { error } = await supabase
        .from(table)
        .update({ status: nextStatus })
        .eq('id', ev.rawId);
      if (error) throw error;

      setSelectedEvent((cur) =>
        cur ? { ...cur, status: nextStatus, completed: !cur.completed } : null
      );
      await fetchCalendarData(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setUpdatingEvent(false);
    }
  }

  async function handleDeleteEvent(ev: CalendarItem) {
    if (!confirm(`Delete this ${ev.kind.toLowerCase()}?`)) return;
    setUpdatingEvent(true);
    try {
      const supabase = createClient();
      const table =
        ev.kind === 'Meeting' ? 'meetings' : ev.kind === 'Call' ? 'calls' : 'tasks';
      const { error } = await supabase.from(table).delete().eq('id', ev.rawId);
      if (error) throw error;
      setSelectedEvent(null);
      await fetchCalendarData(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete event.');
    } finally {
      setUpdatingEvent(false);
    }
  }

  // Computed heading label
  const headingLabel = useMemo(() => {
    if (mode === 'month') {
      return cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    }
    if (mode === 'week') {
      const mon = startOfWeekMonday(cursor);
      const sun = new Date(mon);
      sun.setDate(mon.getDate() + 6);
      if (mon.getMonth() === sun.getMonth()) {
        return `${mon.toLocaleDateString('en-US', { month: 'long' })} ${mon.getDate()} – ${sun.getDate()}, ${mon.getFullYear()}`;
      }
      return `${mon.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${sun.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
    }
    return cursor.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  }, [cursor, mode]);

  // Week days array (Mon..Sun)
  const weekDays = useMemo(() => {
    const mon = startOfWeekMonday(cursor);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(mon);
      d.setDate(mon.getDate() + i);
      return d;
    });
  }, [cursor]);

  // Month grid (6 weeks x 7 days starting Monday)
  const monthWeeks = useMemo(() => {
    const firstOfMonth = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const gridStart = startOfWeekMonday(firstOfMonth);
    const weeks: Date[][] = [];
    for (let w = 0; w < 6; w++) {
      const row: Date[] = [];
      for (let d = 0; d < 7; d++) {
        const dt = new Date(gridStart);
        dt.setDate(gridStart.getDate() + w * 7 + d);
        row.push(dt);
      }
      weeks.push(row);
    }
    return weeks;
  }, [cursor]);

  // Timeline rows (team users)
  const timelineUsers = useMemo(() => {
    if (userFilter !== 'ALL') {
      const p = profileMap.get(userFilter);
      return p ? [{ id: p.id, label: p.full_name || p.email }] : [];
    }
    const rows = profiles.map((p) => ({ id: p.id, label: p.full_name || p.email }));
    rows.push({ id: '__unassigned__', label: 'Unassigned' });
    return rows;
  }, [profiles, profileMap, userFilter]);

  const currentLineTopPct = useMemo(() => {
    const startMin = HOURS[0] * 60;
    const totalMin = HOURS.length * 60;
    if (nowMinutes < startMin || nowMinutes > startMin + totalMin) return null;
    return ((nowMinutes - startMin) / totalMin) * 100;
  }, [nowMinutes]);

  const renderEventPill = (ev: CalendarItem, compact = false) => {
    const palette = EVENT_COLORS[ev.kind];
    const cls = ev.completed ? palette.muted : palette.active;
    return (
      <button
        key={ev.id}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setSelectedEvent(ev);
        }}
        className={`w-full text-left px-1.5 py-0.5 rounded-[3px] border text-[11px] leading-tight truncate transition-opacity hover:opacity-90 cursor-pointer ${cls} ${
          ev.completed ? 'line-through opacity-85' : ''
        }`}
        title={`${ev.kind}: ${ev.title} (${ev.status})`}
      >
        {!compact && !ev.allDay && (
          <span className="font-mono text-[10px] opacity-90 mr-1">{formatTimeShort(ev.start)}</span>
        )}
        <span className="font-medium">{ev.title}</span>
      </button>
    );
  };

  return (
    <div className="space-y-3.5">
      {/* Top EspoCRM-style Calendar Toolbar */}
      <div className="bg-white border border-[#e2e6ea] rounded-md px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Prev / Today / Next + Date Heading */}
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-md border border-[#d6dbe0] overflow-hidden bg-white">
            <button
              type="button"
              onClick={() => navigatePeriod(-1)}
              className="px-2 py-1.5 text-slate-600 hover:bg-slate-50 border-r border-[#d6dbe0] cursor-pointer"
              aria-label="Previous period"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setCursor(startOfDay(new Date()))}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 border-r border-[#d6dbe0] cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => navigatePeriod(1)}
              className="px-2 py-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
              aria-label="Next period"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => void fetchCalendarData(true)}
            title="Click to refresh calendar"
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <h1 className="text-sm sm:text-base font-semibold text-slate-800">{headingLabel}</h1>
            <RefreshCw
              className={`h-3.5 w-3.5 text-slate-400 ${refreshing ? 'animate-spin text-[#286090]' : ''}`}
            />
          </button>
        </div>

        {/* Right: Scope Checkmarks, User Filter, View Mode Switcher & Create */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Scope Filters (Meetings / Calls / Tasks) */}
          <div className="inline-flex items-center gap-1 bg-[#f8f9fb] border border-[#e2e6ea] rounded-md p-0.5 text-xs">
            {(['Meeting', 'Call', 'Task'] as EventKind[]).map((k) => {
              const active = enabledScopes[k];
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setEnabledScopes((prev) => ({ ...prev, [k]: !prev[k] }))}
                  className={`inline-flex items-center gap-1.5 px-2 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                    active ? 'bg-white text-slate-800 shadow-2xs' : 'text-slate-400 hover:text-slate-600'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${active ? EVENT_COLORS[k].dot : 'bg-slate-300'}`}
                  />
                  {k}s
                  {active && <Check className="h-3 w-3 text-[#286090]" />}
                </button>
              );
            })}
          </div>

          {/* Team User Filter */}
          <select
            value={userFilter}
            onChange={(e) => setUserFilter(e.target.value)}
            aria-label="Filter by team user"
            className="h-[30px] text-xs bg-white border border-[#d6dbe0] rounded-md px-2 text-slate-700"
          >
            <option value="ALL">All Team</option>
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name || p.email}
              </option>
            ))}
          </select>

          {/* 4-Mode View Switcher */}
          <div className="inline-flex rounded-md border border-[#d6dbe0] bg-white overflow-hidden text-xs">
            {(
              [
                { id: 'month', label: 'Month' },
                { id: 'week', label: 'Week' },
                { id: 'day', label: 'Day' },
                { id: 'timeline', label: 'Timeline' },
              ] as const
            ).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setMode(v.id)}
                className={`px-2.5 py-1.5 font-medium transition-colors cursor-pointer ${
                  mode === v.id
                    ? 'bg-[#286090] text-white'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => openQuickCreate()}
            className="inline-flex items-center gap-1 bg-[#286090] hover:bg-[#204d74] text-white text-xs font-medium px-3 py-1.5 rounded-md shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Create
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center justify-between gap-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-md p-3">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </span>
          <button
            type="button"
            onClick={() => void fetchCalendarData(false)}
            className="underline font-medium"
          >
            Retry
          </button>
        </div>
      )}

      {/* Calendar Surface */}
      {status === 'loading' ? (
        <div className="bg-white border border-[#e2e6ea] rounded-md p-6 space-y-3 animate-pulse">
          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="h-6 bg-slate-200/70 rounded" />
            ))}
          </div>
          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: 28 }).map((_, i) => (
              <div key={i} className="h-24 bg-slate-100 rounded" />
            ))}
          </div>
        </div>
      ) : mode === 'month' ? (
        /* MONTH VIEW WITH ISO WEEK NUMBERS */
        <div className="bg-white border border-[#e2e6ea] rounded-md overflow-x-auto">
          <div className="min-w-[760px]">
            <div className="grid grid-cols-[44px_repeat(7,1fr)] bg-[#f8f9fb] border-b border-[#e2e6ea] text-[11px] font-semibold text-slate-600 uppercase">
              <div className="py-2 text-center text-slate-400 border-r border-[#e2e6ea]">Wk</div>
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                <div key={d} className="py-2 px-2 text-center border-r last:border-r-0 border-[#e2e6ea]">
                  {d}
                </div>
              ))}
            </div>

            <div className="divide-y divide-[#e6e9ed]">
              {monthWeeks.map((week, wIdx) => {
                const wkNum = getIsoWeekNumber(week[0]);
                return (
                  <div key={wIdx} className="grid grid-cols-[44px_repeat(7,1fr)] min-h-[112px]">
                    <div className="bg-[#f8f9fb] border-r border-[#e2e6ea] text-[11px] font-mono text-slate-400 flex items-start justify-center pt-2">
                      {wkNum}
                    </div>
                    {week.map((day) => {
                      const inMonth = day.getMonth() === cursor.getMonth();
                      const isTodayCell = isSameDay(day, today);
                      const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                      const dayEvents = filteredEvents.filter((ev) => isSameDay(ev.start, day));

                      return (
                        <div
                          key={day.toISOString()}
                          onClick={() => {
                            const prefill = new Date(day);
                            prefill.setHours(10, 0, 0, 0);
                            openQuickCreate(prefill);
                          }}
                          className={`p-1.5 border-r last:border-r-0 border-[#e6e9ed] flex flex-col gap-1 cursor-pointer transition-colors hover:bg-[#f5f9ff] ${
                            isTodayCell
                              ? 'bg-[#fffdf0]'
                              : isWeekend
                              ? 'bg-[#f4f6fc]/60'
                              : !inMonth
                              ? 'bg-slate-50/70'
                              : 'bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span
                              className={`text-[11px] font-semibold px-1.5 py-0.5 rounded-full ${
                                isTodayCell
                                  ? 'bg-[#286090] text-white'
                                  : inMonth
                                  ? 'text-slate-700'
                                  : 'text-slate-400'
                              }`}
                            >
                              {day.getDate()}
                            </span>
                            {dayEvents.length > 3 && (
                              <span className="text-[10px] text-slate-400 font-medium">
                                +{dayEvents.length - 3}
                              </span>
                            )}
                          </div>
                          <div className="space-y-0.5">
                            {dayEvents.slice(0, 3).map((ev) => renderEventPill(ev))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : mode === 'week' || mode === 'day' ? (
        /* WEEK & DAY HOURLY GRID WITH ALL-DAY ROW, WORKING HOURS SHADING & CURRENT TIME LINE */
        (() => {
          const cols = mode === 'week' ? weekDays : [cursor];
          const wkNum = getIsoWeekNumber(cols[0]);
          const gridColsClass =
            mode === 'week' ? 'grid-cols-[58px_repeat(7,1fr)]' : 'grid-cols-[58px_1fr]';

          return (
            <div className="bg-white border border-[#e2e6ea] rounded-md overflow-x-auto">
              <div className={mode === 'week' ? 'min-w-[820px]' : 'min-w-[420px]'}>
                {/* Day Header Row */}
                <div className={`grid ${gridColsClass} bg-[#f8f9fb] border-b border-[#e2e6ea]`}>
                  <div className="py-2 text-center text-[11px] font-mono font-semibold text-slate-400 border-r border-[#e2e6ea]">
                    W{wkNum}
                  </div>
                  {cols.map((day) => {
                    const isTodayCol = isSameDay(day, today);
                    return (
                      <div
                        key={day.toISOString()}
                        className={`py-2 px-2 text-center text-xs font-semibold border-r last:border-r-0 border-[#e2e6ea] ${
                          isTodayCol ? 'bg-[#fff8d6] text-[#286090]' : 'text-slate-700'
                        }`}
                      >
                        {day.toLocaleDateString('en-US', {
                          weekday: 'short',
                          day: 'numeric',
                          month: mode === 'day' ? 'short' : undefined,
                        })}
                      </div>
                    );
                  })}
                </div>

                {/* All-Day Row (Tasks) */}
                <div className={`grid ${gridColsClass} border-b-2 border-[#dce1e7] bg-[#fafbfd]`}>
                  <div className="py-2 px-1.5 text-[10px] font-semibold text-slate-400 uppercase text-right border-r border-[#e2e6ea]">
                    All-day
                  </div>
                  {cols.map((day) => {
                    const allDayEvents = filteredEvents.filter(
                      (ev) => ev.allDay && isSameDay(ev.start, day)
                    );
                    return (
                      <div
                        key={`ad-${day.toISOString()}`}
                        onClick={() => openQuickCreate(day, 'Task')}
                        className="p-1 space-y-1 min-h-[34px] border-r last:border-r-0 border-[#e6e9ed] cursor-pointer hover:bg-[#f1f6fc]"
                      >
                        {allDayEvents.map((ev) => renderEventPill(ev, true))}
                      </div>
                    );
                  })}
                </div>

                {/* Hourly Slots */}
                <div className="relative">
                  {currentLineTopPct !== null &&
                    cols.some((c) => isSameDay(c, today)) && (
                      <div
                        style={{ top: `${currentLineTopPct}%` }}
                        className="absolute left-[58px] right-0 z-10 border-t-2 border-rose-500 pointer-events-none"
                      >
                        <span className="absolute -left-1.5 -top-1.5 h-2.5 w-2.5 rounded-full bg-rose-500" />
                      </div>
                    )}

                  {HOURS.map((hour) => {
                    const isNonWorking = hour < 9 || hour >= 18;
                    return (
                      <div
                        key={hour}
                        className={`grid ${gridColsClass} border-b last:border-b-0 border-[#eef0f3] min-h-[48px]`}
                      >
                        <div className="px-2 py-1 text-[11px] font-mono text-slate-400 text-right border-r border-[#e2e6ea] bg-[#fafbfc]">
                          {String(hour).padStart(2, '0')}:00
                        </div>
                        {cols.map((day) => {
                          const isTodayCol = isSameDay(day, today);
                          const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                          const slotEvents = filteredEvents.filter(
                            (ev) =>
                              !ev.allDay &&
                              isSameDay(ev.start, day) &&
                              ev.start.getHours() === hour
                          );

                          return (
                            <div
                              key={`${day.toISOString()}-${hour}`}
                              onClick={() => {
                                const dt = new Date(day);
                                dt.setHours(hour, 0, 0, 0);
                                openQuickCreate(dt, 'Meeting');
                              }}
                              className={`p-1 space-y-1 border-r last:border-r-0 border-[#eef0f3] cursor-pointer transition-colors hover:bg-[#eef5fd] ${
                                isTodayCol
                                  ? 'bg-[#fffdf0]'
                                  : isWeekend || isNonWorking
                                  ? 'bg-[#f4f6fc]/75'
                                  : 'bg-white'
                              }`}
                            >
                              {slotEvents.map((ev) => renderEventPill(ev))}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })()
      ) : (
        /* TIMELINE VIEW (TEAM USERS x HOURLY SLOTS) */
        <div className="bg-white border border-[#e2e6ea] rounded-md overflow-x-auto">
          <div className="min-w-[860px]">
            <div className="grid grid-cols-[170px_repeat(12,1fr)] bg-[#f8f9fb] border-b border-[#e2e6ea] text-[11px] font-semibold text-slate-600">
              <div className="py-2 px-3 border-r border-[#e2e6ea]">Team Member</div>
              {TIMELINE_HOURS.map((h) => (
                <div
                  key={h}
                  className="py-2 text-center font-mono border-r last:border-r-0 border-[#e2e6ea]"
                >
                  {String(h).padStart(2, '0')}:00
                </div>
              ))}
            </div>

            {timelineUsers.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">No users found.</div>
            ) : (
              <div className="divide-y divide-[#e6e9ed]">
                {timelineUsers.map((u) => {
                  const userDayEvents = filteredEvents.filter((ev) => {
                    if (!isSameDay(ev.start, cursor)) return false;
                    if (u.id === '__unassigned__') return !ev.assignedUserId;
                    return ev.assignedUserId === u.id;
                  });

                  return (
                    <div
                      key={u.id}
                      className="grid grid-cols-[170px_repeat(12,1fr)] min-h-[54px]"
                    >
                      <div className="px-3 py-2 border-r border-[#e2e6ea] bg-[#fafbfc] flex items-center gap-2">
                        <span className="h-6 w-6 rounded-full bg-[#286090]/10 text-[#286090] text-[10px] font-bold flex items-center justify-center shrink-0">
                          {u.label.slice(0, 2).toUpperCase()}
                        </span>
                        <span className="text-xs font-medium text-slate-700 truncate">
                          {u.label}
                        </span>
                      </div>

                      {TIMELINE_HOURS.map((h) => {
                        const slotEvents = userDayEvents.filter((ev) =>
                          ev.allDay ? h === TIMELINE_HOURS[0] : ev.start.getHours() === h
                        );
                        return (
                          <div
                            key={h}
                            onClick={() => {
                              const dt = new Date(cursor);
                              dt.setHours(h, 0, 0, 0);
                              openQuickCreate(dt, 'Meeting');
                              if (u.id !== '__unassigned__') setCreateAssignedUserId(u.id);
                            }}
                            className="p-1 space-y-1 border-r last:border-r-0 border-[#eef0f3] cursor-pointer hover:bg-[#eef5fd]"
                          >
                            {slotEvents.map((ev) => renderEventPill(ev, true))}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Event Quick-View Modal (EspoCRM Style) */}
      {selectedEvent && (() => {
        const owner = selectedEvent.assignedUserId
          ? profileMap.get(selectedEvent.assignedUserId)
          : null;
        const rel = resolveRelatedEntity(
          selectedEvent.parentType,
          selectedEvent.parentId,
          related
        );

        return (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
            <div className="animate-popover-in bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-md overflow-hidden">
              <div className="px-4 py-3 bg-[#f8f9fb] border-b border-slate-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`h-2.5 w-2.5 rounded-full shrink-0 ${EVENT_COLORS[selectedEvent.kind].dot}`}
                  />
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    {selectedEvent.kind}
                  </span>
                  <span className="text-xs font-semibold text-slate-800 truncate">
                    {selectedEvent.title}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedEvent(null)}
                  className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Status</span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 font-medium text-slate-700">
                    {selectedEvent.status}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500 flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" /> Schedule
                  </span>
                  <span className="font-medium text-slate-800">
                    {selectedEvent.start.toLocaleDateString()}{' '}
                    {!selectedEvent.allDay &&
                      `· ${formatTimeShort(selectedEvent.start)} – ${formatTimeShort(selectedEvent.end)}`}
                  </span>
                </div>

                {owner && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 flex items-center gap-1.5">
                      <User className="h-3.5 w-3.5" /> Assigned User
                    </span>
                    <span className="font-medium text-slate-800">
                      {owner.full_name || owner.email}
                    </span>
                  </div>
                )}

                {rel && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Related To</span>
                    <Link
                      href={rel.href}
                      className="text-[#286090] hover:underline font-medium"
                    >
                      {rel.type}: {rel.label}
                    </Link>
                  </div>
                )}

                {selectedEvent.location && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Location</span>
                    <span className="text-slate-800">{selectedEvent.location}</span>
                  </div>
                )}

                {selectedEvent.description && (
                  <div className="pt-2 border-t border-slate-100">
                    <p className="text-[11px] font-semibold text-slate-400 uppercase mb-1">
                      Description
                    </p>
                    <p className="text-slate-600 whitespace-pre-line">{selectedEvent.description}</p>
                  </div>
                )}
              </div>

              <div className="px-4 py-3 bg-[#f8f9fb] border-t border-slate-200 flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={updatingEvent}
                  onClick={() => void handleQuickStatusToggle(selectedEvent)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#286090] hover:bg-[#204d74] disabled:opacity-60 text-white text-xs font-medium cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  {selectedEvent.completed
                    ? 'Reopen'
                    : selectedEvent.kind === 'Task'
                    ? 'Mark Completed'
                    : 'Mark Held'}
                </button>

                <div className="flex items-center gap-1.5">
                  <Link
                    href={selectedEvent.href}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Full Module
                  </Link>
                  <button
                    type="button"
                    disabled={updatingEvent}
                    onClick={() => void handleDeleteEvent(selectedEvent)}
                    className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Quick Create Event Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="animate-popover-in bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-4 py-3 bg-[#f8f9fb] border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-800">Create Calendar Event</h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleQuickCreate} className="p-4 space-y-3 text-xs">
              {/* Kind Switcher */}
              <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-md">
                {(
                  [
                    { id: 'Meeting', icon: CalendarIcon },
                    { id: 'Call', icon: Phone },
                    { id: 'Task', icon: CheckSquare },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = createKind === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCreateKind(item.id)}
                      className={`flex items-center justify-center gap-1.5 py-1.5 rounded font-medium transition-colors cursor-pointer ${
                        active ? 'bg-white text-[#286090] shadow-xs' : 'text-slate-600 hover:text-slate-800'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {item.id}
                    </button>
                  );
                })}
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Title *</label>
                <input
                  type="text"
                  required
                  value={createTitle}
                  onChange={(e) => setCreateTitle(e.target.value)}
                  placeholder={`e.g. ${createKind === 'Meeting' ? 'Client Demo Call' : createKind === 'Call' ? 'Follow-up Call' : 'Send Proposal'}`}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md focus:border-[#286090]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    {createKind === 'Task' ? 'Due Date' : 'Start Date & Time'}
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={createStart}
                    onChange={(e) => setCreateStart(e.target.value)}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded-md"
                  />
                </div>

                {createKind === 'Task' ? (
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Priority</label>
                    <select
                      value={createPriority}
                      onChange={(e) => setCreatePriority(e.target.value as TaskPriority)}
                      className="w-full px-2 py-1.5 border border-slate-300 rounded-md bg-white"
                    >
                      {TASK_PRIORITIES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Duration (mins)</label>
                    <select
                      value={createDuration}
                      onChange={(e) => setCreateDuration(e.target.value)}
                      className="w-full px-2 py-1.5 border border-slate-300 rounded-md bg-white"
                    >
                      {[15, 30, 45, 60, 90, 120].map((m) => (
                        <option key={m} value={m}>
                          {m} min
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {createKind === 'Meeting' && (
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Location / Link</label>
                  <input
                    type="text"
                    value={createLocation}
                    onChange={(e) => setCreateLocation(e.target.value)}
                    placeholder="Google Meet / Office"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                  />
                </div>
              )}

              {createKind === 'Call' && (
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Direction</label>
                  <select
                    value={createDirection}
                    onChange={(e) => setCreateDirection(e.target.value as 'Outbound' | 'Inbound')}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded-md bg-white"
                  >
                    <option value="Outbound">Outbound</option>
                    <option value="Inbound">Inbound</option>
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Assigned User</label>
                  <select
                    value={createAssignedUserId}
                    onChange={(e) => setCreateAssignedUserId(e.target.value)}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded-md bg-white"
                  >
                    <option value="">Me (Default)</option>
                    {profiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.full_name || p.email}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Related Type</label>
                  <select
                    value={createParentType}
                    onChange={(e) => {
                      setCreateParentType(e.target.value as ParentEntityType | '');
                      setCreateParentId('');
                    }}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded-md bg-white"
                  >
                    <option value="">None</option>
                    {PARENT_ENTITY_TYPES.map((pt) => (
                      <option key={pt} value={pt}>
                        {pt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {createParentType && (
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Select {createParentType}
                  </label>
                  <select
                    value={createParentId}
                    onChange={(e) => setCreateParentId(e.target.value)}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded-md bg-white"
                  >
                    <option value="">Select record...</option>
                    {related[createParentType].map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block font-medium text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={createDescription}
                  onChange={(e) => setCreateDescription(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-3 py-1.5 rounded-md border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#286090] hover:bg-[#204d74] disabled:opacity-60 text-white font-medium cursor-pointer"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save {createKind}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
