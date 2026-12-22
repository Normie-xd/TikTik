import React from 'react';
import { Check, FileText, ListChecks, Repeat, Timer, Trash2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { softDeleteTask, toggleTaskComplete } from '../hooks/useAppData';
import type { Task, TaskList } from '../types/models';
import { formatTimeFrameLabel } from '../utils/dates';

interface TaskRowProps {
  task: Task;
  list?: TaskList;
  selected: boolean;
  onSelect: (task: Task) => void;
  onStartFocus?: (task: Task) => void;
}

export function priorityColor(priority: number): string {
  switch (priority) {
    case 5:
      return 'var(--tt-prio-high)';
    case 3:
      return 'var(--tt-prio-med)';
    case 1:
      return 'var(--tt-prio-low)';
    default:
      return 'var(--tt-prio-none)';
  }
}

export const TaskRow: React.FC<TaskRowProps> = ({
  task,
  list,
  selected,
  onSelect,
  onStartFocus,
}) => {
  const isCompleted = task.status === 1;
  const { label: dueLabel, isOverdue, isToday } = formatTimeFrameLabel(
    task.startDate,
    task.startTime,
    task.dueDate,
    task.dueTime
  );
  const doneSubs = task.subtasks.filter((s) => s.completed).length;
  const borderCol = priorityColor(task.priority);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -12 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      onClick={() => onSelect(task)}
      className={`group flex items-start gap-3 px-3.5 py-2.5 rounded-xl cursor-pointer transition-colors border ${
        selected
          ? 'bg-[var(--tt-bg-active)] border-[#4772FA]/30'
          : 'bg-transparent border-transparent hover:bg-[var(--tt-bg-hover)]'
      }`}
    >
      {/* TickTick Priority-Colored Circular Checkbox */}
      <motion.button
        whileTap={{ scale: 0.82 }}
        onClick={(e) => {
          e.stopPropagation();
          void toggleTaskComplete(task);
        }}
        className="mt-0.5 w-[18px] h-[18px] rounded-[5px] border-[1.75px] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        style={{
          borderColor: isCompleted ? '#9ba0ad' : borderCol,
          backgroundColor: isCompleted ? '#9ba0ad' : 'transparent',
        }}
        title={isCompleted ? 'Mark incomplete' : 'Complete task'}
      >
        {isCompleted && <Check className="w-3 h-3 text-white stroke-[3]" />}
      </motion.button>

      {/* Main Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`text-[14px] leading-snug break-words ${
              isCompleted ? 'line-through text-[var(--tt-text-muted)]' : 'text-[var(--tt-text)]'
            }`}
          >
            {task.title}
          </span>

          {/* Hover Quick Actions */}
          <div className="hidden md:flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
            {!isCompleted && onStartFocus && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onStartFocus(task);
                }}
                title="Start Focus Timer"
                className="p-1 rounded-md hover:bg-[var(--tt-bg-main)] text-[var(--tt-text-secondary)] hover:text-[#4772FA]"
              >
                <Timer className="w-3.5 h-3.5" />
              </button>
            )}
            {!task.deletedAt && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  void softDeleteTask(task);
                }}
                title="Move to Trash"
                className="p-1 rounded-md hover:bg-[var(--tt-bg-main)] text-[var(--tt-text-secondary)] hover:text-red-500"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Metadata Row */}
        {(dueLabel ||
          task.tags.length > 0 ||
          task.subtasks.length > 0 ||
          task.notes.trim().length > 0 ||
          task.repeatRule ||
          task.focusMinutes > 0 ||
          (list && list.id !== 'inbox')) && (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1 text-[11.5px]">
            {dueLabel && (
              <span
                className={`font-medium ${
                  isCompleted
                    ? 'text-[var(--tt-text-muted)]'
                    : isOverdue
                      ? 'text-[#E05252]'
                      : isToday
                        ? 'text-[#4772FA]'
                        : 'text-[var(--tt-text-secondary)]'
                }`}
              >
                {dueLabel}
              </span>
            )}

            {task.repeatRule && (
              <span className="inline-flex items-center gap-0.5 text-[var(--tt-text-muted)]" title={`Repeats ${task.repeatRule}`}>
                <Repeat className="w-3 h-3" />
              </span>
            )}

            {task.subtasks.length > 0 && (
              <span className="inline-flex items-center gap-1 text-[var(--tt-text-muted)]">
                <ListChecks className="w-3 h-3" />
                {doneSubs}/{task.subtasks.length}
              </span>
            )}

            {task.notes.trim().length > 0 && (
              <span className="inline-flex items-center text-[var(--tt-text-muted)]" title="Has notes">
                <FileText className="w-3 h-3" />
              </span>
            )}

            {task.focusMinutes > 0 && (
              <span className="inline-flex items-center gap-0.5 text-[#4772FA]">
                <Timer className="w-3 h-3" />
                {task.focusMinutes}m
              </span>
            )}

            {task.tags.map((tag) => (
              <span
                key={tag}
                className="px-1.5 py-0.2 rounded bg-[var(--tt-bg-card)] text-[var(--tt-text-secondary)] border border-[var(--tt-border)]"
              >
                #{tag}
              </span>
            ))}

            {list && list.id !== 'inbox' && (
              <span className="inline-flex items-center gap-1 text-[var(--tt-text-muted)] ml-auto">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: list.color }} />
                {list.name}
              </span>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
};
