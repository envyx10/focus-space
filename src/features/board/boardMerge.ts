/** What a board keeps: Excalidraw's elements and images as they come, and the canvas colour. */
export type Board = {
  elements: readonly unknown[]
  files: Record<string, unknown>
  background?: string
  /** The elements deleted from it and at which version, so that an older copy of the board does not bring them back. */
  gone?: Record<string, number>
}

type El = { id?: string; version?: number; versionNonce?: number; index?: string | null; fileId?: string | null; isDeleted?: boolean }

/** Which of two versions of an element stays: the later one, or on a tie the one Excalidraw itself would pick. */
const newer = (a: El, b: El): El => {
  const [va, vb] = [a.version ?? 0, b.version ?? 0]
  if (va !== vb) return va > vb ? a : b
  return (a.versionNonce ?? 0) <= (b.versionNonce ?? 0) ? a : b
}

const byIndex = (list: El[]): El[] =>
  list.every((el) => typeof el.index === 'string') ? [...list].sort((a, b) => (a.index! < b.index! ? -1 : a.index! > b.index! ? 1 : 0)) : list

/**
 * Two copies of a board as one, element by element: what either has stays, the later version of what both have, and
 * nothing that one of them deleted after the version the other still holds. Used on every save, not only between
 * devices: a copy that lacks an element without saying it deleted it just never had it.
 */
export function mergeBoards(old: Board, fresh: Board): Board {
  const gone: Record<string, number> = { ...old.gone }
  for (const [id, v] of Object.entries(fresh.gone ?? {})) gone[id] = Math.max(gone[id] ?? 0, v)

  const all = new Map<string, El>()
  let nameless = 0
  for (const el of [...old.elements, ...fresh.elements] as El[]) {
    const id = el.id ?? `#${nameless++}`
    const other = all.get(id)
    all.set(id, other ? newer(other, el) : el)
  }
  const elements: El[] = []
  for (const [id, el] of all) {
    if ((gone[id] ?? -1) >= (el.version ?? 0)) continue
    delete gone[id] // brought back by an undo
    elements.push(el)
  }
  const used = new Set(elements.map((el) => el.fileId))
  const files = Object.fromEntries(Object.entries({ ...old.files, ...fresh.files }).filter(([id]) => used.has(id)))
  const board: Board = { elements: byIndex(elements), files, background: fresh.background ?? old.background }
  if (Object.keys(gone).length) board.gone = gone
  return board
}

/** Elements that must stay although `gone` has their ids (the same drawing brought in again): as later than their deletion. */
export const outlive = (elements: readonly unknown[], gone: Record<string, number> = {}): unknown[] =>
  (elements as El[]).map((el) => {
    const at = gone[el.id ?? '']
    return at !== undefined && !el.isDeleted && at >= (el.version ?? 0) ? { ...el, version: at + 1 } : el
  })

/** Whether two copies hold the same drawing. */
export function sameBoard(a: Board, b: Board): boolean {
  const print = (x: Board) =>
    JSON.stringify([(x.elements as El[]).map((el) => `${el.id} ${el.version} ${el.versionNonce}`).sort(), Object.entries(x.gone ?? {}).sort(), x.background])
  return print(a) === print(b)
}

/**
 * What an open canvas (its deleted elements included) shows once it takes in the stored board; null if nothing changes.
 * `gone`: what left this canvas, maybe not stored yet: the stored board still having it does not bring it back.
 */
export function takeIn(scene: readonly unknown[], board: Board, gone: Record<string, number> = {}): unknown[] | null {
  let changed = false
  const stored = new Map((board.elements as El[]).map((el) => [el.id, el]))
  const out = (scene as El[]).map((el) => {
    const theirs = stored.get(el.id)
    stored.delete(el.id)
    if (theirs && newer(el, theirs) === theirs) return (changed = true), theirs
    const deleted = board.gone?.[el.id ?? '']
    if (!theirs && !el.isDeleted && deleted !== undefined && deleted >= (el.version ?? 0)) return (changed = true), { ...el, isDeleted: true, version: deleted }
    return el
  })
  for (const el of stored.values()) {
    if ((gone[el.id ?? ''] ?? -1) >= (el.version ?? 0)) continue
    changed = true
    out.push(el)
  }
  return changed ? byIndex(out) : null
}
