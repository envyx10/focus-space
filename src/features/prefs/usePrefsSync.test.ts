import { act, renderHook, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { accountPrefs, DEFAULT_PREFS, mergePrefs, mergeScenes, type Prefs, type Scene } from './prefs'
import { usePrefsSync } from './usePrefsSync'

const scene = (name: string): Scene => ({ name, volumes: DEFAULT_PREFS.volumes, variants: DEFAULT_PREFS.variants })

/** A fake /api/account/prefs that starts with `stored` and records every PUT. */
function server(stored: unknown) {
  const puts: Record<string, unknown>[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'PUT') {
        puts.push(JSON.parse(String(init.body)))
        return new Response('{"ok":true}')
      }
      return new Response(JSON.stringify({ prefs: stored }))
    }),
  )
  return puts
}

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('mergeScenes', () => {
  it('keeps the account’s mixes and adds the browser’s it lacks, up to eight', () => {
    expect(mergeScenes([scene('a'), scene('b')], [scene('b'), scene('c')]).map((s) => s.name)).toEqual(['a', 'b', 'c'])
    const many = Array.from({ length: 8 }, (_, i) => scene(`s${i}`))
    expect(mergeScenes(many, [scene('x')])).toHaveLength(8)
  })
})

describe('usePrefsSync', () => {
  const local: Prefs = { ...DEFAULT_PREFS, accent: '#22c55e', muted: true, scenes: [scene('lluvia')] }

  it('an account without prefs gets this browser’s, without the live sound', async () => {
    const puts = server(null)
    const adopt = vi.fn()
    renderHook(() => usePrefsSync('u1', local, adopt))
    await waitFor(() => expect(puts).toHaveLength(1))
    expect(puts[0]).toMatchObject({ accent: '#22c55e', scenes: [{ name: 'lluvia' }] })
    expect(puts[0]).not.toHaveProperty('volumes')
    expect(puts[0]).not.toHaveProperty('muted')
    expect(adopt).not.toHaveBeenCalled()
  })

  it('an account with prefs wins, but keeps this browser’s mixes', async () => {
    const puts = server({ ...DEFAULT_PREFS, accent: '#3b82f6', scenes: [scene('café')] })
    const adopt = vi.fn()
    renderHook(() => usePrefsSync('u1', local, adopt))
    await waitFor(() => expect(adopt).toHaveBeenCalled())
    const next = adopt.mock.calls[0][0] as Prefs
    expect(next.accent).toBe('#3b82f6')
    expect(next.scenes.map((s) => s.name)).toEqual(['café', 'lluvia'])
    await waitFor(() => expect(puts[0]?.scenes).toHaveLength(2))
  })

  it('does nothing while signed out', () => {
    const puts = server(null)
    renderHook(() => usePrefsSync(null, local, vi.fn()))
    expect(fetch).not.toHaveBeenCalled()
    expect(puts).toEqual([])
  })
})

describe('usePrefsSync after the first time', () => {
  it('takes the account’s prefs as they are: a mix deleted elsewhere stays deleted', async () => {
    localStorage.setItem('focus-space:prefs-synced', JSON.stringify('u1'))
    const puts = server({ ...DEFAULT_PREFS, scenes: [scene('café')] })
    const adopt = vi.fn()
    renderHook(() => usePrefsSync('u1', { ...DEFAULT_PREFS, scenes: [scene('café'), scene('borrada')] }, adopt))
    await waitFor(() => expect(adopt).toHaveBeenCalled())
    expect((adopt.mock.calls[0][0] as Prefs).scenes.map((s) => s.name)).toEqual(['café'])
    expect(puts).toEqual([])
  })

  it('keeps a mix saved while the account’s prefs were on their way, also when the account has one with that name', async () => {
    localStorage.setItem('focus-space:prefs-synced', JSON.stringify('u1'))
    const puts = server({ ...DEFAULT_PREFS, scenes: [scene('café')] })
    const adopt = vi.fn()
    const old = scene('borrada')
    const { rerender } = renderHook(({ scenes }) => usePrefsSync('u1', { ...DEFAULT_PREFS, scenes }, adopt), { initialProps: { scenes: [old] } })
    rerender({ scenes: [old, scene('café'), scene('lluvia')] })
    await waitFor(() => expect(puts).toHaveLength(1))
    const names = ['café', 'café 2', 'lluvia']
    expect((adopt.mock.calls[0][0] as Prefs).scenes.map((s) => s.name)).toEqual(names)
    expect((puts[0].scenes as Scene[]).map((s) => s.name)).toEqual(names)
  })

  it('keeps a mix saved before the session was known', async () => {
    localStorage.setItem('focus-space:prefs-synced', JSON.stringify('u1'))
    const puts = server({ ...DEFAULT_PREFS, scenes: [scene('café')] })
    const adopt = vi.fn()
    const old = scene('borrada')
    const { rerender } = renderHook(({ user, scenes }) => usePrefsSync(user, { ...DEFAULT_PREFS, scenes }, adopt), {
      initialProps: { user: null as string | null, scenes: [old] },
    })
    const scenes = [old, scene('lluvia')]
    rerender({ user: null, scenes })
    rerender({ user: 'u1', scenes })
    await waitFor(() => expect(puts).toHaveLength(1))
    expect((adopt.mock.calls[0][0] as Prefs).scenes.map((s) => s.name)).toEqual(['café', 'lluvia'])
  })

  it('a new mix whose upload fails is merged again on the next load, not dropped', async () => {
    localStorage.setItem('focus-space:prefs-synced', JSON.stringify('u1'))
    const stored = { ...DEFAULT_PREFS, scenes: [scene('café')] }
    const fetched = vi.fn(async (_url: string, init?: RequestInit) => (init?.method === 'PUT' ? new Response('', { status: 503 }) : new Response(JSON.stringify({ prefs: stored }))))
    vi.stubGlobal('fetch', fetched)
    const adopt = vi.fn()
    const first = renderHook(({ scenes }) => usePrefsSync('u1', { ...DEFAULT_PREFS, scenes }, adopt), { initialProps: { scenes: [] as Scene[] } })
    first.rerender({ scenes: [scene('lluvia')] })
    await waitFor(() => expect(fetched).toHaveBeenCalledTimes(2))
    first.unmount()

    const puts = server(stored)
    const again = vi.fn()
    renderHook(() => usePrefsSync('u1', adopt.mock.calls[0][0] as Prefs, again))
    await waitFor(() => expect(puts).toHaveLength(1))
    expect((again.mock.calls[0][0] as Prefs).scenes.map((s) => s.name)).toEqual(['café', 'lluvia'])
    await waitFor(() => expect(localStorage.getItem('focus-space:prefs-synced')).toBe('"u1"'))
  })

  it('takes the account’s settings out of this browser on sign-out', async () => {
    server({ ...DEFAULT_PREFS, podcastUrl: 'https://open.spotify.com/show/x' })
    const adopt = vi.fn()
    const { rerender } = renderHook(({ user }) => usePrefsSync(user, DEFAULT_PREFS, adopt), { initialProps: { user: 'u1' as string | null } })
    await waitFor(() => expect(adopt).toHaveBeenCalledTimes(1))
    expect(localStorage.getItem('focus-space:prefs-synced')).not.toBeNull()
    rerender({ user: null })
    expect(adopt).toHaveBeenLastCalledWith(DEFAULT_PREFS)
    expect(localStorage.getItem('focus-space:prefs-synced')).toBeNull()
  })

  it('leaves this browser’s settings alone when nobody was signed in', () => {
    const adopt = vi.fn()
    const { rerender } = renderHook(({ user }) => usePrefsSync(user, DEFAULT_PREFS, adopt), { initialProps: { user: null as string | null } })
    rerender({ user: null })
    expect(adopt).not.toHaveBeenCalled()
  })

  it('a change that never reached the account is not undone by the next load', async () => {
    localStorage.setItem('focus-space:prefs-synced', '"u1"')
    let down = true
    let stored: unknown = { ...DEFAULT_PREFS, scenes: [scene('de otro equipo')] }
    vi.stubGlobal('fetch', async (_url: string, init?: RequestInit) => {
      if (init?.method !== 'PUT') return new Response(JSON.stringify({ prefs: stored }))
      if (down) throw new TypeError('offline')
      stored = JSON.parse(String(init.body))
      return new Response('{}')
    })
    const adopt = vi.fn()
    const first = renderHook(({ p }) => usePrefsSync('u1', p, adopt), { initialProps: { p: DEFAULT_PREFS as Prefs } })
    await waitFor(() => expect(adopt).toHaveBeenCalled())
    const mine: Prefs = { ...DEFAULT_PREFS, accent: '#22c55e', scenes: [scene('de otro equipo'), scene('mía')] }
    first.rerender({ p: mine })
    await waitFor(() => expect(localStorage.getItem('focus-space:prefs-unsent')).toContain('u1'))
    first.unmount()
    down = false
    renderHook(() => usePrefsSync('u1', mine, adopt))
    await waitFor(() => expect(stored).toMatchObject({ accent: '#22c55e', scenes: [{ name: 'de otro equipo' }, { name: 'mía' }] }))
    expect(localStorage.getItem('focus-space:prefs-unsent')).toBeNull()
  })

  it('takes in what another device changed when the tab comes back to the front', async () => {
    localStorage.setItem('focus-space:prefs-synced', '"u1"')
    let stored = { ...DEFAULT_PREFS, accent: '#3b82f6' }
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ prefs: stored })))
    const h = renderHook(
      () => {
        const [p, setP] = useState<Prefs>(DEFAULT_PREFS)
        usePrefsSync('u1', p, setP)
        return p
      },
    )
    await waitFor(() => expect(h.result.current.accent).toBe('#3b82f6'))
    stored = { ...DEFAULT_PREFS, accent: '#22c55e' }
    await new Promise((r) => setTimeout(r))
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    await waitFor(() => expect(h.result.current.accent).toBe('#22c55e'))
  })

  it("closing the page after a change got there doesn't make this browser win over another device next time", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    localStorage.setItem('focus-space:prefs-synced', '"u1"')
    let stored: unknown = DEFAULT_PREFS
    vi.stubGlobal('fetch', async (_url: string, init?: RequestInit) => {
      if (init?.method === 'PUT') stored = JSON.parse(String(init.body))
      return new Response(JSON.stringify({ prefs: stored }))
    })
    const mine: Prefs = { ...DEFAULT_PREFS, accent: '#22c55e' }
    const h = renderHook(({ p }) => usePrefsSync('u1', p, vi.fn()), { initialProps: { p: DEFAULT_PREFS as Prefs } })
    await act(() => vi.advanceTimersByTimeAsync(50))
    h.rerender({ p: mine })
    await act(() => vi.advanceTimersByTimeAsync(1500))
    expect(stored).toMatchObject({ accent: '#22c55e' })
    dispatchEvent(new Event('pagehide'))
    h.unmount()
    stored = { ...DEFAULT_PREFS, accent: '#3b82f6' }
    const adopt = vi.fn()
    renderHook(() => usePrefsSync('u1', mine, adopt))
    await act(() => vi.advanceTimersByTimeAsync(50))
    vi.useRealTimers()
    expect(adopt.mock.lastCall![0].accent).toBe('#3b82f6')
    expect(stored).toMatchObject({ accent: '#3b82f6' })
  })

  it('a mix made offline survives another device changing something else meanwhile', async () => {
    localStorage.setItem('focus-space:prefs-synced', '"u1"')
    let down = false
    let stored: unknown = DEFAULT_PREFS
    vi.stubGlobal('fetch', async (_url: string, init?: RequestInit) => {
      if (down) throw new TypeError('offline')
      if (init?.method === 'PUT') stored = JSON.parse(String(init.body))
      return new Response(JSON.stringify({ prefs: stored }))
    })
    const h = renderHook(({ p }) => usePrefsSync('u1', p, vi.fn()), { initialProps: { p: DEFAULT_PREFS as Prefs } })
    await new Promise((r) => setTimeout(r, 20))
    down = true
    const mine: Prefs = { ...DEFAULT_PREFS, scenes: [scene('mía')] }
    h.rerender({ p: mine })
    h.unmount()
    down = false
    stored = { ...DEFAULT_PREFS, accent: '#3b82f6' }
    renderHook(() => usePrefsSync('u1', mine, vi.fn()))
    await waitFor(() => expect(stored).toMatchObject({ accent: '#3b82f6', scenes: [{ name: 'mía' }] }))
  })

  it("leaves another tab's change for that tab to send", async () => {
    const puts = server(DEFAULT_PREFS)
    localStorage.setItem('focus-space:prefs-synced', '"u1"')
    const theirs: Prefs = { ...DEFAULT_PREFS, accent: '#22c55e' }
    const h = renderHook(({ p }) => usePrefsSync('u1', p, vi.fn(), { current: JSON.stringify(accountPrefs(theirs)) }), { initialProps: { p: DEFAULT_PREFS as Prefs } })
    await waitFor(() => expect(localStorage.getItem('focus-space:prefs-synced')).toBe('"u1"'))
    await new Promise((r) => setTimeout(r))
    h.rerender({ p: theirs })
    await new Promise((r) => setTimeout(r, 1200))
    expect(puts).toEqual([])
  })

  /** A tab with the account's prefs in step, on a server other devices also write to. */
  const live = async (stored: { now: unknown; down?: boolean }, start: Prefs = DEFAULT_PREFS) => {
    localStorage.setItem('focus-space:prefs-synced', '"u1"')
    vi.stubGlobal('fetch', async (_url: string, init?: RequestInit) => {
      if (stored.down) throw new TypeError('offline')
      if (init?.method === 'PUT') stored.now = JSON.parse(String(init.body))
      return new Response(JSON.stringify({ prefs: stored.now }))
    })
    const h = renderHook(() => {
      const [p, setP] = useState<Prefs>(start)
      usePrefsSync('u1', p, setP)
      return { p, setP }
    })
    await act(() => new Promise((r) => setTimeout(r, 30)))
    return h
  }

  it('a tab that never left the front keeps the mix another device just saved', async () => {
    const stored = { now: { ...DEFAULT_PREFS, scenes: [scene('vieja')] } as unknown }
    const h = await live(stored)
    stored.now = { ...DEFAULT_PREFS, scenes: [scene('vieja'), scene('del móvil')] }
    act(() => h.result.current.setP((p) => ({ ...p, accent: '#22c55e' })))
    await waitFor(() => expect(stored.now).toMatchObject({ accent: '#22c55e', scenes: [{ name: 'vieja' }, { name: 'del móvil' }] }), { timeout: 3000 })
    expect(h.result.current.p.scenes).toHaveLength(2)
  })

  it('opened offline, a mix saved then gets there once the connection is back', async () => {
    const stored: { now: unknown; down?: boolean } = { now: DEFAULT_PREFS }
    const before = await live(stored)
    before.unmount()
    stored.down = true
    const h = await live(stored)
    act(() => h.result.current.setP((p) => ({ ...p, scenes: [scene('sin red')] })))
    stored.down = false
    act(() => void dispatchEvent(new Event('online')))
    await waitFor(() => expect(stored.now).toMatchObject({ scenes: [{ name: 'sin red' }] }), { timeout: 3000 })
    expect(h.result.current.p.scenes).toHaveLength(1)
  })

  it('signing out while the first upload is on its way leaves nothing that could overwrite the account later', async () => {
    let finish = () => {}
    vi.stubGlobal('fetch', async (_url: string, init?: RequestInit) => {
      if (init?.method === 'PUT') await new Promise<void>((r) => (finish = r))
      return new Response(JSON.stringify({ prefs: null }))
    })
    const h = renderHook(({ user, p }) => usePrefsSync(user, p, vi.fn()), { initialProps: { user: 'u1' as string | null, p: DEFAULT_PREFS as Prefs } })
    await act(() => new Promise((r) => setTimeout(r, 20)))
    h.rerender({ user: null, p: DEFAULT_PREFS })
    await act(async () => finish())
    h.rerender({ user: null, p: { ...DEFAULT_PREFS, accent: '#22c55e' } })
    await act(() => new Promise((r) => setTimeout(r, 20)))
    for (const key of ['prefs-synced', 'prefs-held', 'prefs-unsent']) expect(localStorage.getItem(`focus-space:${key}`), key).toBeNull()
  })

  it('a mix deleted offline stays deleted', async () => {
    const stored: { now: unknown; down?: boolean } = { now: { ...DEFAULT_PREFS, scenes: [scene('a'), scene('b')] } }
    const both: Prefs = { ...DEFAULT_PREFS, scenes: [scene('a'), scene('b')] }
    ;(await live(stored, both)).unmount()
    stored.down = true
    const h = await live(stored, both)
    act(() => h.result.current.setP((p) => ({ ...p, scenes: p.scenes.filter((s) => s.name === 'a') })))
    stored.down = false
    act(() => void dispatchEvent(new Event('online')))
    await waitFor(() => expect(stored.now).toMatchObject({ scenes: [{ name: 'a' }] }))
    expect((stored.now as Prefs).scenes).toHaveLength(1)
    expect(h.result.current.p.scenes).toHaveLength(1)
  })

  it('a change that could not be sent goes as soon as the connection is back', async () => {
    const stored: { now: unknown; down?: boolean } = { now: DEFAULT_PREFS }
    const h = await live(stored)
    stored.down = true
    act(() => h.result.current.setP((p) => ({ ...p, accent: '#22c55e' })))
    await act(() => new Promise((r) => setTimeout(r, 1200)))
    stored.down = false
    act(() => void dispatchEvent(new Event('online')))
    await waitFor(() => expect(stored.now).toMatchObject({ accent: '#22c55e' }))
  })

  it('undoing a change while it is being sent leaves it undone', async () => {
    let stored: unknown = DEFAULT_PREFS
    let finish: (() => void) | null = null
    localStorage.setItem('focus-space:prefs-synced', '"u1"')
    vi.stubGlobal('fetch', async (_url: string, init?: RequestInit) => {
      if (init?.method === 'PUT') {
        stored = JSON.parse(String(init.body))
        if (!finish) await new Promise<void>((r) => (finish = r))
      }
      return new Response(JSON.stringify({ prefs: stored }))
    })
    const h = renderHook(() => {
      const [p, setP] = useState<Prefs>(DEFAULT_PREFS)
      usePrefsSync('u1', p, setP)
      return { p, setP }
    })
    await act(() => new Promise((r) => setTimeout(r, 30)))
    act(() => h.result.current.setP((p) => ({ ...p, calm: true })))
    await waitFor(() => expect(finish).not.toBeNull(), { timeout: 3000 })
    act(() => h.result.current.setP((p) => ({ ...p, calm: false })))
    await act(async () => finish!())
    await waitFor(() => expect(stored).toMatchObject({ calm: false }), { timeout: 3000 })
    expect(h.result.current.p.calm).toBe(false)
  })

  it('a change undone before it is sent leaves nothing waiting', async () => {
    const h = await live({ now: DEFAULT_PREFS })
    act(() => h.result.current.setP((p) => ({ ...p, calm: true })))
    expect(localStorage.getItem('focus-space:prefs-unsent')).not.toBeNull()
    act(() => h.result.current.setP((p) => ({ ...p, calm: false })))
    expect(localStorage.getItem('focus-space:prefs-unsent')).toBeNull()
  })

  it("while another tab's change is waiting, what the account says does not undo it here", async () => {
    const stored: { now: unknown } = { now: DEFAULT_PREFS }
    const h = await live(stored)
    stored.now = { ...DEFAULT_PREFS, accent: '#3b82f6' }
    localStorage.setItem('focus-space:prefs-unsent', '{"userId":"u1","over":[]}')
    const front = () => act(async () => (document.dispatchEvent(new Event('visibilitychange')), await new Promise((r) => setTimeout(r, 30))))
    await front()
    expect(h.result.current.p.accent).toBe(DEFAULT_PREFS.accent)
    localStorage.removeItem('focus-space:prefs-unsent')
    await front()
    expect(h.result.current.p.accent).toBe('#3b82f6')
  })
})

describe('mergePrefs', () => {
  it('puts what changed here over what changed there', () => {
    const base = { ...DEFAULT_PREFS, scenes: [scene('a'), scene('b'), scene('c')] }
    const mine = { ...base, accent: '#22c55e', scenes: [scene('a'), scene('c'), scene('mía')] }
    const theirs = { ...base, calm: true, scenes: [scene('a'), scene('b'), scene('suya')] }
    const out = mergePrefs(base, mine, theirs)
    expect(out).toMatchObject({ accent: '#22c55e', calm: true })
    // b was deleted here and c there; both new ones stay
    expect(out.scenes.map((s) => s.name)).toEqual(['a', 'suya', 'mía'])
  })
})
