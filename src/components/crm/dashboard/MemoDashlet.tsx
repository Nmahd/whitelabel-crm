'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Check, Pencil } from 'lucide-react';

interface MemoDashletProps {
  initialMemoId: string | null;
  initialText: string;
  userId: string | null;
}

/**
 * EspoCRM-style Memo Dashlet persisted in Supabase `public.notes`.
 */
export default function MemoDashlet({ initialMemoId, initialText, userId }: MemoDashletProps) {
  const [memoId, setMemoId] = useState<string | null>(initialMemoId);
  const [text, setText] = useState(initialText);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSave() {
    if (!userId) return;
    setSaving(true);
    setErrorMsg('');
    try {
      const supabase = createClient();
      if (memoId) {
        const { error } = await supabase
          .from('notes')
          .update({ post: text.trim() || 'Add a quick memo...' })
          .eq('id', memoId);
        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from('notes')
          .insert({
            parent_type: 'Task',
            parent_id: userId,
            type: 'Post',
            post: text.trim() || 'Add a quick memo...',
            data: { kind: 'dashboard_memo' },
            created_by: userId,
          })
          .select('id')
          .single();
        if (error) throw error;
        if (data?.id) setMemoId(data.id);
      }
      setEditing(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save memo.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="bg-white border border-[#e2e6ea] rounded-[3px] p-3.5 flex flex-col justify-between min-h-[124px]">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[13px] font-semibold text-[#2b303a]">Memo</span>
        {editing ? (
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#286090] hover:underline disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : 'Save'}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="text-[#8a94a6] hover:text-[#286090]"
            title="Edit memo"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {editing ? (
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          placeholder="Write a quick reminder or memo..."
          className="w-full text-[12px] border border-[#d6dbe0] rounded-[2px] p-1.5 focus:outline-none focus:border-[#286090]"
        />
      ) : (
        <p
          onClick={() => setEditing(true)}
          className="text-[13px] italic font-medium text-[#2b303a] cursor-pointer whitespace-pre-wrap flex-1"
          title="Click to edit"
        >
          {text || 'Click to add a quick memo...'}
        </p>
      )}

      {errorMsg && <p className="text-[11px] text-rose-600 mt-1">{errorMsg}</p>}
    </div>
  );
}
