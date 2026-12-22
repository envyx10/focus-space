import { useEffect } from 'react'
import { boardChanges, boardIds } from '@/features/board/boardStore'
import { pushBoard } from '@/features/board/boardSync'
import type { Task } from '@/features/tasks/types'
import { useLatest } from '@/shared/hooks/useLatest'
import { keepTrying } from '@/shared/lib/keepTrying'
import { imageIds, sendImage, storedImages } from './imageStore'
import { sendMedia } from './mediaApi'

/** A board open on screen sends itself; this comes after it, for the ones changed any other way. */
const CHANGED_MS = 5000

/** Sends the images and boards of these tasks that this browser has and the account doesn't. Throws to be tried again. */
export async function sendMissing(owner: string, tasks: Task[]): Promise<void> {
  const mine = new Set(tasks.map((k) => k.id))
  let failed = false
  const each = async (ids: string[], send: (id: string) => Promise<unknown>) => {
    for (const id of ids) await send(id).catch(() => (failed = true))
  }
  // What is only here, before anything else can go wrong with this browser. One by one: they are heavy.
  await each((await boardIds()).filter((id) => mine.has(id)), (id) => pushBoard(id, owner))

  const named = new Set(tasks.flatMap((k) => imageIds(k.description ?? '')))
  const here = (await storedImages()).filter((id) => named.has(id))
  if (here.length) {
    const res = await sendMedia(owner, '/api/account/media')
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const { media } = (await res.json()) as { media: { kind: string; id: string }[] }
    const there = new Set(media.filter((m) => m.kind === 'image').map((m) => m.id))
    await each(here.filter((id) => !there.has(id)), (id) => sendImage(owner, id))
  }
  if (failed) throw new Error('some left')
}

/**
 * Keeps the account's images and whiteboards on the server: what was drawn or pasted offline, before there was an
 * account, or before the server kept them. `owner` is null while signed out; `ready`, once its whole task list is in.
 */
export function useMediaSync(owner: string | null, tasks: Task[], ready: boolean): void {
  const latest = useLatest(tasks)
  // Tasks folded in on signing in, or undone, may bring images and boards with them.
  const count = tasks.length
  useEffect(() => {
    if (owner === null || !ready || typeof indexedDB === 'undefined') return
    let stop = () => {}
    const run = () => {
      stop()
      stop = keepTrying(() => sendMissing(owner, latest.current))
    }
    let timer = setTimeout(run, 1000)
    const soon = () => {
      clearTimeout(timer)
      timer = setTimeout(run, CHANGED_MS)
    }
    boardChanges.addEventListener('change', soon)
    addEventListener('online', soon)
    return () => {
      clearTimeout(timer)
      stop()
      boardChanges.removeEventListener('change', soon)
      removeEventListener('online', soon)
    }
  }, [owner, ready, latest, count])
}
