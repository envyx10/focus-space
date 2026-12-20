import type { Database } from 'bun:sqlite'

/**
 * What an account keeps: its tasks (one row each) and its preferences (one JSON object, saved mixes included).
 * Rows are keyed by (user_id, id): task ids are made in the browser, so two people may well use the same one.
 */
export const DATA_SCHEMA = `
CREATE TABLE IF NOT EXISTS user_task (
  user_id TEXT NOT NULL,
  id TEXT NOT NULL,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, id)
);
CREATE TABLE IF NOT EXISTS user_prefs (
  user_id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);`

/** Most tasks one account may hold: far above real use, it only stops a script from filling the disk. */
export const MAX_TASKS = 5000
/**
 * Most bytes one account's tasks may take together. MAX_TASKS alone would still let an account hold 5000 tasks of
 * TASK_MAX (128 KB) each, about 640 MB: this keeps it to a few MB, thousands of ordinary tasks.
 */
export const MAX_TASK_BYTES = 8 * 1024 * 1024

export type UserData = {
  tasks(userId: string): unknown[]
  /** False when the account already holds MAX_TASKS and this would be a new one, or it would pass MAX_TASK_BYTES. */
  saveTask(userId: string, id: string, task: unknown): boolean
  removeTask(userId: string, id: string): void
  prefs(userId: string): unknown
  savePrefs(userId: string, prefs: unknown): void
}

export function openUserData(db: Database): UserData {
  db.exec(DATA_SCHEMA)
  const list = db.prepare<{ data: string }, [string]>('SELECT data FROM user_task WHERE user_id = ? ORDER BY rowid')
  const count = db.prepare<{ n: number }, [string]>('SELECT COUNT(*) AS n FROM user_task WHERE user_id = ?')
  // Bytes of the account's other tasks (the one being replaced doesn't count twice).
  const othersBytes = db.prepare<{ n: number }, [string, string]>(
    'SELECT COALESCE(SUM(length(CAST(data AS BLOB))), 0) AS n FROM user_task WHERE user_id = ? AND id <> ?',
  )
  const exists = db.prepare<{ one: number }, [string, string]>('SELECT 1 AS one FROM user_task WHERE user_id = ? AND id = ?')
  const upsert = db.prepare(
    `INSERT INTO user_task (user_id, id, data) VALUES (?, ?, ?)
     ON CONFLICT (user_id, id) DO UPDATE SET data = excluded.data, updated_at = datetime('now')`,
  )
  const remove = db.prepare('DELETE FROM user_task WHERE user_id = ? AND id = ?')
  const getPrefs = db.prepare<{ data: string }, [string]>('SELECT data FROM user_prefs WHERE user_id = ?')
  const putPrefs = db.prepare(
    `INSERT INTO user_prefs (user_id, data) VALUES (?, ?)
     ON CONFLICT (user_id) DO UPDATE SET data = excluded.data, updated_at = datetime('now')`,
  )

  return {
    tasks: (userId) => list.all(userId).map((r) => JSON.parse(r.data) as unknown),
    saveTask(userId, id, task) {
      if (!exists.get(userId, id) && (count.get(userId)?.n ?? 0) >= MAX_TASKS) return false
      const data = JSON.stringify(task)
      if ((othersBytes.get(userId, id)?.n ?? 0) + Buffer.byteLength(data) > MAX_TASK_BYTES) return false
      upsert.run(userId, id, data)
      return true
    },
    removeTask: (userId, id) => void remove.run(userId, id),
    prefs(userId) {
      const row = getPrefs.get(userId)
      return row ? (JSON.parse(row.data) as unknown) : null
    },
    savePrefs: (userId, prefs) => void putPrefs.run(userId, JSON.stringify(prefs)),
  }
}
