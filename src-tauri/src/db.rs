use rusqlite::{params, Connection, Result};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::{Arc, Mutex};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TaskList {
    pub id: String,
    pub name: String,
    pub color: String,
    pub icon: String,
    pub sort_order: i64,
    pub is_archived: bool,
    pub updated_at: i64,
    pub deleted_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Tag {
    pub id: String,
    pub name: String,
    pub color: String,
    pub updated_at: i64,
    pub deleted_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Subtask {
    pub id: String,
    pub title: String,
    pub completed: bool,
    pub sort_order: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Task {
    pub id: String,
    pub list_id: String,
    pub title: String,
    pub notes: String,
    /// 0 = active, 1 = completed
    pub status: i64,
    /// 0 = none, 1 = low, 3 = medium, 5 = high (TickTick convention)
    pub priority: i64,
    #[serde(default)]
    pub start_date: Option<String>,
    #[serde(default)]
    pub start_time: Option<String>,
    pub due_date: Option<String>,
    pub due_time: Option<String>,
    pub reminder_at: Option<i64>,
    pub repeat_rule: Option<String>,
    pub is_all_day: bool,
    pub sort_order: i64,
    pub completed_at: Option<i64>,
    pub focus_minutes: i64,
    pub tags: Vec<String>,
    pub subtasks: Vec<Subtask>,
    pub created_at: i64,
    pub updated_at: i64,
    pub deleted_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Habit {
    pub id: String,
    pub name: String,
    pub icon: String,
    pub color: String,
    pub frequency: String,
    pub target_days: Vec<i64>,
    pub goal_count: i64,
    pub reminder_time: Option<String>,
    pub archived: bool,
    pub created_at: i64,
    pub updated_at: i64,
    pub deleted_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HabitLog {
    pub id: String,
    pub habit_id: String,
    pub date: String,
    pub count: i64,
    pub completed: bool,
    pub note: String,
    pub updated_at: i64,
    pub deleted_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FocusSession {
    pub id: String,
    pub task_id: Option<String>,
    pub task_title: String,
    pub mode: String,
    pub duration_minutes: i64,
    pub started_at: i64,
    pub ended_at: i64,
    pub updated_at: i64,
    pub deleted_at: Option<i64>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncPayload {
    #[serde(default)]
    pub lists: Vec<TaskList>,
    #[serde(default)]
    pub tags: Vec<Tag>,
    #[serde(default)]
    pub tasks: Vec<Task>,
    #[serde(default)]
    pub habits: Vec<Habit>,
    #[serde(default)]
    pub habit_logs: Vec<HabitLog>,
    #[serde(default)]
    pub focus_sessions: Vec<FocusSession>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PushSubscriptionData {
    pub endpoint: String,
    pub p256dh: String,
    pub auth: String,
}

#[derive(Clone)]
pub struct Database {
    conn: Arc<Mutex<Connection>>,
}

impl Database {
    pub fn open(path: PathBuf) -> Result<Self> {
        if let Some(parent) = path.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        let conn = Connection::open(path)?;
        conn.execute_batch(
            "
            PRAGMA journal_mode = WAL;
            PRAGMA synchronous = NORMAL;

            CREATE TABLE IF NOT EXISTS lists (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                color TEXT NOT NULL,
                icon TEXT NOT NULL,
                sort_order INTEGER NOT NULL DEFAULT 0,
                is_archived INTEGER NOT NULL DEFAULT 0,
                updated_at INTEGER NOT NULL,
                deleted_at INTEGER
            );

            CREATE TABLE IF NOT EXISTS tags (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                color TEXT NOT NULL,
                updated_at INTEGER NOT NULL,
                deleted_at INTEGER
            );

            CREATE TABLE IF NOT EXISTS tasks (
                id TEXT PRIMARY KEY,
                list_id TEXT NOT NULL,
                title TEXT NOT NULL,
                notes TEXT NOT NULL DEFAULT '',
                status INTEGER NOT NULL DEFAULT 0,
                priority INTEGER NOT NULL DEFAULT 0,
                due_date TEXT,
                due_time TEXT,
                reminder_at INTEGER,
                repeat_rule TEXT,
                is_all_day INTEGER NOT NULL DEFAULT 1,
                sort_order INTEGER NOT NULL DEFAULT 0,
                completed_at INTEGER,
                focus_minutes INTEGER NOT NULL DEFAULT 0,
                tags_json TEXT NOT NULL DEFAULT '[]',
                subtasks_json TEXT NOT NULL DEFAULT '[]',
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL,
                deleted_at INTEGER
            );

            CREATE TABLE IF NOT EXISTS habits (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                icon TEXT NOT NULL,
                color TEXT NOT NULL,
                frequency TEXT NOT NULL DEFAULT 'daily',
                target_days_json TEXT NOT NULL DEFAULT '[0,1,2,3,4,5,6]',
                goal_count INTEGER NOT NULL DEFAULT 1,
                reminder_time TEXT,
                archived INTEGER NOT NULL DEFAULT 0,
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL,
                deleted_at INTEGER
            );

            CREATE TABLE IF NOT EXISTS habit_logs (
                id TEXT PRIMARY KEY,
                habit_id TEXT NOT NULL,
                date TEXT NOT NULL,
                count INTEGER NOT NULL DEFAULT 1,
                completed INTEGER NOT NULL DEFAULT 1,
                note TEXT NOT NULL DEFAULT '',
                updated_at INTEGER NOT NULL,
                deleted_at INTEGER
            );

            CREATE TABLE IF NOT EXISTS focus_sessions (
                id TEXT PRIMARY KEY,
                task_id TEXT,
                task_title TEXT NOT NULL DEFAULT '',
                mode TEXT NOT NULL DEFAULT 'pomodoro',
                duration_minutes INTEGER NOT NULL DEFAULT 25,
                started_at INTEGER NOT NULL,
                ended_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL,
                deleted_at INTEGER
            );

            CREATE TABLE IF NOT EXISTS push_subscriptions (
                endpoint TEXT PRIMARY KEY,
                p256dh TEXT NOT NULL,
                auth TEXT NOT NULL,
                created_at INTEGER NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_tasks_updated ON tasks(updated_at);
            CREATE INDEX IF NOT EXISTS idx_lists_updated ON lists(updated_at);
            CREATE INDEX IF NOT EXISTS idx_tags_updated ON tags(updated_at);
            CREATE INDEX IF NOT EXISTS idx_habits_updated ON habits(updated_at);
            CREATE INDEX IF NOT EXISTS idx_habit_logs_updated ON habit_logs(updated_at);
            CREATE INDEX IF NOT EXISTS idx_focus_updated ON focus_sessions(updated_at);
            ",
        )?;

        // Add server-assigned synced_at column to each table so offline edits pushed late
        // are still pulled by clients whose lastSyncAt is newer than the client's offline updated_at.
        for tbl in ["lists", "tags", "tasks", "habits", "habit_logs", "focus_sessions"] {
            let alter = format!("ALTER TABLE {} ADD COLUMN synced_at INTEGER NOT NULL DEFAULT 0", tbl);
            let _ = conn.execute(&alter, []);
            let backfill = format!("UPDATE {} SET synced_at = updated_at WHERE synced_at = 0", tbl);
            let _ = conn.execute(&backfill, []);
            let idx = format!("CREATE INDEX IF NOT EXISTS idx_{}_synced ON {}(synced_at)", tbl, tbl);
            let _ = conn.execute(&idx, []);
        }

        // Add start_date / start_time columns for task time-frame allocation
        let _ = conn.execute("ALTER TABLE tasks ADD COLUMN start_date TEXT", []);
        let _ = conn.execute("ALTER TABLE tasks ADD COLUMN start_time TEXT", []);

        let now = chrono::Utc::now().timestamp_millis();
        conn.execute(
            "INSERT OR IGNORE INTO lists (id, name, color, icon, sort_order, is_archived, updated_at, deleted_at, synced_at)
             VALUES ('inbox', 'Inbox', '#4772FA', 'inbox', 0, 0, ?1, NULL, ?1)",
            params![now],
        )?;

        Ok(Self {
            conn: Arc::new(Mutex::new(conn)),
        })
    }

    pub fn apply_and_pull(&self, since: i64, incoming: SyncPayload) -> Result<(i64, SyncPayload)> {
        let mut conn = self.conn.lock().unwrap();
        let tx = conn.transaction()?;
        let server_now = chrono::Utc::now().timestamp_millis();

        for item in incoming.lists {
            let existing: Option<i64> = tx
                .query_row("SELECT updated_at FROM lists WHERE id = ?1", params![item.id], |r| r.get(0))
                .ok();
            if existing.map_or(true, |ts| item.updated_at >= ts) {
                tx.execute(
                    "INSERT INTO lists (id, name, color, icon, sort_order, is_archived, updated_at, deleted_at, synced_at)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
                     ON CONFLICT(id) DO UPDATE SET
                        name=excluded.name, color=excluded.color, icon=excluded.icon,
                        sort_order=excluded.sort_order, is_archived=excluded.is_archived,
                        updated_at=excluded.updated_at, deleted_at=excluded.deleted_at,
                        synced_at=excluded.synced_at",
                    params![
                        item.id,
                        item.name,
                        item.color,
                        item.icon,
                        item.sort_order,
                        item.is_archived as i64,
                        item.updated_at,
                        item.deleted_at,
                        server_now
                    ],
                )?;
            }
        }

        for item in incoming.tags {
            let existing: Option<i64> = tx
                .query_row("SELECT updated_at FROM tags WHERE id = ?1", params![item.id], |r| r.get(0))
                .ok();
            if existing.map_or(true, |ts| item.updated_at >= ts) {
                tx.execute(
                    "INSERT INTO tags (id, name, color, updated_at, deleted_at, synced_at)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6)
                     ON CONFLICT(id) DO UPDATE SET
                        name=excluded.name, color=excluded.color,
                        updated_at=excluded.updated_at, deleted_at=excluded.deleted_at,
                        synced_at=excluded.synced_at",
                    params![item.id, item.name, item.color, item.updated_at, item.deleted_at, server_now],
                )?;
            }
        }

        for item in incoming.tasks {
            let existing: Option<i64> = tx
                .query_row("SELECT updated_at FROM tasks WHERE id = ?1", params![item.id], |r| r.get(0))
                .ok();
            if existing.map_or(true, |ts| item.updated_at >= ts) {
                let tags_json = serde_json::to_string(&item.tags).unwrap_or_else(|_| "[]".into());
                let subtasks_json = serde_json::to_string(&item.subtasks).unwrap_or_else(|_| "[]".into());
                tx.execute(
                    "INSERT INTO tasks (id, list_id, title, notes, status, priority, start_date, start_time, due_date, due_time,
                        reminder_at, repeat_rule, is_all_day, sort_order, completed_at, focus_minutes,
                        tags_json, subtasks_json, created_at, updated_at, deleted_at, synced_at)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?22)
                     ON CONFLICT(id) DO UPDATE SET
                        list_id=excluded.list_id, title=excluded.title, notes=excluded.notes,
                        status=excluded.status, priority=excluded.priority,
                        start_date=excluded.start_date, start_time=excluded.start_time,
                        due_date=excluded.due_date, due_time=excluded.due_time, reminder_at=excluded.reminder_at,
                        repeat_rule=excluded.repeat_rule, is_all_day=excluded.is_all_day,
                        sort_order=excluded.sort_order, completed_at=excluded.completed_at,
                        focus_minutes=excluded.focus_minutes, tags_json=excluded.tags_json,
                        subtasks_json=excluded.subtasks_json, updated_at=excluded.updated_at,
                        deleted_at=excluded.deleted_at, synced_at=excluded.synced_at",
                    params![
                        item.id,
                        item.list_id,
                        item.title,
                        item.notes,
                        item.status,
                        item.priority,
                        item.start_date,
                        item.start_time,
                        item.due_date,
                        item.due_time,
                        item.reminder_at,
                        item.repeat_rule,
                        item.is_all_day as i64,
                        item.sort_order,
                        item.completed_at,
                        item.focus_minutes,
                        tags_json,
                        subtasks_json,
                        item.created_at,
                        item.updated_at,
                        item.deleted_at,
                        server_now
                    ],
                )?;
            }
        }

        for item in incoming.habits {
            let existing: Option<i64> = tx
                .query_row("SELECT updated_at FROM habits WHERE id = ?1", params![item.id], |r| r.get(0))
                .ok();
            if existing.map_or(true, |ts| item.updated_at >= ts) {
                let target_days_json = serde_json::to_string(&item.target_days).unwrap_or_else(|_| "[0,1,2,3,4,5,6]".into());
                tx.execute(
                    "INSERT INTO habits (id, name, icon, color, frequency, target_days_json, goal_count,
                        reminder_time, archived, created_at, updated_at, deleted_at, synced_at)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)
                     ON CONFLICT(id) DO UPDATE SET
                        name=excluded.name, icon=excluded.icon, color=excluded.color,
                        frequency=excluded.frequency, target_days_json=excluded.target_days_json,
                        goal_count=excluded.goal_count, reminder_time=excluded.reminder_time,
                        archived=excluded.archived, updated_at=excluded.updated_at,
                        deleted_at=excluded.deleted_at, synced_at=excluded.synced_at",
                    params![
                        item.id,
                        item.name,
                        item.icon,
                        item.color,
                        item.frequency,
                        target_days_json,
                        item.goal_count,
                        item.reminder_time,
                        item.archived as i64,
                        item.created_at,
                        item.updated_at,
                        item.deleted_at,
                        server_now
                    ],
                )?;
            }
        }

        for item in incoming.habit_logs {
            let existing: Option<i64> = tx
                .query_row("SELECT updated_at FROM habit_logs WHERE id = ?1", params![item.id], |r| r.get(0))
                .ok();
            if existing.map_or(true, |ts| item.updated_at >= ts) {
                tx.execute(
                    "INSERT INTO habit_logs (id, habit_id, date, count, completed, note, updated_at, deleted_at, synced_at)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
                     ON CONFLICT(id) DO UPDATE SET
                        habit_id=excluded.habit_id, date=excluded.date, count=excluded.count,
                        completed=excluded.completed, note=excluded.note,
                        updated_at=excluded.updated_at, deleted_at=excluded.deleted_at,
                        synced_at=excluded.synced_at",
                    params![
                        item.id,
                        item.habit_id,
                        item.date,
                        item.count,
                        item.completed as i64,
                        item.note,
                        item.updated_at,
                        item.deleted_at,
                        server_now
                    ],
                )?;
            }
        }

        for item in incoming.focus_sessions {
            let existing: Option<i64> = tx
                .query_row("SELECT updated_at FROM focus_sessions WHERE id = ?1", params![item.id], |r| r.get(0))
                .ok();
            if existing.map_or(true, |ts| item.updated_at >= ts) {
                tx.execute(
                    "INSERT INTO focus_sessions (id, task_id, task_title, mode, duration_minutes,
                        started_at, ended_at, updated_at, deleted_at, synced_at)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
                     ON CONFLICT(id) DO UPDATE SET
                        task_id=excluded.task_id, task_title=excluded.task_title, mode=excluded.mode,
                        duration_minutes=excluded.duration_minutes, started_at=excluded.started_at,
                        ended_at=excluded.ended_at, updated_at=excluded.updated_at,
                        deleted_at=excluded.deleted_at, synced_at=excluded.synced_at",
                    params![
                        item.id,
                        item.task_id,
                        item.task_title,
                        item.mode,
                        item.duration_minutes,
                        item.started_at,
                        item.ended_at,
                        item.updated_at,
                        item.deleted_at,
                        server_now
                    ],
                )?;
            }
        }

        tx.commit()?;

        let server_time = chrono::Utc::now().timestamp_millis();
        let out = self.pull_since_locked(&conn, since)?;
        Ok((server_time, out))
    }

    fn pull_since_locked(&self, conn: &Connection, since: i64) -> Result<SyncPayload> {
        let mut lists = Vec::new();
        {
            let mut stmt = conn.prepare(
                "SELECT id, name, color, icon, sort_order, is_archived, updated_at, deleted_at FROM lists WHERE synced_at > ?1",
            )?;
            let rows = stmt.query_map(params![since], |r| {
                Ok(TaskList {
                    id: r.get(0)?,
                    name: r.get(1)?,
                    color: r.get(2)?,
                    icon: r.get(3)?,
                    sort_order: r.get(4)?,
                    is_archived: r.get::<_, i64>(5)? != 0,
                    updated_at: r.get(6)?,
                    deleted_at: r.get(7)?,
                })
            })?;
            for row in rows {
                lists.push(row?);
            }
        }

        let mut tags = Vec::new();
        {
            let mut stmt = conn.prepare(
                "SELECT id, name, color, updated_at, deleted_at FROM tags WHERE synced_at > ?1",
            )?;
            let rows = stmt.query_map(params![since], |r| {
                Ok(Tag {
                    id: r.get(0)?,
                    name: r.get(1)?,
                    color: r.get(2)?,
                    updated_at: r.get(3)?,
                    deleted_at: r.get(4)?,
                })
            })?;
            for row in rows {
                tags.push(row?);
            }
        }

        let mut tasks = Vec::new();
        {
            let mut stmt = conn.prepare(
                "SELECT id, list_id, title, notes, status, priority, start_date, start_time, due_date, due_time, reminder_at,
                 repeat_rule, is_all_day, sort_order, completed_at, focus_minutes, tags_json, subtasks_json,
                 created_at, updated_at, deleted_at FROM tasks WHERE synced_at > ?1",
            )?;
            let rows = stmt.query_map(params![since], |r| {
                let tags_json: String = r.get(16)?;
                let subtasks_json: String = r.get(17)?;
                Ok(Task {
                    id: r.get(0)?,
                    list_id: r.get(1)?,
                    title: r.get(2)?,
                    notes: r.get(3)?,
                    status: r.get(4)?,
                    priority: r.get(5)?,
                    start_date: r.get(6)?,
                    start_time: r.get(7)?,
                    due_date: r.get(8)?,
                    due_time: r.get(9)?,
                    reminder_at: r.get(10)?,
                    repeat_rule: r.get(11)?,
                    is_all_day: r.get::<_, i64>(12)? != 0,
                    sort_order: r.get(13)?,
                    completed_at: r.get(14)?,
                    focus_minutes: r.get(15)?,
                    tags: serde_json::from_str(&tags_json).unwrap_or_default(),
                    subtasks: serde_json::from_str(&subtasks_json).unwrap_or_default(),
                    created_at: r.get(18)?,
                    updated_at: r.get(19)?,
                    deleted_at: r.get(20)?,
                })
            })?;
            for row in rows {
                tasks.push(row?);
            }
        }

        let mut habits = Vec::new();
        {
            let mut stmt = conn.prepare(
                "SELECT id, name, icon, color, frequency, target_days_json, goal_count, reminder_time,
                 archived, created_at, updated_at, deleted_at FROM habits WHERE synced_at > ?1",
            )?;
            let rows = stmt.query_map(params![since], |r| {
                let days_json: String = r.get(5)?;
                Ok(Habit {
                    id: r.get(0)?,
                    name: r.get(1)?,
                    icon: r.get(2)?,
                    color: r.get(3)?,
                    frequency: r.get(4)?,
                    target_days: serde_json::from_str(&days_json).unwrap_or_else(|_| vec![0, 1, 2, 3, 4, 5, 6]),
                    goal_count: r.get(6)?,
                    reminder_time: r.get(7)?,
                    archived: r.get::<_, i64>(8)? != 0,
                    created_at: r.get(9)?,
                    updated_at: r.get(10)?,
                    deleted_at: r.get(11)?,
                })
            })?;
            for row in rows {
                habits.push(row?);
            }
        }

        let mut habit_logs = Vec::new();
        {
            let mut stmt = conn.prepare(
                "SELECT id, habit_id, date, count, completed, note, updated_at, deleted_at FROM habit_logs WHERE synced_at > ?1",
            )?;
            let rows = stmt.query_map(params![since], |r| {
                Ok(HabitLog {
                    id: r.get(0)?,
                    habit_id: r.get(1)?,
                    date: r.get(2)?,
                    count: r.get(3)?,
                    completed: r.get::<_, i64>(4)? != 0,
                    note: r.get(5)?,
                    updated_at: r.get(6)?,
                    deleted_at: r.get(7)?,
                })
            })?;
            for row in rows {
                habit_logs.push(row?);
            }
        }

        let mut focus_sessions = Vec::new();
        {
            let mut stmt = conn.prepare(
                "SELECT id, task_id, task_title, mode, duration_minutes, started_at, ended_at, updated_at, deleted_at
                 FROM focus_sessions WHERE synced_at > ?1",
            )?;
            let rows = stmt.query_map(params![since], |r| {
                Ok(FocusSession {
                    id: r.get(0)?,
                    task_id: r.get(1)?,
                    task_title: r.get(2)?,
                    mode: r.get(3)?,
                    duration_minutes: r.get(4)?,
                    started_at: r.get(5)?,
                    ended_at: r.get(6)?,
                    updated_at: r.get(7)?,
                    deleted_at: r.get(8)?,
                })
            })?;
            for row in rows {
                focus_sessions.push(row?);
            }
        }

        Ok(SyncPayload {
            lists,
            tags,
            tasks,
            habits,
            habit_logs,
            focus_sessions,
        })
    }

    pub fn save_push_subscription(&self, sub: PushSubscriptionData) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        let now = chrono::Utc::now().timestamp_millis();
        conn.execute(
            "INSERT INTO push_subscriptions (endpoint, p256dh, auth, created_at)
             VALUES (?1, ?2, ?3, ?4)
             ON CONFLICT(endpoint) DO UPDATE SET p256dh=excluded.p256dh, auth=excluded.auth",
            params![sub.endpoint, sub.p256dh, sub.auth, now],
        )?;
        Ok(())
    }
}
