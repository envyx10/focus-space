import { afterEach, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { notifyPhase, useTabTitle } from './alerts'

afterEach(() => vi.unstubAllGlobals())

it('where only the service worker may notify (Chrome on Android), it does', async () => {
  const showNotification = vi.fn(async () => {})
  vi.stubGlobal(
    'Notification',
    class {
      static permission = 'granted'
      constructor() {
        throw new TypeError('Illegal constructor')
      }
    },
  )
  vi.stubGlobal('navigator', { serviceWorker: { getRegistration: async () => ({ showNotification }) } })
  notifyPhase('Fin', 'Descanso')
  await vi.waitFor(() => expect(showNotification).toHaveBeenCalledWith('Fin', { body: 'Descanso', silent: true }))
})

it('the tab title keeps the time while paused, instead of going back to the generic one', () => {
  const { rerender } = renderHook(({ running, paused }) => useTabTitle(running, 750_000, 'Focus', false, paused), { initialProps: { running: true, paused: false } })
  expect(document.title).toBe('12:30 · Focus — Focus/Space')
  rerender({ running: false, paused: true })
  expect(document.title).toBe('En pausa · 12:30 · Focus — Focus/Space')
  rerender({ running: false, paused: false })
  expect(document.title).not.toContain('12:30')
})
