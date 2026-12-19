import Dexie, { type Table } from 'dexie';
import type {
  FocusSession,
  Habit,
  HabitLog,
  Tag,
  Task,
  TaskList,
} from '../types/models';

export interface OutboxEntry {
  key: string; // `${entityType}:${id}`
  entityType: 'lists' | 'tags' | 'tasks' | 'habits' | 'habitLogs' | 'focusSessions';
  entityId: string;
  payload: unknown;
  updatedAt: number;
}

export interface MetaEntry {
  key: string;
  value: string;
}

class TikTikDB extends Dexie {
  lists!: Table<TaskList, string>;
  tags!: Table<Tag, string>;
  tasks!: Table<Task, string>;
  habits!: Table<Habit, string>;
  habitLogs!: Table<HabitLog, string>;
  focusSessions!: Table<FocusSession, string>;
  outbox!: Table<OutboxEntry, string>;
  meta!: Table<MetaEntry, string>;

  constructor() {
    super('tiktik-local-db');
    this.version(1).stores({
      lists: 'id, sortOrder, updatedAt, deletedAt',
      tags: 'id, name, updatedAt, deletedAt',
      tasks: 'id, listId, status, priority, dueDate, updatedAt, deletedAt',
      habits: 'id, archived, updatedAt, deletedAt',
      habitLogs: 'id, habitId, date, updatedAt, deletedAt',
      focusSessions: 'id, taskId, startedAt, updatedAt, deletedAt',
      outbox: 'key, entityType, updatedAt',
      meta: 'key',
    });
  }
}

export const db = new TikTikDB();

export async function ensureDefaultData() {
  const inbox = await db.lists.get('inbox');
  if (!inbox) {
    const now = Date.now();
    await db.lists.put({
      id: 'inbox',
      name: 'Inbox',
      color: '#4772FA',
      icon: 'inbox',
      sortOrder: 0,
      isArchived: false,
      updatedAt: now,
      deletedAt: null,
    });
  }
}
