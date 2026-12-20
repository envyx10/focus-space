import type { TaskRepo } from '@/features/tasks/types'
import { isTask } from './localRepo'

const BASE = '/api/account/tasks'

async function ok(res: Response): Promise<Response> {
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
      await ok(await fetch(`${BASE}/${encodeURIComponent(t.id)}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(t) }))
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
