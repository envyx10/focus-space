import type { TaskRepo } from '@/features/tasks/types'
import { mergeTasks } from './merge'
import { forgetMovedElsewhere, readPending, writePending } from './pending'

const idsIn = async (repo: TaskRepo) => new Set((await repo.list()).map((t) => t.id))

/**
 * Folds the browser-only tasks into the account. Changes the account refused after its session ended go first
 * (pending.ts): deletions are replayed, and so is the deletion of a task kept after a 401 that this browser then
 * deleted too; edited tasks replace the account's copy, which the merge would otherwise keep. Each local task is
 * removed only after the account holds it, and the loop picks up tasks added while a pass was uploading. Whatever
 * is still in the browser at the end keeps its mark for the next try. `remote` must fail on an ended session
 * (serverRepo's `fail`): a task it didn't take must stay in the browser.
 */
export async function moveLocalIntoRemote(local: TaskRepo, remote: TaskRepo, userId: string): Promise<void> {
  const { saved, removed } = readPending(userId)
  const here = await idsIn(local)
  for (const id of [...removed, ...saved.filter((id) => !here.has(id))]) await remote.remove(id)
  const ours = new Set(saved.filter((id) => here.has(id)))
  writePending(userId, { saved: [...ours], removed: [] })
  const moved: string[] = []
  for (let pass = 0; pass < 5; pass++) {
    const browser = await local.list()
    if (!browser.length) break
    const current = await remote.list()
    const before = new Map(current.map((t) => [t.id, t]))
    for (const t of browser) if (ours.has(t.id)) await remote.save(t)
    const merged = mergeTasks(
      browser.filter((t) => !ours.has(t.id)),
      current.filter((t) => !ours.has(t.id)),
    )
    for (const t of merged) if (before.get(t.id) !== t) await remote.save(t)
    for (const t of browser) {
      await local.remove(t.id)
      moved.push(t.id)
    }
  }
  const left = await idsIn(local)
  writePending(userId, { saved: [...ours].filter((id) => left.has(id)), removed: [] })
  forgetMovedElsewhere(userId, moved)
}
