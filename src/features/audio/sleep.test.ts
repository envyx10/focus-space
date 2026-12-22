import { describe, expect, it } from 'vitest'
import { SLEEP_FADE_MS, sleepGain, sleepMinutesLeft } from './sleep'

describe('sleepGain', () => {
  it('leaves the sound alone until the fade, and ends in silence', () => {
    expect(sleepGain(60 * 60_000)).toBe(1)
    expect(sleepGain(SLEEP_FADE_MS)).toBe(1)
    expect(sleepGain(0)).toBe(0)
    expect(sleepGain(-5000)).toBe(0)
  })

  it('only goes down, in small steps from one second to the next', () => {
    for (let ms = SLEEP_FADE_MS; ms >= 1000; ms -= 1000) {
      const step = sleepGain(ms) - sleepGain(ms - 1000)
      expect(step).toBeGreaterThan(0)
      expect(step).toBeLessThan(0.05)
    }
  })
})

it('sleepMinutesLeft rounds up and never says 0', () => {
  expect(sleepMinutesLeft(15 * 60_000)).toBe(15)
  expect(sleepMinutesLeft(14 * 60_000 + 1)).toBe(15)
  expect(sleepMinutesLeft(500)).toBe(1)
  expect(sleepMinutesLeft(0)).toBe(1)
})
