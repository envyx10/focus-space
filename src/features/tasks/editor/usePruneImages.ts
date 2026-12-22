import { useEffect } from 'react'
import type { Task } from '@/features/tasks/types'
import { pruneImages, setImageOwner } from './imageStore'

// Once per page load, and again when the owner changes.
let last: string | null | undefined

/** Everything stored in localStorage, as text: unread task data and rescue copies mention their images too. */
export function storedText(): string[] {
  try {
    return Array.from({ length: localStorage.length }, (_, i) => localStorage.getItem(localStorage.key(i) ?? '') ?? '')
  } catch {
    return []
  }
}

/**
 * As soon as the task list has loaded, deletes the pasted images nothing mentions any more.
 * Careful on purpose, since one that never reached an account can't come back:
 * - never with an empty list (a failed or unreadable load also ends "loaded" and empty);
 * - an image counts as used if any description, or any value in localStorage (raw task data, rescue copies), names it;
 * - at start, before anything is edited, so an image just pasted and not saved yet can't be taken for an orphan.
 */
export function usePruneImages(tasks: Task[], loaded: boolean, owner: string | null): void {
  useEffect(() => setImageOwner(owner), [owner])
  useEffect(() => {
    if (!loaded || last === owner || !tasks.length || typeof indexedDB === 'undefined') return
    last = owner
    void pruneImages([...tasks.map((k) => k.description ?? ''), ...storedText()], owner).catch(() => {})
  }, [tasks, loaded, owner])
}
