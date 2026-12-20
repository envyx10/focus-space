import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { localRepo } from '@/features/tasks/data/localRepo'
import { useTaskRepo } from '@/features/tasks/hooks/useTaskRepo'
import type { Task, TaskRepo } from '@/features/tasks/types'
import { useClaimGate } from './useClaim'

const t = (id: string): Task => ({ id, text: id, done: false, active: false, createdAt: '2026-12-20T09:00:00.000Z' })

/**
 * A claimed account on a fake server: its tasks, and /api/account/claim answering `pending` until the owner
 * answers. Discarding deletes the tasks it held when it was claimed, as server/userData.ts does.
 */
function claimedAccount(planted: Task[]) {
  const all = [...planted]
  const claimedIds = new Set(planted.map((x) => x.id))
  let pending = true
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        if ((JSON.parse(String(init.body)) as { discard: boolean }).discard) {
          for (let i = all.length - 1; i >= 0; i--) if (claimedIds.has(all[i].id)) all.splice(i, 1)
        }
        pending = false
        return new Response('{"ok":true}')
      }
      return new Response(JSON.stringify({ pending }))
    }),
  )
  const repo: TaskRepo = {
    list: async () => [...all],
    async save(x) {
      const i = all.findIndex((y) => y.id === x.id)
      if (i === -1) all.push(x)
      else all[i] = x
    },
    async remove(id) {
      const i = all.findIndex((y) => y.id === id)
      if (i !== -1) all.splice(i, 1)
    },
  }
  return { all, repo }
}

const user = { id: 'owner' }

function signIn(remote: TaskRepo) {
  const makeRemote = () => remote
  return renderHook(() => {
    const { claim, syncUser } = useClaimGate(user)
    return { claim, tasks: useTaskRepo(syncUser, makeRemote) }
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('useClaimGate', () => {
  it('Discard on a claimed account keeps the tasks this browser had', async () => {
    await localRepo.save(t('mine'))
    const account = claimedAccount([t('planted')])
    const { result } = signIn(account.repo)

    await waitFor(() => expect(result.current.claim.status).toBe('pending'))
    // Nothing syncs while the question is open: the browser's task is still only in the browser.
    expect(result.current.tasks.synced).toBe(false)
    expect(account.all.map((x) => x.id)).toEqual(['planted'])

    await act(() => result.current.claim.answer(true))
    await waitFor(() => expect(result.current.tasks.synced).toBe(true))
    expect(account.all.map((x) => x.id)).toEqual(['mine'])
    expect(await localRepo.list()).toEqual([])
  })

  it('Keep folds the browser’s tasks in next to the account’s', async () => {
    await localRepo.save(t('mine'))
    const account = claimedAccount([t('planted')])
    const { result } = signIn(account.repo)
    await waitFor(() => expect(result.current.claim.status).toBe('pending'))
    await act(() => result.current.claim.answer(false))
    await waitFor(() => expect(result.current.tasks.synced).toBe(true))
    expect(account.all.map((x) => x.id).sort()).toEqual(['mine', 'planted'])
  })

  it('syncs nothing while the server can’t say', async () => {
    await localRepo.save(t('mine'))
    const remote = claimedAccount([]).repo
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('offline'))))
    const { result } = signIn(remote)
    await waitFor(() => expect(fetch).toHaveBeenCalled())
    expect(result.current.claim.status).toBe('checking')
    expect(result.current.tasks.synced).toBe(false)
    expect((await localRepo.list()).map((x) => x.id)).toEqual(['mine'])
  })

  it('asks again once back online instead of staying unsynced', async () => {
    let online = false
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => (online ? new Response('{"pending":false}') : Promise.reject(new Error('offline')))),
    )
    const { result } = renderHook(() => useClaimGate(user))
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1))
    expect(result.current.claim.status).toBe('checking')
    online = true
    act(() => void dispatchEvent(new Event('online')))
    await waitFor(() => expect(result.current.claim.status).toBe('clear'))
    expect(result.current.syncUser).toBe(user)
  })
})
