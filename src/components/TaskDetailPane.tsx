import React, { useState } from 'react';
import {
  Calendar,
  Check,
  ChevronDown,
  Clock,
  Flag,
  Folder,
  Hash,
  Plus,
  Repeat,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  addSubtask,
  softDeleteTask,
  toggleTaskComplete,
  updateTask,
} from '../hooks/useAppData';
import type { Priority, Tag, Task, TaskList } from '../types/models';
import { getNextWeekdayDate } from '../utils/dates';
import { priorityColor } from './TaskRow';

interface TaskDetailPaneProps {
  task: Task;
  lists: TaskList[];
  tags: Tag[];
  onClose: () => void;
  onStartFocus: (task: Task) => void;
}

export const TaskDetailPane: React.FC<TaskDetailPaneProps> = ({
  task,
  lists,
  tags,
  onClose,
  onStartFocus,
}) => {
  const [newSubtask, setNewSubtask] = useState('');
  const [newTag, setNewTag] = useState('');
  const [prioOpen, setPrioOpen] = useState(false);

  const PRIORITY_OPTIONS: { value: Priority; label: string; color: string }[] = [
    { value: 5, label: 'High Priority', color: '#E05252' },
    { value: 3, label: 'Medium Priority', color: '#F5A623' },
    { value: 1, label: 'Low Priority', color: '#4772FA' },
    { value: 0, label: 'No Priority', color: 'var(--tt-text-muted)' },
  ];
  const currentPrio = PRIORITY_OPTIONS.find((p) => p.value === task.priority) || PRIORITY_OPTIONS[3];

  const isCompleted = task.status === 1;
  const doneSubs = task.subtasks.filter((s) => s.completed).length;

  const handleAddSubtask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubtask.trim()) return;
    await addSubtask(task, newSubtask);
    setNewSubtask('');
  };

  const handleAddTag = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newTag.trim().replace(/^#/, '');
    if (!clean || task.tags.includes(clean)) {
      setNewTag('');
      return;
    }
    await updateTask(task, { tags: [...task.tags, clean] });
    setNewTag('');
  };

  return (
    <motion.aside
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 24 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className="fixed inset-0 z-40 md:static md:z-auto md:w-[370px] shrink-0 flex flex-col h-full bg-[var(--tt-bg-detail)] border-l border-[var(--tt-border)] safe-top safe-bottom"
    >
      {/* Top Toolbar */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--tt-border)]">
        <div className="flex items-center gap-2">
          <button
            onClick={() => void toggleTaskComplete(task)}
            className="w-5 h-5 rounded-[5px] border-2 flex items-center justify-center cursor-pointer"
            style={{
              borderColor: isCompleted ? '#9ba0ad' : priorityColor(task.priority),
              backgroundColor: isCompleted ? '#9ba0ad' : 'transparent',
            }}
          >
            {isCompleted && <Check className="w-3.5 h-3.5 text-white stroke-[3]" />}
          </button>

          <select
            value={task.listId}
            onChange={(e) => void updateTask(task, { listId: e.target.value })}
            className="text-xs px-2 py-1 rounded-lg bg-[var(--tt-bg-card)] border border-[var(--tt-border)] focus:outline-none cursor-pointer"
          >
            {lists.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => onStartFocus(task)}
            title="Start Focus on this task"
            className="p-1.5 rounded-lg hover:bg-[var(--tt-bg-hover)] text-[var(--tt-text-secondary)] hover:text-[#4772FA] cursor-pointer"
          >
            <Timer className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              void softDeleteTask(task);
              onClose();
            }}
            title="Delete task"
            className="p-1.5 rounded-lg hover:bg-[var(--tt-bg-hover)] text-[var(--tt-text-secondary)] hover:text-red-500 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <button
            onClick={onClose}
            title="Close detail"
            className="p-1.5 rounded-lg hover:bg-[var(--tt-bg-hover)] text-[var(--tt-text-secondary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* Title */}
        <input
          value={task.title}
          onChange={(e) => void updateTask(task, { title: e.target.value })}
          className={`w-full text-[17px] font-semibold bg-transparent focus:outline-none ${
            isCompleted ? 'line-through text-[var(--tt-text-muted)]' : ''
          }`}
          placeholder="Task title"
        />

        {/* Time Frame (Starts → Finishes) & Properties */}
        <div className="space-y-2 text-xs">
          <div className="p-2.5 rounded-xl bg-[var(--tt-bg-card)] border border-[var(--tt-border)] space-y-2">
            <div className="flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span className="text-[11px] font-medium text-[var(--tt-text-muted)] w-11 shrink-0">Starts</span>
              <input
                type="date"
                value={task.startDate || ''}
                onChange={(e) => void updateTask(task, { startDate: e.target.value || null })}
                className="flex-1 min-w-0 bg-transparent focus:outline-none"
              />
              <input
                type="time"
                value={task.startTime || ''}
                onChange={(e) =>
                  void updateTask(task, {
                    startTime: e.target.value || null,
                    isAllDay: !e.target.value && !task.dueTime,
                  })
                }
                className="w-24 bg-transparent focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2 pt-1.5 border-t border-[var(--tt-border)]">
              <Clock className="w-3.5 h-3.5 text-[#4772FA] shrink-0" />
              <span className="text-[11px] font-medium text-[var(--tt-text-muted)] w-11 shrink-0">Finishes</span>
              <input
                type="date"
                value={task.dueDate || ''}
                onChange={(e) => void updateTask(task, { dueDate: e.target.value || null })}
                className="flex-1 min-w-0 bg-transparent focus:outline-none"
              />
              <input
                type="time"
                value={task.dueTime || ''}
                onChange={(e) =>
                  void updateTask(task, {
                    dueTime: e.target.value || null,
                    isAllDay: !e.target.value && !task.startTime,
                  })
                }
                className="w-24 bg-transparent focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">

          <div className="relative">
            <button
              type="button"
              onClick={() => setPrioOpen((o) => !o)}
              className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[var(--tt-bg-card)] border border-[var(--tt-border)] text-[var(--tt-text)] hover:border-[#4772FA]/50 cursor-pointer"
            >
              <span className="flex items-center gap-2 truncate">
                <Flag className="w-3.5 h-3.5 shrink-0" style={{ color: currentPrio.color }} />
                <span className="truncate">{currentPrio.label}</span>
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[var(--tt-text-muted)] shrink-0" />
            </button>
            <AnimatePresence>
              {prioOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.12 }}
                  className="absolute left-0 right-0 top-full mt-1 z-50 rounded-xl bg-[var(--tt-bg-main)] border border-[var(--tt-border-strong)] shadow-lg py-1"
                >
                  {PRIORITY_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        void updateTask(task, { priority: opt.value });
                        setPrioOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-1.5 text-left hover:bg-[var(--tt-bg-hover)] cursor-pointer ${
                        task.priority === opt.value ? 'bg-[var(--tt-bg-active)] font-medium' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2 text-[var(--tt-text)]">
                        <Flag className="w-3.5 h-3.5" style={{ color: opt.color }} />
                        {opt.label}
                      </span>
                      {task.priority === opt.value && <Check className="w-3.5 h-3.5 text-[#4772FA]" />}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-[var(--tt-bg-card)] border border-[var(--tt-border)]">
            <Repeat className="w-3.5 h-3.5 text-purple-500 shrink-0" />
            <select
              value={task.repeatRule || ''}
              onChange={(e) => {
                const rule = e.target.value || null;
                if (rule && rule.startsWith('every-')) {
                  const targetDay = parseInt(rule.slice(6), 10);
                  const nextDate = getNextWeekdayDate(targetDay);
                  void updateTask(task, { repeatRule: rule, dueDate: nextDate });
                } else {
                  void updateTask(task, {
                    repeatRule: rule,
                    dueDate: rule && !task.dueDate ? getNextWeekdayDate(new Date().getDay()) : task.dueDate,
                  });
                }
              }}
              className="w-full bg-[var(--tt-bg-card)] text-[var(--tt-text)] focus:outline-none cursor-pointer"
            >
              <option value="">No Repeat</option>
              <option value="daily">Daily</option>
              <option value="weekdays">Weekdays</option>
              <option value="weekly">Weekly</option>
              <option value="every-1">Every Monday</option>
              <option value="every-2">Every Tuesday</option>
              <option value="every-3">Every Wednesday</option>
              <option value="every-4">Every Thursday</option>
              <option value="every-5">Every Friday</option>
              <option value="every-6">Every Saturday</option>
              <option value="every-0">Every Sunday</option>
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
            </select>
          </div>
          </div>
        </div>

        {/* Notes / Description */}
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tt-text-muted)] block mb-1.5">
            Notes
          </label>
          <textarea
            value={task.notes}
            onChange={(e) => void updateTask(task, { notes: e.target.value })}
            rows={5}
            placeholder="Write markdown notes, links, or details..."
            className="w-full p-3 rounded-xl text-[13px] leading-relaxed bg-[var(--tt-bg-card)] border border-[var(--tt-border)] focus:outline-none focus:border-[#4772FA] resize-y"
          />
        </div>

        {/* Subtasks */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tt-text-muted)]">
              Subtasks {task.subtasks.length > 0 && `(${doneSubs}/${task.subtasks.length})`}
            </span>
          </div>

          <div className="space-y-1.5 mb-2">
            {task.subtasks.map((sub) => (
              <div
                key={sub.id}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--tt-bg-card)]"
              >
                <button
                  onClick={() => {
                    const updated = task.subtasks.map((s) =>
                      s.id === sub.id ? { ...s, completed: !s.completed } : s
                    );
                    void updateTask(task, { subtasks: updated });
                  }}
                  className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                    sub.completed ? 'bg-[#4772FA] border-[#4772FA]' : 'border-[var(--tt-border-strong)]'
                  }`}
                >
                  {sub.completed && <Check className="w-2.5 h-2.5 text-white stroke-[3]" />}
                </button>
                <span
                  className={`flex-1 text-[13px] ${
                    sub.completed ? 'line-through text-[var(--tt-text-muted)]' : ''
                  }`}
                >
                  {sub.title}
                </span>
                <button
                  onClick={() =>
                    void updateTask(task, {
                      subtasks: task.subtasks.filter((s) => s.id !== sub.id),
                    })
                  }
                  className="text-[var(--tt-text-muted)] hover:text-red-500 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddSubtask} className="flex items-center gap-2">
            <Plus className="w-3.5 h-3.5 text-[#4772FA]" />
            <input
              value={newSubtask}
              onChange={(e) => setNewSubtask(e.target.value)}
              placeholder="Add subtask..."
              className="flex-1 text-xs py-1.5 bg-transparent border-b border-[var(--tt-border)] focus:outline-none focus:border-[#4772FA]"
            />
          </form>
        </div>

        {/* Tags */}
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tt-text-muted)] block mb-2">
            Tags
          </span>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {task.tags.map((tg) => (
              <span
                key={tg}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-[#4772FA]/12 text-[#4772FA]"
              >
                #{tg}
                <button
                  onClick={() =>
                    void updateTask(task, { tags: task.tags.filter((x) => x !== tg) })
                  }
                  className="hover:text-red-500 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
          <form onSubmit={handleAddTag} className="flex items-center gap-1.5">
            <Hash className="w-3.5 h-3.5 text-[var(--tt-text-muted)]" />
            <input
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              list="tiktik-tag-suggestions"
              placeholder="Add tag..."
              className="flex-1 text-xs py-1 bg-transparent border-b border-[var(--tt-border)] focus:outline-none focus:border-[#4772FA]"
            />
            <datalist id="tiktik-tag-suggestions">
              {tags.map((t) => (
                <option key={t.id} value={t.name} />
              ))}
            </datalist>
          </form>
        </div>
      </div>

      {/* Footer Metadata */}
      <div className="px-4 py-2.5 border-t border-[var(--tt-border)] text-[11px] text-[var(--tt-text-muted)] flex items-center justify-between">
        <span className="inline-flex items-center gap-1">
          <Folder className="w-3 h-3" />
          Created {new Date(task.createdAt).toLocaleDateString()}
        </span>
        <span>Updated {new Date(task.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
      </div>
    </motion.aside>
  );
};
