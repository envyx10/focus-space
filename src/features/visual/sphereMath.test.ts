import { describe, expect, it } from 'vitest'
import { fibonacciSphere, follow, rayHit, smooth } from './sphereMath'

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
