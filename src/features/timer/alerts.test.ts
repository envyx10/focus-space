import { afterEach, expect, it, vi } from 'vitest'
import { notifyPhase } from './alerts'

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
