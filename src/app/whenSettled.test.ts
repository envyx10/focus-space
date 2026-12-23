import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { settleDelay, whenSettled } from './whenSettled'

describe('settleDelay', () => {
  it('waits as long again as the page took to load, between 2 and 10 seconds', () => {
    expect(settleDelay(300)).toBe(2000)
    expect(settleDelay(2000)).toBe(2000)
    expect(settleDelay(4407.6)).toBe(4408)
    expect(settleDelay(25_000)).toBe(10_000)
  })
})

describe('whenSettled', () => {
  const state = (value: DocumentReadyState) => Object.defineProperty(document, 'readyState', { value, configurable: true })
  /** The browser's idle callbacks, which jsdom lacks: the test decides when the idle moment comes. */
  const idle = () => {
    const asked: { fn: () => void; timeout?: number }[] = []
    vi.stubGlobal('requestIdleCallback', (fn: () => void, options?: { timeout?: number }) => asked.push({ fn, timeout: options?.timeout }))
    return asked
  }

  beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(performance, 'now').mockReturnValue(3000) // the page took 3 s to load
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    Reflect.deleteProperty(document, 'readyState')
  })

  it('does nothing until the page has loaded, then waits and takes an idle moment', () => {
    state('interactive')
    const asked = idle()
    const run = vi.fn()
    whenSettled(run)
    vi.advanceTimersByTime(60_000)
    expect(asked).toHaveLength(0)

    dispatchEvent(new Event('load'))
    vi.advanceTimersByTime(2999)
    expect(asked).toHaveLength(0)
    vi.advanceTimersByTime(1)
    // asked for, with a limit: a page that is never idle gets its turn all the same
    expect(asked).toHaveLength(1)
    expect(asked[0].timeout).toBeGreaterThan(0)
    expect(run).not.toHaveBeenCalled()
    asked[0].fn()
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('on a page already loaded it waits the same, and only runs once', () => {
    state('complete')
    const asked = idle()
    const run = vi.fn()
    whenSettled(run)
    expect(asked).toHaveLength(0)
    vi.advanceTimersByTime(3000)
    expect(asked).toHaveLength(1)
    dispatchEvent(new Event('load'))
    vi.advanceTimersByTime(60_000)
    expect(asked).toHaveLength(1)
  })

  it('without idle callbacks (Safari) it runs when the wait ends', () => {
    state('complete')
    const run = vi.fn()
    whenSettled(run)
    vi.advanceTimersByTime(2999)
    expect(run).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(run).toHaveBeenCalledTimes(1)
  })
})
