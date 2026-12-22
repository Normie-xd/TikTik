import { useLiveQuery } from 'dexie-react-hooks';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db/indexedDb';
import { enqueueMutation } from '../sync/syncEngine';
import type {
  FocusSession,
  Habit,
  HabitLog,
  Priority,
  Subtask,
  Tag,
  Task,
  TaskList,
} from '../types/models';
import { nextRepeatDate } from '../utils/dates';

export function useAppData() {
  const lists = useLiveQuery(
    () => db.lists.filter((l) => !l.deletedAt && !l.isArchived).sortBy('sortOrder'),
    [],
    [] as TaskList[]
  );

  const tags = useLiveQuery(
    () => db.tags.filter((t) => !t.deletedAt).sortBy('name'),
    [],
    [] as Tag[]
  );

  const allTasks = useLiveQuery(() => db.tasks.toArray(), [], [] as Task[]);

  const habits = useLiveQuery(
    () => db.habits.filter((h) => !h.deletedAt && !h.archived).sortBy('createdAt'),
    [],
    [] as Habit[]
  );

  const habitLogs = useLiveQuery(
    () => db.habitLogs.filter((l) => !l.deletedAt).toArray(),
    [],
    [] as HabitLog[]
  );

  const focusSessions = useLiveQuery(
    () => db.focusSessions.filter((s) => !s.deletedAt).reverse().sortBy('startedAt'),
    [],
    [] as FocusSession[]
  );

  return { lists, tags, allTasks, habits, habitLogs, focusSessions };
}

export async function createTask(input: {
  title: string;
  listId?: string;
  startDate?: string | null;
  startTime?: string | null;
  dueDate?: string | null;
  dueTime?: string | null;
  priority?: Priority;
  tags?: string[];
  notes?: string;
  repeatRule?: string | null;
}): Promise<Task> {
  const now = Date.now();
  const task: Task = {
    id: uuidv4(),
    listId: input.listId || 'inbox',
    title: input.title.trim(),
    notes: input.notes || '',
    status: 0,
    priority: input.priority ?? 0,
    startDate: input.startDate ?? null,
    startTime: input.startTime ?? null,
    dueDate: input.dueDate ?? null,
    dueTime: input.dueTime ?? null,
    reminderAt: null,
    repeatRule: input.repeatRule ?? null,
    isAllDay: !input.dueTime && !input.startTime,
    sortOrder: now,
    completedAt: null,
    focusMinutes: 0,
    tags: input.tags || [],
    subtasks: [],
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };

  // Auto-create any #tags that don't exist yet
  for (const tagName of task.tags) {
    const existing = await db.tags.filter((t) => !t.deletedAt && t.name.toLowerCase() === tagName.toLowerCase()).first();
    if (!existing) {
      await createTag(tagName, '#4772FA');
    }
  }

  await enqueueMutation('tasks', task);
  return task;
}

export async function updateTask(task: Task, patch: Partial<Task>): Promise<Task> {
  const updated: Task = {
    ...task,
    ...patch,
    updatedAt: Date.now(),
  };
  await enqueueMutation('tasks', updated);
  return updated;
}

export async function toggleTaskComplete(task: Task): Promise<void> {
  const now = Date.now();
  const completing = task.status === 0;

  if (completing && task.repeatRule && task.dueDate) {
    // TickTick behavior: complete current occurrence or advance due date for recurring task
    const nextDate = nextRepeatDate(task.dueDate, task.repeatRule);
    await enqueueMutation('tasks', {
      ...task,
      dueDate: nextDate,
      updatedAt: now,
    });
    // Also log a completed copy in history
    await enqueueMutation('tasks', {
      ...task,
      id: uuidv4(),
      repeatRule: null,
      status: 1,
      completedAt: now,
      createdAt: now,
      updatedAt: now,
    });
    return;
  }

  await enqueueMutation('tasks', {
    ...task,
    status: completing ? 1 : 0,
    completedAt: completing ? now : null,
    updatedAt: now,
  });
}

export async function softDeleteTask(task: Task): Promise<void> {
  await enqueueMutation('tasks', {
    ...task,
    deletedAt: Date.now(),
    updatedAt: Date.now(),
  });
}

export async function restoreTask(task: Task): Promise<void> {
  await enqueueMutation('tasks', {
    ...task,
    deletedAt: null,
    updatedAt: Date.now(),
  });
}

export async function addSubtask(task: Task, title: string): Promise<Task> {
  const sub: Subtask = {
    id: uuidv4(),
    title: title.trim(),
    completed: false,
    sortOrder: task.subtasks.length,
  };
  return updateTask(task, { subtasks: [...task.subtasks, sub] });
}

export async function createList(name: string, color = '#4772FA', icon = 'list'): Promise<TaskList> {
  const now = Date.now();
  const list: TaskList = {
    id: uuidv4(),
    name: name.trim(),
    color,
    icon,
    sortOrder: now,
    isArchived: false,
    updatedAt: now,
    deletedAt: null,
  };
  await enqueueMutation('lists', list);
  return list;
}

export async function deleteList(list: TaskList): Promise<void> {
  const now = Date.now();
  await enqueueMutation('lists', { ...list, deletedAt: now, updatedAt: now });
}

export async function createTag(name: string, color = '#4772FA'): Promise<Tag> {
  const tag: Tag = {
    id: uuidv4(),
    name: name.trim(),
    color,
    updatedAt: Date.now(),
    deletedAt: null,
  };
  await enqueueMutation('tags', tag);
  return tag;
}

export async function createHabit(input: {
  name: string;
  color: string;
  icon: string;
  goalCount?: number;
  reminderTime?: string | null;
}): Promise<Habit> {
  const now = Date.now();
  const habit: Habit = {
    id: uuidv4(),
    name: input.name.trim(),
    icon: input.icon,
    color: input.color,
    frequency: 'daily',
    targetDays: [0, 1, 2, 3, 4, 5, 6],
    goalCount: input.goalCount ?? 1,
    reminderTime: input.reminderTime ?? null,
    archived: false,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
  await enqueueMutation('habits', habit);
  return habit;
}

export async function toggleHabitCheckin(habit: Habit, date: string, existing?: HabitLog): Promise<void> {
  const now = Date.now();
  if (existing) {
    const nextCompleted = !existing.completed;
    await enqueueMutation('habitLogs', {
      ...existing,
      completed: nextCompleted,
      count: nextCompleted ? habit.goalCount : 0,
      updatedAt: now,
    });
  } else {
    const log: HabitLog = {
      id: uuidv4(),
      habitId: habit.id,
      date,
      count: habit.goalCount,
      completed: true,
      note: '',
      updatedAt: now,
      deletedAt: null,
    };
    await enqueueMutation('habitLogs', log);
  }
}

export async function deleteHabit(habit: Habit): Promise<void> {
  const now = Date.now();
  await enqueueMutation('habits', { ...habit, deletedAt: now, updatedAt: now });
}

export async function recordFocusSession(input: {
  taskId: string | null;
  taskTitle: string;
  mode: 'pomodoro' | 'stopwatch';
  durationMinutes: number;
  startedAt: number;
  endedAt: number;
}): Promise<void> {
  const now = Date.now();
  const session: FocusSession = {
    id: uuidv4(),
    taskId: input.taskId,
    taskTitle: input.taskTitle || 'Focus Session',
    mode: input.mode,
    durationMinutes: input.durationMinutes,
    startedAt: input.startedAt,
    endedAt: input.endedAt,
    updatedAt: now,
    deletedAt: null,
  };
  await enqueueMutation('focusSessions', session);

  if (input.taskId) {
    const task = await db.tasks.get(input.taskId);
    if (task) {
      await updateTask(task, { focusMinutes: (task.focusMinutes || 0) + input.durationMinutes });
    }
  }
}
