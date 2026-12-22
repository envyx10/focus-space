import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { keepTrying } from './keepTrying'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

it('tries until it gets through, at once when the connection is back, and then no more', async () => {
  let down = true
  const work = vi.fn(async () => {
    if (down) throw new Error('offline')
  })
  keepTrying(work)
  await vi.advanceTimersByTimeAsync(2000)
  expect(work).toHaveBeenCalledTimes(2)
  down = false
  dispatchEvent(new Event('online'))
  await vi.advanceTimersByTimeAsync(0)
  expect(work).toHaveBeenCalledTimes(3)
  dispatchEvent(new Event('online'))
  await vi.advanceTimersByTimeAsync(600_000)
  expect(work).toHaveBeenCalledTimes(3)
})

it('stops when told to', async () => {
  const work = vi.fn(async () => Promise.reject(new Error('offline')))
  keepTrying(work)()
  await vi.advanceTimersByTimeAsync(600_000)
  expect(work).toHaveBeenCalledTimes(1)
})
