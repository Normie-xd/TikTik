import { db, type OutboxEntry } from '../db/indexedDb';
import type {
  FocusSession,
  Habit,
  HabitLog,
  SyncPayload,
  Tag,
  Task,
  TaskList,
} from '../types/models';

export type SyncStatus = 'synced' | 'syncing' | 'offline' | 'error';

export interface SyncState {
  status: SyncStatus;
  pendingCount: number;
  lastSyncAt: number;
  serverUrl: string;
  lastError: string | null;
}

type EntityType = OutboxEntry['entityType'];

const listeners = new Set<(state: SyncState) => void>();
let syncInFlight = false;
let currentState: SyncState = {
  status: 'offline',
  pendingCount: 0,
  lastSyncAt: 0,
  serverUrl: getDefaultServerUrl(),
  lastError: null,
};

export function isTauriEnv(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function getDefaultServerUrl(): string {
  if (typeof window === 'undefined') return 'http://127.0.0.1:4772';
  if (isTauriEnv()) return 'http://127.0.0.1:4772';
  return window.location.origin;
}

export async function getConfiguredServerUrl(): Promise<string> {
  const row = await db.meta.get('serverUrl');
  return row?.value || getDefaultServerUrl();
}

export async function setConfiguredServerUrl(url: string): Promise<void> {
  const clean = url.trim().replace(/\/+$/, '');
  await db.meta.put({ key: 'serverUrl', value: clean });
  currentState = { ...currentState, serverUrl: clean || getDefaultServerUrl() };
  notify();
  void syncNow();
}

export function subscribeSyncState(cb: (state: SyncState) => void): () => void {
  listeners.add(cb);
  cb(currentState);
  return () => listeners.delete(cb);
}

function notify() {
  for (const cb of listeners) cb(currentState);
}

async function refreshPendingCount() {
  const count = await db.outbox.count();
  currentState = { ...currentState, pendingCount: count };
  notify();
}

export async function enqueueMutation<T extends { id: string; updatedAt: number }>(
  entityType: EntityType,
  entity: T
): Promise<void> {
  await db.transaction('rw', [db[entityType], db.outbox], async () => {
    // @ts-expect-error Dexie table union typing
    await db[entityType].put(entity);
    await db.outbox.put({
      key: `${entityType}:${entity.id}`,
      entityType,
      entityId: entity.id,
      payload: entity,
      updatedAt: entity.updatedAt,
    });
  });
  await refreshPendingCount();
  void syncNow();
}

async function applyRemoteLWW<T extends { id: string; updatedAt: number }>(
  tableName: EntityType,
  items: T[]
) {
  if (!items.length) return;
  const table = db[tableName];
  for (const item of items) {
    const existing = (await table.get(item.id)) as T | undefined;
    if (!existing || item.updatedAt >= existing.updatedAt) {
      // @ts-expect-error Dexie table union typing
      await table.put(item);
    }
  }
}

export async function syncNow(): Promise<boolean> {
  if (syncInFlight) return false;
  syncInFlight = true;

  try {
    const schemaRow = await db.meta.get('syncSchemaVersion');
    if (schemaRow?.value !== '2') {
      await db.meta.put({ key: 'lastSyncAt', value: '0' });
      await db.meta.put({ key: 'syncSchemaVersion', value: '2' });
    }

    const serverUrl = await getConfiguredServerUrl();
    const lastSyncRow = await db.meta.get('lastSyncAt');
    const since = lastSyncRow ? Number(lastSyncRow.value) || 0 : 0;
    const outboxItems = await db.outbox.toArray();

    currentState = {
      ...currentState,
      status: 'syncing',
      serverUrl,
      pendingCount: outboxItems.length,
    };
    notify();

    const changes: SyncPayload = {
      lists: [],
      tags: [],
      tasks: [],
      habits: [],
      habitLogs: [],
      focusSessions: [],
    };

    const sentTimestamps = new Map<string, number>();
    for (const item of outboxItems) {
      sentTimestamps.set(item.key, item.updatedAt);
      if (item.entityType === 'lists') changes.lists.push(item.payload as TaskList);
      else if (item.entityType === 'tags') changes.tags.push(item.payload as Tag);
      else if (item.entityType === 'tasks') changes.tasks.push(item.payload as Task);
      else if (item.entityType === 'habits') changes.habits.push(item.payload as Habit);
      else if (item.entityType === 'habitLogs') changes.habitLogs.push(item.payload as HabitLog);
      else if (item.entityType === 'focusSessions') changes.focusSessions.push(item.payload as FocusSession);
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);

    const res = await fetch(`${serverUrl}/api/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ since, changes }),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = (await res.json()) as { serverTime: number; changes: SyncPayload };

    await db.transaction(
      'rw',
      [db.lists, db.tags, db.tasks, db.habits, db.habitLogs, db.focusSessions, db.outbox, db.meta],
      async () => {
        await applyRemoteLWW('lists', data.changes.lists || []);
        await applyRemoteLWW('tags', data.changes.tags || []);
        await applyRemoteLWW('tasks', data.changes.tasks || []);
        await applyRemoteLWW('habits', data.changes.habits || []);
        await applyRemoteLWW('habitLogs', data.changes.habitLogs || []);
        await applyRemoteLWW('focusSessions', data.changes.focusSessions || []);

        // Remove only outbox entries that weren't modified again during the sync request
        for (const [key, sentAt] of sentTimestamps.entries()) {
          const current = await db.outbox.get(key);
          if (current && current.updatedAt <= sentAt) {
            await db.outbox.delete(key);
          }
        }

        await db.meta.put({ key: 'lastSyncAt', value: String(data.serverTime) });
      }
    );

    const remaining = await db.outbox.count();
    currentState = {
      status: 'synced',
      pendingCount: remaining,
      lastSyncAt: data.serverTime,
      serverUrl,
      lastError: null,
    };
    notify();
    return true;
  } catch (err) {
    const count = await db.outbox.count();
    currentState = {
      ...currentState,
      status: 'offline',
      pendingCount: count,
      lastError: err instanceof Error ? err.message : 'Server unreachable',
    };
    notify();
    return false;
  } finally {
    syncInFlight = false;
  }
}

export async function forceFullSync(): Promise<boolean> {
  await db.transaction(
    'rw',
    [db.lists, db.tags, db.tasks, db.habits, db.habitLogs, db.focusSessions, db.outbox, db.meta],
    async () => {
      const enqueueAll = async (
        entityType: EntityType,
        rows: { id: string; updatedAt: number }[]
      ) => {
        for (const row of rows) {
          await db.outbox.put({
            key: `${entityType}:${row.id}`,
            entityType,
            entityId: row.id,
            payload: row,
            updatedAt: row.updatedAt,
          });
        }
      };

      await enqueueAll('lists', await db.lists.toArray());
      await enqueueAll('tags', await db.tags.toArray());
      await enqueueAll('tasks', await db.tasks.toArray());
      await enqueueAll('habits', await db.habits.toArray());
      await enqueueAll('habitLogs', await db.habitLogs.toArray());
      await enqueueAll('focusSessions', await db.focusSessions.toArray());
      await db.meta.put({ key: 'lastSyncAt', value: '0' });
    }
  );
  await refreshPendingCount();
  return syncNow();
}

export function startAutoSync() {
  void refreshPendingCount().then(() => syncNow());

  const onWake = () => {
    if (document.visibilityState === 'visible') {
      void syncNow();
    }
  };
  const onOnline = () => void syncNow();
  const onFocus = () => void syncNow();

  window.addEventListener('online', onOnline);
  window.addEventListener('focus', onFocus);
  document.addEventListener('visibilitychange', onWake);
  const timer = window.setInterval(() => void syncNow(), 10000);

  return () => {
    window.removeEventListener('online', onOnline);
    window.removeEventListener('focus', onFocus);
    document.removeEventListener('visibilitychange', onWake);
    window.clearInterval(timer);
  };
}
