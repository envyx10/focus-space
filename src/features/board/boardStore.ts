/**
 * The whiteboard of each task, in this browser's IndexedDB and keyed by the task's id: a scene with images can be
 * bigger than what localStorage holds, and this way the task itself needs no new field (nor the account's data).
 */

/** What a board keeps: Excalidraw's elements and images as they come, and the canvas colour. */
export type Board = { elements: readonly unknown[]; files: Record<string, unknown>; background?: string }

const DB = 'focus-space-boards'
const STORE = 'boards'

let connection: Promise<IDBDatabase> | null = null

/** One connection for the whole visit: a save when the page is being closed has no time to open another. */
function open(): Promise<IDBDatabase> {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => {
      req.result.onclose = () => (connection = null)
      // Another tab with a newer version, or the user clearing the site's data: let go, and open again if needed.
      req.result.onversionchange = () => {
        req.result.close()
        connection = null
      }
      resolve(req.result)
    }
    req.onerror = () => reject(req.error)
  }).catch((e: unknown) => {
    connection = null
    throw e
  })
  return connection
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode)
    const req = fn(tx.objectStore(STORE))
    // "complete", not the request's success: a full disk fails the transaction after the request went well.
    tx.oncomplete = () => resolve(req.result)
    tx.onabort = () => reject(tx.error)
    tx.onerror = () => reject(tx.error)
  })
}

/** The task's board, or null if it never had one. */
export async function loadBoard(taskId: string): Promise<Board | null> {
  return (await run<Board | undefined>('readonly', (s) => s.get(taskId))) ?? null
}

/** Stores the board; one with nothing drawn is taken out instead. */
export async function saveBoard(taskId: string, board: Board): Promise<void> {
  if (board.elements.length) await run('readwrite', (s) => s.put(board, taskId))
  else await run('readwrite', (s) => s.delete(taskId))
}

/** Deletes the boards of tasks that no longer exist. `mentioned`: other stored text that may still name a task. */
export async function pruneBoards(taskIds: string[], mentioned: string[] = []): Promise<void> {
  const used = new Set(taskIds)
  const keys = await run<IDBValidKey[]>('readonly', (s) => s.getAllKeys())
  for (const key of keys) {
    if (typeof key !== 'string' || used.has(key) || mentioned.some((text) => text.includes(key))) continue
    await run('readwrite', (s) => s.delete(key))
  }
}
