import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { loadBoard, moveBoard, pruneBoards, saveBoard, type Board } from './boardStore'

const board = (id: string): Board => ({ elements: [{ id, type: 'rectangle' }], files: {}, background: '#ffffff' })
const A = '5532cf2d-0e37-4e7b-8743-6372b1f54738'
const B = '0b1c2d3e-4f50-4617-8899-aabbccddeeff'

beforeEach(async () => {
  for (const owner of [null, 'ana', 'leo']) await pruneBoards([], owner)
})

describe('whiteboards in IndexedDB', () => {
  it('gives back what was saved, per task, images included', async () => {
    const withImage = { ...board('x'), files: { f1: { id: 'f1', dataURL: 'data:image/png;base64,AAAA' } } }
    await saveBoard(A, withImage)
    await saveBoard(B, board('y'))
    expect(await loadBoard(A)).toEqual(withImage)
    expect(await loadBoard(B)).toEqual(board('y'))
    expect(await loadBoard('never drawn')).toBeNull()
  })

  it('an emptied board is deleted, not kept as an empty one', async () => {
    await saveBoard(A, board('x'))
    await saveBoard(A, { elements: [], files: {} })
    expect(await loadBoard(A)).toBeNull()
  })

  it('deletes the boards of tasks that are gone and no others', async () => {
    await saveBoard(A, board('x'))
    await saveBoard(B, board('y'))
    await pruneBoards([A])
    expect(await loadBoard(A)).toEqual(board('x'))
    expect(await loadBoard(B)).toBeNull()
  })

  it('keeps the board of a task that other stored text still names (a rescue copy)', async () => {
    await saveBoard(B, board('y'))
    await pruneBoards([A], null, [`[{"id":"${B}"}]`])
    expect(await loadBoard(B)).toEqual(board('y'))
  })

  it("leaves another account's boards alone: they are nowhere else", async () => {
    await saveBoard(A, board('x'), 'ana')
    await pruneBoards([B], 'leo')
    await pruneBoards([B], null)
    expect(await loadBoard(A)).toEqual(board('x'))
    await pruneBoards([B], 'ana')
    expect(await loadBoard(A)).toBeNull()
  })

  it('a board drawn signed out becomes the account\'s once its task is there', async () => {
    await saveBoard(A, board('x'))
    await pruneBoards([A], 'ana')
    await pruneBoards([B], 'leo')
    expect(await loadBoard(A)).toEqual(board('x'))
  })

  it('moves a board to the task that replaces its own, never over one already drawn', async () => {
    await saveBoard(A, board('x'))
    await moveBoard(A, B)
    expect(await loadBoard(A)).toBeNull()
    expect(await loadBoard(B)).toEqual(board('x'))
  })

  it('puts the two drawings side by side when both tasks have one', async () => {
    const at = (id: string, x: number): Board => ({ elements: [{ id, type: 'image', fileId: id, x, y: 0, width: 100 }], files: { [id]: 1 } })
    await saveBoard(A, at('local', 50), null)
    await saveBoard(B, at('account', 0), 'ana')
    await moveBoard(A, B, 'ana')
    const both = await loadBoard(B)
    expect(both?.elements).toMatchObject([{ id: 'account', x: 0 }, { id: 'local', x: 220 }])
    expect(Object.keys(both!.files).sort()).toEqual(['account', 'local'])
    expect(await loadBoard(A)).toBeNull()
    await pruneBoards([], 'leo')
    expect(await loadBoard(B)).not.toBeNull() // the account's, whoever signs in next
  })

  it('a drawing brought into a task whose board was emptied stays whole', async () => {
    const at = (id: string, x: number): Board => ({ elements: [{ id, version: 1, x, y: 0, width: 100 }], files: {} })
    await saveBoard(B, at('old', 0), 'ana')
    await saveBoard(B, { elements: [], files: {}, gone: { old: 2, x: 9 } }, 'ana')
    await saveBoard(A, { ...at('x', 50) })
    await moveBoard(A, B, 'ana')
    expect((await loadBoard(B))?.elements).toMatchObject([{ id: 'x', x: 50 }])
  })
})
