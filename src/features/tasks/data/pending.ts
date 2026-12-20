import { isRecord, readJSON, writeJSON } from '@/shared/lib/storage'

/**
 * Changes to an account's tasks that it refused because the session had ended (a 401: signed out in another tab, or
 * expired). The tab carries on with the browser's own list; at that account's next sign-in these are replayed first,
 * so an edit beats the account's older copy and a deleted task doesn't come back. Kept per account: someone else
 * signing in on this browser doesn't get them replayed into theirs.
 */
export const PENDING_KEY = 'focus-space:tasks:pending'

export type Pending = { saved: string[]; removed: string[] }

/**
 * #84 kept one list per browser, `{ saved, removed }`, with no account named; lists per account came with #86. That
 * old list is filed under this key and goes to the next account that signs in here, almost always the one that left
 * it. Even when it is someone else's, that is harmless: task ids are random UUIDs, so replaying a deletion in another
 * account matches nothing, and a `saved` mark only applies to a task still in this browser, which that account's
 * sign-in takes in anyway.
 */
const UNNAMED = ''

const ids = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
const asPending = (p: Record<string, unknown>): Pending => ({ saved: ids(p.saved), removed: ids(p.removed) })
const union = (a: string[], b: string[]) => [...new Set([...a, ...b])]

function readAll(): Record<string, Pending> {
  const raw = readJSON(PENDING_KEY)
  if (!isRecord(raw)) return {}
  if (Array.isArray(raw.saved) || Array.isArray(raw.removed)) return { [UNNAMED]: asPending(raw) }
  const out: Record<string, Pending> = {}
  for (const [user, p] of Object.entries(raw)) if (isRecord(p)) out[user] = asPending(p)
  return out
}

function writeAll(all: Record<string, Pending>): void {
  for (const [user, p] of Object.entries(all)) if (!p.saved.length && !p.removed.length) delete all[user]
  if (Object.keys(all).length) writeJSON(PENDING_KEY, all)
  else localStorage.removeItem(PENDING_KEY)
}

/** This account's list, with the unnamed one from before folded in (writePending then files it under this account). */
export function readPending(userId: string): Pending {
  const all = readAll()
  const own = all[userId] ?? { saved: [], removed: [] }
  const old = all[UNNAMED]
  return old ? { saved: union(own.saved, old.saved), removed: union(own.removed, old.removed) } : own
}

/** Replaces this account's list (an empty one is dropped); the unnamed list, read into it, goes. */
export function writePending(userId: string, p: Pending): void {
  const all = readAll()
  delete all[UNNAMED]
  all[userId] = p
  writeAll(all)
}

/** `saved`: the browser's copy of this task wins at the next sign-in. `removed`: the task is deleted from the account then. */
export function notePending(userId: string, kind: keyof Pending, id: string): void {
  const p = readPending(userId)
  const other: keyof Pending = kind === 'saved' ? 'removed' : 'saved'
  p[other] = p[other].filter((x) => x !== id)
  if (!p[kind].includes(id)) p[kind].push(id)
  writePending(userId, p)
}

/**
 * Tasks this browser just moved into `userId`'s account no longer belong to anyone else's list here: drop the other
 * accounts' marks for them, so another account's next sign-in doesn't take their absence for a deletion.
 */
export function forgetMovedElsewhere(userId: string, moved: Iterable<string>): void {
  const gone = new Set(moved)
  const all = readAll()
  for (const [other, p] of Object.entries(all)) if (other !== userId) all[other] = { ...p, saved: p.saved.filter((id) => !gone.has(id)) }
  writeAll(all)
}
