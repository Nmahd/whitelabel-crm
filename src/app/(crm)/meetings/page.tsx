'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { useRealtimeRefresh } from '@/lib/supabase/use-realtime';
import type { Meeting, ActivityStatus, ParentEntityType } from '@/types/crm';
import {
  EMPTY_RELATED_MAP,
  fetchActivityRelations,
  resolveRelatedEntity,
  type ProfileOption,
  type RelatedRecordsMap,
} from '@/lib/crm-relations';
import DueDateBadge from '@/components/crm/DueDateBadge';
import RelatedToSelect from '@/components/crm/RelatedToSelect';
import { Plus, Loader2, AlertCircle, X, Trash2, Pencil } from 'lucide-react';

export default function MeetingsPage() {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [related, setRelated] = useState<RelatedRecordsMap>(EMPTY_RELATED_MAP);
  const [profiles, setProfiles] = useState<ProfileOption[]>([]);
  const [status, setStatus] = useState<'loading' | 'idle' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [meetingStatus, setMeetingStatus] = useState<ActivityStatus>('Planned');
  const [dateStart, setDateStart] = useState('');
  const [location, setLocation] = useState('');
  const [parentType, setParentType] = useState<ParentEntityType | ''>('');
  const [parentId, setParentId] = useState('');
  const [assignedUserId, setAssignedUserId] = useState('');

  const fetchMeetings = useCallback(async (silent = false) => {
    if (!silent) setStatus('loading');
    setErrorMsg('');
    try {
      const supabase = createClient();
      const [meetingsRes, relData] = await Promise.all([
        supabase.from('meetings').select('*').order('date_start', { ascending: false }),
        fetchActivityRelations(supabase),
      ]);
      if (meetingsRes.error) throw meetingsRes.error;
      setMeetings((meetingsRes.data as Meeting[]) || []);
      setRelated(relData.related);
      setProfiles(relData.profiles);
      setStatus('idle');
    } catch (err) {
      if (!silent) setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load meetings.');
    }
  }, []);

  const handleRealtimeMeetings = useCallback(() => {
    void fetchMeetings(true);
  }, [fetchMeetings]);

  useRealtimeRefresh({
    tables: ['meetings'],
    onRefresh: handleRealtimeMeetings,
    channelKey: 'meetings-page',
  });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const [meetingsRes, relData] = await Promise.all([
          supabase.from('meetings').select('*').order('date_start', { ascending: false }),
          fetchActivityRelations(supabase),
        ]);
        if (!active) return;
        if (meetingsRes.error) throw meetingsRes.error;
        setMeetings((meetingsRes.data as Meeting[]) || []);
        setRelated(relData.related);
        setProfiles(relData.profiles);
        setStatus('idle');
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load meetings.');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  function openCreateModal() {
    setEditingId(null);
    setName('');
    setMeetingStatus('Planned');
    setDateStart('');
    setLocation('');
    setParentType('');
    setParentId('');
    setAssignedUserId('');
    setModalOpen(true);
  }

  function openEditModal(m: Meeting) {
    setEditingId(m.id);
    setName(m.name);
    setMeetingStatus(m.status);
    setDateStart(m.date_start ? new Date(m.date_start).toISOString().slice(0, 16) : '');
    setLocation(m.location || '');
    setParentType(m.parent_type || '');
    setParentId(m.parent_id || '');
    setAssignedUserId(m.assigned_user_id || '');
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
        const { error } = await supabase
          .from('meetings')
          .update({
            name: name.trim(),
            status: meetingStatus,
            date_start: dateStart ? new Date(dateStart).toISOString() : new Date().toISOString(),
            location: location.trim() || null,
            parent_type: resolvedParentType,
            parent_id: resolvedParentId,
            assigned_user_id: assignedUserId || null,
          })
          .eq('id', editingId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('meetings').insert({
          name: name.trim(),
          status: meetingStatus,
          date_start: dateStart ? new Date(dateStart).toISOString() : new Date().toISOString(),
          location: location.trim() || null,
          parent_type: resolvedParentType,
          parent_id: resolvedParentId,
          created_by: user?.id ?? null,
          assigned_user_id: assignedUserId || user?.id || null,
        });
        if (error) throw error;
      }

      setModalOpen(false);
      setEditingId(null);
      await fetchMeetings();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : editingId
          ? 'Failed to update meeting.'
          : 'Failed to create meeting.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this meeting?')) return;
    const supabase = createClient();
    const { error } = await supabase.from('meetings').delete().eq('id', id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setMeetings((cur) => cur.filter((m) => m.id !== id));
  }

  const profileMap = new Map(profiles.map((p) => [p.id, p]));
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-slate-800">Meetings</h1>
          <p className="text-xs text-slate-500">Client demos, discovery calls &amp; appointments</p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-medium px-3 py-2 rounded"
        >
          <Plus className="h-3.5 w-3.5" />
          Schedule Meeting
        </button>
      </div>

      {errorMsg && (
        <div className="flex items-center justify-between gap-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded p-3">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </span>
          <button type="button" onClick={() => fetchMeetings(false)} className="underline font-medium">
            Retry
          </button>
        </div>
      )}

      {status === 'loading' ? (
        <div className="bg-white border border-slate-200 rounded p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#337ab7]" />
          Loading meetings...
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded shadow-xs overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-2.5 px-4">Subject</th>
                <th className="py-2.5 px-4">Related To</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Owner</th>
                <th className="py-2.5 px-4">Date &amp; Time</th>
                <th className="py-2.5 px-4">Location / Link</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {meetings.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-400">
                    No meetings scheduled.
                  </td>
                </tr>
              ) : (
                meetings.map((m) => {
                  const rel = resolveRelatedEntity(m.parent_type, m.parent_id, related);
                  const owner = m.assigned_user_id ? profileMap.get(m.assigned_user_id) : null;
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-4 font-medium text-slate-800">{m.name}</td>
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
                      <td className="py-2.5 px-4 text-xs text-slate-600">{m.status}</td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">
                        {owner ? owner.full_name || owner.email : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-500">
                        <DueDateBadge
                          date={m.date_start}
                          completed={m.status === 'Held' || m.status === 'Not Held'}
                        />
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">{m.location || '—'}</td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditModal(m)}
                          title="Edit meeting"
                          className="text-slate-400 hover:text-[#337ab7] p-1 mr-1"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(m.id)}
                          title="Delete meeting"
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
                {editingId ? 'Edit Meeting' : 'Schedule Meeting'}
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
                <label className="block text-xs font-medium text-slate-700 mb-1">Subject *</label>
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
                    value={meetingStatus}
                    onChange={(e) => setMeetingStatus(e.target.value as ActivityStatus)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="Planned">Planned</option>
                    <option value="Held">Held</option>
                    <option value="Not Held">Not Held</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date &amp; Time</label>
                  <input
                    type="datetime-local"
                    value={dateStart}
                    onChange={(e) => setDateStart(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Location / Zoom / Meet Link
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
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
