import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { tick } from './tick'

describe('tick', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('ticks from a worker, which a background tab does not slow down', () => {
    const workers: { onmessage?: () => void; terminate: ReturnType<typeof vi.fn> }[] = []
    vi.stubGlobal('Worker', class {
      onmessage?: () => void
      terminate = vi.fn()
      constructor() {
        workers.push(this)
      }
    })
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:tick', revokeObjectURL: () => {} })
    const fn = vi.fn()
    const stop = tick(fn, 1000)
    vi.advanceTimersByTime(5000)
    expect(fn).not.toHaveBeenCalled() // no timer of the page involved
    workers[0].onmessage?.()
    expect(fn).toHaveBeenCalledTimes(1)
    stop()
    expect(workers[0].terminate).toHaveBeenCalled()
  })

  it('falls back to setInterval where there are no workers', () => {
    vi.stubGlobal('Worker', undefined)
    const fn = vi.fn()
    const stop = tick(fn, 1000)
    vi.advanceTimersByTime(3000)
    expect(fn).toHaveBeenCalledTimes(3)
    stop()
    vi.advanceTimersByTime(3000)
    expect(fn).toHaveBeenCalledTimes(3)
  })
})
