import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { PREFS_KEY } from '@/features/prefs/prefs'
import { useAppState } from './useAppState'

const MIN = 60_000
const PLAYING = 1
const PAUSED = 2

let calls: (string | number)[]
beforeEach(() => {
  calls = []
  localStorage.setItem(PREFS_KEY, JSON.stringify({ v: 1, calm: true, lofiVolume: 0.5 }))
  class Player {
    events: { onReady: () => void; onStateChange: (e: { data: number }) => void }
    constructor(_el: HTMLElement, opts: { events: Player['events'] }) {
      this.events = opts.events
      queueMicrotask(() => this.events.onReady())
    }
    playVideo() {
      calls.push('play')
      this.events.onStateChange({ data: PLAYING })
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
  vi.useRealTimers()
  delete window.YT
  localStorage.clear()
})

const radioOn = async () => {
  const hook = renderHook(() => useAppState())
  await act(() => vi.advanceTimersByTimeAsync(10))
  act(() => hook.result.current.lofi.toggle())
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

it('cancelling during the fade puts the radio back at its volume', async () => {
  const { result } = await radioOn()
  act(() => vi.advanceTimersByTime(MIN - 20_000))
  expect(calls.at(-1)).toBeLessThan(15)
  act(() => result.current.sleep.cancel())
  expect(calls.at(-1)).toBe(50)
  expect(result.current.prefs.muted).toBe(false)
})
