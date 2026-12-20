import { Database } from 'bun:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import type { Feedback } from './feedback'

/** Answers to the in-app ideas survey. No account, no IP: only what the person typed. Created on start. */
export const SCHEMA = `
CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  idea TEXT NOT NULL,
  uses TEXT NOT NULL DEFAULT '',
  lang TEXT NOT NULL DEFAULT ''
);`

export type Row = { id: number; created_at: string; idea: string; uses: string; lang: string }

/** Opens (and creates, the first time) the SQLite file with the survey answers (and the accounts). `:memory:` for tests. */
export function openStore(path: string) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const db = new Database(path, { create: true, strict: true })
  db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;')
  db.exec(SCHEMA)
  const insert = db.prepare('INSERT INTO feedback (idea, uses, lang) VALUES (?, ?, ?)')
  return {
    /** The open file, shared with the accounts (server/accounts.ts). */
    db,
    save(fb: Feedback): void {
      insert.run(fb.idea, fb.uses.join(','), fb.lang)
    },
    ping(): void {
      db.query('SELECT 1').get()
    },
    list(): Row[] {
      return db.query('SELECT * FROM feedback ORDER BY id DESC').all() as Row[]
    },
    close(): void {
      db.close()
    },
  }
}
