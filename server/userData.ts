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
);
-- Accounts a provider claimed from an unverified password sign-up that already held data (server/accounts.ts,
-- claimEmail): its owner is asked whether to keep that data, since whoever used the password may have put it there.
CREATE TABLE IF NOT EXISTS user_claim (
  user_id TEXT PRIMARY KEY,
  claimed_at TEXT NOT NULL DEFAULT (datetime('now'))
);
-- What the account held when it was claimed: discarding deletes that alone, never what the owner added since.
CREATE TABLE IF NOT EXISTS user_claim_task (
  user_id TEXT NOT NULL,
  task_id TEXT NOT NULL,
  PRIMARY KEY (user_id, task_id)
);
CREATE TABLE IF NOT EXISTS user_claim_prefs (
  user_id TEXT PRIMARY KEY,
  data TEXT NOT NULL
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
  /** The account was claimed (markClaimed) and its owner hasn't said yet whether to keep its data. */
  claimPending(userId: string): boolean
  /** Flags the account for the owner's choice, when it holds tasks or prefs. */
  markClaimed(userId: string): void
  /**
   * The owner's choice: `discard` deletes the tasks the account held when it was claimed, and its prefs if they are
   * still the ones it held then; either way the question goes away.
   */
  resolveClaim(userId: string, discard: boolean): void
}

/**
 * Claims made before what they held was recorded (#84) have no record: the browser's own tasks were already folded
 * into those accounts, so nothing in them can safely be told apart and discarded. Their question is dropped.
 */
const DROP_UNRECORDED_CLAIMS = `
DELETE FROM user_claim
WHERE user_id NOT IN (SELECT user_id FROM user_claim_task) AND user_id NOT IN (SELECT user_id FROM user_claim_prefs)`

export function openUserData(db: Database): UserData {
  db.exec(DATA_SCHEMA)
  db.exec(DROP_UNRECORDED_CLAIMS)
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

  const getClaim = db.prepare<{ one: number }, [string]>('SELECT 1 AS one FROM user_claim WHERE user_id = ?')
  const flagClaim = db.prepare(
    `INSERT OR IGNORE INTO user_claim (user_id) SELECT ?1
     WHERE EXISTS (SELECT 1 FROM user_task WHERE user_id = ?1) OR EXISTS (SELECT 1 FROM user_prefs WHERE user_id = ?1)`,
  )
  const snapTasks = db.prepare(
    'INSERT OR IGNORE INTO user_claim_task (user_id, task_id) SELECT user_id, id FROM user_task WHERE user_id = ?',
  )
  const snapPrefs = db.prepare('INSERT OR REPLACE INTO user_claim_prefs (user_id, data) SELECT user_id, data FROM user_prefs WHERE user_id = ?')
  const markClaim = db.transaction((userId: string) => {
    if (!flagClaim.run(userId).changes) return
    snapTasks.run(userId)
    snapPrefs.run(userId)
  })
  const dropClaim = db.prepare('DELETE FROM user_claim WHERE user_id = ?')
  const dropClaimedTaskIds = db.prepare('DELETE FROM user_claim_task WHERE user_id = ?')
  const dropClaimedPrefsCopy = db.prepare('DELETE FROM user_claim_prefs WHERE user_id = ?')
  const dropClaimedTasks = db.prepare(
    'DELETE FROM user_task WHERE user_id = ?1 AND id IN (SELECT task_id FROM user_claim_task WHERE user_id = ?1)',
  )
  // Prefs saved after the claim are the owner's own: keep them.
  const dropClaimedPrefs = db.prepare(
    'DELETE FROM user_prefs WHERE user_id = ?1 AND data = (SELECT data FROM user_claim_prefs WHERE user_id = ?1)',
  )
  const resolve = db.transaction((userId: string, discard: boolean) => {
    if (discard) {
      dropClaimedTasks.run(userId)
      dropClaimedPrefs.run(userId)
    }
    dropClaimedTaskIds.run(userId)
    dropClaimedPrefsCopy.run(userId)
    dropClaim.run(userId)
  })

  return {
    claimPending: (userId) => getClaim.get(userId) !== null,
    markClaimed: (userId) => void markClaim(userId),
    resolveClaim: (userId, discard) => void resolve(userId, discard),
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
