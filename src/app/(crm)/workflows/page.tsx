'use client';

import { useEffect, useState, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRealtimeRefresh } from '@/lib/supabase/use-realtime';
import type { WorkflowRule } from '@/types/crm';
import { Plus, Loader2, AlertCircle, Trash2, Zap } from 'lucide-react';

export default function WorkflowsPage() {
  const [rules, setRules] = useState<WorkflowRule[]>([]);
  const [status, setStatus] = useState<'loading' | 'idle' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [name, setName] = useState('');
  const [entityType, setEntityType] = useState<'Lead' | 'Opportunity' | 'Case'>('Lead');
  const [triggerEvent, setTriggerEvent] = useState<'on_create' | 'on_status_change'>('on_create');
  const [conditionValue, setConditionValue] = useState('');
  const [actionType, setActionType] = useState<'create_task' | 'send_notification'>(
    'send_notification'
  );
  const [creating, setCreating] = useState(false);

  const fetchRules = useCallback(async () => {
    setStatus('loading');
    setErrorMsg('');
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('workflows')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      setRules((data as WorkflowRule[]) || []);
      setStatus('idle');
    } catch (err) {
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load workflows.');
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from('workflows')
          .select('*')
          .order('created_at', { ascending: false });
        if (!active) return;
        if (error) throw error;
        setRules((data as WorkflowRule[]) || []);
        setStatus('idle');
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load workflows.');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useRealtimeRefresh({
    tables: ['workflows'],
    onRefresh: fetchRules,
    channelKey: 'workflows-list',
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const { error } = await supabase.from('workflows').insert({
        name: name.trim(),
        entity_type: entityType,
        trigger_event: triggerEvent,
        condition_value: conditionValue.trim() || null,
        action_type: actionType,
        is_active: true,
        created_by: user?.id ?? null,
      });
      if (error) throw error;
      setName('');
      setConditionValue('');
      await fetchRules();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create workflow.');
    } finally {
      setCreating(false);
    }
  }

  async function handleToggle(rule: WorkflowRule) {
    const supabase = createClient();
    await supabase
      .from('workflows')
      .update({ is_active: !rule.is_active })
      .eq('id', rule.id);
    setRules((cur) =>
      cur.map((r) => (r.id === rule.id ? { ...r, is_active: !r.is_active } : r))
    );
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this workflow rule?')) return;
    const supabase = createClient();
    await supabase.from('workflows').delete().eq('id', id);
    setRules((cur) => cur.filter((r) => r.id !== id));
  }

  return (
    <div className="space-y-4 max-w-4xl">
      <div>
        <h1 className="text-lg font-semibold text-slate-800">Workflows &amp; Automation</h1>
        <p className="text-xs text-slate-500">
          Automated triggers, follow-up task rules &amp; scheduled cron reminders (`/api/cron/workflows`)
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="bg-white border border-slate-200 rounded p-4 grid grid-cols-1 sm:grid-cols-6 gap-2"
      >
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Rule Name"
          className="px-3 py-1.5 text-sm border border-slate-300 rounded sm:col-span-2"
        />
        <select
          value={entityType}
          onChange={(e) => setEntityType(e.target.value as 'Lead' | 'Opportunity' | 'Case')}
          className="px-2.5 py-1.5 text-sm border border-slate-300 rounded bg-white"
        >
          <option value="Lead">Lead</option>
          <option value="Opportunity">Opportunity</option>
          <option value="Case">Case</option>
        </select>
        <select
          value={triggerEvent}
          onChange={(e) => setTriggerEvent(e.target.value as 'on_create' | 'on_status_change')}
          className="px-2.5 py-1.5 text-sm border border-slate-300 rounded bg-white"
        >
          <option value="on_create">On Create</option>
          <option value="on_status_change">On Status Change</option>
        </select>
        <input
          type="text"
          value={conditionValue}
          onChange={(e) => setConditionValue(e.target.value)}
          placeholder="Status/Stage (optional)"
          className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
        />
        <div className="flex gap-2">
          <select
            value={actionType}
            onChange={(e) => setActionType(e.target.value as 'create_task' | 'send_notification')}
            className="px-2 py-1.5 text-xs border border-slate-300 rounded bg-white flex-1"
          >
            <option value="send_notification">Notify</option>
            <option value="create_task">Create Task</option>
          </select>
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center gap-1 bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-medium px-3 py-1.5 rounded disabled:opacity-50"
          >
            {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            Add
          </button>
        </div>
      </form>

      {errorMsg && (
        <div className="flex items-center justify-between gap-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded p-3">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </span>
          <button type="button" onClick={fetchRules} className="underline font-medium">
            Retry
          </button>
        </div>
      )}

      {status === 'loading' ? (
        <div className="bg-white border border-slate-200 rounded p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#337ab7]" />
          Loading workflows...
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded shadow-xs divide-y divide-slate-100">
          {rules.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">No workflow rules yet.</p>
          ) : (
            rules.map((r) => (
              <div key={r.id} className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Zap className={`h-4 w-4 ${r.is_active ? 'text-amber-500' : 'text-slate-300'}`} />
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{r.name}</p>
                    <p className="text-xs text-slate-500">
                      {r.entity_type} · {r.trigger_event}
                      {r.condition_value ? ` (${r.condition_value})` : ''} → {r.action_type}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggle(r)}
                    className={`text-xs px-2.5 py-1 rounded border ${
                      r.is_active
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    {r.is_active ? 'Active' : 'Paused'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(r.id)}
                    className="text-slate-400 hover:text-rose-600 p-1"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
