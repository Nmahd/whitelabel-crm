'use client';

import { useEffect, useState, useCallback, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useRealtimeRefresh } from '@/lib/supabase/use-realtime';
import {
  TASK_STATUSES,
  TASK_PRIORITIES,
  type ParentEntityType,
  type Task,
  type TaskStatus,
  type TaskPriority,
} from '@/types/crm';
import {
  EMPTY_RELATED_MAP,
  fetchActivityRelations,
  resolveRelatedEntity,
  type ProfileOption,
  type RelatedRecordsMap,
} from '@/lib/crm-relations';
import DueDateBadge from '@/components/crm/DueDateBadge';
import RelatedToSelect from '@/components/crm/RelatedToSelect';
import { syncTaskStatusToCase } from '@/lib/crm-sync';
import { Plus, Loader2, AlertCircle, X, Trash2, Pencil, LayoutList, Kanban } from 'lucide-react';

type TaskPreset = 'ALL' | 'OPEN' | 'TODAY' | 'OVERDUE' | 'COMPLETED' | 'MINE';
const KANBAN_STATUSES: TaskStatus[] = ['Not Started', 'Started', 'Completed'];

function TasksContent() {
  const searchParams = useSearchParams();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [related, setRelated] = useState<RelatedRecordsMap>(EMPTY_RELATED_MAP);
  const [profiles, setProfiles] = useState<ProfileOption[]>([]);
  const [status, setStatus] = useState<'loading' | 'idle' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [modalOpen, setModalOpen] = useState(searchParams.get('new') === '1');
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [preset, setPreset] = useState<TaskPreset>('ALL');
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [taskStatus, setTaskStatus] = useState<TaskStatus>('Not Started');
  const [priority, setPriority] = useState<TaskPriority>('Normal');
  const [dueDate, setDueDate] = useState('');
  const [parentType, setParentType] = useState<ParentEntityType | ''>('');
  const [parentId, setParentId] = useState('');
  const [assignedUserId, setAssignedUserId] = useState('');

  const fetchTasks = useCallback(async (silent = false) => {
    if (!silent) setStatus('loading');
    setErrorMsg('');
    try {
      const supabase = createClient();
      const [tasksRes, relData] = await Promise.all([
        supabase.from('tasks').select('*').order('created_at', { ascending: false }).limit(200),
        fetchActivityRelations(supabase),
      ]);
      if (tasksRes.error) throw tasksRes.error;
      setTasks((tasksRes.data as Task[]) || []);
      setRelated(relData.related);
      setProfiles(relData.profiles);
      setStatus('idle');
    } catch (err) {
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load tasks.');
    }
  }, []);

  const handleRealtimeTasks = useCallback(() => {
    void fetchTasks(true);
  }, [fetchTasks]);

  useRealtimeRefresh({
    tables: ['tasks', 'cases'],
    onRefresh: handleRealtimeTasks,
    channelKey: 'tasks-page',
  });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const [tasksRes, relData, userRes] = await Promise.all([
          supabase.from('tasks').select('*').order('created_at', { ascending: false }),
          fetchActivityRelations(supabase),
          supabase.auth.getUser(),
        ]);
        if (!active) return;
        if (tasksRes.error) throw tasksRes.error;
        setTasks((tasksRes.data as Task[]) || []);
        setRelated(relData.related);
        setProfiles(relData.profiles);
        setCurrentUserId(userRes.data.user?.id ?? null);
        setStatus('idle');
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load tasks.');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  function openCreateModal() {
    setEditingId(null);
    setName('');
    setTaskStatus('Not Started');
    setPriority('Normal');
    setDueDate('');
    setParentType('');
    setParentId('');
    setAssignedUserId('');
    setModalOpen(true);
  }

  function openEditModal(t: Task) {
    setEditingId(t.id);
    setName(t.name);
    setTaskStatus(t.status);
    setPriority(t.priority);
    setDueDate(t.date_end ? t.date_end.slice(0, 10) : '');
    setParentType(t.parent_type || '');
    setParentId(t.parent_id || '');
    setAssignedUserId(t.assigned_user_id || '');
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const resolvedParentType = parentType && parentId ? parentType : null;
      const resolvedParentId = parentType && parentId ? parentId : null;

      if (editingId) {
        const targetTask = tasks.find((t) => t.id === editingId);
        const { error } = await supabase
          .from('tasks')
          .update({
            name: name.trim(),
            status: taskStatus,
            priority,
            date_end: dueDate || null,
            parent_type: resolvedParentType,
            parent_id: resolvedParentId,
            assigned_user_id: assignedUserId || null,
          })
          .eq('id', editingId);
        if (error) throw error;
        if (targetTask?.case_id) {
          await syncTaskStatusToCase(supabase, targetTask, taskStatus);
        }
      } else {
        const { error } = await supabase.from('tasks').insert({
          name: name.trim(),
          status: taskStatus,
          priority,
          date_end: dueDate || null,
          parent_type: resolvedParentType,
          parent_id: resolvedParentId,
          created_by: user?.id ?? null,
          assigned_user_id: assignedUserId || user?.id || null,
        });
        if (error) throw error;
      }

      setModalOpen(false);
      setEditingId(null);
      await fetchTasks(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : editingId
          ? 'Failed to update task.'
          : 'Failed to create task.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(id: string, next: TaskStatus) {
    const prev = tasks;
    const targetTask = tasks.find((t) => t.id === id);
    setTasks((cur) => cur.map((t) => (t.id === id ? { ...t, status: next } : t)));
    const supabase = createClient();
    const { error } = await supabase.from('tasks').update({ status: next }).eq('id', id);
    if (error) {
      setTasks(prev);
      setErrorMsg(error.message);
      return;
    }
    if (targetTask?.case_id) {
      try {
        await syncTaskStatusToCase(supabase, targetTask, next);
      } catch {
        // Non-fatal if DB trigger already synced
      }
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this task?')) return;
    const supabase = createClient();
    const { error } = await supabase.from('tasks').delete().eq('id', id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setTasks((cur) => cur.filter((t) => t.id !== id));
  }

  const profileMap = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles]);

  const todayKey = new Date().toISOString().slice(0, 10);

  const presetCounts = useMemo(() => {
    let open = 0;
    let todayCount = 0;
    let overdue = 0;
    let completed = 0;
    let mine = 0;
    for (const t of tasks) {
      if (currentUserId && t.assigned_user_id === currentUserId) mine += 1;
      const isDone = t.status === 'Completed' || t.status === 'Canceled';
      if (isDone) {
        if (t.status === 'Completed') completed += 1;
      } else {
        open += 1;
        if (t.date_end) {
          const dKey = t.date_end.slice(0, 10);
          if (dKey === todayKey) todayCount += 1;
          else if (dKey < todayKey) overdue += 1;
        }
      }
    }
    return {
      ALL: tasks.length,
      OPEN: open,
      TODAY: todayCount,
      OVERDUE: overdue,
      COMPLETED: completed,
      MINE: mine,
    };
  }, [tasks, todayKey, currentUserId]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (preset === 'ALL') return true;
      if (preset === 'MINE') return Boolean(currentUserId && t.assigned_user_id === currentUserId);
      if (preset === 'COMPLETED') return t.status === 'Completed';
      const isDone = t.status === 'Completed' || t.status === 'Canceled';
      if (preset === 'OPEN') return !isDone;
      if (!t.date_end || isDone) return false;
      const dKey = t.date_end.slice(0, 10);
      if (preset === 'TODAY') return dKey === todayKey;
      if (preset === 'OVERDUE') return dKey < todayKey;
      return true;
    });
  }, [tasks, preset, todayKey, currentUserId]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-800">Tasks</h1>
          <p className="text-xs text-slate-500">Follow-ups &amp; team to-dos linked to CRM records</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-md border border-slate-300 bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`px-2.5 py-1.5 text-xs font-medium flex items-center gap-1 cursor-pointer ${
                viewMode === 'list' ? 'bg-[#286090] text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <LayoutList className="h-3.5 w-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`px-2.5 py-1.5 text-xs font-medium flex items-center gap-1 cursor-pointer ${
                viewMode === 'kanban' ? 'bg-[#286090] text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Kanban className="h-3.5 w-3.5" />
              Kanban
            </button>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 bg-[#286090] hover:bg-[#204d74] text-white text-xs font-medium px-3 py-2 rounded-md cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Create Task
          </button>
        </div>
      </div>

      {/* EspoCRM-style Smart Preset Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'ALL', label: 'All' },
            { id: 'OPEN', label: 'Open' },
            { id: 'TODAY', label: "Today's" },
            { id: 'OVERDUE', label: 'Overdue' },
            { id: 'COMPLETED', label: 'Completed' },
            { id: 'MINE', label: 'Only My' },
          ] as const
        ).map((item) => {
          const active = preset === item.id;
          const count = presetCounts[item.id];
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setPreset(item.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#286090] text-white border-[#286090]'
                  : item.id === 'OVERDUE' && count > 0
                  ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {item.label}
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div className="flex items-center justify-between gap-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded p-3">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </span>
          <button type="button" onClick={() => fetchTasks(false)} className="underline font-medium">
            Retry
          </button>
        </div>
      )}

      {status === 'loading' ? (
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden animate-pulse">
          <div className="h-10 bg-slate-50 border-b border-slate-200 px-4 flex items-center gap-6">
            <div className="h-3 w-28 rounded bg-slate-200" />
            <div className="h-3 w-24 rounded bg-slate-200" />
            <div className="h-3 w-20 rounded bg-slate-200" />
            <div className="h-3 w-20 rounded bg-slate-200 ml-auto" />
          </div>
          <div className="divide-y divide-slate-100">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="px-4 py-3 flex items-center gap-6">
                <div className="h-3.5 w-44 rounded bg-slate-200/80" />
                <div className="h-3.5 w-28 rounded bg-slate-200/60" />
                <div className="h-5 w-24 rounded bg-slate-200/70" />
                <div className="h-3.5 w-20 rounded bg-slate-200/60 ml-auto" />
              </div>
            ))}
          </div>
        </div>
      ) : viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {KANBAN_STATUSES.map((colStatus) => {
            const colTasks = filteredTasks.filter((t) => t.status === colStatus);
            return (
              <div
                key={colStatus}
                className="bg-[#f8f9fb] border border-[#e2e6ea] rounded-md flex flex-col min-h-[320px]"
              >
                <div className="px-3.5 py-2.5 bg-white border-b border-[#e2e6ea] rounded-t-md flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">{colStatus}</span>
                  <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
                    {colTasks.length}
                  </span>
                </div>
                <div className="p-2.5 space-y-2 flex-1">
                  {colTasks.length === 0 ? (
                    <p className="text-[11px] text-slate-400 text-center py-8">No tasks</p>
                  ) : (
                    colTasks.map((t) => {
                      const rel = resolveRelatedEntity(t.parent_type, t.parent_id, related);
                      const owner = t.assigned_user_id ? profileMap.get(t.assigned_user_id) : null;
                      return (
                        <div
                          key={t.id}
                          className="bg-white border border-slate-200 rounded-md p-3 shadow-2xs space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-slate-800 leading-snug">
                              {t.name}
                            </p>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => openEditModal(t)}
                                title="Edit task"
                                className="p-1 text-slate-400 hover:text-[#286090] cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(t.id)}
                                title="Delete task"
                                className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          {rel && (
                            <Link
                              href={rel.href}
                              className="block text-[11px] text-[#286090] hover:underline truncate"
                            >
                              {rel.type}: {rel.label}
                            </Link>
                          )}

                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                              {t.priority}
                            </span>
                            <DueDateBadge date={t.date_end} completed={t.status === 'Completed'} />
                          </div>

                          <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between gap-2">
                            <span className="text-[10px] text-slate-500 truncate">
                              {owner ? owner.full_name || owner.email : 'Unassigned'}
                            </span>
                            <select
                              value={t.status}
                              onChange={(e) =>
                                handleStatusChange(t.id, e.target.value as TaskStatus)
                              }
                              aria-label="Change task status"
                              className="text-[11px] border border-slate-300 rounded px-1.5 py-0.5 bg-white"
                            >
                              {TASK_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded shadow-xs overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-2.5 px-4">Task</th>
                <th className="py-2.5 px-4">Related To</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Priority</th>
                <th className="py-2.5 px-4">Owner</th>
                <th className="py-2.5 px-4">Due Date</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTasks.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-400">
                    No tasks match this filter.
                  </td>
                </tr>
              ) : (
                filteredTasks.map((t) => {
                  const rel = resolveRelatedEntity(t.parent_type, t.parent_id, related);
                  const owner = t.assigned_user_id ? profileMap.get(t.assigned_user_id) : null;
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-4 font-medium text-slate-800">{t.name}</td>
                      <td className="py-2.5 px-4 text-xs">
                        {rel ? (
                          <Link href={rel.href} className="text-[#337ab7] hover:underline">
                            <span className="text-[10px] uppercase font-semibold text-slate-400 mr-1">
                              {rel.type}:
                            </span>
                            {rel.label}
                          </Link>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4">
                        <select
                          value={t.status}
                          onChange={(e) => handleStatusChange(t.id, e.target.value as TaskStatus)}
                          className="text-xs border border-slate-300 rounded px-2 py-0.5 bg-white"
                        >
                          {TASK_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">{t.priority}</td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">
                        {owner ? owner.full_name || owner.email : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-500">
                        <DueDateBadge date={t.date_end} completed={t.status === 'Completed'} />
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditModal(t)}
                          title="Edit task"
                          className="text-slate-400 hover:text-[#337ab7] p-1 mr-1"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(t.id)}
                          title="Delete task"
                          className="text-slate-400 hover:text-rose-600 p-1"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h2 className="text-sm font-semibold text-slate-800">
                {editingId ? 'Edit Task' : 'Create Task'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-3 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Task Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded"
                />
              </div>
              <RelatedToSelect
                related={related}
                parentType={parentType}
                parentId={parentId}
                onChange={(nextType, nextId) => {
                  setParentType(nextType);
                  setParentId(nextId);
                }}
              />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={taskStatus}
                    onChange={(e) => setTaskStatus(e.target.value as TaskStatus)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    {TASK_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    {TASK_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Due Date</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Assigned Owner
                  </label>
                  <select
                    value={assignedUserId}
                    onChange={(e) => setAssignedUserId(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="">{editingId ? 'Unassigned' : 'Assign to me'}</option>
                    {profiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.full_name || p.email}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium bg-[#337ab7] hover:bg-[#286090] text-white rounded disabled:opacity-50"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editingId ? 'Update' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TasksPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading...</div>}>
      <TasksContent />
    </Suspense>
  );
}
