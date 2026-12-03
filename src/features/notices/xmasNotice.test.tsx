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

  it('greets once during the season and explains the decorations', async () => {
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

  it('leaves the survey alone when the page was opened through its link', () => {
    vi.setSystemTime(new Date(2026, 11, 20))
    history.replaceState(null, '', '/?survey')
    try {
      show()
      expect(screen.queryByRole('dialog')).toBeNull()
    } finally {
      history.replaceState(null, '', '/')
    }
  })

  it('stays away out of season', () => {
    vi.setSystemTime(new Date(2026, 5, 20))
    show()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  // The radio part only shows when the radio has Christmas stations: each case loads the notice against its own station list.
  describe.each([
    { radio: true, shown: 'shows' },
    { radio: false, shown: 'leaves out' },
  ])('with Christmas stations: $radio', ({ radio, shown }) => {
    afterEach(() => {
      vi.doUnmock('@/features/lofi/useYouTubeLofi')
      vi.resetModules()
    })

    it(`${shown} the radio section and the hat`, async () => {
      vi.resetModules()
      vi.doMock('@/features/lofi/useYouTubeLofi', () => ({ STATIONS: [{ id: 'a', name: 'A', title: 'a', ...(radio && { xmas: true }) }] }))
      const { default: Notice } = await import('./XmasNotice')
      vi.setSystemTime(new Date(2026, 11, 20))
      render(<Notice />)
      expect(screen.queryByRole('heading', { name: /radio de navidad/i }) !== null).toBe(radio)
      expect(screen.queryByText(/gorro de papá noel/i) !== null).toBe(radio)
    })
  })
})
