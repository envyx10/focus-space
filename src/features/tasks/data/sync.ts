import type { TaskRepo } from '@/features/tasks/types'
import { mergeTasks } from './merge'
import { clearPending, readPending } from './pending'

/**
 * Folds the browser-only tasks into the account. Changes the account refused after its session ended go first
 * (pending.ts): deletions are replayed and edited tasks replace the account's copy, which the merge would otherwise
 * keep. Each local task is removed only after the account holds it, and the loop picks up tasks added while a pass
 * was uploading.
 */
export async function moveLocalIntoRemote(local: TaskRepo, remote: TaskRepo): Promise<void> {
  const { saved, removed } = readPending()
  for (const id of removed) await remote.remove(id)
  const ours = new Set(saved)
  for (let pass = 0; pass < 5; pass++) {
    const pending = await local.list()
    if (!pending.length) break
    const current = await remote.list()
    const before = new Map(current.map((t) => [t.id, t]))
    for (const t of pending) if (ours.has(t.id)) await remote.save(t)
    const merged = mergeTasks(
      pending.filter((t) => !ours.has(t.id)),
      current.filter((t) => !ours.has(t.id)),
    )
    for (const t of merged) if (before.get(t.id) !== t) await remote.save(t)
    for (const t of pending) await local.remove(t.id)
  }
  clearPending()
}
