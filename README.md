# TikTik — Personal Offline-First TickTick (Windows Tauri + iOS PWA)

A personal TickTick clone built with **Tauri v2 (Rust + SQLite + Axum)** for Windows and an **offline-first PWA (React + TypeScript + IndexedDB)** for iPhone—requiring zero Apple Developer fees or Xcode signing.

## Features
- **TickTick 3-Pane Desktop UI & Mobile PWA**: Icon Rail, Sidebar (Inbox, Today, Next 7 Days, All, Custom Lists, Tags, Completed, Trash), Quick-Add with natural language (`tomorrow 5pm !high #work`), List & Kanban views, and Detail Pane (Subtasks, Markdown notes, Repeat rules, Priorities).
- **Calendar View**: Month grid + daily agenda sidebar.
- **Eisenhower Matrix**: 2×2 Urgent/Important quadrants.
- **Focus Timer**: Pomodoro & Stopwatch modes linked to tasks + offline Web Audio ambient noise + focus stats.
- **Habit Tracker**: Daily habits, streaks, and 7-day check-in strip.
- **Offline-First Sync (Last-Write-Wins)**: Both Windows and iOS save instantly to IndexedDB + an outbox queue. When the Windows Tauri server is active, changes sync automatically to SQLite (`tiktik.db`).

---

## Running on Windows
```powershell
npm install
npm run tauri dev
```
To build the Windows installer (`.exe` / `.msi`):
```powershell
npm run tauri build
```
The embedded sync & PWA server listens on **`http://0.0.0.0:4772`**. Closing the window minimizes TikTik to the Windows system tray so the sync server stays active.

---

## Connecting Your iPhone (Jio Hotspot + Tailscale HTTPS)
iOS Safari requires **HTTPS** to cache a PWA for offline use. Using **Tailscale** works seamlessly over Jio SIM Personal Hotspot:

1. Install **Tailscale** on your Windows PC and your iPhone (free personal plan), and sign in with the same account.
2. On Windows, expose the local TikTik server over Tailscale HTTPS:
   ```powershell
   tailscale serve --bg 4772
   ```
   Tailscale will print your permanent HTTPS URL (e.g. `https://your-pc.tailnet-name.ts.net`).
3. On your iPhone, open that `https://...ts.net` URL in **Safari**, then tap **Share → Add to Home Screen**.
4. Open **TikTik** from your Home Screen:
   - It caches the app in Service Worker + IndexedDB so it works even when your Windows PC is shut down.
   - Any tasks you add or edit offline on iPhone appear immediately and sync automatically when your Windows PC is active again.
