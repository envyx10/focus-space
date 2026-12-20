import { isRecord, readJSON, writeJSON } from '@/shared/lib/storage'

/**
 * Changes to an account's tasks that it refused because the session had ended (a 401: signed out in another tab, or
 * expired). The tab carries on with the browser's own list; at that account's next sign-in these are replayed first,
 * so an edit beats the account's older copy and a deleted task doesn't come back. Kept per account: someone else
 * signing in on this browser doesn't get them replayed into theirs.
 */
export const PENDING_KEY = 'focus-space:tasks:pending'

export type Pending = { saved: string[]; removed: string[] }

const ids = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])

function readAll(): Record<string, Pending> {
  const raw = readJSON(PENDING_KEY)
  if (!isRecord(raw)) return {}
  const out: Record<string, Pending> = {}
  for (const [user, p] of Object.entries(raw)) if (isRecord(p)) out[user] = { saved: ids(p.saved), removed: ids(p.removed) }
  return out
}

export function readPending(userId: string): Pending {
  return readAll()[userId] ?? { saved: [], removed: [] }
}

/** Replaces this account's list; an empty one is dropped. */
export function writePending(userId: string, p: Pending): void {
  const all = readAll()
  if (p.saved.length || p.removed.length) all[userId] = p
  else delete all[userId]
  if (Object.keys(all).length) writeJSON(PENDING_KEY, all)
  else localStorage.removeItem(PENDING_KEY)
}

/** `saved`: the browser's copy of this task wins at the next sign-in. `removed`: the task is deleted from the account then. */
export function notePending(userId: string, kind: keyof Pending, id: string): void {
  const p = readPending(userId)
  const other: keyof Pending = kind === 'saved' ? 'removed' : 'saved'
  p[other] = p[other].filter((x) => x !== id)
  if (!p[kind].includes(id)) p[kind].push(id)
  writePending(userId, p)
}
