import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SLEEP_FADE_MS } from './sleep'
import { useSleepTimer } from './useSleepTimer'

const MIN = 60_000

describe('useSleepTimer', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })
  const setup = () => {
    const onEnd = vi.fn()
    return { onEnd, ...renderHook(() => useSleepTimer(onEnd)) }
  }
  const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms))

  it('counts down, fades at the end, and ends once', () => {
    const { result, onEnd } = setup()
    expect(result.current).toMatchObject({ minutes: null, remainingMs: null, gain: 1 })
    act(() => result.current.start(15))
    pass(5 * MIN)
    expect(result.current).toMatchObject({ minutes: 15, remainingMs: 10 * MIN, gain: 1 })
    pass(10 * MIN - SLEEP_FADE_MS / 3)
    expect(result.current.gain).toBeCloseTo(1 / 9, 2)
    expect(onEnd).not.toHaveBeenCalled()
    pass(SLEEP_FADE_MS)
    expect(onEnd).toHaveBeenCalledTimes(1)
    expect(result.current).toMatchObject({ minutes: null, remainingMs: null, gain: 1 })
  })

  it('follows the clock, not the ticks: a computer that slept past the end stops at the next tick', () => {
    const { result, onEnd } = setup()
    act(() => result.current.start(30))
    vi.setSystemTime(Date.now() + 40 * MIN)
    pass(1000)
    expect(onEnd).toHaveBeenCalledTimes(1)
  })

  it('cancelling in the middle of the fade brings the full level back and never ends', () => {
    const { result, onEnd } = setup()
    act(() => result.current.start(15))
    pass(15 * MIN - 10_000)
    expect(result.current.gain).toBeLessThan(0.1)
    act(() => result.current.cancel())
    expect(result.current.gain).toBe(1)
    pass(MIN)
    expect(onEnd).not.toHaveBeenCalled()
  })

  it('choosing another length starts over from it', () => {
    const { result, onEnd } = setup()
    act(() => result.current.start(15))
    pass(14 * MIN)
    act(() => result.current.start(60))
    pass(59 * MIN)
    expect(result.current).toMatchObject({ minutes: 60, remainingMs: MIN })
    expect(onEnd).not.toHaveBeenCalled()
  })
})
