import type { Priority } from '../types/models';
import { addDays, toDateKey } from './dates';

export interface ParsedQuickAdd {
  title: string;
  dueDate: string | null;
  dueTime: string | null;
  priority: Priority;
  tags: string[];
}

export function parseQuickAdd(raw: string): ParsedQuickAdd {
  let text = raw.trim();
  let dueDate: string | null = null;
  let dueTime: string | null = null;
  let priority: Priority = 0;
  const tags: string[] = [];

  // Extract #tags
  text = text.replace(/#([a-zA-Z0-9_-]+)/g, (_, tag) => {
    if (!tags.includes(tag)) tags.push(tag);
    return '';
  });

  // Extract priority (!high, !medium, !low, !1..3, !!!)
  if (/!(high|urgent|3)\b/i.test(text) || /\s!!!(\s|$)/.test(text)) {
    priority = 5;
    text = text.replace(/!(high|urgent|3)\b/gi, '').replace(/\s!!!(\s|$)/g, ' ');
  } else if (/!(med|medium|2)\b/i.test(text) || /\s!!(\s|$)/.test(text)) {
    priority = 3;
    text = text.replace(/!(med|medium|2)\b/gi, '').replace(/\s!!(\s|$)/g, ' ');
  } else if (/!(low|1)\b/i.test(text)) {
    priority = 1;
    text = text.replace(/!(low|1)\b/gi, '');
  }

  // Extract natural dates
  const today = toDateKey();
  if (/\btoday\b/i.test(text)) {
    dueDate = today;
    text = text.replace(/\btoday\b/gi, '');
  } else if (/\b(tomorrow|tmr)\b/i.test(text)) {
    dueDate = addDays(today, 1);
    text = text.replace(/\b(tomorrow|tmr)\b/gi, '');
  } else if (/\bnext week\b/i.test(text)) {
    dueDate = addDays(today, 7);
    text = text.replace(/\bnext week\b/gi, '');
  }

  // Extract time like 5pm, 14:30, 9:15am
  const timeMatch = text.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i) || text.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (timeMatch) {
    let hours = parseInt(timeMatch[1], 10);
    const mins = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
    const meridiem = timeMatch[3]?.toLowerCase();
    if (meridiem === 'pm' && hours < 12) hours += 12;
    if (meridiem === 'am' && hours === 12) hours = 0;
    if (hours >= 0 && hours <= 23 && mins >= 0 && mins <= 59) {
      dueTime = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
      text = text.replace(timeMatch[0], '');
    }
  }

  return {
    title: text.replace(/\s+/g, ' ').trim(),
    dueDate,
    dueTime,
    priority,
    tags,
  };
}
