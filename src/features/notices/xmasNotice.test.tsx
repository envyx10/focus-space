import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import XmasNotice from './XmasNotice'

const show = () => render(<XmasNotice />)

describe('XmasNotice', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers({ toFake: ['Date'] })
  })
  afterEach(() => vi.useRealTimers())

  it('greets once during the season and explains the decorations and the radio', async () => {
    vi.setSystemTime(new Date(2026, 11, 20))
    const { unmount } = show()
    expect(screen.getByRole('dialog', { name: /feliz navidad/i })).toBeInTheDocument()
    expect(screen.getByText(/decoración navideña/i)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /entendido/i }))
    expect(screen.queryByRole('dialog')).toBeNull()
    unmount()
    show()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('once per season: seen in December, it does not come back in early January', async () => {
    vi.setSystemTime(new Date(2026, 11, 20))
    const { unmount } = show()
    await userEvent.click(screen.getByRole('button', { name: /entendido/i }))
    unmount()
    vi.setSystemTime(new Date(2027, 0, 3))
    show()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('stays away out of season', () => {
    vi.setSystemTime(new Date(2026, 5, 20))
    show()
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
