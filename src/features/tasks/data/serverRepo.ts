import { sessionEnded } from '@/features/auth/api'
import type { TaskRepo } from '@/features/tasks/types'
import { isTask, localRepo } from './localRepo'

const BASE = '/api/account/tasks'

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
      // the next sign-in), so what was typed meanwhile is not lost.
      if (res.status === 401) await localRepo.save(t)
      await ok(res)
    },
    async remove(id) {
      await ok(await fetch(`${BASE}/${encodeURIComponent(id)}`, { method: 'DELETE' }))
    },
    // Another device may have changed the tasks: read them again whenever this tab comes back to the front.
    subscribe(onChange) {
      const onVisible = () => document.visibilityState === 'visible' && onChange()
      document.addEventListener('visibilitychange', onVisible)
      return () => document.removeEventListener('visibilitychange', onVisible)
    },
  }
}
