import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { loadBoard, pruneBoards, saveBoard, type Board } from './boardStore'

const board = (id: string): Board => ({ elements: [{ id, type: 'rectangle' }], files: {}, background: '#ffffff' })
const A = '5532cf2d-0e37-4e7b-8743-6372b1f54738'
const B = '0b1c2d3e-4f50-4617-8899-aabbccddeeff'

beforeEach(async () => {
  await pruneBoards([])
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
    await pruneBoards([A], [`[{"id":"${B}"}]`])
    expect(await loadBoard(B)).toEqual(board('y'))
  })
})
