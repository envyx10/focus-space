import { Database } from 'bun:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import type { Kind, Used } from './mediaRules'

/**
 * The images and whiteboards of each account, in a SQLite file of their own: they weigh far more than everything else,
 * and must neither fill the room the tasks have nor be copied with them every day.
 *
 * `rev` counts the versions of a board. A device sends the one its copy comes from, and is refused if another device
 * has stored one since: it merges the two and tries again. Images never change.
 */
const SCHEMA = `
CREATE TABLE IF NOT EXISTS media (
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  id TEXT NOT NULL,
  data BLOB NOT NULL,
  rev INTEGER NOT NULL DEFAULT 1,
  -- When it was first seen that no task uses it, in ms (null while one does).
  unused_since INTEGER,
  PRIMARY KEY (user_id, kind, id)
);`

/** Most of them one account may keep, in bytes and in number. */
export const MEDIA_ACCOUNT_MAX = 50 * 1024 * 1024
export const MEDIA_COUNT_MAX = 3000
/** Less for an account this new: making many of them must not be a quick way to fill the room everyone shares. */
export const MEDIA_NEW_ACCOUNT_MAX = 15 * 1024 * 1024
const NEW_MS = 7 * 24 * 60 * 60_000
/** Most bytes of everyone's together. Accounts are free to make: past this nothing new is stored, and tasks go on. */
export const MEDIA_TOTAL_MAX = 1024 ** 3
/** How long one no task uses is kept: an undone deletion, or a device that was offline, may still need it. */
export const UNUSED_MS = 7 * 24 * 60 * 60_000

export type Saved = { rev: number } | { conflict: number } | 'account-full' | 'full'

export type Media = ReturnType<typeof openMedia>

export function openMedia(path: string, limits = { account: MEDIA_ACCOUNT_MAX, newAccount: MEDIA_NEW_ACCOUNT_MAX, total: MEDIA_TOTAL_MAX }) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const db = new Database(path, { create: true, strict: true })
  // secure_delete: what someone deletes is overwritten, not left in the file's free pages.
  db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA secure_delete = ON;')
  db.exec(SCHEMA)

  const list = db.prepare<{ kind: Kind; id: string; rev: number }, [string]>('SELECT kind, id, rev FROM media WHERE user_id = ? ORDER BY rowid')
  const one = db.prepare<{ data: Uint8Array; rev: number }, [string, Kind, string]>('SELECT data, rev FROM media WHERE user_id = ? AND kind = ? AND id = ?')
  const held = db.prepare<{ rev: number; n: number }, [string, Kind, string]>('SELECT rev, length(data) AS n FROM media WHERE user_id = ? AND kind = ? AND id = ?')
  const sum = db.prepare<{ bytes: number; n: number }, [string]>('SELECT COALESCE(SUM(length(data)), 0) AS bytes, COUNT(*) AS n FROM media WHERE user_id = ?')
  const used = db.prepare<{ n: number }, []>('SELECT (page_count - freelist_count) * page_size AS n FROM pragma_page_count, pragma_freelist_count, pragma_page_size')
  const put = db.prepare(
    `INSERT INTO media (user_id, kind, id, data, rev) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (user_id, kind, id) DO UPDATE SET data = excluded.data, rev = excluded.rev, unused_since = NULL`,
  )
  const marks = db.prepare<{ kind: Kind; id: string; unused_since: number | null }, [string]>('SELECT kind, id, unused_since FROM media WHERE user_id = ?')
  const mark = db.prepare('UPDATE media SET unused_since = ? WHERE user_id = ? AND kind = ? AND id = ?')
  const remove = db.prepare('DELETE FROM media WHERE user_id = ? AND kind = ? AND id = ?')
  const users = db.prepare<{ user_id: string }, []>('SELECT DISTINCT user_id FROM media')
  const removeAll = db.prepare('DELETE FROM media WHERE user_id = ?')

  return {
    db,
    list: (userId: string) => list.all(userId),
    get: (userId: string, kind: Kind, id: string) => one.get(userId, kind, id),

    /** Everyone with something here. */
    users: () => users.all().map((r) => r.user_id),
    /** How much of the room for all is taken, from 0 to 1. */
    fill: () => (used.get()?.n ?? 0) / limits.total,

    /**
     * Stores one; `base` is the version the sender's copy comes from (0 for one it never got from here), and
     * `accountSince` when the account was made, in ms.
     */
    save: db.transaction((userId: string, kind: Kind, id: string, data: Uint8Array, base: number, accountSince = 0): Saved => {
      const before = held.get(userId, kind, id)
      if (kind === 'image' && before) return { rev: before.rev }
      if (base !== (before?.rev ?? 0)) return { conflict: before?.rev ?? 0 }
      const all = sum.get(userId) ?? { bytes: 0, n: 0 }
      const more = data.byteLength - (before?.n ?? 0)
      // Making one smaller always works, or a full account could not make room.
      if (more > 0 && (all.bytes + more > (Date.now() - accountSince < NEW_MS ? limits.newAccount : limits.account) || (!before && all.n >= MEDIA_COUNT_MAX))) return 'account-full'
      if (more > 0 && (used.get()?.n ?? 0) + more > limits.total) return 'full'
      const rev = base + 1
      put.run(userId, kind, id, data, rev)
      return { rev }
    }),

    /** Deletes what no task has used for `keepMs`, and notes since when the rest is unused. */
    sweep: db.transaction((userId: string, inUse: Used, keepMs = UNUSED_MS, now = Date.now()): void => {
      for (const m of marks.all(userId)) {
        const needed = (m.kind === 'board' ? inUse.boards : inUse.images).has(m.id)
        if (needed) {
          if (m.unused_since !== null) mark.run(null, userId, m.kind, m.id)
        } else if (now - (m.unused_since ?? now) >= keepMs) remove.run(userId, m.kind, m.id)
        else if (m.unused_since === null) mark.run(now, userId, m.kind, m.id)
      }
    }),

    deleteAll(userId: string): void {
      // Out of the write-ahead log too, where what was just stored may still be.
      if (removeAll.run(userId).changes) db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
    },
    close: (): void => db.close(),
  }
}
