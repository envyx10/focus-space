import { useEffect, useState } from 'react'

// The board is drawn once in App, above both shells. The task page, the shortcut and the board itself talk through here.
const bus = new EventTarget()

let current: string | null = null
const show = (taskId: string | null) => {
  current = taskId
  bus.dispatchEvent(new Event('change'))
}
export const openBoard = (taskId: string): void => show(taskId)
export const closeBoard = (): void => show(null)
/** Whether a board covers the app (leaving the browser's fullscreen must not close the task under it). */
export const boardOpen = (): boolean => current !== null

/** The id of the task whose board is open, or null. */
export function useOpenBoard(): string | null {
  const [id, setId] = useState(current)
  useEffect(() => {
    const sync = () => setId(current)
    sync()
    bus.addEventListener('change', sync)
    return () => bus.removeEventListener('change', sync)
  }, [])
  return id
}

/** Adds text to a description. False when it doesn't fit. */
export type Append = (text: string) => boolean
const pages = new Map<string, Append>()

/** The open page of a task takes what the board adds: it holds a draft of the description that would overwrite it. */
export function registerPage(taskId: string, append: Append): () => void {
  pages.set(taskId, append)
  return () => {
    if (pages.get(taskId) === append) pages.delete(taskId)
  }
}
export const openPage = (taskId: string): Append | undefined => pages.get(taskId)
