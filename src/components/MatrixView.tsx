import React, { useMemo, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { motion } from 'framer-motion';
import { createTask, toggleTaskComplete } from '../hooks/useAppData';
import type { Priority, Task } from '../types/models';
import { toDateKey } from '../utils/dates';

interface MatrixViewProps {
  tasks: Task[];
  onSelectTask: (task: Task) => void;
}

export const MatrixView: React.FC<MatrixViewProps> = ({ tasks, onSelectTask }) => {
  const today = toDateKey();
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const active = useMemo(() => tasks.filter((t) => !t.deletedAt && t.status === 0), [tasks]);

  const quadrants: {
    id: string;
    title: string;
    subtitle: string;
    color: string;
    defaultPriority: Priority;
    defaultDue: string | null;
    items: Task[];
  }[] = useMemo(() => {
    const q1 = active.filter((t) => t.priority === 5 || (t.priority === 3 && t.dueDate && t.dueDate <= today));
    const q2 = active.filter((t) => t.priority === 3 && (!t.dueDate || t.dueDate > today));
    const q3 = active.filter((t) => t.priority <= 1 && t.dueDate && t.dueDate <= today);
    const q4 = active.filter((t) => t.priority <= 1 && (!t.dueDate || t.dueDate > today));

    return [
      {
        id: 'q1',
        title: 'Urgent & Important',
        subtitle: 'Do First',
        color: '#E05252',
        defaultPriority: 5,
        defaultDue: today,
        items: q1,
      },
      {
        id: 'q2',
        title: 'Not Urgent & Important',
        subtitle: 'Schedule',
        color: '#F5A623',
        defaultPriority: 3,
        defaultDue: null,
        items: q2,
      },
      {
        id: 'q3',
        title: 'Urgent & Unimportant',
        subtitle: 'Delegate',
        color: '#4772FA',
        defaultPriority: 1,
        defaultDue: today,
        items: q3,
      },
      {
        id: 'q4',
        title: 'Not Urgent & Unimportant',
        subtitle: 'Eliminate / Later',
        color: '#9BA0AD',
        defaultPriority: 0,
        defaultDue: null,
        items: q4,
      },
    ];
  }, [active, today]);

  const handleAdd = async (
    e: React.FormEvent,
    qId: string,
    priority: Priority,
    dueDate: string | null
  ) => {
    e.preventDefault();
    const title = (drafts[qId] || '').trim();
    if (!title) return;
    await createTask({ title, priority, dueDate });
    setDrafts((prev) => ({ ...prev, [qId]: '' }));
  };

  return (
    <div className="flex-1 flex flex-col h-full min-w-0 bg-[var(--tt-bg-main)] p-4 md:p-6 overflow-y-auto pb-20 md:pb-6">
      <div className="mb-4">
        <h1 className="text-lg font-semibold">Eisenhower Matrix</h1>
        <p className="text-xs text-[var(--tt-text-muted)]">
          Prioritize by urgency & importance. Tasks sync automatically with your lists.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1 min-h-0">
        {quadrants.map((q) => (
          <motion.div
            key={q.id}
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col rounded-2xl bg-[var(--tt-bg-card)] border border-[var(--tt-border)] p-3.5 min-h-[240px]"
          >
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: q.color }} />
                <span className="text-sm font-semibold">{q.title}</span>
                <span className="text-[11px] px-1.5 py-0.5 rounded bg-[var(--tt-bg-main)] text-[var(--tt-text-muted)]">
                  {q.subtitle}
                </span>
              </div>
              <span className="text-xs text-[var(--tt-text-muted)] tabular-nums">{q.items.length}</span>
            </div>

            <form
              onSubmit={(e) => void handleAdd(e, q.id, q.defaultPriority, q.defaultDue)}
              className="flex items-center gap-1.5 mb-2"
            >
              <input
                value={drafts[q.id] || ''}
                onChange={(e) => setDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))}
                placeholder={`Add to ${q.subtitle}...`}
                className="flex-1 px-2.5 py-1.5 text-xs rounded-lg bg-[var(--tt-bg-main)] border border-[var(--tt-border)] focus:outline-none focus:border-[#4772FA]"
              />
              <button
                type="submit"
                className="p-1.5 rounded-lg text-white cursor-pointer"
                style={{ backgroundColor: q.color }}
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </form>

            <div className="flex-1 overflow-y-auto space-y-1">
              {q.items.map((t) => (
                <div
                  key={t.id}
                  onClick={() => onSelectTask(t)}
                  className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-[var(--tt-bg-main)] hover:bg-[var(--tt-bg-hover)] cursor-pointer border border-transparent hover:border-[var(--tt-border)]"
                >
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      void toggleTaskComplete(t);
                    }}
                    className="w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 cursor-pointer"
                    style={{ borderColor: q.color }}
                  >
                    {t.status === 1 && <Check className="w-2.5 h-2.5" />}
                  </button>
                  <span className="text-xs flex-1 truncate">{t.title}</span>
                  {t.dueDate && (
                    <span className="text-[10.5px] text-[var(--tt-text-muted)]">{t.dueDate}</span>
                  )}
                </div>
              ))}
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
};
