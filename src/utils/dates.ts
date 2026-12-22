export function toDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return toDateKey(dt);
}

export function nextRepeatDate(dateStr: string, rule: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  switch (rule) {
    case 'daily':
      dt.setDate(dt.getDate() + 1);
      break;
    case 'weekdays':
      do {
        dt.setDate(dt.getDate() + 1);
      } while (dt.getDay() === 0 || dt.getDay() === 6);
      break;
    case 'weekly':
      dt.setDate(dt.getDate() + 7);
      break;
    case 'monthly':
      dt.setMonth(dt.getMonth() + 1);
      break;
    case 'yearly':
      dt.setFullYear(dt.getFullYear() + 1);
      break;
    default:
      dt.setDate(dt.getDate() + 1);
  }
  return toDateKey(dt);
}

export function formatDueLabel(dueDate: string | null, dueTime: string | null): {
  label: string;
  isOverdue: boolean;
  isToday: boolean;
} {
  if (!dueDate) return { label: '', isOverdue: false, isToday: false };
  const today = toDateKey();
  const tomorrow = addDays(today, 1);
  const yesterday = addDays(today, -1);

  let label = dueDate;
  if (dueDate === today) label = 'Today';
  else if (dueDate === tomorrow) label = 'Tomorrow';
  else if (dueDate === yesterday) label = 'Yesterday';
  else {
    const [y, m, d] = dueDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    label = dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  if (dueTime) {
    label += ` ${dueTime}`;
  }

  const isOverdue = dueDate < today;
  return { label, isOverdue, isToday: dueDate === today };
}

export function formatTimeFrameLabel(
  startDate: string | null | undefined,
  startTime: string | null | undefined,
  dueDate: string | null,
  dueTime: string | null
): {
  label: string;
  isOverdue: boolean;
  isToday: boolean;
} {
  const end = formatDueLabel(dueDate, dueTime);
  if (!startDate && !startTime) return end;

  const start = formatDueLabel(startDate || dueDate, startTime || null);
  if (!dueDate && !dueTime) {
    return { label: `Starts ${start.label}`, isOverdue: false, isToday: start.isToday };
  }

  if ((startDate || dueDate) === dueDate && startTime && dueTime) {
    const baseDay = formatDueLabel(dueDate, null);
    return {
      label: `${baseDay.label} ${startTime}–${dueTime}`,
      isOverdue: end.isOverdue,
      isToday: end.isToday,
    };
  }

  return {
    label: `${start.label} → ${end.label}`,
    isOverdue: end.isOverdue,
    isToday: end.isToday || start.isToday,
  };
}
