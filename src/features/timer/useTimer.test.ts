import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useTimer } from './useTimer'

const MIN = 60_000
const options = { chimeVolume: 0, chimeSound: 'campana' as const, notify: false }

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 18, 21, 0))
})
afterEach(() => vi.useRealTimers())

describe('useTimer', () => {
  it('a weekend with the laptop asleep is not focus: Friday gets its block and the next waits', () => {
    const onFocus = vi.fn()
    const { result } = renderHook(() => useTimer({ ...options, onFocus }))
    act(() => result.current.start())
    vi.setSystemTime(new Date(2026, 11, 20, 9, 0))
    act(() => void vi.advanceTimersByTime(300))
    expect(onFocus.mock.calls).toEqual([[25 * MIN, 1, '2026-12-18', new Date(2026, 11, 18, 21, 25).getTime()]])
    expect(result.current.status).toBe('waiting')
    expect(result.current.sessionNumber).toBe(1)
  })

  it('closed for an hour, it counts the block that was on and waits; left open, it goes on', () => {
    const first = renderHook(() => useTimer(options))
    act(() => first.result.current.start())
    first.unmount()
    vi.setSystemTime(Date.now() + 60 * MIN)
    const onFocus = vi.fn()
    const { result } = renderHook(() => useTimer({ ...options, onFocus }))
    act(() => void vi.advanceTimersByTime(300))
    expect(onFocus).toHaveBeenCalledTimes(1)
    expect(onFocus.mock.calls[0].slice(0, 2)).toEqual([25 * MIN, 1])
    expect(result.current).toMatchObject({ status: 'waiting', running: false })
    act(() => result.current.start())
    act(() => void vi.advanceTimersByTime(31 * MIN))
    expect(result.current).toMatchObject({ running: true, state: { phase: 'work' } })
  })

  it('changing the free length keeps a session under way, and is there for the next', () => {
    const { result } = renderHook(() => useTimer(options))
    act(() => result.current.setMode('free'))
    act(() => result.current.start())
    act(() => void vi.advanceTimersByTime(20 * MIN))
    act(() => result.current.pause())
    act(() => result.current.setFreeMinutes(45))
    expect(Math.round(result.current.remainingMs / MIN)).toBe(5)
    act(() => result.current.reset())
    expect(result.current.remainingMs).toBe(45 * MIN)
  })
})
