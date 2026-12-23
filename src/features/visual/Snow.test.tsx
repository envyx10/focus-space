import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { coverScene } from './cover'
import Snow from './Snow'

describe('Snow', () => {
  /** The animation frames asked for and not yet run or cancelled. */
  const frames = new Map<number, FrameRequestCallback>()
  let hidden = false
  /** A canvas that takes any drawing: jsdom has none. */
  const ctx = new Proxy({}, { get: (_, key) => (key === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true })

  beforeEach(() => {
    let id = 0
    frames.clear()
    hidden = false
    vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
      frames.set(++id, fn)
      return id
    })
    vi.stubGlobal('cancelAnimationFrame', (n: number) => void frames.delete(n))
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D)
    vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden)
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })
  /** The browser paints: the one frame asked for runs. */
  const paint = (at: number) => {
    const [[id, fn]] = [...frames]
    frames.delete(id)
    fn(at)
  }

  it('falls frame after frame while in sight', () => {
    render(<Snow />)
    expect(frames.size).toBe(1)
    paint(performance.now() + 40)
    expect(frames.size).toBe(1)
  })

  it('asks for no frames while a view covers the app, and goes on when it closes', () => {
    render(<Snow />)
    let uncover = () => {}
    act(() => void (uncover = coverScene()))
    expect(frames.size).toBe(0)
    act(() => uncover())
    expect(frames.size).toBe(1)
    paint(performance.now() + 40)
    expect(frames.size).toBe(1)
  })

  it('under two views, it waits for both to close', () => {
    render(<Snow />)
    let notes = () => {}
    let board = () => {}
    act(() => void (notes = coverScene()))
    act(() => void (board = coverScene()))
    act(() => board())
    expect(frames.size).toBe(0)
    act(() => notes())
    expect(frames.size).toBe(1)
  })

  it('shown under a view already open, it does not start', () => {
    let uncover = () => {}
    act(() => void (uncover = coverScene()))
    render(<Snow />)
    expect(frames.size).toBe(0)
    act(() => uncover())
    expect(frames.size).toBe(1)
  })

  it('a tab that comes back into sight does not wake it under a view, nor a view that closes in a hidden tab', () => {
    render(<Snow />)
    let uncover = () => {}
    act(() => void (uncover = coverScene()))
    hidden = true
    document.dispatchEvent(new Event('visibilitychange'))
    hidden = false
    document.dispatchEvent(new Event('visibilitychange'))
    expect(frames.size).toBe(0)
    hidden = true
    document.dispatchEvent(new Event('visibilitychange'))
    act(() => uncover())
    expect(frames.size).toBe(0)
    hidden = false
    document.dispatchEvent(new Event('visibilitychange'))
    expect(frames.size).toBe(1)
  })

  it('asks for nothing once gone', () => {
    const { unmount } = render(<Snow />)
    unmount()
    expect(frames.size).toBe(0)
  })
})
