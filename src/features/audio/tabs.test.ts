import { act, renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'
import { loadPrefs, PREFS_KEY } from '@/features/prefs/prefs'
import { useAmbient } from './useAmbient'

it('a mix saved in one tab survives a setting changed in another, and each keeps its own sound', () => {
  const [a, b] = [renderHook(() => useAmbient()), renderHook(() => useAmbient())]
  act(() => b.result.current.setVolume('rain', 0.7))
  act(() => a.result.current.saveScene('Mía'))
  // The browser tells the other tabs, not the one that wrote.
  act(() => void dispatchEvent(new StorageEvent('storage', { key: PREFS_KEY, newValue: localStorage.getItem(PREFS_KEY) })))
  expect(b.result.current.prefs.volumes.rain).toBe(0.7)
  act(() => b.result.current.setCalm(true))
  expect(loadPrefs()).toMatchObject({ calm: true, scenes: [{ name: 'Mía' }] })
})
