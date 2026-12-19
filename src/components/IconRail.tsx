import React from 'react';
import {
  Calendar,
  CheckSquare,
  Cloud,
  CloudOff,
  Flame,
  LayoutGrid,
  Moon,
  RefreshCw,
  Search,
  Settings,
  Sun,
  Timer,
} from 'lucide-react';
import type { SyncState } from '../sync/syncEngine';
import type { ActiveTab } from '../types/models';

interface IconRailProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  syncState: SyncState;
  onSyncNow: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  onOpenSettings: () => void;
}

const NAV_ITEMS: { id: ActiveTab; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'tasks', label: 'Tasks', shortLabel: 'Tasks', icon: CheckSquare },
  { id: 'calendar', label: 'Calendar', shortLabel: 'Calendar', icon: Calendar },
  { id: 'matrix', label: 'Eisenhower Matrix', shortLabel: 'Matrix', icon: LayoutGrid },
  { id: 'focus', label: 'Focus Timer', shortLabel: 'Focus', icon: Timer },
  { id: 'habits', label: 'Habits', shortLabel: 'Habits', icon: Flame },
];

export const IconRail: React.FC<IconRailProps> = ({
  activeTab,
  onSelectTab,
  syncState,
  onSyncNow,
  theme,
  onToggleTheme,
  onOpenSearch,
  onOpenSettings,
}) => {
  const renderSyncIcon = () => {
    if (syncState.status === 'syncing') {
      return <RefreshCw className="w-4 h-4 text-[#4772FA] animate-spin" />;
    }
    if (syncState.status === 'synced') {
      return <Cloud className="w-4 h-4 text-emerald-500" />;
    }
    return <CloudOff className="w-4 h-4 text-amber-500" />;
  };

  return (
    <>
      {/* Desktop Far-Left Rail */}
      <aside className="hidden md:flex flex-col items-center justify-between w-[52px] shrink-0 py-3 border-r border-[var(--tt-border)] bg-[var(--tt-bg-rail)] select-none">
        <div className="flex flex-col items-center gap-2">
          {/* App Brand Avatar */}
          <div
            className="w-8 h-8 rounded-xl bg-[#4772FA] text-white flex items-center justify-center font-bold text-sm shadow-sm mb-2 cursor-pointer"
            title="TikTik"
            onClick={() => onSelectTab('tasks')}
          >
            T
          </div>

          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                title={item.label}
                className={`relative w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-150 cursor-pointer ${
                  active
                    ? 'bg-[var(--tt-bg-active)] text-[#4772FA]'
                    : 'text-[var(--tt-text-secondary)] hover:bg-[var(--tt-bg-hover)] hover:text-[var(--tt-text)]'
                }`}
              >
                <Icon className="w-[19px] h-[19px]" />
              </button>
            );
          })}
        </div>

        <div className="flex flex-col items-center gap-2">
          <button
            onClick={onSyncNow}
            title={
              syncState.status === 'synced'
                ? 'Synced with Windows server'
                : `Offline (${syncState.pendingCount} pending)`
            }
            className="relative w-9 h-9 rounded-xl flex items-center justify-center hover:bg-[var(--tt-bg-hover)] transition-colors cursor-pointer"
          >
            {renderSyncIcon()}
            {syncState.pendingCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-white text-[10px] font-semibold flex items-center justify-center">
                {syncState.pendingCount}
              </span>
            )}
          </button>

          <button
            onClick={onOpenSearch}
            title="Search (Ctrl+K)"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[var(--tt-text-secondary)] hover:bg-[var(--tt-bg-hover)] hover:text-[var(--tt-text)] transition-colors cursor-pointer"
          >
            <Search className="w-[18px] h-[18px]" />
          </button>

          <button
            onClick={onToggleTheme}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[var(--tt-text-secondary)] hover:bg-[var(--tt-bg-hover)] hover:text-[var(--tt-text)] transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
          </button>

          <button
            onClick={onOpenSettings}
            title="Settings & Sync"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[var(--tt-text-secondary)] hover:bg-[var(--tt-bg-hover)] hover:text-[var(--tt-text)] transition-colors cursor-pointer"
          >
            <Settings className="w-[18px] h-[18px]" />
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Tab Bar (iOS PWA) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 grid grid-cols-5 items-center border-t border-[var(--tt-border)] bg-[var(--tt-bg-sidebar)]/95 backdrop-blur-lg pt-1.5 pb-[max(8px,env(safe-area-inset-bottom))] px-1 select-none">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 rounded-xl transition-colors ${
                active ? 'text-[#4772FA]' : 'text-[var(--tt-text-secondary)]'
              }`}
            >
              <Icon className="w-[20px] h-[20px]" />
              <span className="text-[10px] font-medium leading-tight">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
