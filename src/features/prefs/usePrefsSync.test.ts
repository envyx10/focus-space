import { act, renderHook, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { accountPrefs, DEFAULT_PREFS, mergeScenes, type Prefs, type Scene } from './prefs'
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
})
