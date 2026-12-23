import { describe, expect, it } from 'vitest'
import { mergeBoards, takeIn, type Board } from './boardMerge'

const el = (id: string, version = 1, more: object = {}) => ({ id, version, versionNonce: 1, ...more })
const board = (elements: object[], more: Partial<Board> = {}): Board => ({ elements, files: {}, ...more })
const ids = (b: { elements: readonly unknown[] }) => b.elements.map((e) => (e as { id: string }).id)

describe('two copies of a board', () => {
  it('keeps what each device drew, in the order of the canvas', () => {
    const a = board([el('base', 1, { index: 'a1' }), el('mine', 1, { index: 'a3' })])
    const b = board([el('base', 1, { index: 'a1' }), el('theirs', 1, { index: 'a2' })])
    expect(ids(mergeBoards(a, b))).toEqual(['base', 'theirs', 'mine'])
  })

  it('of an element both have, the later version stays', () => {
    const one = board([el('x', 3, { width: 30 })])
    const other = board([el('x', 2, { width: 20 })])
    for (const b of [mergeBoards(one, other), mergeBoards(other, one)]) expect(b.elements).toEqual([el('x', 3, { width: 30 })])
  })

  it('what one deleted does not come back from the other, even much later', () => {
    const old = board([el('x', 1), el('y', 1)])
    const now = mergeBoards(old, board([el('y', 1)], { gone: { x: 2 } }))
    expect(ids(now)).toEqual(['y'])
    expect(ids(mergeBoards(now, old))).toEqual(['y'])
    expect(ids(mergeBoards(old, now))).toEqual(['y'])
  })

  it('unless it was changed after, or its deletion undone', () => {
    const deleted = board([], { gone: { x: 2 } })
    const again = mergeBoards(deleted, board([el('x', 3)]))
    expect(ids(again)).toEqual(['x'])
    expect(again.gone).toBeUndefined()
  })

  it('carries the pictures still in it and no others', () => {
    const b = mergeBoards(board([el('p', 1, { fileId: 'f1' })], { files: { f1: 1 } }), board([el('q', 1, { fileId: 'f2' })], { files: { f2: 2 }, gone: { p: 2 } }))
    expect(b.files).toEqual({ f2: 2 })
  })
})

describe('a board changed while it is on screen', () => {
  it('adds what is new, updates what is older here and deletes what was deleted', () => {
    const scene = [el('same'), el('older', 1), el('gone', 1), el('drawing', 1)]
    const out = takeIn(scene, board([el('same'), el('older', 2), el('new')], { gone: { gone: 2 } })) as { id: string; version: number; isDeleted?: boolean }[]
    expect(out.map((e) => [e.id, e.version, !!e.isDeleted])).toEqual([['same', 1, false], ['older', 2, false], ['gone', 2, true], ['drawing', 1, false], ['new', 1, false]])
  })

  it('does not bring back what just left it, before that is stored', () => {
    const stored = board([el('replaced', 3), el('new')])
    const shown = (gone: Record<string, number>) => (takeIn([el('dropped in')], stored, gone) as { id: string }[]).map((e) => e.id)
    expect(shown({ replaced: 3 })).toEqual(['dropped in', 'new'])
    expect(shown({ replaced: 2 })).toContain('replaced') // changed elsewhere since
  })

  it('is left alone when it already shows it', () => {
    expect(takeIn([el('a', 2), el('b', 1, { isDeleted: true })], board([el('a', 1)], { gone: { b: 1 } }))).toBeNull()
  })
})
