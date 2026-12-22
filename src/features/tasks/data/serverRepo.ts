import { newId } from '@/shared/lib/id'
import { sessionEnded } from '@/features/auth/api'
import type { Task, TaskRepo } from '@/features/tasks/types'
import { withLock } from '@/shared/lib/lock'
import { isTask } from './localRepo'
import { getChange, pick, readOutbox, setChange, waitingIds, withChanges, withOutbox, type Change } from './outbox'

const BASE = '/api/account/tasks'
/** Requests on their way at once: an import would otherwise start thousands. */
const AT_ONCE = 6
/** A write that hangs would hold up everything behind it, other tabs included. Reading a long list may well take longer. */
const TIMEOUT_MS = 20_000
/** How long reading waits for what is on its way; the rest is shown over what comes back. */
const FLUSH_MS = 3000

/** How a repo meets a change the account didn't take: `keep` it in this browser and send it again, or `fail` like any other error. */
export type OnEnded = 'keep' | 'fail'

/**
 * The signed-in account's tasks on the self-hosted server (server/app.ts). The session cookie says whose they are;
 * `userId` names it for the changes kept in this browser. The tab's own repo keeps them (`keep`) in the outbox while the
 * server can't be reached or refuses them, and also when the session has ended or is someone else's: they wait there
 * for this account, out of sight of whoever comes next. A failed save still throws, so the page can say so, but it is
 * not lost. The sign-in fold-in must `fail` instead: it removes each
 * task from the browser once the account holds it, which a kept change never got to.
 *
 * Only what changed of a task is sent: another device may have changed the rest since this one read it.
 */
export function serverRepo(userId: string, onEnded: OnEnded = 'keep'): TaskRepo {
  // The account's tasks as the server last had them.
  const known = new Map<string, Task>()
  // And as this tab last had them on screen: what differs from that is what someone just changed here.
  const seen = new Map<string, Task>()
  let listed = false
  // One request at a time per task, or an older text could arrive after a newer one.
  const queues = new Map<string, Promise<void>>()
  // Those whose last try failed: still so while they are tried again.
  const failed = new Set<string>()
  // What was delivered while each list was being read: the answer may be from before.
  const readers = new Set<[string, Change][]>()
  let changedElsewhere = () => {}

  const send = async (url: string, init: RequestInit = {}) => {
    const res = await fetch(url, { ...init, signal: init.method ? AbortSignal.timeout(TIMEOUT_MS) : undefined, headers: { 'content-type': 'application/json', 'x-account': userId } })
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
    // Read under the lock: another tab may have just sent it.
    const change = getChange(userId, id)
    if (!change) return
    const removed = 'removed' in change
    const first = removed
      ? await send(at(id), { method: 'DELETE' })
      : change.fields
        ? await send(at(id), { method: 'PATCH', body: JSON.stringify(pick(change.task, change.fields)) })
        : await put(change.task)
    // A server gone back to a version from before partial changes.
    const res = first.status === 405 && !removed ? await put(change.task) : first
    // Its session is over: nothing to report, it goes when the account is back.
    if (res.status === 401) return
    // Deleted on another device: that wins. Only when the server says just that: any proxy can answer 404.
    const gone = res.status === 404 && !removed && ((await res.json().catch(() => null)) as { error?: string } | null)?.error === 'no-task'
    if (!gone) ok(res)
    for (const delivered of readers) delivered.push([id, gone ? { n: change.n, removed: true } : change])
    if (removed || gone) known.delete(id)
    else known.set(id, { ...known.get(id), ...change.task })
    // Changed again while this was on its way: that one is next in the queue.
    if (getChange(userId, id)?.n === change.n) setChange(userId, id, undefined)
    if (gone) changedElsewhere()
  }

  let busy = 0
  const line: (() => void)[] = []
  const slot = async (work: () => Promise<void>) => {
    if (busy >= AT_ONCE) await new Promise<void>((go) => line.push(go))
    else busy++
    try {
      await work()
    } finally {
      // The place goes straight to the next in line, if there is one.
      const next = line.shift()
      if (next) next()
      else busy--
    }
  }

  const enqueue = (id: string): Promise<void> => {
    const turn = (queues.get(id) ?? Promise.resolve()).catch(() => {}).then(() => slot(() => withLock(`task:${id}`, () => deliver(id))))
    queues.set(id, turn)
    const done = () => void (queues.get(id) === turn && queues.delete(id))
    turn.then(done, done)
    turn.then(
      () => failed.delete(id),
      () => failed.add(id),
    )
    return turn
  }

  const change = (id: string, c: Omit<Change, 'n'>) => {
    // Written before anything is awaited: a page that is closing gets no further than this.
    setChange(userId, id, { ...c, n: newId() } as Change)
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

  const show = (list: Task[]) => {
    const shown = withOutbox(userId, list)
    seen.clear()
    for (const t of shown) seen.set(t.id, t)
    return shown
  }

  return {
    async list() {
      await Promise.race([Promise.all(waitingIds(userId).map((id) => enqueue(id).catch(() => {}))), new Promise((r) => setTimeout(r, FLUSH_MS))])
      // Another tab may be sending these right now: they could be neither in the answer nor waiting any more after it.
      const waiting = readOutbox(userId)
      const delivered: [string, Change][] = []
      readers.add(delivered)
      let list: Task[]
      try {
        list = await read()
      } catch (e) {
        // Out of reach: what was last seen, with what is waiting, another tab's included.
        // Never before a whole list was read: a few tasks taken for all of them would cost the others their boards.
        if (!listed) throw e
        return show([...known.values()])
      } finally {
        readers.delete(delivered)
      }
      list = withChanges(list, waiting)
      // One by one and in order: a task may have changed more than once.
      for (const [id, change] of delivered) list = withChanges(list, { [id]: change })
      known.clear()
      for (const t of list) known.set(t.id, t)
      listed = true
      return show(list)
    },
    async save(t) {
      const waiting = getChange(userId, t.id)
      const base = known.get(t.id)
      const before = seen.get(t.id) ?? base
      seen.set(t.id, t)
      const unsent = waiting && 'task' in waiting ? waiting : undefined
      // Not in the account yet, or taken out of it: whole.
      if (!base || !before || unsent?.fields === null || (waiting && 'removed' in waiting)) return change(t.id, { task: t, fields: null })
      const keys = [...new Set([...Object.keys(before), ...Object.keys(t)])] as (keyof Task)[]
      const mine = keys.filter((k) => before[k] !== t[k])
      // Waiting from another tab, which this one may not have seen: its text stays, and only what changed here is added.
      const theirs = (unsent?.fields ?? []).filter((k) => !mine.includes(k))
      const task = unsent ? { ...t, ...pick(unsent.task, theirs) } : t
      const fields = [...theirs, ...mine]
      if (fields.length) await change(t.id, { task, fields })
    },
    remove: (id) => change(id, { removed: true }),
    // On their way right now is not "couldn't be saved".
    unsent: () => waitingIds(userId).some((id) => failed.has(id) || !queues.has(id)),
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
