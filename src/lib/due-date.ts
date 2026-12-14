export type DueUrgency = 'urgent' | 'normal' | 'done' | 'none';

export interface DueClassification {
  urgency: DueUrgency;
  label: string;
  relativeText: string;
  badgeClass: string;
  dotClass: string;
}

const URGENT_HOURS_THRESHOLD = 48;

/**
 * Classifies a due/target date into Urgent (Red: overdue or within 48h)
 * or Not Urgent (Blue: > 48h away). Closed/completed records stay neutral.
 */
export function classifyDueDate(
  dateValue?: string | null,
  isCompleted = false,
  nowMs: number = Date.now(),
): DueClassification {
  if (!dateValue) {
    return {
      urgency: 'none',
      label: 'No due date',
      relativeText: '—',
      badgeClass: 'bg-slate-50 text-slate-500 border-slate-200',
      dotClass: 'bg-slate-400',
    };
  }

  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) {
    return {
      urgency: 'none',
      label: 'Invalid date',
      relativeText: '—',
      badgeClass: 'bg-slate-50 text-slate-500 border-slate-200',
      dotClass: 'bg-slate-400',
    };
  }

  if (isCompleted) {
    return {
      urgency: 'done',
      label: 'Done',
      relativeText: parsed.toLocaleDateString(),
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      dotClass: 'bg-emerald-500',
    };
  }

  const diffMs = parsed.getTime() - nowMs;
  const diffHours = diffMs / (1000 * 60 * 60);
  const diffDays = Math.ceil(diffHours / 24);

  if (diffHours <= URGENT_HOURS_THRESHOLD) {
    let relativeText = 'Due soon';
    if (diffHours < 0) {
      const overdueDays = Math.max(1, Math.abs(Math.floor(diffHours / 24)));
      relativeText = diffHours > -24 ? 'Overdue today' : `Overdue ${overdueDays}d`;
    } else if (diffHours <= 24) {
      relativeText = 'Due today';
    } else {
      relativeText = 'Due tomorrow';
    }

    return {
      urgency: 'urgent',
      label: 'Urgent',
      relativeText,
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
      dotClass: 'bg-rose-500',
    };
  }

  return {
    urgency: 'normal',
    label: 'Not Urgent',
    relativeText: `In ${diffDays}d`,
    badgeClass: 'bg-sky-50 text-[#286090] border-sky-200',
    dotClass: 'bg-[#337ab7]',
  };
}
