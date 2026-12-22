import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SIGNED_OUT_EVENT } from '@/features/auth/api'
import { useTasks } from '@/features/tasks/hooks/useTasks'
import type { Task } from '@/features/tasks/types'
import { readOutbox } from './outbox'
import { serverRepo } from './serverRepo'

const task = (id: string, more: Partial<Task> = {}): Task => ({ id, text: id, done: false, active: false, createdAt: '2026-12-20T10:00:00.000Z', ...more })

/** The account on the server, with a connection that can drop or be slow. */
let account: Map<string, Task>
let down: false | 'offline' | number
let gate: Promise<void> | null
let sent: string[]
const wait = (ms = 0) => new Promise((r) => setTimeout(r, ms))

beforeEach(() => {
  account = new Map()
  down = false
  gate = null
  sent = []
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET'
    const id = decodeURIComponent(url.split('/').pop()!)
    if (down === 'offline') throw new TypeError('Failed to fetch')
    if (down) return new Response('{}', { status: down })
    if (method === 'GET') {
      const body = JSON.stringify({ tasks: [...account.values()] })
      await gate
      return new Response(body)
    }
    const body = init.body ? (JSON.parse(String(init.body)) as Partial<Task>) : {}
    if (gate && method !== 'DELETE') await gate
    sent.push(`${method} ${id} ${Object.keys(body).sort().join(',')}`)
    if (method === 'DELETE') account.delete(id)
    else if (method === 'PUT') account.set(id, body as Task)
    else if (!account.has(id)) return new Response('{"error":"no-task"}', { status: 404 })
    else account.set(id, { ...account.get(id)!, ...body })
    return new Response('{}')
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

/** A tab or a device with the account open. */
const open = async (repo = serverRepo('ana')) => {
  const h = renderHook(() => useTasks(repo))
  await waitFor(() => expect(h.result.current.loaded).toBe(true))
  return h
}

describe('what the account could not save', () => {
  it.each(['offline', 500, 507] as const)('stays on screen, is reported, and gets there later (%s)', async (why) => {
    account.set('t', task('t'))
    const h = await open()
    down = why
    await act(() => h.result.current.describe('t', 'long notes'))
    await act(() => h.result.current.add('new one'))
    expect(h.result.current.error).toBe(true)
    expect(h.result.current.tasks.map((t) => t.description ?? t.text)).toEqual(['long notes', 'new one'])
    down = false
    await act(() => h.result.current.reload())
    expect(h.result.current.error).toBe(false)
    expect([...account.values()].map((t) => t.description ?? t.text)).toEqual(['long notes', 'new one'])
    expect(readOutbox('ana')).toEqual({})
  })

  it('is sent by the next change that gets through too, and the warning waits for it', async () => {
    account.set('t', task('t'))
    const h = await open()
    down = 'offline'
    await act(() => h.result.current.describe('t', 'long notes'))
    down = false
    await act(() => h.result.current.add('other'))
    expect(h.result.current.error).toBe(true)
    await act(() => h.result.current.reload())
    expect(account.get('t')!.description).toBe('long notes')
    expect(h.result.current.error).toBe(false)
  })

  it('survives closing the tab, deletions included', async () => {
    account.set('t', task('t')).set('gone', task('gone'))
    const h = await open()
    down = 'offline'
    await act(() => h.result.current.describe('t', 'typed on the train'))
    await act(() => h.result.current.remove('gone'))
    h.unmount()
    down = false
    const later = await open()
    expect(later.result.current.tasks.map((t) => [t.id, t.description])).toEqual([['t', 'typed on the train']])
    expect([...account.keys()]).toEqual(['t'])
  })

  it('is written down before anything is sent: a closing page gets no further', () => {
    gate = new Promise(() => {})
    void serverRepo('ana').save(task('t'))
    expect(Object.keys(readOutbox('ana'))).toEqual(['t'])
  })

  it("never goes to another account's, and waits for its own", async () => {
    down = 'offline'
    await serverRepo('ana').save(task('hers')).catch(() => {})
    down = false
    const leo = await open(serverRepo('leo'))
    expect(leo.result.current.tasks).toEqual([])
    expect(account.size).toBe(0)
    await open()
    expect([...account.keys()]).toEqual(['hers'])
  })

  it('stays put when someone else signed in from another tab, and this tab is told to look', async () => {
    const ended = vi.fn()
    addEventListener(SIGNED_OUT_EVENT, ended)
    down = 409
    await expect(serverRepo('ana').save(task('t'))).rejects.toThrow('409')
    removeEventListener(SIGNED_OUT_EVENT, ended)
    expect(ended).toHaveBeenCalled()
    expect(Object.keys(readOutbox('ana'))).toEqual(['t'])
  })
})

describe('two devices', () => {
  it('ticking a task on one keeps the notes just written on the other', async () => {
    account.set('t', task('t'))
    const [phone, laptop] = [await open(serverRepo('ana')), await open(serverRepo('ana'))]
    await act(() => phone.result.current.describe('t', 'from the phone'))
    await act(() => laptop.result.current.toggle('t'))
    expect(account.get('t')).toMatchObject({ description: 'from the phone', done: true })
    expect(sent.at(-1)).toBe('PATCH t done')
  })

  it('a task deleted on one is not brought back by the other', async () => {
    account.set('t', task('t'))
    const [phone, laptop] = [await open(serverRepo('ana')), await open(serverRepo('ana'))]
    await act(() => phone.result.current.remove('t'))
    await act(() => laptop.result.current.toggle('t'))
    await waitFor(() => expect(laptop.result.current.tasks).toEqual([]))
    expect(account.size).toBe(0)
  })

  it('a 404 from anything but the account itself never discards an edit', async () => {
    account.set('t', task('t'))
    const h = await open()
    down = 404
    await act(() => h.result.current.describe('t', 'long notes'))
    expect(h.result.current.error).toBe(true)
    down = false
    await act(() => h.result.current.reload())
    expect(account.get('t')!.description).toBe('long notes')
  })

  it('undoing a deletion brings the whole task back', async () => {
    account.set('t', task('t', { description: 'notes' }))
    const h = await open()
    const [it] = h.result.current.tasks
    await act(() => h.result.current.remove('t'))
    await act(() => h.result.current.restore(it!))
    expect(account.get('t')).toEqual(task('t', { description: 'notes' }))
  })
})

describe('two tabs of one account', () => {
  it("a change in one keeps what the other has waiting, though it hasn't seen it", async () => {
    account.set('t', task('t', { description: 'before' }))
    const [a, b] = [await open(serverRepo('ana')), await open(serverRepo('ana'))]
    down = 'offline'
    await act(() => a.result.current.describe('t', 'typed in A'))
    await act(() => b.result.current.toggle('t'))
    down = false
    await act(() => b.result.current.reload())
    expect(account.get('t')).toMatchObject({ description: 'typed in A', done: true })
    expect(readOutbox('ana')).toEqual({})
  })

  it('out of reach, it still shows what the other one wrote', async () => {
    account.set('t', task('t'))
    const [a, b] = [await open(serverRepo('ana')), await open(serverRepo('ana'))]
    down = 'offline'
    await act(() => a.result.current.describe('t', 'typed in A'))
    await act(() => b.result.current.reload())
    expect(b.result.current.tasks[0]!.description).toBe('typed in A')
  })
})

describe('changing one\'s mind', () => {
  it('ticking and unticking quickly ends as it is on screen', async () => {
    account.set('t', task('t'))
    const h = await open()
    let release = () => {}
    gate = new Promise((r) => (release = r))
    const both = [h.result.current.toggle('t'), h.result.current.toggle('t')]
    release()
    gate = null
    await act(() => Promise.all(both))
    expect(h.result.current.tasks[0]!.done).toBe(false)
    expect(account.get('t')!.done).toBe(false)
  })

  it('offline too', async () => {
    account.set('t', task('t', { text: 'original' }))
    const h = await open()
    down = 'offline'
    await act(() => h.result.current.edit('t', 'mistake'))
    await act(() => h.result.current.edit('t', 'original'))
    down = false
    await act(() => h.result.current.reload())
    expect(account.get('t')!.text).toBe('original')
  })
})

it('a list read while changes are still arriving has every one of them', async () => {
  for (const id of ['old', 'gone']) account.set(id, task(id))
  const repo = serverRepo('ana')
  await repo.list()
  // The answer was made before any of these got there, and comes back after all of them did.
  let release = () => {}
  gate = new Promise((r) => (release = r))
  const reading = repo.list()
  await wait(5)
  gate = null
  await repo.save(task('new'))
  await repo.save(task('new', { description: 'twice' }))
  await repo.save(task('old', { done: true }))
  await repo.remove('gone')
  release()
  expect((await reading).map((t) => [t.id, t.done, t.description])).toEqual([
    ['old', true, undefined],
    ['new', false, 'twice'],
  ])
})

it('keeps warning while a change that failed is being tried again', async () => {
  account.set('t', task('t'))
  const repo = serverRepo('ana')
  await repo.list()
  down = 'offline'
  await repo.save(task('t', { done: true })).catch(() => {})
  expect(repo.unsent!()).toBe(true)
  down = false
  gate = new Promise(() => {})
  void repo.save(task('t', { done: true, description: 'more' }))
  await wait(5)
  expect(repo.unsent!()).toBe(true)
})

it('a first read that fails is never taken for the whole list, even after sending something', async () => {
  for (const id of ['a', 'b', 'c']) account.set(id, task(id))
  const first = serverRepo('ana')
  await first.list()
  down = 'offline'
  await first.save(task('a', { done: true })).catch(() => {})
  down = false
  const real = fetch
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (!init?.method) throw new TypeError('Failed to fetch')
    return real(url, init)
  })
  await expect(serverRepo('ana').list()).rejects.toThrow()
})

it('thousands of tasks at once get there, a few requests at a time', async () => {
  let now = 0
  let most = 0
  const real = fetch
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    most = Math.max(most, ++now)
    await wait()
    const res = await real(url, init)
    now--
    return res
  })
  const h = await open()
  await act(() => h.result.current.addMany(Array.from({ length: 300 }, (_, i) => task(`n${i}`))))
  expect(account.size).toBe(300)
  expect(most).toBeLessThanOrEqual(6)
})

describe('on a slow connection', () => {
  it('a list asked for before an edit never undoes it', async () => {
    account.set('t', task('t'))
    const h = await open()
    let release = () => {}
    gate = new Promise((r) => (release = r))
    let reading: Promise<void> = Promise.resolve()
    act(() => void (reading = h.result.current.reload()))
    await wait()
    gate = null
    await act(() => h.result.current.describe('t', 'typed meanwhile'))
    release()
    await act(() => reading)
    expect(h.result.current.tasks[0]!.description).toBe('typed meanwhile')
  })

  it('two quick edits of a task arrive in order', async () => {
    account.set('t', task('t'))
    const repo = serverRepo('ana')
    await repo.list()
    let release = () => {}
    gate = new Promise((r) => (release = r))
    const first = repo.save(task('t', { description: 'a' }))
    await wait()
    const second = repo.save(task('t', { description: 'ab' }))
    gate = null
    release()
    await Promise.all([first, second])
    expect(account.get('t')!.description).toBe('ab')
    expect(readOutbox('ana')).toEqual({})
  })
})
