import type { Task, TaskRepo } from '@/features/tasks/types'
import { withLock } from '@/shared/lib/lock'
import { mergeTasks, twinOf } from './merge'
import { forgetMovedElsewhere, readPending, writePending } from './pending'

const idsIn = async (repo: TaskRepo) => new Set((await repo.list()).map((t) => t.id))

/**
 * Folds the browser-only tasks into the account. Changes the account refused after its session ended go first
 * (pending.ts): deletions are replayed, and so is the deletion of a task kept after a 401 that this browser then
 * deleted too; edited tasks replace the account's copy, which the merge would otherwise keep. Each local task is
 * removed only after the account holds it, and the loop picks up tasks added while a pass was uploading. Marks are
 * settled task by task as each leaves the browser, so a failure on a later pass can't leave a mark for a task the
 * account already holds; whatever is still in the browser keeps its mark for the next try. `remote` must fail on an
 * ended session (serverRepo's `fail`): a task it didn't take must stay in the browser. `onTwin`: a local task was
 * dropped for one the account already had; what this browser keeps under its id (its whiteboard) goes to that one.
 */
export function moveLocalIntoRemote(local: TaskRepo, remote: TaskRepo, userId: string, onTwin?: OnTwin): Promise<void> {
  return withLock('fold-in', (alone) => foldIn(local, remote, userId, onTwin, alone))
}

type OnTwin = (from: string, to: string) => Promise<void>

async function foldIn(local: TaskRepo, remote: TaskRepo, userId: string, onTwin: OnTwin | undefined, alone: boolean): Promise<void> {
  const { saved, removed } = readPending(userId)
  const here = await idsIn(local)
  for (const id of [...removed, ...saved.filter((id) => !here.has(id))]) await remote.remove(id)
  const ours = new Set(saved.filter((id) => here.has(id)))
  writePending(userId, { saved: [...ours], removed: [] })
  // After each pass, the tasks that left the browser are in the account: no mark of ours or another account's is left
  // for them (one still in the browser, e.g. written back by another tab, keeps its mark for the next try).
  const settle = async (passed: Task[]) => {
    const left = await idsIn(local)
    const moved = passed.map((t) => t.id).filter((id) => !left.has(id))
    if (moved.filter((id) => ours.delete(id)).length) writePending(userId, { saved: [...ours], removed: [] })
    forgetMovedElsewhere(userId, moved)
  }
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
      const now = (await local.list()).find((x) => x.id === t.id)
      const twin = ours.has(t.id) ? undefined : twinOf(t, merged)
      // Gone from the browser while it was on its way up: deleted here, so from the account too. Unless another tab may
      // be folding in as well: then it is that tab that moved it, and deleting it would lose it.
      if (!now) {
        if (!twin && alone) await remote.remove(t.id)
        continue
      }
      // Edited meanwhile: it stays for the next pass, where this browser's version wins.
      if (JSON.stringify(now) !== JSON.stringify(t)) {
        ours.add(t.id)
        writePending(userId, { saved: [...ours], removed: [] })
        continue
      }
      if (twin) await onTwin?.(t.id, twin.id).catch(() => {}) // a board that can't be moved must not stop the tasks
      await local.remove(t.id)
    }
    await settle(browser)
  }
}
