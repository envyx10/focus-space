import { mergeBoards, outlive, sameBoard, type Board } from './boardMerge'

/**
 * The whiteboard of each task, in this browser's IndexedDB and keyed by the task's id: a scene with images can be
 * bigger than what localStorage holds, and this way the task itself needs no new field. An account's boards also go
 * to the server (boardSync.ts): what is noted here is how each one stands with it.
 */
export type { Board }

const DB = 'focus-space-boards'
const BOARDS = 'boards'
/** Whose each board is: an account's id, or null when drawn signed out. Apart from the boards, which can be big. */
const OWNERS = 'owners'
/** How an account's board stands with the server. None yet: drawn before boards were kept there, or never sent. */
const SYNC = 'sync'
export type Owner = string | null
export type Sync = {
  /** The server's version this copy includes; 0 for none. */
  rev: number
  /** Something here the server doesn't have. */
  dirty: boolean
  /** Goes up with every change, to know whether there were more while one was being sent. */
  n: number
}

/** Hears of every board of an account's with something to send. */
export const boardChanges = new EventTarget()

let connection: Promise<IDBDatabase> | null = null

/** One connection for the whole visit: a save when the page is being closed has no time to open another. */
function open(): Promise<IDBDatabase> {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB, 2)
    req.onupgradeneeded = (e) => {
      if (e.oldVersion < 1) {
        req.result.createObjectStore(BOARDS)
        req.result.createObjectStore(OWNERS)
      }
      req.result.createObjectStore(SYNC)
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

/** One transaction over all of it; `work` returns the request whose result is wanted, if any. */
async function run<T>(mode: IDBTransactionMode, work: (boards: IDBObjectStore, owners: IDBObjectStore, sync: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  const db = await open()
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction([BOARDS, OWNERS, SYNC], mode)
    const req = work(tx.objectStore(BOARDS), tx.objectStore(OWNERS), tx.objectStore(SYNC))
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

/** Reads a board and how it stands, and writes what `change` makes of them (nothing if null), all in one go. */
function update(taskId: string, owner: string, change: (board: Board | undefined, sync: Sync | undefined) => { board: Board; sync: Sync } | null): Promise<void> {
  return run<void>('readwrite', (boards, owners, syncs) => {
    const board = boards.get(taskId) as IDBRequest<Board | undefined>
    const sync = syncs.get(taskId) as IDBRequest<Sync | undefined>
    // The second of the two requests: both results are in.
    sync.onsuccess = () => {
      const next = change(board.result, sync.result)
      if (!next) return
      // An empty one is kept if anything was ever drawn on it: the server may have that, or be getting it, and it would
      // come back from there.
      if (next.board.elements.length || next.sync.rev || Object.keys(next.board.gone ?? {}).length) {
        boards.put(next.board, taskId)
        owners.put(owner, taskId)
        syncs.put(next.sync, taskId)
      } else for (const store of [boards, owners, syncs]) store.delete(taskId)
    }
  })
}

/** Takes the board out of this browser. */
export const dropBoard = (taskId: string): Promise<void> => run<void>('readwrite', (...stores) => stores.forEach((s) => void s.delete(taskId)))

/**
 * Stores the board; one with nothing drawn is taken out instead. An account's is put together with the copy already
 * here, which may have taken in another device's drawing since this one was read.
 */
export async function saveBoard(taskId: string, board: Board, owner: Owner = null): Promise<void> {
  if (owner !== null) {
    await update(taskId, owner, (old, sync) => ({ board: old ? mergeBoards(old, board) : board, sync: { rev: sync?.rev ?? 0, dirty: true, n: (sync?.n ?? 0) + 1 } }))
    return void boardChanges.dispatchEvent(new Event('change'))
  }
  if (!board.elements.length) return dropBoard(taskId)
  await run<void>('readwrite', (boards, owners) => {
    boards.put(board, taskId)
    owners.put(owner, taskId)
  })
}

/** What there is to send of a board, or null. */
export async function pendingBoard(taskId: string): Promise<{ board: Board; sync: Sync } | null> {
  // Both in one transaction: with a save in between, the old drawing would pass for the new one.
  let drawn: IDBRequest<Board | undefined> | undefined
  let stands: IDBRequest<Sync | undefined> | undefined
  await run<void>('readonly', (boards, _, syncs) => {
    drawn = boards.get(taskId)
    stands = syncs.get(taskId)
  })
  const board = drawn?.result
  const sync = stands?.result ?? { rev: 0, dirty: true, n: 0 }
  return board && sync.dirty ? { board, sync } : null
}

/** The server's version this browser's copy includes; 0 for none. */
export async function boardRev(taskId: string): Promise<number> {
  return (await run<Sync | undefined>('readonly', (_, __, syncs) => syncs.get(taskId)))?.rev ?? 0
}

/** The server took what was `n` here, and calls it `rev`. */
export const boardSent = (taskId: string, owner: string, rev: number, n: number): Promise<void> =>
  update(taskId, owner, (board, sync) => board ? { board, sync: { rev, dirty: (sync?.n ?? 0) !== n, n: sync?.n ?? 0 } } : null)

/**
 * Takes in the server's copy, put together with this one: what was not sent yet stays, and so does what the server had
 * and lost (a database put back from a copy). It is to be sent again only if the server lacks something of it.
 */
export const boardArrived = (taskId: string, owner: string, theirs: Board, rev: number): Promise<void> =>
  update(taskId, owner, (board, sync) => {
    // Of the two canvas colours, the one not sent yet stays.
    const joined = !board ? theirs : (sync?.dirty ?? true) ? mergeBoards(theirs, board) : mergeBoards(board, theirs)
    return { board: joined, sync: { rev, dirty: !sameBoard(joined, theirs), n: (sync?.n ?? 0) + 1 } }
  })

/** The server no longer has it: this copy is to be sent whole. */
export const boardLost = (taskId: string, owner: string): Promise<void> =>
  update(taskId, owner, (board, sync) => board ? { board, sync: { rev: 0, dirty: true, n: (sync?.n ?? 0) + 1 } } : null)

/** The boards kept here. */
export const boardIds = async (): Promise<string[]> => (await run<IDBValidKey[]>('readonly', (boards) => boards.getAllKeys())).map(String)

type Placed = { id?: string; x?: number; y?: number; width?: number }
const GAP = 120

/** `b` drawn to the right of `a`: both drawings whole, on one board. */
function beside(a: Board, b: Board): Board {
  const left = a.elements as Placed[]
  const have = new Set(left.map((el) => el.id))
  // The same drawing twice stays once. What was deleted from `a` stays so, but this one is another matter.
  const right = outlive((b.elements as Placed[]).filter((el) => !have.has(el.id)), a.gone) as Placed[]
  if (!right.length) return a
  if (!left.length) return { ...b, elements: right, gone: a.gone }
  const end = Math.max(...left.map((el) => (el.x ?? 0) + (el.width ?? 0)))
  const dx = end + GAP - Math.min(...right.map((el) => el.x ?? 0))
  return { ...a, elements: [...left, ...right.map((el) => ({ ...el, x: (el.x ?? 0) + dx, index: null }))], files: { ...b.files, ...a.files } }
}

/** Deletes the boards of an account that no longer exists, and only those. */
export async function dropBoardsOf(owner: string): Promise<void> {
  for (const key of await run<IDBValidKey[]>('readonly', (boards) => boards.getAllKeys())) {
    const whose = await run<Owner | undefined>('readonly', (_, owners) => owners.get(key))
    if (whose === owner) await dropBoard(String(key))
  }
}

/** Gives a task's board to another task of `owner`'s; if that one has its own, the two end up side by side. */
export async function moveBoard(from: string, to: string, owner: Owner = null): Promise<void> {
  const board = await loadBoard(from)
  if (!board) return
  const own = await loadBoard(to)
  await saveBoard(to, own ? beside(own, board) : board, owner)
  await dropBoard(from)
}

/**
 * Deletes from this browser the boards of tasks that no longer exist, given the complete list of `owner`'s tasks. The
 * server clears its own copies, later. Another account's may have something not sent yet and are left alone, and one
 * drawn signed out becomes the owner's when its task is in the list. `mentioned`: other stored text that may still name a task.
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
      await dropBoard(key)
    }
  }
}
