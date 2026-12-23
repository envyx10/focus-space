// What an image or a whiteboard has to be, apart from where they are kept (media.ts, which only runs in Bun).
import type { UserData } from './userData'

export type Kind = 'image' | 'board'

/** Largest image or board accepted. A pasted image is scaled down first; a board can hold several. */
export const MEDIA_MAX = 10 * 1024 * 1024

/** What the account's tasks use: the ids of the tasks (a board has its task's) and of the images they name. */
export type Used = { boards: Set<string>; images: Set<string> }

export const inUse = (data: Pick<UserData, 'taskIds' | 'tasksJson'>, userId: string): Used => ({
  boards: new Set(data.taskIds(userId)),
  images: new Set([...data.tasksJson(userId).matchAll(/fs-img:([0-9a-f-]{36})/g)].map((m) => m[1]!)),
})

/** Whether the bytes are an image the app makes or shows: PNG, JPEG or WebP. The sender's word for it is not enough. */
export function isImage(b: Uint8Array): boolean {
  const at = (i: number, text: string) => [...text].every((c, k) => b[i + k] === c.charCodeAt(0))
  return at(0, '\x89PNG\r\n\x1a\n') || (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) || (at(0, 'RIFF') && at(8, 'WEBP'))
}

/** Whether the bytes are a board as the app stores them (src/features/board/boardStore.ts). */
export function isBoard(b: Uint8Array): boolean {
  try {
    const v = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(b)) as Record<string, unknown> | null
    return typeof v === 'object' && v !== null && Array.isArray(v.elements) && typeof v.files === 'object' && v.files !== null
  } catch {
    return false
  }
}
