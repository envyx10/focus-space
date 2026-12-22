import { describe, expect, it } from 'vitest'
import { breathAt, cycleMs, EXHALE_MS, INHALE_MS, sessionMs, TECHNIQUES, type Technique } from './breath'

describe('breath', () => {
  it('6 breaths a minute: 4 s in, 6 s out, a longer out-breath', () => {
    expect((60_000 / (INHALE_MS + EXHALE_MS))).toBe(6)
    expect(EXHALE_MS).toBeGreaterThan(INHALE_MS)
  })

  it('grows on the in-breath, shrinks on the out-breath, counts down and counts breaths', () => {
    expect(breathAt(0)).toEqual({ phase: 'in', size: 0, left: 4, secs: 4, count: 0, step: 0 })
    expect(breathAt(INHALE_MS / 2).size).toBeCloseTo(0.5)
    expect(breathAt(3500).left).toBe(1)
    expect(breathAt(INHALE_MS)).toEqual({ phase: 'out', size: 1, left: 6, secs: 6, count: 0, step: 1 })
    expect(breathAt(INHALE_MS + EXHALE_MS)).toEqual({ phase: 'in', size: 0, left: 4, secs: 4, count: 1, step: 2 })
  })

  // [ms, phase, size, seconds left] at the start of every phase, and at the start of the next breath.
  const PHASES: Record<Technique, [number, string, number, number][]> = {
    resonance: [[0, 'in', 0, 4], [4000, 'out', 1, 6], [10_000, 'in', 0, 4]],
    coherence: [[0, 'in', 0, 6], [5500, 'out', 1, 6], [11_000, 'in', 0, 6]],
    box: [[0, 'in', 0, 4], [4000, 'hold', 1, 4], [8000, 'out', 1, 4], [12_000, 'hold', 0, 4], [16_000, 'in', 0, 4]],
    '478': [[0, 'in', 0, 4], [4000, 'hold', 1, 7], [11_000, 'out', 1, 8], [19_000, 'in', 0, 4]],
    sigh: [[0, 'in', 0, 3], [3000, 'top', 0.75, 1], [4000, 'out', 1, 6], [10_000, 'in', 0, 3]],
  }

  it.each(TECHNIQUES)('%s: every phase starts on time, and each full round is one breath', (id) => {
    const phases = PHASES[id]
    phases.forEach(([ms, phase, size, left], i) => {
      const b = breathAt(ms, id)
      expect(b).toMatchObject({ phase, left, step: i, count: i === phases.length - 1 ? 1 : 0 })
      expect(b.size).toBeCloseTo(size)
    })
    expect(breathAt(cycleMs(id) * 7 + 1, id).count).toBe(7)
  })

  it('stays still on a hold, full or empty', () => {
    for (const ms of [4000, 5000, 7999]) expect(breathAt(ms, 'box')).toMatchObject({ phase: 'hold', size: 1 })
    for (const ms of [12_000, 14_500, 15_999]) expect(breathAt(ms, 'box')).toMatchObject({ phase: 'hold', size: 0 })
  })

  it('a session is the nearest whole number of breaths; free has no end', () => {
    expect(sessionMs('resonance', 3)).toBe(180_000)
    expect(sessionMs('478', 1)).toBe(57_000)
    expect(sessionMs('box', 3)).toBe(176_000)
    expect(sessionMs('box', 0)).toBe(Infinity)
  })
})
