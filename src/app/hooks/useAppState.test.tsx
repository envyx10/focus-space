import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { setGuidedSession } from '@/features/break/guided'
import { PREFS_KEY } from '@/features/prefs/prefs'
import { useAppState } from './useAppState'

const MIN = 60_000
const PLAYING = 1
const PAUSED = 2

let calls: (string | number)[]
/** How long the stream takes to start after play, as a live one does. */
let buffering: number
beforeEach(() => {
  calls = []
  buffering = 0
  localStorage.setItem(PREFS_KEY, JSON.stringify({ v: 1, calm: true, lofiVolume: 0.5 }))
  class Player {
    events: { onReady: () => void; onStateChange: (e: { data: number }) => void }
    constructor(_el: HTMLElement, opts: { events: Player['events'] }) {
      this.events = opts.events
      queueMicrotask(() => this.events.onReady())
    }
    playVideo() {
      calls.push('play')
      const started = () => this.events.onStateChange({ data: PLAYING })
      if (buffering) setTimeout(() => act(started), buffering)
      else started()
    }
    pauseVideo() {
      calls.push('pause')
      this.events.onStateChange({ data: PAUSED })
    }
    setVolume(v: number) {
      calls.push(v)
    }
    cueVideoById() {}
    loadVideoById() {}
    destroy() {}
  }
  window.YT = { Player, PlayerState: { PLAYING } } as unknown as Window['YT']
  vi.useFakeTimers()
})
afterEach(() => {
  setGuidedSession(false)
  vi.useRealTimers()
  delete window.YT
  localStorage.clear()
})

const radioOn = async () => {
  const hook = renderHook(() => useAppState())
  // The first play is what loads the player.
  act(() => hook.result.current.lofi.toggle())
  await act(() => vi.advanceTimersByTimeAsync(10))
  act(() => hook.result.current.sleep.start(15))
  act(() => vi.advanceTimersByTime(14 * MIN))
  calls.length = 0
  return hook
}

it('the sleep timer turns the radio down step by step, pauses it, and unmuting plays it again at its own volume', async () => {
  const { result } = await radioOn()
  // one second per render, as in the browser
  for (let s = 0; s < 60; s++) act(() => vi.advanceTimersByTime(1000))
  const volumes = calls.filter((c) => typeof c === 'number')
  expect(volumes.length).toBeGreaterThan(10)
  expect(volumes).toEqual([...volumes].sort((a, b) => b - a))
  expect(volumes.at(-1)).toBe(0)
  expect(calls.filter((c) => typeof c === 'string')).toEqual(['pause'])
  expect(result.current.prefs).toMatchObject({ muted: true, lofiVolume: 0.5 })

  calls.length = 0
  act(() => result.current.ambient.setMuted(false))
  expect(calls).toContain(50)
  expect(calls).toContain('play')
})

it('play on the radio with everything muted brings the sound back and plays, instead of waiting in silence', async () => {
  const { result } = renderHook(() => useAppState())
  act(() => result.current.ambient.setMuted(true))
  // never played before: the player is loaded by this press
  act(() => result.current.lofi.toggle())
  await act(() => vi.advanceTimersByTimeAsync(10))
  expect(result.current.prefs.muted).toBe(false)
  expect(result.current.lofi.playing).toBe(true)

  // muted while it plays, then play pressed again: the stream the mute paused comes back, once
  act(() => result.current.ambient.setMuted(true))
  expect(result.current.lofi.playing).toBe(false)
  calls.length = 0
  act(() => result.current.lofi.toggle())
  expect(result.current.prefs.muted).toBe(false)
  expect(result.current.lofi.playing).toBe(true)
  expect(calls).not.toContain('pause')
})

it('cancelling during the fade puts the radio back at its volume', async () => {
  const { result } = await radioOn()
  act(() => vi.advanceTimersByTime(MIN - 20_000))
  expect(calls.at(-1)).toBeLessThan(15)
  act(() => result.current.sleep.cancel())
  expect(calls.at(-1)).toBe(50)
  expect(result.current.prefs.muted).toBe(false)
})

it('a guided meditation pauses the radio and brings it back at the end', async () => {
  const { result } = await radioOn()
  act(() => setGuidedSession(true))
  expect(result.current.lofi.playing).toBe(false)
  act(() => setGuidedSession(false))
  expect(result.current.lofi.playing).toBe(true)
})

it('the sleep timer ending during a guided meditation keeps the radio off after it, until the sound is back', async () => {
  const { result } = await radioOn()
  act(() => setGuidedSession(true))
  for (let s = 0; s < 60; s++) act(() => vi.advanceTimersByTime(1000))
  expect(result.current.prefs.muted).toBe(true)
  act(() => setGuidedSession(false))
  expect(result.current.lofi.playing).toBe(false)
  act(() => result.current.ambient.setMuted(false))
  expect(result.current.lofi.playing).toBe(true)
})

it('a radio still loading when the next meditation is picked does not play over it, and comes back after', async () => {
  const { result } = await radioOn()
  buffering = 2000
  act(() => setGuidedSession(true))
  act(() => setGuidedSession(false))
  act(() => setGuidedSession(true))
  act(() => vi.advanceTimersByTime(3000))
  expect(result.current.lofi.playing).toBe(false)
  act(() => setGuidedSession(false))
  act(() => vi.advanceTimersByTime(3000))
  expect(result.current.lofi.playing).toBe(true)
})

it('unmuting during a guided meditation leaves the radio waiting for its end', async () => {
  const { result } = await radioOn()
  act(() => result.current.ambient.setMuted(true))
  act(() => setGuidedSession(true))
  act(() => result.current.ambient.setMuted(false))
  expect(result.current.lofi.playing).toBe(false)
  act(() => setGuidedSession(false))
  expect(result.current.lofi.playing).toBe(true)
})

it('the radio played by hand during a guided meditation stays on', async () => {
  const { result } = await radioOn()
  act(() => setGuidedSession(true))
  act(() => result.current.lofi.toggle())
  expect(result.current.lofi.playing).toBe(true)
  act(() => setGuidedSession(false))
  expect(result.current.lofi.playing).toBe(true)
})

it("the breathing guide's tone turns the radio down and back up, on top of the sleep timer, without touching its volume", async () => {
  const { result } = await radioOn()
  act(() => result.current.sleep.cancel())
  act(() => result.current.breath.onDuck(true))
  expect(calls.at(-1)).toBe(25)
  expect(result.current.prefs.lofiVolume).toBe(0.5)
  expect(result.current.lofi.playing).toBe(true)
  act(() => result.current.breath.onDuck(false))
  expect(calls.at(-1)).toBe(50)
})

it('breathing time goes to the day in the statistics', async () => {
  const { result } = await radioOn()
  act(() => result.current.breath.onTime(3 * MIN))
  expect(result.current.stats[result.current.today].breathMs).toBe(3 * MIN)
})
