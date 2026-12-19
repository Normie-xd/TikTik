import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { CalendarView } from './components/CalendarView';
import { FocusView } from './components/FocusView';
import { HabitsView } from './components/HabitsView';
import { IconRail } from './components/IconRail';
import { MatrixView } from './components/MatrixView';
import { SearchModal, SettingsModal } from './components/Modals';
import { Sidebar, type SelectedFilter } from './components/Sidebar';
import { TaskDetailPane } from './components/TaskDetailPane';
import { TaskListPane } from './components/TaskListPane';
import { ensureDefaultData } from './db/indexedDb';
import { useAppData } from './hooks/useAppData';
import { startAutoSync, subscribeSyncState, syncNow, type SyncState } from './sync/syncEngine';
import type { ActiveTab, Task } from './types/models';
import { checkDueReminders } from './utils/notifications';

export default function App() {
  const { lists, tags, allTasks, habits, habitLogs, focusSessions } = useAppData();

  const [activeTab, setActiveTab] = useState<ActiveTab>('tasks');
  const [filter, setFilter] = useState<SelectedFilter>({ kind: 'smart', view: 'today' });
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [focusTask, setFocusTask] = useState<Task | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('tiktik-theme');
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const [syncState, setSyncState] = useState<SyncState>({
    status: 'offline',
    pendingCount: 0,
    lastSyncAt: 0,
    serverUrl: '',
    lastError: null,
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('tiktik-theme', theme);
  }, [theme]);

  useEffect(() => {
    void ensureDefaultData();
    const unsubSync = subscribeSyncState(setSyncState);
    const stopAuto = startAutoSync();
    return () => {
      unsubSync();
      stopAuto();
    };
  }, []);

  // Check due reminders every 20 seconds
  useEffect(() => {
    const id = window.setInterval(() => checkDueReminders(allTasks), 20000);
    return () => window.clearInterval(id);
  }, [allTasks]);

  // Ctrl+K global search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const selectedTask = useMemo(
    () => allTasks.find((t) => t.id === selectedTaskId && !t.deletedAt) || null,
    [allTasks, selectedTaskId]
  );

  const handleStartFocus = (task: Task) => {
    setFocusTask(task);
    setActiveTab('focus');
  };

  return (
    <div className="flex h-full w-full overflow-hidden bg-[var(--tt-bg-main)] text-[var(--tt-text)]">
      <IconRail
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        syncState={syncState}
        onSyncNow={() => void syncNow()}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {activeTab === 'tasks' && (
        <>
          <Sidebar
            lists={lists}
            tags={tags}
            tasks={allTasks}
            selected={filter}
            onSelect={(f) => {
              setFilter(f);
              setSelectedTaskId(null);
            }}
            mobileOpen={mobileSidebarOpen}
            onCloseMobile={() => setMobileSidebarOpen(false)}
          />

          <TaskListPane
            tasks={allTasks}
            lists={lists}
            filter={filter}
            selectedTaskId={selectedTaskId}
            onSelectTask={(t) => setSelectedTaskId(t.id)}
            onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
            onStartFocus={handleStartFocus}
          />
        </>
      )}

      {activeTab === 'calendar' && (
        <CalendarView tasks={allTasks} onSelectTask={(t) => setSelectedTaskId(t.id)} />
      )}

      {activeTab === 'matrix' && (
        <MatrixView tasks={allTasks} onSelectTask={(t) => setSelectedTaskId(t.id)} />
      )}

      {activeTab === 'focus' && (
        <FocusView tasks={allTasks} sessions={focusSessions} initialTask={focusTask} />
      )}

      {activeTab === 'habits' && <HabitsView habits={habits} habitLogs={habitLogs} />}

      <AnimatePresence>
        {selectedTask && activeTab !== 'focus' && activeTab !== 'habits' && (
          <TaskDetailPane
            task={selectedTask}
            lists={lists}
            tags={tags}
            onClose={() => setSelectedTaskId(null)}
            onStartFocus={handleStartFocus}
          />
        )}
      </AnimatePresence>

      <SearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        tasks={allTasks}
        onSelectTask={(t) => {
          setActiveTab('tasks');
          setSelectedTaskId(t.id);
        }}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        syncState={syncState}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
      />
    </div>
  );
}
