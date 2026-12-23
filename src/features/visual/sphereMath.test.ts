import { describe, expect, it } from 'vitest'
import { eased, fibonacciSphere, follow, rayHit, smooth, stepsFor } from './sphereMath'

describe('fibonacciSphere', () => {
  it('returns n unit points spanning y from 1 to -1', () => {
    const pts = fibonacciSphere(1600)
    expect(pts).toHaveLength(1600)
    for (const [x, y, z] of pts) expect(Math.hypot(x, y, z)).toBeCloseTo(1, 9)
    expect(pts[0][1]).toBe(1)
    expect(pts[1599][1]).toBe(-1)
  })
})

describe('follow', () => {
  it('attacks fast and releases slowly, so beats punch without jitter', () => {
    const up = follow(0, 1)
    const down = 1 - follow(1, 0)
    expect(up).toBeCloseTo(0.55, 9)
    expect(down).toBeCloseTo(0.08, 9)
  })
})

describe('smooth', () => {
  it('moves 15% towards the target each frame', () => {
    expect(smooth(0, 1)).toBeCloseTo(0.15, 9)
    expect(smooth(1, 1)).toBe(1)
  })
})

describe('rayHit', () => {
  it('returns the near side of the sphere when the ray goes through it', () => {
    const { point, miss } = rayHit([0.3, 0, 5], [0, 0, -1])
    expect(miss).toBe(0)
    expect(point[0]).toBeCloseTo(0.3, 9)
    expect(point[2]).toBeCloseTo(Math.sqrt(1 - 0.09), 9)
  })

  it('gives the closest point and the gap outside the shell when the ray passes beside it', () => {
    const { point, miss } = rayHit([1.5, 0, 5], [0, 0, -1])
    expect(point).toEqual([1.5, 0, 0])
    expect(miss).toBeCloseTo(0.5, 9)
  })
})

describe('eased', () => {
  it('covers in one drawn frame what two frames at 60 Hz covered, so 30 fps eases as fast', () => {
    const twice = smooth(smooth(0, 1), 1)
    expect(smooth(0, 1, 2)).toBeCloseTo(twice, 9)
    expect(follow(1, 0, 2)).toBeCloseTo(follow(follow(1, 0), 0), 9)
    expect(eased(0.3, 1)).toBe(0.3)
    expect(eased(0.3, 0)).toBe(0)
  })
})

describe('stepsFor', () => {
  /** Simulation steps per second when a picture is drawn every `ms`. */
  const rate = (ms: number, seconds = 20) => {
    let owed = 0
    let total = 0
    for (let i = 0; i < (seconds * 1000) / ms; i++) {
      const { steps, carry } = stepsFor(owed + ms / (1000 / 60))
      owed = carry
      total += steps
    }
    return total / seconds
  }

  it('runs the simulation 60 steps a second whatever the rate it is drawn at', () => {
    // every frame at 60 Hz, every second one, every fifth of 165 and of 144 Hz
    for (const ms of [1000 / 60, 1000 / 30, 5000 / 165, 5000 / 144]) expect(rate(ms)).toBeCloseTo(60, 0)
  })

  it('takes two steps for each picture at 30 a second, also when it comes a little early or late', () => {
    for (const ms of [32.2, 33.3, 34.4]) expect(stepsFor(ms / (1000 / 60)).steps).toBe(2)
  })

  it('does not catch up after a long pause, and always moves', () => {
    expect(stepsFor(15)).toEqual({ steps: 4, carry: 1 })
    expect(stepsFor(0.1).steps).toBe(1)
  })
})
