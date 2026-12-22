export type Priority = 0 | 1 | 3 | 5; // 0: None, 1: Low, 3: Medium, 5: High

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
  sortOrder: number;
}

export interface TaskList {
  id: string;
  name: string;
  color: string;
  icon: string;
  sortOrder: number;
  isArchived: boolean;
  updatedAt: number;
  deletedAt: number | null;
}

export interface Tag {
  id: string;
  name: string;
  color: string;
  updatedAt: number;
  deletedAt: number | null;
}

export interface Task {
  id: string;
  listId: string;
  title: string;
  notes: string;
  /** 0 = active, 1 = completed */
  status: number;
  priority: Priority;
  startDate?: string | null; // YYYY-MM-DD
  startTime?: string | null; // HH:mm
  dueDate: string | null; // YYYY-MM-DD
  dueTime: string | null; // HH:mm
  reminderAt: number | null;
  repeatRule: string | null; // 'daily' | 'weekly' | 'monthly' | 'yearly' | 'weekdays' | null
  isAllDay: boolean;
  sortOrder: number;
  completedAt: number | null;
  focusMinutes: number;
  tags: string[]; // tag names
  subtasks: Subtask[];
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export interface Habit {
  id: string;
  name: string;
  icon: string;
  color: string;
  frequency: string;
  targetDays: number[]; // 0=Sun..6=Sat
  goalCount: number;
  reminderTime: string | null;
  archived: boolean;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export interface HabitLog {
  id: string;
  habitId: string;
  date: string; // YYYY-MM-DD
  count: number;
  completed: boolean;
  note: string;
  updatedAt: number;
  deletedAt: number | null;
}

export interface FocusSession {
  id: string;
  taskId: string | null;
  taskTitle: string;
  mode: 'pomodoro' | 'stopwatch';
  durationMinutes: number;
  startedAt: number;
  endedAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export interface SyncPayload {
  lists: TaskList[];
  tags: Tag[];
  tasks: Task[];
  habits: Habit[];
  habitLogs: HabitLog[];
  focusSessions: FocusSession[];
}

export type ActiveTab = 'tasks' | 'calendar' | 'matrix' | 'focus' | 'habits';
export type SmartView = 'inbox' | 'today' | 'next7' | 'all' | 'completed' | 'trash';
