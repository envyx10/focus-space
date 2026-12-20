import { isRecord, readJSON, writeJSON } from '@/shared/lib/storage'

/**
 * Changes to the account's tasks that it refused because the session had ended (a 401: signed out in another tab, or
 * expired). The tab carries on with the browser's own list; at the next sign-in these are replayed first, so an edit
 * beats the account's older copy and a deleted task doesn't come back.
 */
export const PENDING_KEY = 'focus-space:tasks:pending'

export type Pending = { saved: string[]; removed: string[] }

const ids = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])

export function readPending(): Pending {
  const raw = readJSON(PENDING_KEY)
  return isRecord(raw) ? { saved: ids(raw.saved), removed: ids(raw.removed) } : { saved: [], removed: [] }
}

/** `saved`: the browser's copy of this task wins at the next sign-in. `removed`: the task is deleted from the account then. */
export function notePending(kind: keyof Pending, id: string): void {
  const p = readPending()
  const other: keyof Pending = kind === 'saved' ? 'removed' : 'saved'
  p[other] = p[other].filter((x) => x !== id)
  if (!p[kind].includes(id)) p[kind].push(id)
  writeJSON(PENDING_KEY, p)
}

export function clearPending(): void {
  localStorage.removeItem(PENDING_KEY)
}
