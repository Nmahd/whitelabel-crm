'use client';

import { classifyDueDate } from '@/lib/due-date';

interface DueDateBadgeProps {
  date?: string | null;
  completed?: boolean;
  showDate?: boolean;
}

/**
 * Displays a formatted date with an Urgent (Red) or Not Urgent (Blue) badge.
 */
export default function DueDateBadge({
  date,
  completed = false,
  showDate = true,
}: DueDateBadgeProps) {
  if (!date) {
    return <span className="text-xs text-slate-400">—</span>;
  }

  const info = classifyDueDate(date, completed);
  const formatted = new Date(date).toLocaleDateString();

  return (
    <span className="inline-flex items-center gap-1.5 flex-wrap">
      {showDate && <span className="text-xs text-[#2b303a]">{formatted}</span>}
      <span
        className={`inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded-[2px] border ${info.badgeClass}`}
        title={info.relativeText}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${info.dotClass}`} />
        {info.urgency === 'done' ? 'Done' : `${info.label} · ${info.relativeText}`}
      </span>
    </span>
  );
}
