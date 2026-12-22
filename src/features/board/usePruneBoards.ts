import { useEffect } from 'react'
import { storedText } from '@/features/tasks/editor/usePruneImages'
import type { Task } from '@/features/tasks/types'
import { pruneBoards } from './boardStore'

let done = false

/**
 * Once per page load, deletes the boards of deleted tasks. Not at the moment of deleting: Undo brings the task back,
 * and its board has to be there. As careful as usePruneImages, for the same reason: never with an empty list, and a
 * task named anywhere in localStorage (raw data, rescue copies) keeps its board.
 */
export function usePruneBoards(tasks: Task[], loaded: boolean): void {
  useEffect(() => {
    if (!loaded || done || !tasks.length || typeof indexedDB === 'undefined') return
    done = true
    void pruneBoards(tasks.map((k) => k.id), storedText()).catch(() => {})
  }, [tasks, loaded])
}
