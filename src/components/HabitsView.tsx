import React, { useMemo, useState } from 'react';
import { Check, Flame, Plus, Trash2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { createHabit, deleteHabit, toggleHabitCheckin } from '../hooks/useAppData';
import type { Habit, HabitLog } from '../types/models';
import { addDays, toDateKey } from '../utils/dates';

interface HabitsViewProps {
  habits: Habit[];
  habitLogs: HabitLog[];
}

const HABIT_COLORS = ['#4772FA', '#10B981', '#F5A623', '#E05252', '#8B5CF6', '#EC4899'];

export const HabitsView: React.FC<HabitsViewProps> = ({ habits, habitLogs }) => {
  const [name, setName] = useState('');
  const [color, setColor] = useState(HABIT_COLORS[0]);

  const today = toDateKey();
  const last7Days = useMemo(() => {
    const arr: string[] = [];
    for (let i = 6; i >= 0; i--) arr.push(addDays(today, -i));
    return arr;
  }, [today]);

  const logMap = useMemo(() => {
    const m = new Map<string, HabitLog>();
    for (const l of habitLogs) {
      m.set(`${l.habitId}:${l.date}`, l);
    }
    return m;
  }, [habitLogs]);

  const computeStreak = (habitId: string) => {
    let streak = 0;
    let cursor = today;
    while (true) {
      const log = logMap.get(`${habitId}:${cursor}`);
      if (log?.completed) {
        streak++;
        cursor = addDays(cursor, -1);
      } else if (cursor === today) {
        cursor = addDays(cursor, -1);
      } else {
        break;
      }
    }
    return streak;
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await createHabit({ name, color, icon: 'flame' });
    setName('');
  };

  return (
    <div className="flex-1 flex flex-col h-full min-w-0 w-full max-w-full overflow-x-hidden bg-[var(--tt-bg-main)] p-4 md:p-6 overflow-y-auto pb-20 md:pb-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 min-w-0">
        <div className="min-w-0">
          <h1 className="text-lg font-semibold">Habit Tracker</h1>
          <p className="text-xs text-[var(--tt-text-muted)]">Build daily consistency & streaks</p>
        </div>

        <form onSubmit={handleCreate} className="flex flex-wrap items-center gap-2 min-w-0 w-full sm:w-auto">
          <div className="flex items-center gap-1.5 shrink-0">
            {HABIT_COLORS.map((c) => (
              <button
                type="button"
                key={c}
                onClick={() => setColor(c)}
                className={`w-4 h-4 rounded-full cursor-pointer ${
                  color === c ? 'ring-2 ring-offset-1 ring-[#4772FA]' : ''
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="New habit..."
              className="flex-1 min-w-0 px-3 py-1.5 text-xs rounded-xl bg-[var(--tt-bg-card)] border border-[var(--tt-border)] focus:outline-none focus:border-[#4772FA]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#4772FA] text-white text-xs font-medium cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
        </form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {habits.map((h) => {
          const todayLog = logMap.get(`${h.id}:${today}`);
          const checkedToday = !!todayLog?.completed;
          const streak = computeStreak(h.id);

          return (
            <motion.div
              key={h.id}
              layout
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-4 rounded-2xl bg-[var(--tt-bg-card)] border border-[var(--tt-border)] flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    onClick={() => void toggleHabitCheckin(h, today, todayLog)}
                    className="w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0 cursor-pointer transition-transform active:scale-90"
                    style={{
                      backgroundColor: checkedToday ? h.color : 'transparent',
                      border: `2px solid ${h.color}`,
                    }}
                  >
                    {checkedToday && <Check className="w-4 h-4 stroke-[3]" />}
                  </button>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{h.name}</p>
                    <p className="text-[11px] text-[var(--tt-text-muted)] flex items-center gap-1">
                      <Flame className="w-3 h-3 text-amber-500" /> {streak} day streak
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => void deleteHabit(h)}
                  className="p-1 text-[var(--tt-text-muted)] hover:text-red-500 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* 7-day check-in strip */}
              <div className="flex items-center justify-between pt-2 border-t border-[var(--tt-border)]">
                {last7Days.map((d) => {
                  const log = logMap.get(`${h.id}:${d}`);
                  const done = !!log?.completed;
                  const dayLabel = new Date(d + 'T00:00:00').toLocaleDateString(undefined, {
                    weekday: 'narrow',
                  });
                  return (
                    <button
                      key={d}
                      onClick={() => void toggleHabitCheckin(h, d, log)}
                      className="flex flex-col items-center gap-1 cursor-pointer"
                    >
                      <span className="text-[10px] text-[var(--tt-text-muted)]">{dayLabel}</span>
                      <span
                        className="w-5 h-5 rounded-full flex items-center justify-center text-[10px]"
                        style={{
                          backgroundColor: done ? h.color : 'var(--tt-bg-main)',
                          color: done ? '#fff' : 'var(--tt-text-muted)',
                          border: `1px solid ${done ? h.color : 'var(--tt-border)'}`,
                        }}
                      >
                        {done ? '✓' : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          );
        })}
      </div>

      {habits.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Flame className="w-10 h-10 text-amber-500/70 mb-2" />
          <p className="text-sm font-medium text-[var(--tt-text-secondary)]">No habits yet</p>
          <p className="text-xs text-[var(--tt-text-muted)] mt-1">
            Add a daily habit above to start tracking streaks.
          </p>
        </div>
      )}
    </div>
  );
};
