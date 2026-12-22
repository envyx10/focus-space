import { dropBoardsOf } from '@/features/board/boardStore'
import { forgetOutbox } from '@/features/tasks/data/outbox'
import { writePending } from '@/features/tasks/data/pending'
import { dropImagesOf } from '@/features/tasks/editor/imageStore'
import { forgetDraft } from '@/features/tasks/hooks/useTaskDraft'

const CHANNEL = 'focus-space:account-deleted'

/** Deletes what only this browser kept of an account that no longer exists: unsent changes, whiteboards, images. */
async function forget(userId: string): Promise<void> {
  forgetDraft()
  forgetOutbox(userId)
  writePending(userId, { saved: [], removed: [] })
  // No IndexedDB here: there was nothing in it either.
  await Promise.all([dropBoardsOf(userId), dropImagesOf(userId)]).catch(() => {})
}

/** Forgets the account here, and tells the other tabs, which may still have it open. */
export async function forgetAccount(userId: string): Promise<void> {
  const tabs = new BroadcastChannel(CHANNEL)
  tabs.postMessage(userId)
  tabs.close()
  await forget(userId)
}

/** Calls back once this tab has forgotten an account deleted from another one. */
export function onAccountDeleted(then: () => void): () => void {
  const tabs = new BroadcastChannel(CHANNEL)
  tabs.onmessage = (e) => void forget(String(e.data)).then(then)
  return () => tabs.close()
}
