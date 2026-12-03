import { describe, expect, it } from 'vitest'
import { isChristmasSeason } from './season'

describe('isChristmasSeason', () => {
  it('covers December and the first days of January', () => {
    expect(isChristmasSeason(new Date(2026, 11, 1))).toBe(true)
    expect(isChristmasSeason(new Date(2026, 11, 25))).toBe(true)
    expect(isChristmasSeason(new Date(2027, 0, 6))).toBe(true)
  })

  it('is off the rest of the year', () => {
    expect(isChristmasSeason(new Date(2027, 0, 7))).toBe(false)
    expect(isChristmasSeason(new Date(2026, 10, 30))).toBe(false)
    expect(isChristmasSeason(new Date(2026, 6, 15))).toBe(false)
  })
})
