import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_PREFS } from '@/features/prefs/prefs'
import { useShareMix } from './useShareMix'

const mix = { volumes: { ...DEFAULT_PREFS.volumes, rain: 0.5 }, variants: DEFAULT_PREFS.variants }
const define = (target: object, key: string, value: unknown) => Object.defineProperty(target, key, { value, configurable: true, writable: true })

describe('useShareMix', () => {
  const writeText = vi.fn(async (_: string) => {})
  const share = vi.fn(async (_: ShareData) => {})
  beforeEach(() => {
    define(navigator, 'clipboard', { writeText })
    define(navigator, 'share', share)
    define(window, 'matchMedia', () => ({ matches: true }))
  })
  afterEach(() => {
    for (const k of ['clipboard', 'share']) Reflect.deleteProperty(navigator, k)
    Reflect.deleteProperty(window, 'matchMedia')
    Reflect.deleteProperty(document, 'execCommand')
    vi.resetAllMocks()
  })
  const run = async () => {
    const { result } = renderHook(() => useShareMix())
    await act(() => result.current.share(mix, 'Lluvia'))
    return result.current.message
  }

  it('uses the share sheet on a touch device, without copying', async () => {
    expect(await run()).toBeNull()
    expect(share).toHaveBeenCalledWith({ title: 'Lluvia · Focus/Space', url: `${location.origin}/?mix=rain.suave:50&name=Lluvia` })
    expect(writeText).not.toHaveBeenCalled()
  })

  it('closing the share sheet is not an error, and copies nothing', async () => {
    share.mockRejectedValueOnce(new DOMException('', 'AbortError'))
    expect(await run()).toBeNull()
    expect(writeText).not.toHaveBeenCalled()
  })

  it('copies with a mouse, even where the browser could share', async () => {
    define(window, 'matchMedia', () => ({ matches: false }))
    expect(await run()).toBe('Enlace copiado')
    expect(share).not.toHaveBeenCalled()
  })

  it('without the clipboard API (plain http) falls back to the old copy, and says when that fails too', async () => {
    define(window, 'matchMedia', () => ({ matches: false }))
    define(navigator, 'clipboard', undefined)
    const exec = vi.fn(() => true)
    define(document, 'execCommand', exec)
    expect(await run()).toBe('Enlace copiado')
    exec.mockReturnValue(false)
    expect(await run()).toBe('No se ha podido copiar el enlace')
    expect(document.querySelector('textarea')).toBeNull()
  })
})
