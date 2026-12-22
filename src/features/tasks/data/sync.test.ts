import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Task, TaskRepo } from '@/features/tasks/types'
import { localRepo } from './localRepo'
import { notePending, PENDING_KEY, readPending } from './pending'
import { serverRepo } from './serverRepo'
import { moveLocalIntoRemote } from './sync'

const t = (id: string, text = id): Task => ({ id, text, done: false, active: false, createdAt: '2026-10-30T09:00:00.000Z' })

function memoryRepo(initial: Task[] = [], onSave?: () => Promise<void>): TaskRepo & { all: Task[] } {
  const all = [...initial]
  return {
    all,
    async list() {
      return [...all]
    },
    async save(x) {
      await onSave?.()
      const i = all.findIndex((y) => y.id === x.id)
      if (i === -1) all.push(x)
      else all[i] = x
    },
    async remove(id) {
      const i = all.findIndex((y) => y.id === id)
      if (i !== -1) all.splice(i, 1)
    },
  }
}

describe('moveLocalIntoRemote', () => {
  it('a task added locally while the merge is running is not lost', async () => {
    await localRepo.save(t('a'))
    let injected = false
    const remote = memoryRepo([], async () => {
      if (!injected) {
        injected = true
        await localRepo.save(t('late'))
      }
    })
    await moveLocalIntoRemote(localRepo, remote, 'u1')
    expect(remote.all.map((x) => x.id).sort()).toEqual(['a', 'late'])
    expect(await localRepo.list()).toEqual([])
  })

  it('two tabs folding in at once never take each other\'s work for a deletion', async () => {
    for (const id of ['a', 'b', 'c']) await localRepo.save(t(id))
    const remote = memoryRepo([], () => new Promise((r) => setTimeout(r)))
    await Promise.all([moveLocalIntoRemote(localRepo, remote, 'u1'), moveLocalIntoRemote(localRepo, remote, 'u1')])
    expect(remote.all.map((x) => x.id).sort()).toEqual(['a', 'b', 'c'])
    expect(await localRepo.list()).toEqual([])
  })

  it('takes in what was edited or deleted while it was on its way up', async () => {
    vi.stubGlobal('navigator', { ...navigator, locks: { request: (_: string, work: () => unknown) => work() } })
    for (const id of ['edited', 'deleted']) await localRepo.save(t(id))
    let once = false
    const remote = memoryRepo([], async () => {
      if (once) return
      once = true
      await localRepo.save({ ...t('edited'), description: 'typed meanwhile' })
      await localRepo.remove('deleted')
    })
    await moveLocalIntoRemote(localRepo, remote, 'u1')
    expect(remote.all).toEqual([{ ...t('edited'), description: 'typed meanwhile' }])
    expect(await localRepo.list()).toEqual([])
    expect(readPending('u1')).toEqual({ saved: [], removed: [] })
  })

  it('says which account task took the place of a duplicate, before the local one goes', async () => {
    await localRepo.save(t('mine', ' Portada '))
    await localRepo.save(t('other', 'Otra'))
    const moved: string[][] = []
    const onTwin = async (from: string, to: string) => {
      moved.push([from, to, String((await localRepo.list()).some((x) => x.id === from))])
      throw new Error('no IndexedDB') // a board that can't be moved doesn't stop the tasks
    }
    const remote = memoryRepo([t('theirs', 'portada')])
    await moveLocalIntoRemote(localRepo, remote, 'u1', onTwin)
    expect(moved).toEqual([['mine', 'theirs', 'true']])
    expect(remote.all.map((x) => x.id).sort()).toEqual(['other', 'theirs'])
    expect(await localRepo.list()).toEqual([])
  })

  it('a failed remote save keeps every local task', async () => {
    await localRepo.save(t('a'))
    const remote = memoryRepo([], async () => {
      throw new Error('offline')
    })
    await expect(moveLocalIntoRemote(localRepo, remote, 'u1')).rejects.toThrow('offline')
    expect((await localRepo.list()).map((x) => x.id)).toEqual(['a'])
  })

  it('replays what the account refused after its session ended: deletions, and edits over its older copy', async () => {
    const remote = memoryRepo([t('gone'), t('edited', 'old text'), t('kept')])
    await localRepo.save({ ...t('edited', 'new text'), done: true })
    notePending('u1', 'saved', 'edited')
    notePending('u1', 'removed', 'gone')
    await moveLocalIntoRemote(localRepo, remote, 'u1')
    expect(remote.all.map((x) => x.id).sort()).toEqual(['edited', 'kept'])
    expect(remote.all.find((x) => x.id === 'edited')).toMatchObject({ text: 'new text', done: true })
    expect(readPending('u1')).toEqual({ saved: [], removed: [] })
    expect(await localRepo.list()).toEqual([])
  })

  it('a task kept after a 401 and then deleted in this browser is deleted from the account too', async () => {
    const remote = memoryRepo([t('x', 'account copy')])
    // The 401 kept it in the browser and marked it; the person then deleted it there (the tab was on local tasks).
    await localRepo.save(t('x', 'browser copy'))
    notePending('u1', 'saved', 'x')
    await localRepo.remove('x')
    await moveLocalIntoRemote(localRepo, remote, 'u1')
    expect(remote.all).toEqual([])
  })

  it('replays only the changes of the account that refused them', async () => {
    const remote = memoryRepo([t('gone')])
    notePending('someone-else', 'removed', 'gone')
    await moveLocalIntoRemote(localRepo, remote, 'u1')
    expect(remote.all.map((x) => x.id)).toEqual(['gone'])
    expect(readPending('someone-else').removed).toEqual(['gone'])
  })

  it('a replay that fails partway keeps the browser’s copy and its mark for the next try', async () => {
    await localRepo.save(t('edited', 'new text'))
    notePending('u1', 'saved', 'edited')
    notePending('u1', 'removed', 'gone')
    const remote = memoryRepo([t('gone'), t('edited', 'old text')], async () => {
      throw new Error('offline')
    })
    await expect(moveLocalIntoRemote(localRepo, remote, 'u1')).rejects.toThrow('offline')
    expect((await localRepo.list()).map((x) => x.id)).toEqual(['edited'])
    expect(readPending('u1')).toEqual({ saved: ['edited'], removed: [] })
    expect(remote.all.map((x) => x.id)).toEqual(['edited'])

    // Back online: the next sign-in finishes it, the browser's copy winning.
    const online = memoryRepo(remote.all)
    await moveLocalIntoRemote(localRepo, online, 'u1')
    expect(online.all).toEqual([t('edited', 'new text')])
    expect(readPending('u1')).toEqual({ saved: [], removed: [] })
  })

  it('keeps the mark of a task still in the browser when the passes run out', async () => {
    // Another tab keeps writing 'edited' back into this browser, so it is still there after the five passes.
    const browser = memoryRepo([t('edited', 'new text'), t('plain')])
    const remove = browser.remove.bind(browser)
    browser.remove = async (id) => {
      if (id !== 'edited') await remove(id)
    }
    notePending('u1', 'saved', 'edited')
    await moveLocalIntoRemote(browser, memoryRepo(), 'u1')
    expect(browser.all.map((x) => x.id)).toEqual(['edited'])
    expect(readPending('u1')).toEqual({ saved: ['edited'], removed: [] })
  })

  it('a session that ends during the fold-in fails it and keeps the task in the browser with its mark', async () => {
    await localRepo.save(t('edited', 'new text'))
    notePending('u1', 'saved', 'edited')
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) =>
        init?.method === 'PUT' ? new Response('{"error":"signed-out"}', { status: 401 }) : new Response('{"tasks":[]}'),
      ),
    )
    await expect(moveLocalIntoRemote(localRepo, serverRepo('u1', 'fail'), 'u1')).rejects.toThrow('HTTP 401')
    expect((await localRepo.list()).map((x) => x.id)).toEqual(['edited'])
    expect(readPending('u1').saved).toEqual(['edited'])
  })

  it('a task another account’s sign-in took from this browser is not deleted from the first account', async () => {
    // A's session ended while saving x: x stays in the browser, marked for A. Then B signs in here and takes it.
    await localRepo.save(t('x', 'newer'))
    notePending('a', 'saved', 'x')
    const accountB = memoryRepo()
    await moveLocalIntoRemote(localRepo, accountB, 'b')
    expect(accountB.all.map((x) => x.id)).toEqual(['x'])
    // A signs in again: x isn't in the browser, but it went to B, not to the bin.
    const accountA = memoryRepo([t('x', 'older')])
    await moveLocalIntoRemote(localRepo, accountA, 'a')
    expect(accountA.all).toEqual([t('x', 'older')])
  })

  it('files the single list from before (no account named) under the next account to sign in', async () => {
    localStorage.setItem(PENDING_KEY, JSON.stringify({ saved: [], removed: ['gone'] }))
    const remote = memoryRepo([t('gone'), t('kept')])
    await moveLocalIntoRemote(localRepo, remote, 'u1')
    expect(remote.all.map((x) => x.id)).toEqual(['kept'])
    expect(localStorage.getItem(PENDING_KEY)).toBeNull()
  })

  describe('when the fold-in fails after a pass', () => {
    /** An account whose list() works once, then fails: pass 0 succeeds and pass 1 throws. */
    function failsOnSecondList(onSave?: () => Promise<void>) {
      const repo = memoryRepo([], onSave)
      const list = repo.list.bind(repo)
      let calls = 0
      repo.list = async () => {
        if (calls++ > 0) throw new Error('offline')
        return list()
      }
      return repo
    }
    // A task typed while pass 0 uploads forces pass 1.
    const typedMeanwhile = () => {
      let done = false
      return async () => {
        if (!done) {
          done = true
          await localRepo.save(t('late'))
        }
      }
    }

    it('leaves no mark for a task the account already took, so the next sign-in keeps it', async () => {
      await localRepo.save(t('x', 'edited'))
      await localRepo.save(t('y', 'also edited'))
      notePending('u1', 'saved', 'x')
      notePending('u1', 'saved', 'y')
      const remote = failsOnSecondList(typedMeanwhile())
      await expect(moveLocalIntoRemote(localRepo, remote, 'u1')).rejects.toThrow('offline')
      expect(remote.all.map((x) => x.id).sort()).toEqual(['x', 'y'])
      expect(readPending('u1').saved).toEqual([])

      const again = memoryRepo(remote.all)
      await moveLocalIntoRemote(localRepo, again, 'u1')
      expect(again.all.map((x) => x.id).sort()).toEqual(['late', 'x', 'y'])
    })

    it('still forgets another account’s mark for a task it took', async () => {
      await localRepo.save(t('x', 'newer'))
      notePending('a', 'saved', 'x')
      await expect(moveLocalIntoRemote(localRepo, failsOnSecondList(typedMeanwhile()), 'b')).rejects.toThrow('offline')
      expect(readPending('a').saved).toEqual([])
    })
  })

  describe('when the session ends while replaying deletions', () => {
    const deletesGet401 = () =>
      vi.stubGlobal(
        'fetch',
        vi.fn(async (_url: string, init?: RequestInit) =>
          init?.method === 'DELETE' ? new Response('{"error":"signed-out"}', { status: 401 }) : new Response('{"tasks":[]}'),
        ),
      )

    it('keeps a pending deletion for the next try', async () => {
      notePending('u1', 'removed', 'gone')
      deletesGet401()
      await expect(moveLocalIntoRemote(localRepo, serverRepo('u1', 'fail'), 'u1')).rejects.toThrow('HTTP 401')
      expect(readPending('u1').removed).toEqual(['gone'])
    })

    it('keeps the mark of a task deleted in the browser after a 401', async () => {
      notePending('u1', 'saved', 'x')
      deletesGet401()
      await expect(moveLocalIntoRemote(localRepo, serverRepo('u1', 'fail'), 'u1')).rejects.toThrow('HTTP 401')
      expect(readPending('u1').saved).toEqual(['x'])
    })
  })
})

afterEach(() => vi.unstubAllGlobals())
