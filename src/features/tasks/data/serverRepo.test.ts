import { afterEach, describe, expect, it, vi } from 'vitest'
import { SIGNED_OUT_EVENT } from '@/features/auth/api'
import type { Task } from '@/features/tasks/types'
import { localRepo } from './localRepo'
import { getChange } from './outbox'
import { serverRepo } from './serverRepo'

const task: Task = { id: 't1', text: 'Escrita tras cerrar sesión', done: false, active: false, createdAt: '2026-12-20T10:00:00.000Z' }

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('serverRepo', () => {
  it('keeps a task in this browser and reports the ended session when the account answers 401', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":"signed-out"}', { status: 401 })))
    const ended = vi.fn()
    addEventListener(SIGNED_OUT_EVENT, ended)
    await expect(serverRepo('u1').save(task)).resolves.toBeUndefined()
    removeEventListener(SIGNED_OUT_EVENT, ended)
    expect(ended).toHaveBeenCalled()
    // For this account alone: whoever signs in next must not find it in the browser's own list.
    expect(getChange('u1', 't1')).toMatchObject({ task })
    expect(await localRepo.list()).toEqual([])
  })

  it('remembers a deletion the account refused, to replay it at the next sign-in', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":"signed-out"}', { status: 401 })))
    await expect(serverRepo('u1').remove('t9')).resolves.toBeUndefined()
    expect(getChange('u1', 't9')).toMatchObject({ removed: true })
  })

  it('still reports any other failure, which saved nothing', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":"boom"}', { status: 500 })))
    await expect(serverRepo('u1').save(task)).rejects.toThrow('HTTP 500')
    await expect(serverRepo('u1').remove('t1')).rejects.toThrow('HTTP 500')
    expect(await localRepo.list()).toEqual([])
  })

  it('keeps nothing locally when the account saves it', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"ok":true}')))
    await serverRepo('u1').save(task)
    expect(await localRepo.list()).toEqual([])
  })
})
