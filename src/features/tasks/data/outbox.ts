import { isRecord, readJSON } from '@/shared/lib/storage'
import type { Task } from '@/features/tasks/types'
import { isTask } from './localRepo'

/**
 * Changes to an account's tasks that its server doesn't have yet. Each is written here before it is sent and taken out
 * once the server has it, so a dropped connection, a server error or a closed tab loses nothing: it is sent again
 * later, and until then it is shown over what the server says. Kept per account, like pending.ts (which is for the
 * changes made after the session ended, when the tab goes back to the browser's own list).
 */
export const OUTBOX_KEY = 'focus-space:tasks:outbox'

/** `fields`: what changed of a task the account already has; null for a new one, sent whole. `n` tells a newer change from the one being sent. */
export type Change = { n: string } & ({ task: Task; fields: (keyof Task)[] | null } | { removed: true })

const isChange = (v: unknown): v is Change =>
  isRecord(v) && typeof v.n === 'string' && (v.removed === true || (isTask(v.task) && (v.fields === null || Array.isArray(v.fields))))

// One entry per task: an import of thousands would otherwise write the whole list again for each.
const prefix = (userId: string) => `${OUTBOX_KEY}:${userId}:`

// What could not be written (storage full or blocked): it lives here for as long as the tab does.
const inMemory = new Map<string, Change>()

export function getChange(userId: string, id: string): Change | undefined {
  const key = prefix(userId) + id
  const kept = inMemory.get(key) ?? readJSON(key)
  return isChange(kept) ? kept : undefined
}

/** The tasks of this account with something waiting. */
export function waitingIds(userId: string): string[] {
  const start = prefix(userId)
  const keys = new Set(inMemory.keys())
  try {
    for (let i = 0; i < localStorage.length; i++) keys.add(localStorage.key(i)!)
  } catch {
    // storage blocked: only what this tab holds
  }
  return [...keys].filter((k) => k.startsWith(start)).map((k) => k.slice(start.length))
}

export function readOutbox(userId: string): Record<string, Change> {
  const out: Record<string, Change> = {}
  for (const id of waitingIds(userId)) {
    const change = getChange(userId, id)
    if (change) out[id] = change
  }
  return out
}

/** Keeps the change (undefined: there is none any more) for this account's task. */
export function setChange(userId: string, id: string, change: Change | undefined): void {
  const key = prefix(userId) + id
  inMemory.delete(key)
  try {
    if (change) localStorage.setItem(key, JSON.stringify(change))
    else localStorage.removeItem(key)
  } catch {
    if (change) inMemory.set(key, change)
  }
}

/** Drops everything waiting for an account that is gone. */
export function forgetOutbox(userId: string): void {
  for (const id of Object.keys(readOutbox(userId))) setChange(userId, id, undefined)
}

/** `list` with this account's unsent changes applied. */
export const withOutbox = (userId: string, list: Task[]): Task[] => withChanges(list, readOutbox(userId))

/** `list` with these changes, by task, applied. */
export function withChanges(list: Task[], changes: Record<string, Change>): Task[] {
  const out = list.filter((t) => !(changes[t.id] && 'removed' in changes[t.id]!)).map((t) => {
    const c = changes[t.id]
    if (!c || 'removed' in c) return t
    return c.fields ? { ...t, ...pick(c.task, c.fields) } : c.task
  })
  const have = new Set(list.map((t) => t.id))
  for (const [id, c] of Object.entries(changes)) if (!have.has(id) && 'task' in c && c.fields === null) out.push(c.task)
  return out
}

export const pick = (task: Task, fields: (keyof Task)[]): Partial<Task> => Object.fromEntries(fields.filter((f) => task[f] !== undefined).map((f) => [f, task[f]]))
