/**
 * The whiteboard of each task, in this browser's IndexedDB and keyed by the task's id: a scene with images can be
 * bigger than what localStorage holds, and this way the task itself needs no new field (nor the account's data).
 */

/** What a board keeps: Excalidraw's elements and images as they come, and the canvas colour. */
export type Board = { elements: readonly unknown[]; files: Record<string, unknown>; background?: string }

const DB = 'focus-space-boards'
const BOARDS = 'boards'
/** Whose each board is: an account's id, or null when drawn signed out. Apart from the boards, which can be big. */
const OWNERS = 'owners'
export type Owner = string | null

let connection: Promise<IDBDatabase> | null = null

/** One connection for the whole visit: a save when the page is being closed has no time to open another. */
function open(): Promise<IDBDatabase> {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore(BOARDS)
      req.result.createObjectStore(OWNERS)
    }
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

/** One transaction over both stores; `work` returns the request whose result is wanted, if any. */
async function run<T>(mode: IDBTransactionMode, work: (boards: IDBObjectStore, owners: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  const db = await open()
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction([BOARDS, OWNERS], mode)
    const req = work(tx.objectStore(BOARDS), tx.objectStore(OWNERS))
    // "complete", not the request's success: a full disk fails the transaction after the request went well.
    tx.oncomplete = () => resolve(req?.result as T)
    tx.onabort = () => reject(tx.error)
    tx.onerror = () => reject(tx.error)
  })
}

/** The task's board, or null if it never had one. */
export async function loadBoard(taskId: string): Promise<Board | null> {
  return (await run<Board | undefined>('readonly', (boards) => boards.get(taskId))) ?? null
}

/** Stores the board; one with nothing drawn is taken out instead. */
export function saveBoard(taskId: string, board: Board, owner: Owner = null): Promise<void> {
  return run<void>('readwrite', (boards, owners) => {
    if (board.elements.length) {
      boards.put(board, taskId)
      owners.put(owner, taskId)
    } else {
      boards.delete(taskId)
      owners.delete(taskId)
    }
  })
}

type Placed = { id?: string; x?: number; y?: number; width?: number }
const GAP = 120

/** `b` drawn to the right of `a`: both drawings whole, on one board. */
function beside(a: Board, b: Board): Board {
  const left = a.elements as Placed[]
  const have = new Set(left.map((el) => el.id))
  const right = (b.elements as Placed[]).filter((el) => !have.has(el.id)) // the same drawing twice stays once
  const end = Math.max(...left.map((el) => (el.x ?? 0) + (el.width ?? 0)))
  const dx = end + GAP - Math.min(...right.map((el) => el.x ?? 0))
  return { ...a, elements: [...left, ...right.map((el) => ({ ...el, x: (el.x ?? 0) + dx, index: null }))], files: { ...b.files, ...a.files } }
}

/** Deletes the boards of an account that no longer exists, and only those. */
export async function dropBoardsOf(owner: string): Promise<void> {
  for (const key of await run<IDBValidKey[]>('readonly', (boards) => boards.getAllKeys())) {
    const whose = await run<Owner | undefined>('readonly', (_, owners) => owners.get(key))
    if (whose === owner) await saveBoard(String(key), { elements: [], files: {} })
  }
}

/** Gives a task's board to another task of `owner`'s; if that one has its own, the two end up side by side. */
export async function moveBoard(from: string, to: string, owner: Owner = null): Promise<void> {
  const board = await loadBoard(from)
  if (!board) return
  const own = await loadBoard(to)
  await saveBoard(to, own ? beside(own, board) : board, owner)
  await saveBoard(from, { elements: [], files: {} })
}

/**
 * Deletes the boards of tasks that no longer exist, given the complete list of `owner`'s tasks. Boards are only in
 * this browser, so another account's are left alone, and one drawn signed out becomes the owner's when its task is in
 * the list. `mentioned`: other stored text that may still name a task.
 */
export async function pruneBoards(taskIds: string[], owner: Owner = null, mentioned: string[] = []): Promise<void> {
  const used = new Set(taskIds)
  const keys = await run<IDBValidKey[]>('readonly', (boards) => boards.getAllKeys())
  for (const key of keys) {
    if (typeof key !== 'string') continue
    const whose = (await run<Owner | undefined>('readonly', (_, owners) => owners.get(key))) ?? null
    if (used.has(key)) {
      if (whose !== owner) await run('readwrite', (_, owners) => void owners.put(owner, key))
    } else if ((whose === null || whose === owner) && !mentioned.some((text) => text.includes(key))) {
      await saveBoard(key, { elements: [], files: {} })
    }
  }
}
