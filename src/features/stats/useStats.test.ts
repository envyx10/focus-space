import { act, renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'
import { useStats } from './useStats'

it('two tabs add up instead of erasing each other', () => {
  const [a, b] = [renderHook(() => useStats()), renderHook(() => useStats())]
  act(() => a.result.current.addFocus('2026-12-22', 50, 2, 1))
  act(() => b.result.current.addFocus('2026-12-22', 5, 1, 2))
  expect(b.result.current.stats['2026-12-22']).toEqual({ focusMs: 55, sessions: 3 })
  act(() => void dispatchEvent(new StorageEvent('storage', { key: 'focus-space:stats' })))
  expect(a.result.current.stats).toEqual(b.result.current.stats)
})

it('one block seen ending by two tabs counts once', () => {
  const [a, b] = [renderHook(() => useStats()), renderHook(() => useStats())]
  for (const tab of [a, b]) act(() => tab.result.current.addFocus('2026-12-22', 25, 1, 1234))
  expect(b.result.current.stats['2026-12-22']).toEqual({ focusMs: 25, sessions: 1 })
})
