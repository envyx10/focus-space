import { sessionEnded } from '@/features/auth/api'
import type { TaskRepo } from '@/features/tasks/types'
import { isTask, localRepo } from './localRepo'
import { notePending } from './pending'

const BASE = '/api/account/tasks'

async function ok(res: Response): Promise<Response> {
  if (res.status === 401) sessionEnded()
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res
}

/** How a repo meets an ended session (401): `keep` the change in this browser, or `fail` like any other error. */
export type OnEnded = 'keep' | 'fail'

/**
 * The signed-in account's tasks on the self-hosted server (server/app.ts). The session cookie says whose they are;
 * `userId` names it for the changes kept in this browser when that session has ended. The tab's own repo keeps them
 * (`keep`): what was typed meanwhile isn't lost, so it's no failure to report. The sign-in fold-in must `fail`
 * instead: it removes each task from the browser once the account holds it, which a kept change never got to.
 */
export function serverRepo(userId: string, onEnded: OnEnded = 'keep'): TaskRepo {
  // On a 401 the tab falls back to the browser's list, and the change is replayed at this account's next sign-in.
  async function keepOrThrow(res: Response, keepLocally: () => Promise<void>, kind: 'saved' | 'removed', id: string) {
    if (res.status !== 401 || onEnded !== 'keep') return ok(res)
    await keepLocally()
    notePending(userId, kind, id)
    sessionEnded()
  }
  return {
    async list() {
      const data = (await (await ok(await fetch(BASE))).json()) as { tasks?: unknown }
      return Array.isArray(data.tasks) ? data.tasks.filter(isTask) : []
    },
    async save(t) {
      const res = await fetch(`${BASE}/${encodeURIComponent(t.id)}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(t) })
      await keepOrThrow(res, () => localRepo.save(t), 'saved', t.id)
    },
    async remove(id) {
      const res = await fetch(`${BASE}/${encodeURIComponent(id)}`, { method: 'DELETE' })
      await keepOrThrow(res, () => localRepo.remove(id), 'removed', id)
    },
    // Another device may have changed the tasks: read them again whenever this tab comes back to the front.
    subscribe(onChange) {
      const onVisible = () => document.visibilityState === 'visible' && onChange()
      document.addEventListener('visibilitychange', onVisible)
      return () => document.removeEventListener('visibilitychange', onVisible)
    },
  }
}
