import { mediaUrl, refusal, refusedLately, sendMedia, type Refused } from '@/features/tasks/editor/mediaApi'
import { withLock } from '@/shared/lib/lock'
import { boardArrived, boardLost, boardRev, boardSent, pendingBoard, type Board } from './boardStore'

/** Tells the canvases showing a board, in any tab, that the stored one changed. */
export const BOARD_CHANNEL = 'focus-space:boards'
export function announceBoard(taskId: string): void {
  const tabs = new BroadcastChannel(BOARD_CHANNEL)
  tabs.postMessage(taskId)
  tabs.close()
}

const isBoard = (v: unknown): v is Board => typeof v === 'object' && v !== null && Array.isArray((v as Board).elements) && typeof (v as Board).files === 'object'

async function pull(taskId: string, owner: string): Promise<void> {
  const have = await boardRev(taskId)
  const res = await sendMedia(owner, `${mediaUrl('board', taskId)}?have=${have}`)
  if (res.status === 204) return
  if (res.status === 404) return have ? boardLost(taskId, owner) : undefined
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const theirs: unknown = await res.json()
  if (!isBoard(theirs)) throw new Error('not a board')
  await boardArrived(taskId, owner, theirs, Number(res.headers.get('x-rev')))
  announceBoard(taskId)
}

/** Brings the account's copy of a board, if another device stored one since. Throws when the server can't be reached. */
export const pullBoard = (taskId: string, owner: string): Promise<void> => withLock(`board:${taskId}`, () => pull(taskId, owner))

/**
 * Sends what this browser has of a board and the server doesn't. If another device got there first, the two are put
 * together and that is sent. 'synced' once there is nothing left to send, or why the server won't take it; throws when
 * it can't be reached.
 */
export const pushBoard = (taskId: string, owner: string): Promise<'synced' | Refused> =>
  withLock(`board:${taskId}`, async () => {
    // More than a few rounds means someone keeps getting there first: left for the next time.
    for (let round = 0; round < 5; round++) {
      const pending = await pendingBoard(taskId)
      if (!pending) return 'synced'
      const { board, sync } = pending
      const body = new Blob([JSON.stringify(board)])
      const what = `${sync.n}/${body.size}`
      const before = refusedLately(`${owner} ${taskId}`, what)
      if (before) return before
      const res = await sendMedia(owner, mediaUrl('board', taskId), body, sync.rev)
      const why = await refusal(res, `${owner} ${taskId}`, what)
      if (why) return why
      if (res.status === 409) await pull(taskId, owner)
      else if (res.ok) await boardSent(taskId, owner, ((await res.json()) as { rev: number }).rev, sync.n)
      else throw new Error(`HTTP ${res.status}`)
    }
    throw new Error('still changing')
  })
