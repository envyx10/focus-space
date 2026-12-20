import { sessionEnded } from '@/features/auth/api'
import type { TaskRepo } from '@/features/tasks/types'
import { isTask, localRepo } from './localRepo'
import { notePending } from './pending'

const BASE = '/api/account/tasks'
/** Fired when the account's tasks changed outside this tab's own edits (e.g. a claimed account's data discarded). */
export const TASKS_CHANGED_EVENT = 'focus-space:tasks-changed'

async function ok(res: Response): Promise<Response> {
  if (res.status === 401) sessionEnded()
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res
}

/** The signed-in account's tasks on the self-hosted server (server/app.ts). The session cookie says whose they are. */
export function serverRepo(): TaskRepo {
  return {
    async list() {
      const data = (await (await ok(await fetch(BASE))).json()) as { tasks?: unknown }
      return Array.isArray(data.tasks) ? data.tasks.filter(isTask) : []
    },
    async save(t) {
      const res = await fetch(`${BASE}/${encodeURIComponent(t.id)}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(t) })
      // The session ended: keep the task in this browser, which the tab falls back to (and folds into the account at
      // the next sign-in), so what was typed meanwhile is not lost. It is saved, so this is no failure to report.
      if (res.status === 401) {
        await localRepo.save(t)
        notePending('saved', t.id)
        sessionEnded()
        return
      }
      await ok(res)
    },
    async remove(id) {
      const res = await fetch(`${BASE}/${encodeURIComponent(id)}`, { method: 'DELETE' })
      // Same for a deletion: the browser's list drops it too, and the account does at the next sign-in.
      if (res.status === 401) {
        await localRepo.remove(id)
        notePending('removed', id)
        sessionEnded()
        return
      }
      await ok(res)
    },
    // Another device may have changed the tasks: read them again whenever this tab comes back to the front.
    subscribe(onChange) {
      const onVisible = () => document.visibilityState === 'visible' && onChange()
      document.addEventListener('visibilitychange', onVisible)
      addEventListener(TASKS_CHANGED_EVENT, onChange)
      return () => {
        document.removeEventListener('visibilitychange', onVisible)
        removeEventListener(TASKS_CHANGED_EVENT, onChange)
      }
    },
  }
}
