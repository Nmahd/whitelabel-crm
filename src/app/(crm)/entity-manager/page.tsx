'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import type { CustomEntity, CustomField, CustomFieldType } from '@/types/crm';
import {
  Blocks,
  Plus,
  Trash2,
  Loader2,
  AlertCircle,
  ArrowUp,
  ArrowDown,
  ExternalLink,
} from 'lucide-react';

export default function EntityManagerPage() {
  const [entities, setEntities] = useState<CustomEntity[]>([]);
  const [selectedEntity, setSelectedEntity] = useState<CustomEntity | null>(null);
  const [fields, setFields] = useState<CustomField[]>([]);
  const [status, setStatus] = useState<'loading' | 'idle' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');

  // Create Entity
  const [entityLabel, setEntityLabel] = useState('');
  const [entityPlural, setEntityPlural] = useState('');
  const [creatingEntity, setCreatingEntity] = useState(false);

  // Create Field
  const [fieldLabel, setFieldLabel] = useState('');
  const [fieldType, setFieldType] = useState<CustomFieldType>('text');
  const [fieldOptions, setFieldOptions] = useState('');
  const [isRequired, setIsRequired] = useState(false);
  const [creatingField, setCreatingField] = useState(false);

  const loadFields = useCallback(async (entityId: string) => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from('custom_fields')
      .select('*')
      .eq('entity_id', entityId)
      .order('sort_order', { ascending: true });
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setFields((data as CustomField[]) || []);
  }, []);

  const loadEntities = useCallback(async () => {
    setStatus('loading');
    setErrorMsg('');
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('custom_entities')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      const list = (data as CustomEntity[]) || [];
      setEntities(list);
      setStatus('idle');
    } catch (err) {
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load custom entities.');
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from('custom_entities')
          .select('*')
          .order('created_at', { ascending: false });
        if (!active) return;
        if (error) throw error;
        setEntities((data as CustomEntity[]) || []);
        setStatus('idle');
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load custom entities.');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function handleCreateEntity(e: React.FormEvent) {
    e.preventDefault();
    if (!entityLabel.trim()) return;
    setCreatingEntity(true);
    setErrorMsg('');
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const slug = entityLabel
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_');

      const { data, error } = await supabase
        .from('custom_entities')
        .insert({
          name: slug,
          label: entityLabel.trim(),
          plural_label: entityPlural.trim() || `${entityLabel.trim()}s`,
          created_by: user?.id ?? null,
        })
        .select('*')
        .single();
      if (error) throw error;
      setEntityLabel('');
      setEntityPlural('');
      await loadEntities();
      const created = data as CustomEntity;
      setSelectedEntity(created);
      await loadFields(created.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not create entity.');
    } finally {
      setCreatingEntity(false);
    }
  }

  async function handleDeleteEntity(id: string) {
    if (!confirm('Delete this custom entity and all its records?')) return;
    const supabase = createClient();
    await supabase.from('custom_entities').delete().eq('id', id);
    if (selectedEntity?.id === id) {
      setSelectedEntity(null);
      setFields([]);
    }
    setEntities((cur) => cur.filter((e) => e.id !== id));
  }

  async function handleAddField(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedEntity || !fieldLabel.trim()) return;
    setCreatingField(true);
    setErrorMsg('');
    try {
      const supabase = createClient();
      const fieldName = fieldLabel
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_');

      const optionsArr =
        fieldType === 'select'
          ? fieldOptions
              .split(',')
              .map((o) => o.trim())
              .filter(Boolean)
          : [];

      const { error } = await supabase.from('custom_fields').insert({
        entity_id: selectedEntity.id,
        field_name: fieldName,
        field_label: fieldLabel.trim(),
        field_type: fieldType,
        options: optionsArr,
        is_required: isRequired,
        sort_order: fields.length,
      });
      if (error) throw error;
      setFieldLabel('');
      setFieldOptions('');
      setIsRequired(false);
      await loadFields(selectedEntity.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not add field.');
    } finally {
      setCreatingField(false);
    }
  }

  async function handleMoveField(index: number, dir: -1 | 1) {
    const targetIdx = index + dir;
    if (targetIdx < 0 || targetIdx >= fields.length) return;
    const updated = [...fields];
    const [moved] = updated.splice(index, 1);
    updated.splice(targetIdx, 0, moved);
    setFields(updated);

    const supabase = createClient();
    await Promise.all(
      updated.map((f, idx) =>
        supabase.from('custom_fields').update({ sort_order: idx }).eq('id', f.id)
      )
    );
  }

  async function handleDeleteField(id: string) {
    const supabase = createClient();
    await supabase.from('custom_fields').delete().eq('id', id);
    setFields((cur) => cur.filter((f) => f.id !== id));
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-slate-800">No-Code Entity &amp; Layout Manager</h1>
        <p className="text-xs text-slate-500">
          Create custom CRM modules, define custom fields, and arrange form/table layouts
        </p>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded p-3">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left: Custom Entities List */}
        <div className="bg-white border border-slate-200 rounded shadow-xs p-4 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
            <Blocks className="h-4 w-4 text-[#337ab7]" />
            <h2 className="text-sm font-semibold text-slate-800">Custom Entities</h2>
          </div>

          <form onSubmit={handleCreateEntity} className="space-y-2 text-sm">
            <input
              type="text"
              required
              value={entityLabel}
              onChange={(e) => setEntityLabel(e.target.value)}
              placeholder="Singular Name (e.g. Project)"
              className="w-full px-3 py-1.5 border border-slate-300 rounded"
            />
            <input
              type="text"
              value={entityPlural}
              onChange={(e) => setEntityPlural(e.target.value)}
              placeholder="Plural Name (e.g. Projects)"
              className="w-full px-3 py-1.5 border border-slate-300 rounded"
            />
            <button
              type="submit"
              disabled={creatingEntity}
              className="w-full inline-flex items-center justify-center gap-1.5 bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-medium py-2 rounded disabled:opacity-50"
            >
              {creatingEntity ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              Create Entity
            </button>
          </form>

          {status === 'loading' ? (
            <div className="py-6 text-center text-xs text-slate-400">Loading...</div>
          ) : entities.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-4">No custom entities yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {entities.map((ent) => (
                <div
                  key={ent.id}
                  className={`py-2.5 px-2 rounded flex items-center justify-between gap-2 cursor-pointer ${
                    selectedEntity?.id === ent.id ? 'bg-sky-50' : 'hover:bg-slate-50'
                  }`}
                  onClick={() => {
                    setSelectedEntity(ent);
                    loadFields(ent.id);
                  }}
                >
                  <div>
                    <p className="text-sm font-medium text-slate-800">{ent.plural_label}</p>
                    <p className="text-[11px] font-mono text-slate-400">{ent.name}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Link
                      href={`/custom/${ent.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="text-[#337ab7] hover:text-[#286090] p-1"
                      title="Open Live Module"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteEntity(ent.id);
                      }}
                      className="text-slate-400 hover:text-rose-600 p-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Field & Layout Builder */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded shadow-xs p-5 space-y-4">
          {!selectedEntity ? (
            <div className="py-16 text-center text-sm text-slate-400">
              Select or create a Custom Entity on the left to manage its fields and layout.
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-800">
                    {selectedEntity.plural_label} — Fields &amp; Layout
                  </h2>
                  <p className="text-xs text-slate-500">
                    Use arrows to reorder fields in the form &amp; table layout
                  </p>
                </div>
                <Link
                  href={`/custom/${selectedEntity.id}`}
                  className="inline-flex items-center gap-1 bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-medium px-3 py-1.5 rounded"
                >
                  Open {selectedEntity.plural_label}
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>

              <form onSubmit={handleAddField} className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-sm">
                <input
                  type="text"
                  required
                  value={fieldLabel}
                  onChange={(e) => setFieldLabel(e.target.value)}
                  placeholder="Field Label (e.g. Budget)"
                  className="px-3 py-1.5 border border-slate-300 rounded"
                />
                <select
                  value={fieldType}
                  onChange={(e) => setFieldType(e.target.value as CustomFieldType)}
                  className="px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                >
                  <option value="text">Text</option>
                  <option value="number">Number</option>
                  <option value="date">Date</option>
                  <option value="select">Dropdown (Select)</option>
                  <option value="checkbox">Checkbox</option>
                  <option value="textarea">Textarea</option>
                </select>
                <input
                  type="text"
                  disabled={fieldType !== 'select'}
                  value={fieldOptions}
                  onChange={(e) => setFieldOptions(e.target.value)}
                  placeholder="Options: A, B, C"
                  className="px-3 py-1.5 border border-slate-300 rounded disabled:bg-slate-50"
                />
                <div className="flex items-center gap-2">
                  <label className="text-xs text-slate-600 flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={isRequired}
                      onChange={(e) => setIsRequired(e.target.checked)}
                    />
                    Req
                  </label>
                  <button
                    type="submit"
                    disabled={creatingField}
                    className="flex-1 inline-flex items-center justify-center gap-1 bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-medium py-1.5 rounded disabled:opacity-50"
                  >
                    {creatingField ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    Add Field
                  </button>
                </div>
              </form>

              <div className="divide-y divide-slate-100">
                {fields.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">
                    No custom fields yet. Add fields above (every entity already has a Name field).
                  </p>
                ) : (
                  fields.map((f, idx) => (
                    <div key={f.id} className="py-2.5 flex items-center justify-between text-sm">
                      <div>
                        <p className="font-medium text-slate-800">
                          {f.field_label}{' '}
                          {f.is_required && <span className="text-rose-500 text-xs">*</span>}
                        </p>
                        <p className="text-xs text-slate-500 font-mono">
                          {f.field_name} · {f.field_type}
                          {f.options?.length ? ` (${f.options.join(', ')})` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleMoveField(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveField(idx, 1)}
                          disabled={idx === fields.length - 1}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                        >
                          <ArrowDown className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteField(f.id)}
                          className="p-1 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
