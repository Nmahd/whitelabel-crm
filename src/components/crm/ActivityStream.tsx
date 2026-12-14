'use client';

import { useEffect, useState, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRealtimeRefresh } from '@/lib/supabase/use-realtime';
import type { AuditLogEntry, Note, ParentEntityType } from '@/types/crm';
import { MessageSquare, Send, Loader2, AlertCircle, History } from 'lucide-react';

interface ActivityStreamProps {
  parentType: ParentEntityType | 'Task';
  parentId: string;
}

function formatAuditValue(val: unknown): string {
  if (val === null || val === undefined || val === '') return '—';
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

function formatFieldLabel(key: string): string {
  return key
    .replace(/_id$/, '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function ActivityStream({ parentType, parentId }: ActivityStreamProps) {
  const [activeTab, setActiveTab] = useState<'stream' | 'audit'>('stream');
  const [notes, setNotes] = useState<Note[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [post, setPost] = useState('');
  const [status, setStatus] = useState<'loading' | 'idle' | 'error'>('loading');
  const [auditLoading, setAuditLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadNotes = useCallback(
    async (silent = false) => {
      if (!silent) setStatus('loading');
      setErrorMsg('');
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from('notes')
          .select(
            'id, parent_type, parent_id, type, post, created_by, created_at, author:profiles(full_name, email)'
          )
          .eq('parent_type', parentType)
          .eq('parent_id', parentId)
          .order('created_at', { ascending: false });

        if (error) throw error;
        setNotes((data as unknown as Note[]) || []);
        setStatus('idle');
      } catch (err) {
        if (!silent) setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load stream.');
      }
    },
    [parentType, parentId]
  );

  const loadAuditLogs = useCallback(async () => {
    setAuditLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('audit_logs')
        .select('id, entity_type, entity_id, action, changes, actor_id, created_at, actor:profiles(full_name, email)')
        .eq('entity_type', parentType)
        .eq('entity_id', parentId)
        .order('created_at', { ascending: false })
        .limit(50);

      if (!error && data) {
        setAuditLogs(data as unknown as AuditLogEntry[]);
      }
    } catch {
      // Non-fatal if migration 017 has not been applied yet
    } finally {
      setAuditLoading(false);
    }
  }, [parentType, parentId]);

  const handleRealtimeNotes = useCallback(() => {
    void loadNotes(true);
  }, [loadNotes]);

  const handleRealtimeAudit = useCallback(() => {
    if (activeTab === 'audit') {
      void loadAuditLogs();
    }
  }, [activeTab, loadAuditLogs]);

  useRealtimeRefresh({
    tables: ['notes'],
    onRefresh: handleRealtimeNotes,
    filter: `parent_id=eq.${parentId}`,
    channelKey: `notes-${parentId.slice(0, 8)}`,
  });

  useRealtimeRefresh({
    tables: ['audit_logs'],
    onRefresh: handleRealtimeAudit,
    filter: `entity_id=eq.${parentId}`,
    channelKey: `audit-${parentId.slice(0, 8)}`,
  });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from('notes')
          .select(
            'id, parent_type, parent_id, type, post, created_by, created_at, author:profiles(full_name, email)'
          )
          .eq('parent_type', parentType)
          .eq('parent_id', parentId)
          .order('created_at', { ascending: false });
        if (!active) return;
        if (error) throw error;
        setNotes((data as unknown as Note[]) || []);
        setStatus('idle');
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load stream.');
      }
    })();
    return () => {
      active = false;
    };
  }, [parentType, parentId]);

  async function handlePost(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = post.trim();
    if (!trimmed) return;

    setSubmitting(true);
    setErrorMsg('');
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const { error } = await supabase.from('notes').insert({
        parent_type: parentType,
        parent_id: parentId,
        type: 'Post',
        post: trimmed,
        created_by: user?.id ?? null,
      });

      if (error) throw error;
      setPost('');
      await loadNotes(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not post note.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
      <div className="px-3 py-2 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('stream')}
            className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded cursor-pointer transition-colors ${
              activeTab === 'stream'
                ? 'bg-[#286090] text-white'
                : 'text-slate-600 hover:bg-slate-200/70'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Stream ({notes.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('audit');
              void loadAuditLogs();
            }}
            className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded cursor-pointer transition-colors ${
              activeTab === 'audit'
                ? 'bg-[#286090] text-white'
                : 'text-slate-600 hover:bg-slate-200/70'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Audit Log
          </button>
        </div>
      </div>

      {activeTab === 'stream' ? (
        <div className="p-4 space-y-4">
          <form onSubmit={handlePost} className="space-y-2">
            <textarea
              rows={2}
              value={post}
              onChange={(e) => setPost(e.target.value)}
              placeholder="Write a note, call summary, or follow-up update..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#337ab7]/30 focus:border-[#337ab7]"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting || !post.trim()}
                className="inline-flex items-center gap-1.5 bg-[#337ab7] hover:bg-[#286090] disabled:opacity-50 text-white text-xs font-medium px-3 py-1.5 rounded transition-colors"
              >
                {submitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                Post
              </button>
            </div>
          </form>

          {errorMsg && (
            <div className="flex items-center justify-between gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded p-2.5">
              <span className="flex items-center gap-1.5">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {errorMsg}
              </span>
              <button type="button" onClick={() => loadNotes(false)} className="underline font-medium">
                Retry
              </button>
            </div>
          )}

          {status === 'loading' ? (
            <div className="flex items-center justify-center py-6 text-slate-400 text-xs gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading stream...
            </div>
          ) : notes.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-4">
              No notes yet. Post the first update above.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {notes.map((n) => (
                <li key={n.id} className="py-2.5 text-sm">
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                    <span className="font-medium text-slate-700">
                      {n.author?.full_name || 'Team Member'}
                    </span>
                    <span>{new Date(n.created_at).toLocaleString()}</span>
                  </div>
                  <p className="text-slate-700 whitespace-pre-wrap text-sm">{n.post}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="p-4">
          {auditLoading ? (
            <div className="flex items-center justify-center py-6 text-slate-400 text-xs gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading audit history...
            </div>
          ) : auditLogs.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-6">
              No audit entries recorded yet. Field updates will appear here automatically.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {auditLogs.map((entry) => {
                const changeKeys = Object.keys(entry.changes || {});
                return (
                  <li key={entry.id} className="py-2.5 text-xs space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-slate-500">
                      <span className="font-semibold text-slate-700">
                        {entry.actor?.full_name || entry.actor?.email || 'System'}
                        <span className="ml-1.5 font-normal uppercase text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                          {entry.action}
                        </span>
                      </span>
                      <span className="text-[11px]">
                        {new Date(entry.created_at).toLocaleString()}
                      </span>
                    </div>
                    {changeKeys.length > 0 && (
                      <div className="space-y-1 pl-2 border-l-2 border-slate-200">
                        {changeKeys.map((field) => {
                          const diff = entry.changes[field];
                          return (
                            <div key={field} className="text-[11px] text-slate-600">
                              <span className="font-medium text-slate-700">
                                {formatFieldLabel(field)}:
                              </span>{' '}
                              <span className="line-through text-rose-600/80">
                                {formatAuditValue(diff?.old)}
                              </span>{' '}
                              →{' '}
                              <span className="font-medium text-emerald-700">
                                {formatAuditValue(diff?.new)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
