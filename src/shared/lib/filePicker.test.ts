import { afterEach, describe, expect, it, vi } from 'vitest'
import { openFilePicker, pickingFile } from './filePicker'

describe('openFilePicker', () => {
  afterEach(() => vi.restoreAllMocks())

  it('opens the picker and, for a moment, owns the fullscreen exit it causes', () => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(10_000)
    const input = document.createElement('input')
    input.type = 'file'
    const click = vi.spyOn(input, 'click').mockImplementation(() => {})
    openFilePicker(input)
    expect(click).toHaveBeenCalledTimes(1)
    expect(pickingFile()).toBe(true)
    // Later, leaving fullscreen is the person's own doing again.
    now.mockReturnValue(12_000)
    expect(pickingFile()).toBe(false)
  })
})
