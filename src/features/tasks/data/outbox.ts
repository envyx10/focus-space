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

type Box = Record<string, Record<string, Change>>

const isChange = (v: unknown): v is Change =>
  isRecord(v) && typeof v.n === 'string' && (v.removed === true || (isTask(v.task) && (v.fields === null || Array.isArray(v.fields))))

function readAll(): Box {
  const raw = readJSON(OUTBOX_KEY)
  const out: Box = {}
  if (!isRecord(raw)) return out
  for (const [user, changes] of Object.entries(raw)) {
    if (isRecord(changes)) out[user] = Object.fromEntries(Object.entries(changes).filter((e): e is [string, Change] => isChange(e[1])))
  }
  return out
}

// What could not be written (storage full or blocked): it lives here for as long as the tab does.
const inMemory: Box = {}

export function readOutbox(userId: string): Record<string, Change> {
  return { ...readAll()[userId], ...inMemory[userId] }
}

/** Keeps the change (undefined: there is none any more) for this account's task. */
export function setChange(userId: string, id: string, change: Change | undefined): void {
  const all = readAll()
  const own = { ...all[userId] }
  if (change) own[id] = change
  else delete own[id]
  if (Object.keys(own).length) all[userId] = own
  else delete all[userId]
  delete inMemory[userId]?.[id]
  try {
    if (Object.keys(all).length) localStorage.setItem(OUTBOX_KEY, JSON.stringify(all))
    else localStorage.removeItem(OUTBOX_KEY)
  } catch {
    if (change) (inMemory[userId] ??= {})[id] = change
  }
}

/** Drops everything waiting for an account that is gone. */
export function forgetOutbox(userId: string): void {
  for (const id of Object.keys(readOutbox(userId))) setChange(userId, id, undefined)
}

/** `list` with this account's unsent changes applied. */
export function withOutbox(userId: string, list: Task[]): Task[] {
  const changes = readOutbox(userId)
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
