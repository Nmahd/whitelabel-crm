'use client';

import type { ParentEntityType } from '@/types/crm';
import type { RelatedRecordsMap } from '@/lib/crm-relations';

interface RelatedToSelectProps {
  related: RelatedRecordsMap;
  parentType: ParentEntityType | '';
  parentId: string;
  onChange: (type: ParentEntityType | '', id: string) => void;
  label?: string;
}

const GROUP_ORDER: { type: ParentEntityType; heading: string }[] = [
  { type: 'Contact', heading: 'Contacts (Person — Company)' },
  { type: 'Lead', heading: 'Leads' },
  { type: 'Account', heading: 'Accounts / Companies' },
  { type: 'Opportunity', heading: 'Opportunities' },
];

/**
 * Single unified "Related To" selector replacing the legacy 2-step Type + Record dropdowns.
 * Persists polymorphic (parent_type, parent_id) cleanly without changing database schema.
 */
export default function RelatedToSelect({
  related,
  parentType,
  parentId,
  onChange,
  label = 'Related To (Contact / Lead / Company)',
}: RelatedToSelectProps) {
  const combinedValue = parentType && parentId ? `${parentType}:${parentId}` : '';

  function handleSelectChange(raw: string) {
    if (!raw) {
      onChange('', '');
      return;
    }
    const colonIdx = raw.indexOf(':');
    if (colonIdx === -1) {
      onChange('', '');
      return;
    }
    const nextType = raw.slice(0, colonIdx) as ParentEntityType;
    const nextId = raw.slice(colonIdx + 1);
    onChange(nextType, nextId);
  }

  return (
    <div>
      <label className="block text-xs font-medium text-slate-700 mb-1">{label}</label>
      <select
        value={combinedValue}
        onChange={(e) => handleSelectChange(e.target.value)}
        className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white text-sm"
      >
        <option value="">None</option>
        {GROUP_ORDER.map(({ type, heading }) => {
          const options = related[type];
          if (!options || options.length === 0) return null;
          return (
            <optgroup key={type} label={heading}>
              {options.map((opt) => (
                <option key={`${type}:${opt.id}`} value={`${type}:${opt.id}`}>
                  {opt.label}
                </option>
              ))}
            </optgroup>
          );
        })}
      </select>
    </div>
  );
}
