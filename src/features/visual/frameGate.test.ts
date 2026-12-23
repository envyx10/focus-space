import { describe, expect, it } from 'vitest'
import { frameDue } from './frameGate'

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
