import { describe, expect, it } from 'vitest'
import { BIN, MAX_DEPTH, SNOWFALL, deposit, makeDrift, normalAt, reflect, settle, solidAt, surfaceAt, windAt } from './snowPhysics'

const total = (a: Float32Array) => a.reduce((s, v) => s + v, 0)

describe('settled snow', () => {
  it('heaps where a flake lands and raises the surface there', () => {
    const d = makeDrift(100, 60, 200)
    deposit(d, 130, 12, 6)
    expect(surfaceAt(d, 130)).toBeLessThan(200)
    expect(surfaceAt(d, 101)).toBe(200)
    expect(total(d.depth) * BIN).toBeCloseTo(12, 3)
  })

  it('never piles higher than MAX_DEPTH', () => {
    const d = makeDrift(0, 30, 50)
    for (let i = 0; i < 200; i++) deposit(d, 15, 20, 3)
    expect(Math.max(...d.depth)).toBeLessThanOrEqual(MAX_DEPTH)
  })

  it('a steep heap slides sideways keeping its snow, then melts away', () => {
    const d = makeDrift(0, 60, 50)
    deposit(d, 30, 30, 3)
    const before = total(d.depth)
    const peak = Math.max(...d.depth)
    for (let i = 0; i < 10; i++) settle(d, 0.0001)
    expect(Math.max(...d.depth)).toBeLessThan(peak)
    expect(total(d.depth)).toBeCloseTo(before, 2)
    for (let i = 0; i < 4000; i++) settle(d, 0.05)
    expect(total(d.depth)).toBe(0)
  })

  it('a steady snowfall builds a thin layer that levels off instead of growing for ever', () => {
    const d = makeDrift(0, 90, 50)
    for (let i = 0; i < 20000; i++) settle(d, 0.05, SNOWFALL)
    const mean = total(d.depth) / d.depth.length
    expect(mean).toBeGreaterThan(2)
    expect(mean).toBeLessThan(MAX_DEPTH)
  })
})

describe('wind', () => {
  it('a gust adds its strength at its peak and nothing once it is over', () => {
    const gust = { at: 10, length: 2, strength: 60 }
    expect(windAt(11, 0, gust) - windAt(11, 0, null)).toBeCloseTo(60, 5)
    expect(windAt(13, 0, gust)).toBe(windAt(13, 0, null))
  })
})

describe('obstacles', () => {
  // a 10x10 box whose mask has ink only in its left half
  const half = { l: 0, t: 0, r: 10, b: 10, mw: 5, mask: Uint8Array.from({ length: 25 }, (_, i) => (i % 5 < 3 ? 1 : 0)) }

  it('only the inked cells of a mask are solid', () => {
    expect(solidAt(half, 1, 5)).toBe(true)
    expect(solidAt(half, 8, 5)).toBe(false)
    expect(solidAt(half, 12, 5)).toBe(false)
  })

  it('the normal on an edge points out of the ink', () => {
    expect(normalAt(half, 6, 5)).toEqual([1, 0])
  })

  it('a flake falling on a flat top bounces up, weaker, and keeps some of its sideways speed', () => {
    const [vx, vy] = reflect(20, 100, 0, -1, 0.3, 0.5)
    expect(vy).toBeCloseTo(-30)
    expect(vx).toBeCloseTo(10)
    // moving away from the surface already: untouched
    expect(reflect(5, -40, 0, -1, 0.3)).toEqual([5, -40])
  })
})
