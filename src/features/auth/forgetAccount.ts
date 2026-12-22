import { pruneBoards } from '@/features/board/boardStore'
import { forgetOutbox } from '@/features/tasks/data/outbox'
import { writePending } from '@/features/tasks/data/pending'
import { pruneImages } from '@/features/tasks/editor/imageStore'
import { forgetDraft } from '@/features/tasks/hooks/useTaskDraft'

/** Deletes what only this browser kept of an account that no longer exists: unsent changes, whiteboards, images. */
export async function forgetAccount(userId: string): Promise<void> {
  forgetDraft()
  forgetOutbox(userId)
  writePending(userId, { saved: [], removed: [] })
  // No IndexedDB here: there was nothing in it either.
  await Promise.all([pruneBoards([], userId), pruneImages([], userId)]).catch(() => {})
}
