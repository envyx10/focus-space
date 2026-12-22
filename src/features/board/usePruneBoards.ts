import { useEffect } from 'react'
import { storedText } from '@/features/tasks/editor/usePruneImages'
import { TASKS_KEY } from '@/features/tasks/data/localRepo'
import type { Task } from '@/features/tasks/types'
import { pruneBoards, type Owner } from './boardStore'

// Once per owner and page load: signing in is a new list, and the boards drawn before it become the account's.
const done = new Set<Owner>()

/** Whether the browser's own list is there, even if empty: without it (blocked or cleared storage) none is no answer. */
function localListStored(): boolean {
  try {
    return localStorage.getItem(TASKS_KEY) !== null
  } catch {
    return false
  }
}

/**
 * Deletes the boards of deleted tasks. Not at the moment of deleting: Undo brings the task back,
 * and its board has to be there. `read`: the list was really read, not just given up on. A task named anywhere in
 * localStorage (raw data, rescue copies) keeps its board.
 */
export function usePruneBoards(tasks: Task[], read: boolean, owner: Owner): void {
  useEffect(() => {
    if (!read || done.has(owner) || typeof indexedDB === 'undefined') return
    if (!tasks.length && owner === null && !localListStored()) return
    done.add(owner)
    void pruneBoards(tasks.map((k) => k.id), owner, storedText()).catch(() => {})
  }, [tasks, read, owner])
}
