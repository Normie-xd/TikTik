import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Calendar,
  ChevronDown,
  ChevronRight,
  Clock,
  Cloud,
  CloudOff,
  Columns3,
  Flag,
  List,
  Menu,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  createTask,
  restoreTask,
} from '../hooks/useAppData';
import type { SyncState } from '../sync/syncEngine';
import type { Priority, Task, TaskList } from '../types/models';
import { addDays, getRepeatOccurrences, toDateKey } from '../utils/dates';
import { parseQuickAdd } from '../utils/taskParser';
import type { SelectedFilter } from './Sidebar';
import { TaskRow } from './TaskRow';

interface TaskListPaneProps {
  tasks: Task[];
  lists: TaskList[];
  filter: SelectedFilter;
  selectedTaskId: string | null;
  onSelectTask: (task: Task) => void;
  onOpenMobileSidebar: () => void;
  onStartFocus: (task: Task) => void;
  syncState?: SyncState;
  onSyncNow?: () => void;
  onOpenSearch?: () => void;
  onOpenSettings?: () => void;
}

type SortBy = 'default' | 'due' | 'priority' | 'title';
type ViewMode = 'list' | 'kanban';

export const TaskListPane: React.FC<TaskListPaneProps> = ({
  tasks,
  lists,
  filter,
  selectedTaskId,
  onSelectTask,
  onOpenMobileSidebar,
  onStartFocus,
  syncState,
  onSyncNow,
  onOpenSearch,
  onOpenSettings,
}) => {
  const [quickTitle, setQuickTitle] = useState('');
  const [quickPriority, setQuickPriority] = useState<Priority>(0);
  const [quickDate, setQuickDate] = useState<string | null>(null);
  const [quickStartDate, setQuickStartDate] = useState<string>('');
  const [quickStartTime, setQuickStartTime] = useState<string>('');
  const [quickEndTime, setQuickEndTime] = useState<string>('');
  const [showTimeFrame, setShowTimeFrame] = useState(false);
  const [sortBy, setSortBy] = useState<SortBy>('default');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const listMap = useMemo(() => new Map(lists.map((l) => [l.id, l])), [lists]);
  const today = toDateKey();
  const tomorrow = addDays(today, 1);
  const next7 = addDays(today, 7);

  const viewTitle = useMemo(() => {
    if (filter.kind === 'smart') {
      const map: Record<string, string> = {
        inbox: 'Inbox',
        today: 'Today',
        next7: 'Next 7 Days',
        all: 'All Tasks',
        completed: 'Completed',
        trash: 'Trash',
      };
      return map[filter.view] || 'Tasks';
    }
    if (filter.kind === 'list') {
      return listMap.get(filter.listId)?.name || 'List';
    }
    return `#${filter.tagName}`;
  }, [filter, listMap]);

  const filteredTasks = useMemo(() => {
    let items = tasks;

    if (filter.kind === 'smart') {
      if (filter.view === 'trash') {
        items = items.filter((t) => t.deletedAt !== null);
      } else if (filter.view === 'completed') {
        items = items.filter((t) => !t.deletedAt && t.status === 1);
      } else {
        items = items.filter((t) => !t.deletedAt && t.status === 0);
        if (filter.view === 'inbox') items = items.filter((t) => t.listId === 'inbox');
        else if (filter.view === 'today') items = items.filter((t) => t.dueDate && t.dueDate <= today);
        else if (filter.view === 'next7') items = items.filter((t) => t.dueDate && t.dueDate <= next7);
      }
    } else if (filter.kind === 'list') {
      items = items.filter((t) => !t.deletedAt && t.status === 0 && t.listId === filter.listId);
    } else if (filter.kind === 'tag') {
      items = items.filter((t) => !t.deletedAt && t.status === 0 && t.tags.includes(filter.tagName));
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      items = items.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.notes.toLowerCase().includes(q) ||
          t.tags.some((tg) => tg.toLowerCase().includes(q))
      );
    }

    return [...items].sort((a, b) => {
      if (sortBy === 'priority') return b.priority - a.priority || a.sortOrder - b.sortOrder;
      if (sortBy === 'due') {
        if (!a.dueDate && !b.dueDate) return 0;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return a.dueDate.localeCompare(b.dueDate);
      }
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      return b.sortOrder - a.sortOrder;
    });
  }, [tasks, filter, searchQuery, sortBy, today, next7]);

  const groupedSections = useMemo(() => {
    if (filter.kind === 'smart' && (filter.view === 'completed' || filter.view === 'trash')) {
      return [{ id: 'all', title: viewTitle, items: filteredTasks }];
    }

    const overdue: Task[] = [];
    const todayItems: Task[] = [];
    const tomorrowItems: Task[] = [];
    const laterItems: Task[] = [];
    const noDateItems: Task[] = [];

    for (const t of filteredTasks) {
      if (!t.dueDate) noDateItems.push(t);
      else if (t.dueDate < today) {
        overdue.push(t);
        // If an overdue task repeats and has an occurrence landing on Today, also show Today's occurrence
        if (t.status === 0 && t.repeatRule) {
          const occs = getRepeatOccurrences(t.dueDate, t.repeatRule, 14);
          if (occs.includes(today)) {
            todayItems.push({ ...t, dueDate: today });
          }
        }
      } else if (t.dueDate === today) todayItems.push(t);
      else if (t.dueDate === tomorrow) tomorrowItems.push(t);
      else laterItems.push(t);
    }

    const sections: { id: string; title: string; items: Task[]; accent?: string }[] = [];
    if (overdue.length) sections.push({ id: 'overdue', title: 'Overdue', items: overdue, accent: '#E05252' });
    if (todayItems.length) sections.push({ id: 'today', title: 'Today', items: todayItems, accent: '#4772FA' });
    if (tomorrowItems.length) sections.push({ id: 'tomorrow', title: 'Tomorrow', items: tomorrowItems });
    if (laterItems.length) sections.push({ id: 'upcoming', title: 'Upcoming', items: laterItems });
    if (noDateItems.length) sections.push({ id: 'nodate', title: 'No Date', items: noDateItems });

    return sections;
  }, [filteredTasks, filter, viewTitle, today, tomorrow]);

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    const parsed = parseQuickAdd(quickTitle);
    const defaultDue =
      parsed.dueDate ??
      quickDate ??
      (filter.kind === 'smart' && filter.view === 'today' ? today : null);

    const targetListId = filter.kind === 'list' ? filter.listId : 'inbox';
    const tags = [...parsed.tags];
    if (filter.kind === 'tag' && !tags.includes(filter.tagName)) {
      tags.push(filter.tagName);
    }

    const created = await createTask({
      title: parsed.title || quickTitle.trim(),
      listId: targetListId,
      startDate: quickStartDate || null,
      startTime: quickStartTime || null,
      dueDate: defaultDue,
      dueTime: quickEndTime || parsed.dueTime,
      priority: parsed.priority || quickPriority,
      tags,
    });

    setQuickTitle('');
    setQuickPriority(0);
    setQuickDate(null);
    setQuickStartDate('');
    setQuickStartTime('');
    setQuickEndTime('');
    setShowTimeFrame(false);
    onSelectTask(created);
  };

  const isTrash = filter.kind === 'smart' && filter.view === 'trash';
  const isCompletedView = filter.kind === 'smart' && filter.view === 'completed';

  return (
    <div className="flex-1 flex flex-col h-full min-w-0 w-full overflow-x-hidden bg-[var(--tt-bg-main)]">
      {/* Header */}
      <header className="flex items-center justify-between gap-2 px-4 md:px-6 pt-[max(12px,env(safe-area-inset-top))] pb-3 border-b border-[var(--tt-border)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={onOpenMobileSidebar}
            className="md:hidden p-1.5 -ml-1.5 rounded-lg hover:bg-[var(--tt-bg-hover)] text-[var(--tt-text-secondary)]"
          >
            <Menu className="w-5 h-5" />
          </button>
          <h1 className="text-[18px] font-semibold truncate">{viewTitle}</h1>
          <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--tt-bg-card)] text-[var(--tt-text-muted)] tabular-nums">
            {filteredTasks.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Search input */}
          <div className="relative hidden sm:block">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--tt-text-muted)]" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter..."
              className="w-36 focus:w-48 transition-all pl-8 pr-2.5 py-1 text-xs rounded-lg bg-[var(--tt-bg-card)] border border-[var(--tt-border)] focus:outline-none focus:border-[#4772FA]"
            />
          </div>

          {/* Sort cycle */}
          <button
            onClick={() => {
              const order: SortBy[] = ['default', 'due', 'priority', 'title'];
              setSortBy(order[(order.indexOf(sortBy) + 1) % order.length]);
            }}
            title={`Sort: ${sortBy}`}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs text-[var(--tt-text-secondary)] hover:bg-[var(--tt-bg-hover)] cursor-pointer"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            <span className="hidden sm:inline capitalize">{sortBy}</span>
          </button>

          {/* List / Kanban toggle */}
          {!isTrash && !isCompletedView && (
            <div className="flex items-center rounded-lg bg-[var(--tt-bg-card)] p-0.5 border border-[var(--tt-border)]">
              <button
                onClick={() => setViewMode('list')}
                className={`p-1 rounded-md cursor-pointer ${
                  viewMode === 'list' ? 'bg-[var(--tt-bg-main)] text-[#4772FA] shadow-xs' : 'text-[var(--tt-text-muted)]'
                }`}
                title="List View"
              >
                <List className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setViewMode('kanban')}
                className={`p-1 rounded-md cursor-pointer ${
                  viewMode === 'kanban' ? 'bg-[var(--tt-bg-main)] text-[#4772FA] shadow-xs' : 'text-[var(--tt-text-muted)]'
                }`}
                title="Kanban Board"
              >
                <Columns3 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Mobile Search, Sync & Settings */}
          <div className="flex md:hidden items-center gap-0.5 ml-0.5">
            {onOpenSearch && (
              <button
                onClick={onOpenSearch}
                className="p-1.5 rounded-lg text-[var(--tt-text-secondary)] hover:bg-[var(--tt-bg-hover)]"
                title="Search"
              >
                <Search className="w-4 h-4" />
              </button>
            )}
            {onSyncNow && syncState && (
              <button
                onClick={onSyncNow}
                className="relative p-1.5 rounded-lg hover:bg-[var(--tt-bg-hover)]"
                title="Sync Now"
              >
                {syncState.status === 'syncing' ? (
                  <RefreshCw className="w-4 h-4 text-[#4772FA] animate-spin" />
                ) : syncState.status === 'synced' ? (
                  <Cloud className="w-4 h-4 text-emerald-500" />
                ) : (
                  <CloudOff className="w-4 h-4 text-amber-500" />
                )}
                {syncState.pendingCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-amber-500" />
                )}
              </button>
            )}
            {onOpenSettings && (
              <button
                onClick={onOpenSettings}
                className="p-1.5 rounded-lg text-[var(--tt-text-secondary)] hover:bg-[var(--tt-bg-hover)]"
                title="Settings"
              >
                <Settings className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Quick Add Bar */}
      {!isTrash && !isCompletedView && (
        <form onSubmit={handleQuickAdd} className="px-4 md:px-6 pt-3 pb-2">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--tt-bg-card)] border border-[var(--tt-border)] focus-within:border-[#4772FA] focus-within:ring-2 focus-within:ring-[#4772FA]/15 transition-all min-w-0">
            <Plus className="w-4 h-4 text-[#4772FA] shrink-0" />
            <input
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder={`Add task to "${viewTitle}"...`}
              className="flex-1 min-w-0 bg-transparent text-[14px] focus:outline-none placeholder:text-[var(--tt-text-muted)]"
            />
            <div className="flex items-center gap-1 shrink-0">
              <label className="relative p-1 rounded hover:bg-[var(--tt-bg-hover)] cursor-pointer" title="Due Date">
                <Calendar className={`w-3.5 h-3.5 ${quickDate ? 'text-[#4772FA]' : 'text-[var(--tt-text-muted)]'}`} />
                <input
                  type="date"
                  value={quickDate || ''}
                  onChange={(e) => setQuickDate(e.target.value || null)}
                  className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                />
              </label>
              <button
                type="button"
                onClick={() => setShowTimeFrame((v) => !v)}
                title="Allocate Time Frame (Start → Finish)"
                className={`p-1 rounded hover:bg-[var(--tt-bg-hover)] cursor-pointer ${
                  showTimeFrame || quickStartDate || quickStartTime || quickEndTime
                    ? 'text-[#4772FA]'
                    : 'text-[var(--tt-text-muted)]'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const next: Record<number, Priority> = { 0: 5, 5: 3, 3: 1, 1: 0 };
                  setQuickPriority(next[quickPriority]);
                }}
                title="Cycle Priority"
                className="p-1 rounded hover:bg-[var(--tt-bg-hover)] cursor-pointer"
              >
                <Flag
                  className="w-3.5 h-3.5"
                  style={{
                    color:
                      quickPriority === 5
                        ? '#E05252'
                        : quickPriority === 3
                          ? '#F5A623'
                          : quickPriority === 1
                            ? '#4772FA'
                            : 'var(--tt-text-muted)',
                  }}
                />
              </button>
            </div>
          </div>

          {showTimeFrame && (
            <div className="mt-2 p-2.5 rounded-xl bg-[var(--tt-bg-card)] border border-[var(--tt-border)] grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[11px] font-medium text-[var(--tt-text-muted)] w-11 shrink-0">Start:</span>
                <input
                  type="date"
                  value={quickStartDate}
                  onChange={(e) => setQuickStartDate(e.target.value)}
                  className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-[var(--tt-bg-main)] border border-[var(--tt-border)] focus:outline-none"
                />
                <input
                  type="time"
                  value={quickStartTime}
                  onChange={(e) => setQuickStartTime(e.target.value)}
                  className="w-24 px-2 py-1 rounded-lg bg-[var(--tt-bg-main)] border border-[var(--tt-border)] focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[11px] font-medium text-[var(--tt-text-muted)] w-11 shrink-0">Finish:</span>
                <input
                  type="date"
                  value={quickDate || ''}
                  onChange={(e) => setQuickDate(e.target.value || null)}
                  className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-[var(--tt-bg-main)] border border-[var(--tt-border)] focus:outline-none"
                />
                <input
                  type="time"
                  value={quickEndTime}
                  onChange={(e) => setQuickEndTime(e.target.value)}
                  className="w-24 px-2 py-1 rounded-lg bg-[var(--tt-bg-main)] border border-[var(--tt-border)] focus:outline-none"
                />
              </div>
            </div>
          )}
        </form>
      )}

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto px-3 md:px-5 pb-20 md:pb-6">
        {viewMode === 'kanban' && !isTrash && !isCompletedView ? (
          <div className="flex gap-3 h-full overflow-x-auto py-2">
            {[
              { title: 'High Priority', items: filteredTasks.filter((t) => t.priority === 5), color: '#E05252' },
              { title: 'Medium Priority', items: filteredTasks.filter((t) => t.priority === 3), color: '#F5A623' },
              { title: 'Low Priority', items: filteredTasks.filter((t) => t.priority === 1), color: '#4772FA' },
              { title: 'No Priority', items: filteredTasks.filter((t) => t.priority === 0), color: '#9BA0AD' },
            ].map((col) => (
              <div
                key={col.title}
                className="w-72 shrink-0 flex flex-col rounded-xl bg-[var(--tt-bg-card)] border border-[var(--tt-border)] p-2.5"
              >
                <div className="flex items-center justify-between px-2 py-1.5 mb-2">
                  <span className="flex items-center gap-2 text-xs font-semibold">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: col.color }} />
                    {col.title}
                  </span>
                  <span className="text-[11px] text-[var(--tt-text-muted)]">{col.items.length}</span>
                </div>
                <div className="flex-1 overflow-y-auto space-y-1">
                  {col.items.map((t) => (
                    <TaskRow
                      key={t.id}
                      task={t}
                      list={listMap.get(t.listId)}
                      selected={t.id === selectedTaskId}
                      onSelect={onSelectTask}
                      onStartFocus={onStartFocus}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-4 pt-1">
            {filteredTasks.length === 0 && (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="w-12 h-12 rounded-2xl bg-[#4772FA]/10 text-[#4772FA] flex items-center justify-center mb-3">
                  <List className="w-6 h-6" />
                </div>
                <p className="text-sm font-medium text-[var(--tt-text-secondary)]">No tasks in {viewTitle}</p>
                <p className="text-xs text-[var(--tt-text-muted)] mt-1">
                  Type above to add one—works offline too.
                </p>
              </div>
            )}

            {groupedSections.map((section) => {
              const collapsed = !!collapsedGroups[section.id];
              return (
                <div key={section.id}>
                  {groupedSections.length > 1 && (
                    <button
                      onClick={() =>
                        setCollapsedGroups((prev) => ({ ...prev, [section.id]: !prev[section.id] }))
                      }
                      className="flex items-center gap-1.5 px-2 py-1 text-xs font-semibold text-[var(--tt-text-secondary)] hover:text-[var(--tt-text)] cursor-pointer"
                      style={section.accent ? { color: section.accent } : undefined}
                    >
                      {collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      <span>{section.title}</span>
                      <span className="text-[11px] opacity-65 tabular-nums">{section.items.length}</span>
                    </button>
                  )}

                  <AnimatePresence initial={false}>
                    {!collapsed && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="space-y-0.5 mt-0.5"
                      >
                        {section.items.map((task) =>
                          isTrash ? (
                            <div
                              key={task.id}
                              className="flex items-center justify-between px-3.5 py-2.5 rounded-xl hover:bg-[var(--tt-bg-hover)]"
                            >
                              <span className="text-sm text-[var(--tt-text-secondary)] truncate">{task.title}</span>
                              <button
                                onClick={() => void restoreTask(task)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-[var(--tt-bg-card)] hover:text-[#4772FA] cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" /> Restore
                              </button>
                            </div>
                          ) : (
                            <TaskRow
                              key={`${section.id}-${task.id}`}
                              task={task}
                              list={listMap.get(task.listId)}
                              selected={task.id === selectedTaskId}
                              onSelect={onSelectTask}
                              onStartFocus={onStartFocus}
                            />
                          )
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
