import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { createTask, toggleTaskComplete } from '../hooks/useAppData';
import type { Task } from '../types/models';
import { toDateKey } from '../utils/dates';
import { priorityColor } from './TaskRow';

interface CalendarViewProps {
  tasks: Task[];
  onSelectTask: (task: Task) => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({ tasks, onSelectTask }) => {
  const [cursor, setCursor] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState(() => toDateKey());
  const [quickTitle, setQuickTitle] = useState('');

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const todayKey = toDateKey();

  const days = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const gridStart = new Date(year, month, 1 - startOffset);
    const list: { date: Date; key: string; inMonth: boolean }[] = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      list.push({ date: d, key: toDateKey(d), inMonth: d.getMonth() === month });
    }
    return list;
  }, [year, month]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const t of tasks) {
      if (t.deletedAt || !t.dueDate) continue;
      const arr = map.get(t.dueDate) || [];
      arr.push(t);
      map.set(t.dueDate, arr);
    }
    return map;
  }, [tasks]);

  const selectedDayTasks = tasksByDate.get(selectedDay) || [];

  const handleAddOnDay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    await createTask({ title: quickTitle.trim(), dueDate: selectedDay });
    setQuickTitle('');
  };

  return (
    <div className="flex-1 flex flex-col md:flex-row h-full min-w-0 bg-[var(--tt-bg-main)] pb-14 md:pb-0">
      {/* Calendar Grid */}
      <div className="flex-1 flex flex-col min-w-0 p-4 md:p-6 overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-semibold">
              {cursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
            </h1>
            <button
              onClick={() => {
                const now = new Date();
                setCursor(now);
                setSelectedDay(toDateKey(now));
              }}
              className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--tt-bg-card)] border border-[var(--tt-border)] hover:border-[#4772FA] cursor-pointer"
            >
              Today
            </button>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setCursor(new Date(year, month - 1, 1))}
              className="p-1.5 rounded-lg hover:bg-[var(--tt-bg-hover)] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => setCursor(new Date(year, month + 1, 1))}
              className="p-1.5 rounded-lg hover:bg-[var(--tt-bg-hover)] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-[var(--tt-text-muted)] pb-2">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d}>{d}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 flex-1 border-t border-l border-[var(--tt-border)] rounded-xl overflow-hidden">
          {days.map((d) => {
            const dayTasks = (tasksByDate.get(d.key) || []).filter((t) => t.status === 0);
            const isToday = d.key === todayKey;
            const isSelected = d.key === selectedDay;
            return (
              <div
                key={d.key}
                onClick={() => setSelectedDay(d.key)}
                className={`min-h-[76px] md:min-h-[96px] p-1.5 border-r border-b border-[var(--tt-border)] cursor-pointer transition-colors ${
                  isSelected ? 'bg-[#4772FA]/8' : 'hover:bg-[var(--tt-bg-hover)]'
                } ${!d.inMonth ? 'opacity-45' : ''}`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span
                    className={`w-6 h-6 rounded-full text-xs flex items-center justify-center font-medium ${
                      isToday ? 'bg-[#4772FA] text-white' : ''
                    }`}
                  >
                    {d.date.getDate()}
                  </span>
                </div>
                <div className="space-y-0.5">
                  {dayTasks.slice(0, 3).map((t) => (
                    <div
                      key={t.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectTask(t);
                      }}
                      className="text-[11px] px-1.5 py-0.5 rounded truncate bg-[var(--tt-bg-card)] border-l-2"
                      style={{ borderLeftColor: priorityColor(t.priority) }}
                    >
                      {t.dueTime ? `${t.dueTime} ` : ''}
                      {t.title}
                    </div>
                  ))}
                  {dayTasks.length > 3 && (
                    <div className="text-[10px] text-[var(--tt-text-muted)] px-1">
                      +{dayTasks.length - 3} more
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Day Agenda Sidebar */}
      <div className="w-full md:w-80 border-t md:border-t-0 md:border-l border-[var(--tt-border)] p-4 flex flex-col bg-[var(--tt-bg-sidebar)]">
        <h2 className="text-sm font-semibold mb-3">{selectedDay}</h2>
        <form onSubmit={handleAddOnDay} className="flex items-center gap-2 mb-3">
          <input
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder="Add task to this day..."
            className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-[var(--tt-bg-main)] border border-[var(--tt-border)] focus:outline-none focus:border-[#4772FA]"
          />
          <button
            type="submit"
            className="p-1.5 rounded-lg bg-[#4772FA] text-white cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </form>
        <div className="flex-1 overflow-y-auto space-y-1.5">
          {selectedDayTasks.length === 0 && (
            <p className="text-xs text-[var(--tt-text-muted)] py-6 text-center">No tasks scheduled</p>
          )}
          {selectedDayTasks.map((t) => (
            <div
              key={t.id}
              onClick={() => onSelectTask(t)}
              className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[var(--tt-bg-main)] border border-[var(--tt-border)] cursor-pointer hover:border-[#4772FA]/50"
            >
              <input
                type="checkbox"
                checked={t.status === 1}
                onChange={() => void toggleTaskComplete(t)}
                onClick={(e) => e.stopPropagation()}
                className="accent-[#4772FA] cursor-pointer"
              />
              <div className="min-w-0 flex-1">
                <p className={`text-xs font-medium truncate ${t.status === 1 ? 'line-through opacity-50' : ''}`}>
                  {t.title}
                </p>
                {t.dueTime && <p className="text-[11px] text-[var(--tt-text-muted)]">{t.dueTime}</p>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
