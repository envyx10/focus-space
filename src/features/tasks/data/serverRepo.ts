import { sessionEnded } from '@/features/auth/api'
import type { Task, TaskRepo } from '@/features/tasks/types'
import { isTask, localRepo } from './localRepo'
import { pick, readOutbox, setChange, withOutbox, type Change } from './outbox'
import { notePending } from './pending'

const BASE = '/api/account/tasks'
/** Reads again when something was written meanwhile, this many times at most. */
const REREADS = 3

/** How a repo meets a change the account didn't take: `keep` it in this browser and send it again, or `fail` like any other error. */
export type OnEnded = 'keep' | 'fail'

/**
 * The signed-in account's tasks on the self-hosted server (server/app.ts). The session cookie says whose they are;
 * `userId` names it for the changes kept in this browser. The tab's own repo keeps them (`keep`): in the outbox while
 * the server can't be reached or refuses them, and in the browser's own list once the session has ended. A failed save
 * still throws, so the page can say so, but it is not lost. The sign-in fold-in must `fail` instead: it removes each
 * task from the browser once the account holds it, which a kept change never got to.
 *
 * Only what changed of a task is sent: another device may have changed the rest since this one read it.
 */
export function serverRepo(userId: string, onEnded: OnEnded = 'keep'): TaskRepo {
  // The account's tasks as last seen here, to tell what a save changes.
  const known = new Map<string, Task>()
  // One request at a time per task, or an older text could arrive after a newer one.
  const queues = new Map<string, Promise<void>>()
  let writes = 0
  let changedElsewhere = () => {}

  const send = async (url: string, init: RequestInit = {}) => {
    const res = await fetch(url, { ...init, headers: { 'content-type': 'application/json', 'x-account': userId } })
    // The session ended, or someone else signed in from another tab: whoever it is now, this tab has to find out.
    if (res.status === 401 || res.status === 409) sessionEnded()
    return res
  }
  const ok = (res: Response) => {
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res
  }
  const at = (id: string) => `${BASE}/${encodeURIComponent(id)}`
  const put = (t: Task) => send(at(t.id), { method: 'PUT', body: JSON.stringify(t) })

  async function deliver(id: string): Promise<void> {
    const change = readOutbox(userId)[id]
    if (!change) return
    const removed = 'removed' in change
    const res = removed
      ? await send(at(id), { method: 'DELETE' })
      : change.fields
        ? await send(at(id), { method: 'PATCH', body: JSON.stringify(pick(change.task, change.fields)) })
        : await put(change.task)
    const gone = res.status === 404 && !removed // deleted on another device: that wins
    if (res.status === 401) {
      // The tab falls back to the browser's list, and the change is replayed at this account's next sign-in.
      if (removed) await localRepo.remove(id)
      else await localRepo.save(change.task)
      notePending(userId, removed ? 'removed' : 'saved', id)
    } else if (!gone) ok(res)
    writes++
    if (removed || gone) known.delete(id)
    else known.set(id, { ...known.get(id), ...change.task })
    // Changed again while this was on its way: that one is next in the queue.
    if (readOutbox(userId)[id]?.n === change.n) setChange(userId, id, undefined)
    if (gone) changedElsewhere()
  }

  const enqueue = (id: string): Promise<void> => {
    const turn = (queues.get(id) ?? Promise.resolve()).catch(() => {}).then(() => deliver(id))
    queues.set(id, turn)
    const done = () => void (queues.get(id) === turn && queues.delete(id))
    turn.then(done, done)
    return turn
  }

  const change = (id: string, c: Omit<Change, 'n'>) => {
    writes++
    // Written before anything is awaited: a page that is closing gets no further than this.
    setChange(userId, id, { ...c, n: crypto.randomUUID() } as Change)
    return enqueue(id)
  }

  const read = async (): Promise<Task[]> => {
    const data = (await ok(await send(BASE)).json()) as { tasks?: unknown }
    return Array.isArray(data.tasks) ? data.tasks.filter(isTask) : []
  }

  if (onEnded === 'fail')
    return {
      list: read,
      save: async (t) => void ok(await put(t)),
      remove: async (id) => void ok(await send(at(id), { method: 'DELETE' })),
    }

  return {
    async list() {
      await Promise.all(Object.keys(readOutbox(userId)).map((id) => enqueue(id).catch(() => {})))
      let list: Task[]
      let before: number
      let tries = 0
      // A list asked for before a save would show the task as it was.
      do {
        before = writes
        list = await read()
      } while (before !== writes && tries++ < REREADS)
      known.clear()
      for (const t of list) known.set(t.id, t)
      return withOutbox(userId, list)
    },
    async save(t) {
      const waiting = readOutbox(userId)[t.id]
      const base = known.get(t.id)
      const unsent = waiting && 'task' in waiting ? waiting : undefined
      // Not in the account yet, or taken out of it: whole.
      if (!base || unsent?.fields === null || (waiting && 'removed' in waiting)) return change(t.id, { task: t, fields: null })
      const keys = [...new Set([...Object.keys(base), ...Object.keys(t)])] as (keyof Task)[]
      const fields = new Set([...(unsent?.fields ?? []), ...keys.filter((k) => base[k] !== t[k])])
      if (fields.size) await change(t.id, { task: t, fields: [...fields] })
    },
    remove: (id) => change(id, { removed: true }),
    unsent: () => Object.keys(readOutbox(userId)).length > 0,
    // Another device may have changed the tasks: read them again whenever this tab comes back to the front, or online.
    subscribe(onChange) {
      changedElsewhere = onChange
      const onVisible = () => document.visibilityState === 'visible' && onChange()
      document.addEventListener('visibilitychange', onVisible)
      addEventListener('online', onChange)
      return () => {
        changedElsewhere = () => {}
        document.removeEventListener('visibilitychange', onVisible)
        removeEventListener('online', onChange)
      }
    },
  }
}
