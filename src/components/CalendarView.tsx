import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Grid2x2,
  List,
  Plus,
} from 'lucide-react';
import { createTask, toggleTaskComplete } from '../hooks/useAppData';
import type { Task } from '../types/models';
import { addDays, getRepeatOccurrences, toDateKey } from '../utils/dates';
import { priorityColor } from './TaskRow';

interface CalendarViewProps {
  tasks: Task[];
  onSelectTask: (task: Task) => void;
}

type CalMode = 'day' | 'week' | 'month' | 'year';
type WeekLayout = 'timeline' | 'agenda';
type MonthLayout = 'detailed' | 'compact';

const HOURS = Array.from({ length: 24 }, (_, i) => i);

function formatHour(h: number): string {
  if (h === 0) return '12 AM';
  if (h < 12) return `${h} AM`;
  if (h === 12) return '12 PM';
  return `${h - 12} PM`;
}

function getWeekStart(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - dt.getDay());
  return toDateKey(dt);
}

export const CalendarView: React.FC<CalendarViewProps> = ({ tasks, onSelectTask }) => {
  const [mode, setMode] = useState<CalMode>('month');
  const [weekLayout, setWeekLayout] = useState<WeekLayout>('agenda');
  const [monthLayout, setMonthLayout] = useState<MonthLayout>('detailed');
  const [cursor, setCursor] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState(() => toDateKey());
  const [quickTitle, setQuickTitle] = useState('');
  const [quickTime, setQuickTime] = useState('');

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const todayKey = toDateKey();

  const tasksByDate = useMemo(() => {
    const map = new Map<string, Task[]>();
    const addToDate = (dateKey: string, task: Task) => {
      const arr = map.get(dateKey) || [];
      if (!arr.some((x) => x.id === task.id)) {
        arr.push(task);
        map.set(dateKey, arr);
      }
    };

    for (const t of tasks) {
      if (t.deletedAt || !t.dueDate) continue;
      if (t.status === 0 && t.repeatRule) {
        const occurrences = getRepeatOccurrences(t.dueDate, t.repeatRule, 7);
        for (const occ of occurrences) {
          addToDate(occ, t);
        }
      } else {
        addToDate(t.dueDate, t);
      }
    }
    for (const [, arr] of map) {
      arr.sort((a, b) => {
        if (a.status !== b.status) return a.status - b.status;
        if (a.dueTime && b.dueTime) return a.dueTime.localeCompare(b.dueTime);
        if (a.dueTime) return -1;
        if (b.dueTime) return 1;
        return b.priority - a.priority;
      });
    }
    return map;
  }, [tasks]);

  const monthDays = useMemo(() => {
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

  const weekDays = useMemo(() => {
    const startKey = getWeekStart(selectedDay);
    return Array.from({ length: 7 }, (_, i) => {
      const key = addDays(startKey, i);
      const [y, m, d] = key.split('-').map(Number);
      return { key, date: new Date(y, m - 1, d) };
    });
  }, [selectedDay]);

  const selectedDayTasks = tasksByDate.get(selectedDay) || [];

  const handleSelectDay = (dayKey: string) => {
    setSelectedDay(dayKey);
    const [y, m, d] = dayKey.split('-').map(Number);
    setCursor(new Date(y, m - 1, d));
  };

  const navigate = (dir: -1 | 1) => {
    if (mode === 'day') {
      handleSelectDay(addDays(selectedDay, dir));
    } else if (mode === 'week') {
      handleSelectDay(addDays(selectedDay, dir * 7));
    } else if (mode === 'month') {
      setCursor(new Date(year, month + dir, 1));
    } else {
      setCursor(new Date(year + dir, month, 1));
    }
  };

  const jumpToday = () => {
    const now = new Date();
    setCursor(now);
    setSelectedDay(toDateKey(now));
  };

  const handleAddOnDay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    await createTask({
      title: quickTitle.trim(),
      dueDate: selectedDay,
      dueTime: quickTime || null,
    });
    setQuickTitle('');
    setQuickTime('');
  };

  const headerTitle = useMemo(() => {
    if (mode === 'day') {
      const [y, m, d] = selectedDay.split('-').map(Number);
      return new Date(y, m - 1, d).toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }
    if (mode === 'week') {
      const first = weekDays[0].date;
      const last = weekDays[6].date;
      return `${first.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${last.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
    }
    if (mode === 'year') {
      return String(year);
    }
    return cursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  }, [mode, selectedDay, weekDays, year, cursor]);

  const selectedDayPretty = useMemo(() => {
    const [y, m, d] = selectedDay.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    });
  }, [selectedDay]);

  return (
    <div className="flex-1 flex flex-col md:flex-row h-full min-w-0 w-full overflow-hidden bg-[var(--tt-bg-main)] pb-16 md:pb-0">
      {/* Main Calendar Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 p-3 md:p-5 overflow-hidden">
        {/* Top Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="text-[16px] md:text-lg font-semibold truncate">{headerTitle}</h1>
            <button
              onClick={jumpToday}
              className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--tt-bg-card)] border border-[var(--tt-border)] hover:border-[#4772FA] cursor-pointer shrink-0"
            >
              Today
            </button>
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                onClick={() => navigate(-1)}
                className="p-1.5 rounded-lg hover:bg-[var(--tt-bg-hover)] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => navigate(1)}
                className="p-1.5 rounded-lg hover:bg-[var(--tt-bg-hover)] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Sub-layout switcher for Week / Month */}
            {mode === 'week' && (
              <div className="flex items-center rounded-lg bg-[var(--tt-bg-card)] p-0.5 border border-[var(--tt-border)]">
                <button
                  onClick={() => setWeekLayout('agenda')}
                  title="Agenda Columns"
                  className={`p-1 rounded-md cursor-pointer ${
                    weekLayout === 'agenda' ? 'bg-[var(--tt-bg-main)] text-[#4772FA]' : 'text-[var(--tt-text-muted)]'
                  }`}
                >
                  <Columns3 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setWeekLayout('timeline')}
                  title="Hourly Timeline"
                  className={`p-1 rounded-md cursor-pointer ${
                    weekLayout === 'timeline' ? 'bg-[var(--tt-bg-main)] text-[#4772FA]' : 'text-[var(--tt-text-muted)]'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {mode === 'month' && (
              <div className="flex items-center rounded-lg bg-[var(--tt-bg-card)] p-0.5 border border-[var(--tt-border)]">
                <button
                  onClick={() => setMonthLayout('detailed')}
                  title="Detailed Task Grid"
                  className={`p-1 rounded-md cursor-pointer ${
                    monthLayout === 'detailed' ? 'bg-[var(--tt-bg-main)] text-[#4772FA]' : 'text-[var(--tt-text-muted)]'
                  }`}
                >
                  <Grid2x2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setMonthLayout('compact')}
                  title="Compact Dot Grid"
                  className={`p-1 rounded-md cursor-pointer ${
                    monthLayout === 'compact' ? 'bg-[var(--tt-bg-main)] text-[#4772FA]' : 'text-[var(--tt-text-muted)]'
                  }`}
                >
                  <CalendarIcon className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Day / Week / Month / Year Mode Switcher */}
            <div className="flex items-center rounded-xl bg-[var(--tt-bg-card)] p-0.5 border border-[var(--tt-border)] text-xs">
              {(['day', 'week', 'month', 'year'] as CalMode[]).map((m) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={`px-2.5 py-1 rounded-lg capitalize font-medium cursor-pointer transition-colors ${
                    mode === m
                      ? 'bg-[#4772FA] text-white shadow-xs'
                      : 'text-[var(--tt-text-secondary)] hover:text-[var(--tt-text)]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* DAY VIEW */}
        {mode === 'day' && (
          <div className="flex-1 flex flex-col min-h-0 overflow-y-auto border border-[var(--tt-border)] rounded-xl">
            {/* All-day tasks */}
            <div className="p-2.5 border-b border-[var(--tt-border)] bg-[var(--tt-bg-card)]/60">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tt-text-muted)]">
                All Day
              </span>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {selectedDayTasks
                  .filter((t) => !t.dueTime)
                  .map((t) => (
                    <button
                      key={t.id}
                      onClick={() => onSelectTask(t)}
                      className="text-xs px-2.5 py-1 rounded-lg bg-[var(--tt-bg-main)] border-l-2 border border-[var(--tt-border)] cursor-pointer truncate max-w-xs"
                      style={{ borderLeftColor: priorityColor(t.priority) }}
                    >
                      {t.title}
                    </button>
                  ))}
                {selectedDayTasks.filter((t) => !t.dueTime).length === 0 && (
                  <span className="text-xs text-[var(--tt-text-muted)]">No all-day tasks</span>
                )}
              </div>
            </div>

            {/* Hourly slots */}
            <div className="divide-y divide-[var(--tt-border)]">
              {HOURS.map((h) => {
                const prefix = `${String(h).padStart(2, '0')}:`;
                const hourTasks = selectedDayTasks.filter((t) => t.dueTime?.startsWith(prefix));
                return (
                  <div
                    key={h}
                    onClick={() => setQuickTime(`${prefix}00`)}
                    className="flex min-h-[48px] hover:bg-[var(--tt-bg-hover)] cursor-pointer"
                  >
                    <div className="w-16 shrink-0 px-2 py-2 text-[11px] text-[var(--tt-text-muted)] text-right border-r border-[var(--tt-border)]">
                      {formatHour(h)}
                    </div>
                    <div className="flex-1 p-1.5 space-y-1">
                      {hourTasks.map((t) => (
                        <div
                          key={t.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectTask(t);
                          }}
                          className="text-xs px-2.5 py-1 rounded-lg bg-[#4772FA]/12 border-l-2 text-[var(--tt-text)]"
                          style={{ borderLeftColor: priorityColor(t.priority) }}
                        >
                          <span className="font-medium mr-1.5">{t.dueTime}</span>
                          <span className={t.status === 1 ? 'line-through opacity-50' : ''}>{t.title}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* WEEK VIEW */}
        {mode === 'week' && weekLayout === 'agenda' && (
          <div className="flex-1 grid grid-cols-1 sm:grid-cols-7 gap-2 min-h-0 overflow-y-auto">
            {weekDays.map((wd) => {
              const dayItems = tasksByDate.get(wd.key) || [];
              const isToday = wd.key === todayKey;
              const isSel = wd.key === selectedDay;
              return (
                <div
                  key={wd.key}
                  onClick={() => handleSelectDay(wd.key)}
                  className={`flex flex-col rounded-xl border p-2 cursor-pointer transition-colors min-h-[120px] ${
                    isSel
                      ? 'border-[#4772FA] bg-[#4772FA]/5'
                      : 'border-[var(--tt-border)] bg-[var(--tt-bg-card)]/40 hover:bg-[var(--tt-bg-hover)]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-[var(--tt-border)]">
                    <span className="text-[11px] font-medium text-[var(--tt-text-muted)]">
                      {wd.date.toLocaleDateString(undefined, { weekday: 'short' })}
                    </span>
                    <span
                      className={`w-6 h-6 rounded-full text-xs flex items-center justify-center font-semibold ${
                        isToday ? 'bg-[#4772FA] text-white' : ''
                      }`}
                    >
                      {wd.date.getDate()}
                    </span>
                  </div>
                  <div className="space-y-1 flex-1 overflow-y-auto">
                    {dayItems.map((t) => (
                      <div
                        key={t.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectTask(t);
                        }}
                        className={`text-[11px] px-2 py-1 rounded-lg bg-[var(--tt-bg-main)] border-l-2 truncate ${
                          t.status === 1 ? 'line-through opacity-50' : ''
                        }`}
                        style={{ borderLeftColor: priorityColor(t.priority) }}
                      >
                        {t.dueTime ? `${t.dueTime} ` : ''}
                        {t.title}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {mode === 'week' && weekLayout === 'timeline' && (
          <div className="flex-1 flex flex-col min-h-0 overflow-auto border border-[var(--tt-border)] rounded-xl">
            <div className="grid grid-cols-8 border-b border-[var(--tt-border)] bg-[var(--tt-bg-card)] sticky top-0 z-10 min-w-[640px]">
              <div className="p-2 text-[11px] text-[var(--tt-text-muted)] border-r border-[var(--tt-border)]">
                Time
              </div>
              {weekDays.map((wd) => (
                <button
                  key={wd.key}
                  onClick={() => handleSelectDay(wd.key)}
                  className={`p-2 text-center border-r last:border-r-0 border-[var(--tt-border)] cursor-pointer ${
                    wd.key === selectedDay ? 'bg-[#4772FA]/10 text-[#4772FA]' : ''
                  }`}
                >
                  <div className="text-[10px] uppercase">{wd.date.toLocaleDateString(undefined, { weekday: 'short' })}</div>
                  <div className="text-xs font-semibold">{wd.date.getDate()}</div>
                </button>
              ))}
            </div>
            <div className="divide-y divide-[var(--tt-border)] min-w-[640px]">
              {HOURS.map((h) => {
                const prefix = `${String(h).padStart(2, '0')}:`;
                return (
                  <div key={h} className="grid grid-cols-8 min-h-[42px]">
                    <div className="px-2 py-1.5 text-[10.5px] text-[var(--tt-text-muted)] text-right border-r border-[var(--tt-border)]">
                      {formatHour(h)}
                    </div>
                    {weekDays.map((wd) => {
                      const items = (tasksByDate.get(wd.key) || []).filter((t) =>
                        t.dueTime?.startsWith(prefix)
                      );
                      return (
                        <div
                          key={wd.key}
                          onClick={() => {
                            handleSelectDay(wd.key);
                            setQuickTime(`${prefix}00`);
                          }}
                          className="p-1 border-r last:border-r-0 border-[var(--tt-border)] hover:bg-[var(--tt-bg-hover)] cursor-pointer space-y-0.5"
                        >
                          {items.map((t) => (
                            <div
                              key={t.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectTask(t);
                              }}
                              className="text-[10.5px] px-1.5 py-0.5 rounded bg-[#4772FA]/15 truncate"
                            >
                              {t.title}
                            </div>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* MONTH VIEW */}
        {mode === 'month' && (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-[var(--tt-text-muted)] pb-1.5 shrink-0">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 flex-1 border-t border-l border-[var(--tt-border)] rounded-xl overflow-hidden">
              {monthDays.map((d) => {
                const dayTasks = (tasksByDate.get(d.key) || []).filter((t) => t.status === 0);
                const isToday = d.key === todayKey;
                const isSelected = d.key === selectedDay;
                return (
                  <div
                    key={d.key}
                    onClick={() => handleSelectDay(d.key)}
                    className={`p-1 md:p-1.5 border-r border-b border-[var(--tt-border)] cursor-pointer transition-colors overflow-hidden ${
                      isSelected ? 'bg-[#4772FA]/10' : 'hover:bg-[var(--tt-bg-hover)]'
                    } ${!d.inMonth ? 'opacity-40' : ''}`}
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
                    {monthLayout === 'detailed' ? (
                      <div className="space-y-0.5">
                        {dayTasks.slice(0, 3).map((t) => (
                          <div
                            key={t.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectTask(t);
                            }}
                            className="text-[10.5px] px-1 py-0.5 rounded truncate bg-[var(--tt-bg-card)] border-l-2"
                            style={{ borderLeftColor: priorityColor(t.priority) }}
                          >
                            {t.dueTime ? `${t.dueTime} ` : ''}
                            {t.title}
                          </div>
                        ))}
                        {dayTasks.length > 3 && (
                          <div className="text-[10px] text-[var(--tt-text-muted)] px-1">
                            +{dayTasks.length - 3}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-1 px-1 pt-0.5">
                        {dayTasks.slice(0, 6).map((t) => (
                          <span
                            key={t.id}
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: priorityColor(t.priority) }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* YEAR VIEW */}
        {mode === 'year' && (
          <div className="flex-1 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 pb-2">
            {Array.from({ length: 12 }, (_, mIdx) => {
              const first = new Date(year, mIdx, 1);
              const offset = first.getDay();
              const daysInMonth = new Date(year, mIdx + 1, 0).getDate();
              const cells: (number | null)[] = [
                ...Array(offset).fill(null),
                ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
              ];
              return (
                <div
                  key={mIdx}
                  className="p-3 rounded-xl bg-[var(--tt-bg-card)]/60 border border-[var(--tt-border)]"
                >
                  <button
                    onClick={() => {
                      setCursor(new Date(year, mIdx, 1));
                      setMode('month');
                    }}
                    className="text-xs font-semibold mb-2 hover:text-[#4772FA] cursor-pointer"
                  >
                    {first.toLocaleDateString(undefined, { month: 'long' })}
                  </button>
                  <div className="grid grid-cols-7 gap-0.5 text-center text-[10px] text-[var(--tt-text-muted)] mb-1">
                    {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((w, idx) => (
                      <span key={idx}>{w}</span>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-0.5 text-center">
                    {cells.map((dayNum, idx) => {
                      if (!dayNum) return <span key={idx} />;
                      const key = `${year}-${String(mIdx + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                      const count = (tasksByDate.get(key) || []).filter((t) => t.status === 0).length;
                      const isToday = key === todayKey;
                      const isSel = key === selectedDay;
                      return (
                        <button
                          key={key}
                          onClick={() => handleSelectDay(key)}
                          className={`relative h-6 rounded-md text-[11px] flex items-center justify-center cursor-pointer transition-colors ${
                            isToday
                              ? 'bg-[#4772FA] text-white font-semibold'
                              : isSel
                                ? 'bg-[#4772FA]/20 text-[#4772FA] font-semibold'
                                : 'hover:bg-[var(--tt-bg-hover)]'
                          }`}
                        >
                          {dayNum}
                          {count > 0 && !isToday && (
                            <span className="absolute bottom-0.5 w-1 h-1 rounded-full bg-[#4772FA]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Selected Day Tasks Panel (Always visible on click!) */}
      <div className="w-full md:w-80 max-h-[38vh] md:max-h-none border-t md:border-t-0 md:border-l border-[var(--tt-border)] p-4 flex flex-col bg-[var(--tt-bg-sidebar)] shrink-0">
        <div className="flex items-center justify-between mb-2.5">
          <h2 className="text-sm font-semibold truncate">{selectedDayPretty}</h2>
          <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--tt-bg-main)] text-[var(--tt-text-muted)]">
            {selectedDayTasks.length}
          </span>
        </div>

        <form onSubmit={handleAddOnDay} className="flex items-center gap-1.5 mb-3">
          <input
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder="Add task to this day..."
            className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg bg-[var(--tt-bg-main)] border border-[var(--tt-border)] focus:outline-none focus:border-[#4772FA]"
          />
          <input
            type="time"
            value={quickTime}
            onChange={(e) => setQuickTime(e.target.value)}
            className="w-20 px-1.5 py-1.5 text-[11px] rounded-lg bg-[var(--tt-bg-main)] border border-[var(--tt-border)] focus:outline-none"
            title="Optional time"
          />
          <button type="submit" className="p-1.5 rounded-lg bg-[#4772FA] text-white cursor-pointer shrink-0">
            <Plus className="w-4 h-4" />
          </button>
        </form>

        <div className="flex-1 overflow-y-auto space-y-1.5">
          {selectedDayTasks.length === 0 && (
            <p className="text-xs text-[var(--tt-text-muted)] py-6 text-center">No tasks scheduled for this day</p>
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
