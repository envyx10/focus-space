import { useEffect } from 'react'
import { storedText } from '@/features/tasks/editor/usePruneImages'
import type { Task } from '@/features/tasks/types'
import { pruneBoards, type Owner } from './boardStore'

// Once per owner and page load: signing in is a new list, and the boards drawn before it become the account's.
const done = new Set<Owner>()

/**
 * Deletes the boards of deleted tasks. Not at the moment of deleting: Undo brings the task back,
 * and its board has to be there. As careful as usePruneImages, for the same reason: never with an empty list, and a
 * task named anywhere in localStorage (raw data, rescue copies) keeps its board.
 */
export function usePruneBoards(tasks: Task[], loaded: boolean, owner: Owner): void {
  useEffect(() => {
    if (!loaded || done.has(owner) || !tasks.length || typeof indexedDB === 'undefined') return
    done.add(owner)
    void pruneBoards(tasks.map((k) => k.id), owner, storedText()).catch(() => {})
  }, [tasks, loaded, owner])
}
