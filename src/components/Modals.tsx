import React, { useEffect, useState } from 'react';
import { Bell, CheckCircle2, Cloud, CloudOff, RefreshCw, Search, Server, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { forceFullSync, isTauriEnv, setConfiguredServerUrl, syncNow, type SyncState } from '../sync/syncEngine';
import type { Task } from '../types/models';
import { requestNotificationPermission, sendLocalNotification } from '../utils/notifications';

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
  tasks: Task[];
  onSelectTask: (task: Task) => void;
}

export const SearchModal: React.FC<SearchModalProps> = ({ open, onClose, tasks, onSelectTask }) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const results = tasks
    .filter(
      (t) =>
        !t.deletedAt &&
        query.trim() &&
        (t.title.toLowerCase().includes(query.toLowerCase()) ||
          t.notes.toLowerCase().includes(query.toLowerCase()))
    )
    .slice(0, 12);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-black/45 backdrop-blur-xs"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -10 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-[var(--tt-bg-main)] border border-[var(--tt-border-strong)] shadow-2xl overflow-hidden"
          >
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--tt-border)]">
              <Search className="w-4 h-4 text-[#4772FA]" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search tasks, notes..."
                className="flex-1 bg-transparent text-sm focus:outline-none"
              />
              <button onClick={onClose} className="p-1 text-[var(--tt-text-muted)] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2 space-y-1">
              {query.trim() && results.length === 0 && (
                <p className="text-xs text-[var(--tt-text-muted)] text-center py-8">No matching tasks</p>
              )}
              {results.map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    onSelectTask(t);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[var(--tt-bg-hover)] text-left cursor-pointer"
                >
                  <span className={`text-sm truncate ${t.status === 1 ? 'line-through opacity-50' : ''}`}>
                    {t.title}
                  </span>
                  {t.dueDate && (
                    <span className="text-xs text-[var(--tt-text-muted)] shrink-0 ml-2">{t.dueDate}</span>
                  )}
                </button>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  syncState: SyncState;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  syncState,
  theme,
  onToggleTheme,
}) => {
  const [serverInput, setServerInput] = useState(syncState.serverUrl);
  const [notifStatus, setNotifStatus] = useState<string>('unknown');
  const [lanInfo, setLanInfo] = useState<{ lanUrl?: string; localUrl?: string } | null>(null);

  useEffect(() => {
    setServerInput(syncState.serverUrl);
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotifStatus(Notification.permission);
    }
    if (open && isTauriEnv()) {
      // @ts-expect-error Tauri internals invoke
      window.__TAURI_INTERNALS__?.invoke?.('get_server_info')
        .then((info: { lanUrl?: string; localUrl?: string }) => setLanInfo(info))
        .catch(() => {});
    }
  }, [open, syncState.serverUrl]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[var(--tt-bg-main)] border border-[var(--tt-border-strong)] shadow-2xl p-5 space-y-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Settings & Sync</h2>
              <button onClick={onClose} className="p-1 text-[var(--tt-text-muted)] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Sync Status Card */}
            <div className="p-3.5 rounded-xl bg-[var(--tt-bg-card)] border border-[var(--tt-border)] space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-medium">
                  {syncState.status === 'synced' ? (
                    <Cloud className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <CloudOff className="w-4 h-4 text-amber-500" />
                  )}
                  <span className="capitalize">{syncState.status}</span>
                  {syncState.pendingCount > 0 && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-500">
                      {syncState.pendingCount} queued offline
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => void forceFullSync()}
                    title="Push all local data & pull everything from server"
                    className="px-2 py-1 rounded-lg bg-[var(--tt-bg-main)] border border-[var(--tt-border)] hover:border-[#4772FA] text-[11px] font-medium cursor-pointer"
                  >
                    Full Sync
                  </button>
                  <button
                    onClick={() => void syncNow()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#4772FA] text-white text-xs font-medium cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${syncState.status === 'syncing' ? 'animate-spin' : ''}`} />
                    Sync
                  </button>
                </div>
              </div>
              {syncState.lastSyncAt > 0 && (
                <p className="text-[11px] text-[var(--tt-text-muted)]">
                  Last synced: {new Date(syncState.lastSyncAt).toLocaleString()}
                </p>
              )}
              {lanInfo?.lanUrl && (
                <div className="text-[11px] text-[var(--tt-text-secondary)] pt-1 border-t border-[var(--tt-border)]">
                  <span className="font-medium">Windows LAN Server:</span> <code>{lanInfo.lanUrl}</code>
                </div>
              )}
            </div>

            {/* Server URL */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5 text-[#4772FA]" />
                Sync Server URL (Tailscale HTTPS or LAN)
              </label>
              <div className="flex gap-2">
                <input
                  value={serverInput}
                  onChange={(e) => setServerInput(e.target.value)}
                  placeholder="https://your-pc.tailnet.ts.net"
                  className="flex-1 px-3 py-1.5 text-xs rounded-xl bg-[var(--tt-bg-card)] border border-[var(--tt-border)] focus:outline-none focus:border-[#4772FA]"
                />
                <button
                  onClick={() => void setConfiguredServerUrl(serverInput)}
                  className="px-3 py-1.5 rounded-xl bg-[var(--tt-bg-card)] border border-[var(--tt-border)] hover:border-[#4772FA] text-xs font-medium cursor-pointer"
                >
                  Save
                </button>
              </div>
            </div>

            {/* Notifications & Theme */}
            <div className="flex items-center justify-between pt-2 border-t border-[var(--tt-border)]">
              <div className="flex items-center gap-2 text-xs">
                <Bell className="w-4 h-4 text-[#4772FA]" />
                <span>Notifications: <strong className="capitalize">{notifStatus}</strong></span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={async () => {
                    const perm = await requestNotificationPermission();
                    setNotifStatus(perm);
                    if (perm === 'granted') {
                      await sendLocalNotification('TikTik Notifications Ready', 'Reminders will appear here.');
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#4772FA]/12 text-[#4772FA] text-xs font-medium cursor-pointer"
                >
                  Enable
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[var(--tt-border)]">
              <span className="text-xs font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                Appearance
              </span>
              <button
                onClick={onToggleTheme}
                className="px-3 py-1 rounded-lg bg-[var(--tt-bg-card)] border border-[var(--tt-border)] text-xs font-medium cursor-pointer capitalize"
              >
                {theme} Mode
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
