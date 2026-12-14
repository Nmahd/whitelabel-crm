'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { useRealtimeRefresh } from '@/lib/supabase/use-realtime';
import type { CustomEntity, CustomField, CustomRecord } from '@/types/crm';
import { Plus, Loader2, AlertCircle, X, Trash2, ArrowLeft } from 'lucide-react';

export default function DynamicEntityPage() {
  const params = useParams<{ entityId: string }>();
  const [entity, setEntity] = useState<CustomEntity | null>(null);
  const [fields, setFields] = useState<CustomField[]>([]);
  const [records, setRecords] = useState<CustomRecord[]>([]);
  const [status, setStatus] = useState<'loading' | 'idle' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [recordName, setRecordName] = useState('');
  const [formData, setFormData] = useState<Record<string, string | number | boolean>>({});

  const fetchAll = useCallback(async () => {
    setStatus('loading');
    setErrorMsg('');
    try {
      const supabase = createClient();
      const [entRes, fldRes, recRes] = await Promise.all([
        supabase.from('custom_entities').select('*').eq('id', params.entityId).single(),
        supabase
          .from('custom_fields')
          .select('*')
          .eq('entity_id', params.entityId)
          .order('sort_order', { ascending: true }),
        supabase
          .from('custom_records')
          .select('*')
          .eq('entity_id', params.entityId)
          .order('created_at', { ascending: false }),
      ]);
      if (entRes.error) throw entRes.error;
      setEntity(entRes.data as CustomEntity);
      setFields((fldRes.data as CustomField[]) || []);
      setRecords((recRes.data as CustomRecord[]) || []);
      setStatus('idle');
    } catch (err) {
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load module.');
    }
  }, [params.entityId]);

  useRealtimeRefresh({
    tables: ['custom_entities', 'custom_fields', 'custom_records'],
    onRefresh: fetchAll,
    debounceMs: 400,
    channelKey: `custom-entity-${params.entityId}`,
  });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const [entRes, fldRes, recRes] = await Promise.all([
          supabase.from('custom_entities').select('*').eq('id', params.entityId).single(),
          supabase
            .from('custom_fields')
            .select('*')
            .eq('entity_id', params.entityId)
            .order('sort_order', { ascending: true }),
          supabase
            .from('custom_records')
            .select('*')
            .eq('entity_id', params.entityId)
            .order('created_at', { ascending: false }),
        ]);
        if (!active) return;
        if (entRes.error) throw entRes.error;
        setEntity(entRes.data as CustomEntity);
        setFields((fldRes.data as CustomField[]) || []);
        setRecords((recRes.data as CustomRecord[]) || []);
        setStatus('idle');
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load module.');
      }
    })();
    return () => {
      active = false;
    };
  }, [params.entityId]);

  useRealtimeRefresh({
    tables: ['custom_entities', 'custom_fields', 'custom_records'],
    onRefresh: fetchAll,
    debounceMs: 400,
    channelKey: `custom-entity-${params.entityId}`,
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!entity) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const { error } = await supabase.from('custom_records').insert({
        entity_id: entity.id,
        name: recordName.trim(),
        data: formData,
        created_by: user?.id ?? null,
      });
      if (error) throw error;
      setRecordName('');
      setFormData({});
      setModalOpen(false);
      await fetchAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save record.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this record?')) return;
    const supabase = createClient();
    await supabase.from('custom_records').delete().eq('id', id);
    setRecords((cur) => cur.filter((r) => r.id !== id));
  }

  if (status === 'loading') {
    return (
      <div className="p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-[#337ab7]" />
        Loading module...
      </div>
    );
  }

  if (!entity) {
    return (
      <div className="bg-white border border-slate-200 rounded p-6 text-center text-sm text-rose-600">
        {errorMsg || 'Custom entity not found.'}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Link href="/entity-manager" className="text-slate-500 hover:text-slate-800">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-lg font-semibold text-slate-800">{entity.plural_label}</h1>
            <p className="text-xs text-slate-500">Dynamic Custom Module</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-medium px-3 py-2 rounded"
        >
          <Plus className="h-3.5 w-3.5" />
          Create {entity.label}
        </button>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded p-3">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded shadow-xs overflow-x-auto">
        <table className="w-full text-left text-sm border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
              <th className="py-2.5 px-4">Name</th>
              {fields.map((f) => (
                <th key={f.id} className="py-2.5 px-4">
                  {f.field_label}
                </th>
              ))}
              <th className="py-2.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {records.length === 0 ? (
              <tr>
                <td colSpan={fields.length + 2} className="py-8 text-center text-xs text-slate-400">
                  No records yet.
                </td>
              </tr>
            ) : (
              records.map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-50/80">
                  <td className="py-2.5 px-4 font-medium text-slate-800">{rec.name}</td>
                  {fields.map((f) => (
                    <td key={f.id} className="py-2.5 px-4 text-xs text-slate-600">
                      {String(rec.data?.[f.field_name] ?? '—')}
                    </td>
                  ))}
                  <td className="py-2.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleDelete(rec.id)}
                      className="text-slate-400 hover:text-rose-600 p-1"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h2 className="text-sm font-semibold text-slate-800">Create {entity.label}</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-3 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Name *</label>
                <input
                  type="text"
                  required
                  value={recordName}
                  onChange={(e) => setRecordName(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded"
                />
              </div>

              {fields.map((f) => (
                <div key={f.id}>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {f.field_label} {f.is_required ? '*' : ''}
                  </label>
                  {f.field_type === 'textarea' ? (
                    <textarea
                      rows={2}
                      required={f.is_required}
                      value={String(formData[f.field_name] ?? '')}
                      onChange={(e) =>
                        setFormData({ ...formData, [f.field_name]: e.target.value })
                      }
                      className="w-full px-3 py-1.5 border border-slate-300 rounded"
                    />
                  ) : f.field_type === 'select' ? (
                    <select
                      required={f.is_required}
                      value={String(formData[f.field_name] ?? '')}
                      onChange={(e) =>
                        setFormData({ ...formData, [f.field_name]: e.target.value })
                      }
                      className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
                    >
                      <option value="">-- Select --</option>
                      {(f.options || []).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : f.field_type === 'checkbox' ? (
                    <input
                      type="checkbox"
                      checked={Boolean(formData[f.field_name])}
                      onChange={(e) =>
                        setFormData({ ...formData, [f.field_name]: e.target.checked })
                      }
                    />
                  ) : (
                    <input
                      type={f.field_type}
                      required={f.is_required}
                      value={String(formData[f.field_name] ?? '')}
                      onChange={(e) =>
                        setFormData({ ...formData, [f.field_name]: e.target.value })
                      }
                      className="w-full px-3 py-1.5 border border-slate-300 rounded"
                    />
                  )}
                </div>
              ))}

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
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
