import type { Database } from 'bun:sqlite'
import { mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'

const DAY = 24 * 60 * 60_000
const CHECK_MS = 60 * 60_000
const NAME = /^\d{4}-\d{2}-\d{2}\.db$/

/** Today's copy of the whole database, if it isn't there yet, and the last `days` of them kept. */
export function backUp(db: Database, dir: string, days: number, now = new Date()): void {
  mkdirSync(dir, { recursive: true })
  const today = `${now.toISOString().slice(0, 10)}.db`
  const kept = () => readdirSync(dir).filter((f) => NAME.test(f))
  if (!kept().includes(today)) {
    // Under another name until it is whole: a copy cut short must not pass for one.
    const partial = join(dir, 'partial')
    rmSync(partial, { force: true })
    db.run('VACUUM INTO ?', [partial])
    renameSync(partial, join(dir, today))
  }
  const oldest = `${new Date(now.getTime() - (days - 1) * DAY).toISOString().slice(0, 10)}.db`
  for (const file of kept()) if (file < oldest) rmSync(join(dir, file))
}

/** A copy a day while the server runs. A failed one (no space) is reported and tried again; it never stops the app. */
export function startBackups(db: Database, path: string, days: number): void {
  if (!(days >= 1)) return
  const dir = join(dirname(path), 'backups')
  const run = () => {
    try {
      backUp(db, dir, days)
    } catch (err) {
      console.error('backup: could not copy the database', err)
    }
  }
  run()
  setInterval(run, CHECK_MS).unref()
}
