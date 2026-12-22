export const PRIORITIES = ['high', 'medium', 'low'] as const
export type Priority = (typeof PRIORITIES)[number]

export type Task = {
  id: string
  text: string
  done: boolean
  active: boolean
  createdAt: string
  /** Longer notes for the task; written in the full-screen view. */
  description?: string
  /** Where the user dragged it in the list. Unset until it is moved: then createdAt decides. */
  position?: number
  /** Unset: never given one. null: taken away again (kept, so the account clears it too). */
  priority?: Priority | null
}

export interface TaskRepo {
  list(): Promise<Task[]>
  save(t: Task): Promise<void>
  /** Several at once, where that is cheaper than one by one. */
  saveMany?(tasks: Task[]): Promise<void>
  remove(id: string): Promise<void>
  /** Whether changes that couldn't be saved are kept to be sent again: they stay on screen instead of being rolled back. */
  unsent?(): boolean
  /** Calls back when the tasks change somewhere else (another tab); returns the unsubscribe. */
  subscribe?(onChange: () => void): () => void
}
