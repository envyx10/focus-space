import { useEffect } from 'react'
import type { Task } from '@/features/tasks/types'
import { pruneImages } from './imageStore'

let done = false

/** Everything stored in localStorage, as text: unread task data and rescue copies mention their images too. */
export function storedText(): string[] {
  try {
    return Array.from({ length: localStorage.length }, (_, i) => localStorage.getItem(localStorage.key(i) ?? '') ?? '')
  } catch {
    return []
  }
}

/**
 * Once per page load, as soon as the task list has loaded, deletes the pasted images nothing mentions any more.
 * Careful on purpose, since a deleted image can't come back:
 * - never with an empty list (a failed or unreadable load also ends "loaded" and empty);
 * - an image counts as used if any description, or any value in localStorage (raw task data, rescue copies), names it;
 * - at start, before anything is edited, so an image just pasted and not saved yet can't be taken for an orphan.
 */
export function usePruneImages(tasks: Task[], loaded: boolean): void {
  useEffect(() => {
    if (!loaded || done || !tasks.length || typeof indexedDB === 'undefined') return
    done = true
    void pruneImages([...tasks.map((k) => k.description ?? ''), ...storedText()]).catch(() => {})
  }, [tasks, loaded])
}
