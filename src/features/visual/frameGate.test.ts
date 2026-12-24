import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { frameDue, frameLoop, REST_MS } from './frameGate'

/** Frames drawn per second by a loop gated like the sphere's, on animation frames `hz` times a second, each up to `jitter` ms early or late. */
function drawn(hz: number, jitter = 0.5, seconds = 20) {
  let last = 0
  let count = 0
  for (let i = 1; i <= hz * seconds; i++) {
    const now = (i * 1000) / hz + Math.sin(i * 12.9898) * jitter
    if (!frameDue(now - last)) continue
    last = now
    count++
  }
  return count / seconds
}

describe('frameDue', () => {
  it('draws 30 a second on a 60 Hz screen, not 20, even when its frames come a little early', () => {
    expect(drawn(60, 0)).toBeCloseTo(30, 1)
    expect(drawn(60)).toBeCloseTo(30, 1)
    expect(drawn(60, 2)).toBeCloseTo(30, 1)
  })

  it('stays close to 30 on faster screens', () => {
    expect(drawn(120)).toBeCloseTo(30, 1)
    // every fifth frame of each: the nearest these screens get to 30
    expect(drawn(144)).toBeCloseTo(28.8, 1)
    expect(drawn(165)).toBeCloseTo(33, 1)
  })

  it('draws every frame when something outside already limits them to 30 or fewer', () => {
    expect(drawn(30)).toBeCloseTo(30, 1)
    expect(drawn(30, 2)).toBeCloseTo(30, 1)
    expect(drawn(1)).toBe(1)
  })

  it('takes another rate', () => {
    expect(drawn(60, 0.5, 20)).toBeGreaterThan(drawn(10))
    expect(frameDue(16.7, 60)).toBe(true)
    expect(frameDue(16.7, 30)).toBe(false)
  })
})

describe('frameLoop', () => {
  /** A screen: its animation frames come `hz` times a second, and timers run in between. */
  function screen(hz: number) {
    let asked: FrameRequestCallback | null = null
    let now = 0
    vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => ((asked = fn), 1))
    vi.stubGlobal('cancelAnimationFrame', () => void (asked = null))
    return {
      /** Runs for so many seconds; returns how many callbacks ran. */
      run(seconds: number) {
        let ran = 0
        for (let i = 0; i < hz * seconds; i++) {
          vi.advanceTimersByTime(1000 / hz)
          now += 1000 / hz
          const fn = asked
          asked = null
          if (fn) ran++
          fn?.(now)
        }
        return ran
      },
    }
  }
  /** A loop like the sphere's: a picture when one is due, then a rest. */
  function drawing() {
    const count = { pictures: 0 }
    let last = 0
    const loop = frameLoop((ms) => {
      if (!frameDue(ms - last)) return loop.next()
      last = ms
      count.pictures++
      loop.rest()
    })
    return { loop, count }
  }

  beforeEach(() => void vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }))
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('draws as often as before on any screen, with one to three frames asked for per picture, not one per frame of the screen', () => {
    for (const [hz, pictures, callbacks] of [[60, 30, 30], [120, 30, 60], [144, 28.8, 86.4], [165, 33, 66], [30, 30, 30]]) {
      const s = screen(hz)
      const { loop, count } = drawing()
      loop.next()
      expect(s.run(10) / 10).toBeCloseTo(callbacks, 0)
      expect(count.pictures / 10).toBeCloseTo(pictures, 0)
      loop.stop()
    }
  })

  it('the rest is over before a picture can be due (29 ms after the last), even with a timer 9 ms late', () => {
    expect(frameDue(REST_MS + 9)).toBe(false)
  })

  it('ends when the frame asks for nothing, and starts again from outside', () => {
    const s = screen(60)
    let paused = false
    let ran = 0
    const loop = frameLoop(() => {
      if (paused) return
      ran++
      loop.next()
    })
    expect(loop.asked).toBe(false)
    loop.next()
    expect(loop.asked).toBe(true)
    s.run(1)
    expect(ran).toBe(60)
    paused = true
    expect(s.run(1)).toBe(1) // the one that found it paused
    expect(loop.asked).toBe(false)
    paused = false
    loop.next()
    expect(s.run(1)).toBe(60)
  })

  it('a longer rest for a loop that only looks whether there is something to do', () => {
    const s = screen(165)
    const loop = frameLoop(() => loop.rest(100))
    loop.next()
    expect(s.run(10) / 10).toBeCloseTo(9.5, 0)
    loop.stop()
  })

  it('stopped during a rest, nothing comes back', () => {
    const s = screen(60)
    const { loop, count } = drawing()
    loop.next()
    s.run(0.1)
    const before = count.pictures
    loop.stop()
    expect(loop.asked).toBe(false)
    expect(s.run(1)).toBe(0)
    expect(count.pictures).toBe(before)
  })
})
