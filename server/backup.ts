import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'

const DAY = 24 * 60 * 60_000
const CHECK_MS = 60 * 60_000
const NAME = /^\d{4}-\d{2}-\d{2}\.db$/

// In a process of its own: copying a big database takes seconds, and this one has people waiting.
const COPY = `const { Database } = require('bun:sqlite')
const [from, to] = process.argv.slice(-2)
const db = new Database(from, { readonly: true })
db.run('VACUUM INTO ?', [to])
db.close()`

/** Deletes the copies from before the last `days`. The newest is always kept: today's may not be possible. */
function prune(dir: string, days: number, now: Date): void {
  const kept = readdirSync(dir).filter((f) => NAME.test(f)).sort()
  const oldest = `${new Date(now.getTime() - (days - 1) * DAY).toISOString().slice(0, 10)}.db`
  for (const file of days > 0 ? kept.slice(0, -1) : kept) if (days <= 0 || file < oldest) rmSync(join(dir, file))
}

/** Today's copy of the whole database, if it isn't there yet, and the last `days` of them kept. */
export async function backUp(path: string, dir: string, days: number, now = new Date()): Promise<void> {
  mkdirSync(dir, { recursive: true })
  prune(dir, days, now) // first: a full disk is made room on before it is asked for more
  const today = join(dir, `${now.toISOString().slice(0, 10)}.db`)
  if (days <= 0 || existsSync(today)) return
  // Under another name until it is whole: a copy cut short must not pass for one.
  const partial = join(dir, 'partial')
  rmSync(partial, { force: true })
  const copy = Bun.spawn([process.execPath, '-e', COPY, path, partial], { stdout: 'ignore', stderr: 'pipe' })
  if ((await copy.exited) !== 0) {
    rmSync(partial, { force: true })
    throw new Error(await new Response(copy.stderr).text())
  }
  renameSync(partial, today)
  prune(dir, days, now)
}

/** A copy a day while the server runs. A failed one (no space) is reported and tried again; it never stops the app. */
export function startBackups(path: string, days: number, folder = 'backups'): void {
  const dir = join(dirname(path), folder)
  if (!(days > 0) && !existsSync(dir)) return
  let copying = false
  const run = async () => {
    if (copying) return
    copying = true
    await backUp(path, dir, days > 0 ? days : 0).catch((err: unknown) => console.error('backup: could not copy the database', err))
    copying = false
  }
  void run()
  setInterval(() => void run(), CHECK_MS).unref()
}
