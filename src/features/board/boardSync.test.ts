import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { imageIds, resolveImage, saveImage, setImageOwner, storedImages } from '@/features/tasks/editor/imageStore'
import { sendMissing } from '@/features/tasks/editor/useMediaSync'
import { boardIds, dropBoard, loadBoard, pendingBoard, pruneBoards, saveBoard, type Board } from './boardStore'
import { pullBoard, pushBoard } from './boardSync'

const el = (id: string, version = 1) => ({ id, version })
const board = (...els: object[]): Board => ({ elements: els, files: {} })
const ids = (b: Board | null) => (b?.elements ?? []).map((e) => (e as { id: string }).id).sort()

/** The server as server/media.ts behaves, for one account. */
let held: Map<string, { data: Blob; rev: number }>
let down: boolean
let refuse: number | null
/** Runs once, while a board is on its way. */
let meanwhile: (() => Promise<void>) | null
const other = async (id: string, change: (b: Board) => Board) => {
  const now = held.get(`board/${id}`)
  const b = now ? (JSON.parse(await now.data.text()) as Board) : board()
  held.set(`board/${id}`, { data: new Blob([JSON.stringify(change(b))]), rev: (now?.rev ?? 0) + 1 })
}
const onServer = async (id: string) => JSON.parse(await held.get(`board/${id}`)!.data.text()) as Board

beforeEach(async () => {
  held = new Map()
  down = false
  refuse = meanwhile = null
  for (const id of await boardIds()) await dropBoard(id)
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    if (down) throw new TypeError('offline')
    const { pathname, searchParams } = new URL(url, 'http://x')
    const key = pathname.replace('/api/account/media', '').slice(1)
    if (!key) return Response.json({ media: [...held].map(([k, v]) => ({ kind: k.split('/')[0], id: k.split('/')[1], rev: v.rev })) })
    const now = held.get(key)
    if (init.method !== 'PUT') {
      if (!now) return new Response(null, { status: 404 })
      if (searchParams.get('have') === String(now.rev)) return new Response(null, { status: 204 })
      return new Response(await now.data.arrayBuffer(), { headers: { 'x-rev': String(now.rev) } })
    }
    if (refuse) return new Response(null, { status: refuse })
    const base = Number((init.headers as Record<string, string>)['x-rev'])
    if (key.startsWith('board/') && base !== (now?.rev ?? 0)) return Response.json({ error: 'rev', rev: now?.rev ?? 0 }, { status: 409 })
    held.set(key, { data: init.body as Blob, rev: base + 1 })
    await meanwhile?.()
    meanwhile = null
    return Response.json({ rev: base + 1 })
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
  setImageOwner(null)
})

describe("an account's boards", () => {
  it('one drawn here reaches another browser', async () => {
    await saveBoard('t', board(el('a')), 'ana')
    expect(await pushBoard('t', 'ana')).toBe('synced')
    expect(await pendingBoard('t')).toBeNull()
    await dropBoard('t') // the other browser, with nothing in it
    await pullBoard('t', 'ana')
    expect(ids(await loadBoard('t'))).toEqual(['a'])
    expect(await pendingBoard('t')).toBeNull()
  })

  it('drawn on two devices at once, both drawings stay on both', async () => {
    await saveBoard('t', board(el('a')), 'ana')
    await pushBoard('t', 'ana')
    await other('t', (b) => ({ ...b, elements: [...b.elements, el('theirs')] }))
    await saveBoard('t', board(el('a'), el('mine')), 'ana')
    expect(await pushBoard('t', 'ana')).toBe('synced')
    expect(ids(await loadBoard('t'))).toEqual(['a', 'mine', 'theirs'])
    expect(ids(await onServer('t'))).toEqual(['a', 'mine', 'theirs'])
  })

  it('a canvas that has not heard of the other drawing yet does not wipe it', async () => {
    await other('t', () => board(el('theirs')))
    await pullBoard('t', 'ana')
    await saveBoard('t', board(el('mine')), 'ana') // drawn over the empty canvas opened before
    await pushBoard('t', 'ana')
    expect(ids(await onServer('t'))).toEqual(['mine', 'theirs'])
  })

  it('what was deleted here stays deleted after a conflict', async () => {
    await saveBoard('t', board(el('a'), el('b')), 'ana')
    await pushBoard('t', 'ana')
    await other('t', (b) => ({ ...b, elements: [...b.elements, el('theirs')] }))
    await saveBoard('t', { ...board(el('b')), gone: { a: 2 } }, 'ana')
    await pushBoard('t', 'ana')
    expect(ids(await onServer('t'))).toEqual(['b', 'theirs'])
  })

  it('emptied here, it is emptied everywhere instead of coming back', async () => {
    await saveBoard('t', board(el('a')), 'ana')
    await pushBoard('t', 'ana')
    await saveBoard('t', { ...board(), gone: { a: 2 } }, 'ana')
    await pushBoard('t', 'ana')
    expect(ids(await onServer('t'))).toEqual([])
    await pullBoard('t', 'ana')
    expect(ids(await loadBoard('t'))).toEqual([])
  })

  it('offline it waits here, and what changes while it is sent is sent too', async () => {
    down = true
    await saveBoard('t', board(el('a')), 'ana')
    await expect(pushBoard('t', 'ana')).rejects.toThrow()
    expect(await pendingBoard('t')).not.toBeNull()
    down = false
    meanwhile = () => saveBoard('t', board(el('a'), el('late')), 'ana')
    expect(await pushBoard('t', 'ana')).toBe('synced')
    expect(ids(await onServer('t'))).toEqual(['a', 'late'])
  })

  it('a stroke stored while the board is being read to send it is never taken for sent', async () => {
    await saveBoard('t', board(el('a')), 'ana')
    await Promise.all([pushBoard('t', 'ana'), saveBoard('t', board(el('a'), el('late')), 'ana')])
    if (!(await pendingBoard('t'))) expect(ids(await onServer('t'))).toEqual(['a', 'late'])
    await other('t', (b) => ({ ...b, elements: [...b.elements, el('theirs')] }))
    await pullBoard('t', 'ana')
    await pushBoard('t', 'ana')
    expect(ids(await onServer('t'))).toEqual(['a', 'late', 'theirs'])
  })

  it('emptied while its first drawing is on its way, it does not come back', async () => {
    await saveBoard('t', board(el('a')), 'ana')
    meanwhile = () => saveBoard('t', { ...board(), gone: { a: 2 } }, 'ana')
    await pushBoard('t', 'ana')
    await pullBoard('t', 'ana')
    expect(ids(await loadBoard('t'))).toEqual([])
    expect(ids(await onServer('t'))).toEqual([])
  })

  it('a server put back from an older copy gets what it lost', async () => {
    await saveBoard('t', board(el('a')), 'ana')
    await pushBoard('t', 'ana')
    const old = held.get('board/t')!
    await saveBoard('t', board(el('a'), el('b')), 'ana')
    await pushBoard('t', 'ana')
    held.set('board/t', old)
    await pullBoard('t', 'ana')
    expect(ids(await loadBoard('t'))).toEqual(['a', 'b'])
    await pushBoard('t', 'ana')
    expect(ids(await onServer('t'))).toEqual(['a', 'b'])
  })

  it('taking in what is newer there leaves nothing to send', async () => {
    await saveBoard('t', board(el('a'), el('b')), 'ana')
    await pushBoard('t', 'ana')
    await other('t', () => ({ ...board(el('a', 3), el('c')), gone: { b: 2 } }))
    await pullBoard('t', 'ana')
    expect(ids(await loadBoard('t'))).toEqual(['a', 'c'])
    expect(await pendingBoard('t')).toBeNull()
  })

  it('says why the account does not take it, keeps it here, and does not send the same again and again', async () => {
    let n = 0
    for (const [status, why] of [[507, 'full'], [413, 'size']] as const) {
      refuse = status
      await saveBoard('big', board(el('a', ++n)), 'ana')
      expect(await pushBoard('big', 'ana')).toBe(why)
      const sent = vi.spyOn(globalThis, 'fetch')
      expect(await pushBoard('big', 'ana')).toBe(why)
      expect(sent).not.toHaveBeenCalled()
      sent.mockRestore()
    }
    expect(await pendingBoard('big')).not.toBeNull()
  })

  it('one the server lost is sent again whole', async () => {
    await saveBoard('t', board(el('a')), 'ana')
    await pushBoard('t', 'ana')
    held.clear()
    await pullBoard('t', 'ana')
    await pushBoard('t', 'ana')
    expect(ids(await onServer('t'))).toEqual(['a'])
  })

  it('those drawn before accounts kept them, or signed out, go up on their own; those of nobody’s task do not', async () => {
    await saveBoard('mine', board(el('a')))
    await saveBoard('loose', board(el('b')))
    await pruneBoards(['mine'], 'ana', ['loose'])
    await sendMissing('ana', [{ id: 'mine', text: '', done: false, active: false, createdAt: '' }])
    expect([...held.keys()]).toEqual(['board/mine'])
  })
})

describe("an account's images", () => {
  const PNG = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1])], { type: 'image/png' })

  it('goes up when pasted, and comes down where it is missing, once', async () => {
    setImageOwner('ana')
    const src = await saveImage(PNG)
    const [id] = imageIds(src)
    await vi.waitFor(() => expect(held.has(`image/${id}`)).toBe(true))

    const theirs = '00000000-0000-4000-8000-000000000009'
    held.set(`image/${theirs}`, { data: PNG, rev: 1 })
    expect(await resolveImage(`fs-img:${theirs}`)).toMatch(/^data:image\/png;base64,/)
    expect(await storedImages()).toContain(theirs)
  })

  it('asks nobody while signed out, and asks again after a miss', async () => {
    const id = '00000000-0000-4000-8000-000000000008'
    held.set(`image/${id}`, { data: PNG, rev: 1 })
    expect(await resolveImage(`fs-img:${id}`)).toBeNull()
    setImageOwner('ana')
    down = true
    expect(await resolveImage(`fs-img:${id}`)).toBeNull()
    down = false
    expect(await resolveImage(`fs-img:${id}`)).not.toBeNull()
  })

  it('one pasted offline goes up later, if a description still names it', async () => {
    setImageOwner('ana')
    down = true
    const [kept, dropped] = [await saveImage(PNG), await saveImage(PNG)]
    const tasks = [{ id: 't', text: '', done: false, active: false, createdAt: '', description: `![x](${kept})` }]
    await expect(sendMissing('ana', tasks)).rejects.toThrow()
    down = false
    await sendMissing('ana', tasks)
    expect(held.has(`image/${imageIds(kept)[0]}`)).toBe(true)
    expect(held.has(`image/${imageIds(dropped)[0]}`)).toBe(false)
  })
})
