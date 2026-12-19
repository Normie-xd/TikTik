import { isTauriEnv } from '../sync/syncEngine';
import type { Task } from '../types/models';
import { toDateKey } from './dates';

const notifiedIds = new Set<string>();

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') return 'granted';
  return Notification.requestPermission();
}

export async function sendLocalNotification(title: string, body: string) {
  try {
    if (isTauriEnv()) {
      // Uses Web Notification API inside Tauri WebView or tauri-plugin-notification if permitted
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(title, { body });
      } else if ('Notification' in window && Notification.permission !== 'denied') {
        const perm = await Notification.requestPermission();
        if (perm === 'granted') new Notification(title, { body });
      }
      return;
    }

    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && Notification.permission === 'granted') {
        await reg.showNotification(title, {
          body,
          icon: '/icons/icon-192.svg',
          badge: '/icons/icon-192.svg',
          tag: `tiktik-${Date.now()}`,
        });
        return;
      }
    }

    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body, icon: '/icons/icon-192.svg' });
    }
  } catch {
    // Ignore notification errors in restricted contexts
  }
}

export function checkDueReminders(tasks: Task[]) {
  const now = new Date();
  const todayKey = toDateKey(now);
  const currentHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  for (const task of tasks) {
    if (task.deletedAt || task.status !== 0) continue;
    if (!task.dueDate || !task.dueTime) continue;

    const triggerKey = `${task.id}:${task.dueDate}:${task.dueTime}`;
    if (notifiedIds.has(triggerKey)) continue;

    if (task.dueDate === todayKey && task.dueTime === currentHHMM) {
      notifiedIds.add(triggerKey);
      void sendLocalNotification('TikTik Reminder', task.title);
    }
  }
}
