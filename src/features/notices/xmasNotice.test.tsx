import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { I18nContext } from '@/i18n/context'
import { translate } from '@/i18n'
import XmasNotice from './XmasNotice'

const onXmas = vi.fn()
const show = () => render(<XmasNotice xmas onXmas={onXmas} />)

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

  it('switches the decorations right there, and stays open', async () => {
    vi.setSystemTime(new Date(2026, 11, 20))
    show()
    await userEvent.click(screen.getByRole('switch', { name: /decoración navideña/i }))
    expect(onXmas).toHaveBeenCalledWith(false)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('is modal: Tab goes round its own controls, both ways, and Esc closes it', async () => {
    vi.setSystemTime(new Date(2026, 11, 20))
    show()
    const ok = screen.getByRole('button', { name: /entendido/i })
    expect(ok).toHaveFocus()
    await userEvent.tab()
    expect(screen.getByRole('button', { name: /cerrar/i })).toHaveFocus()
    await userEvent.tab()
    expect(screen.getByRole('switch')).toHaveFocus()
    await userEvent.tab()
    expect(ok).toHaveFocus()
    await userEvent.tab({ shift: true })
    expect(screen.getByRole('switch')).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('says that calm mode hides the decorations, whatever the switch says', () => {
    vi.setSystemTime(new Date(2026, 11, 20))
    render(<XmasNotice xmas onXmas={onXmas} calm />)
    expect(screen.getByText(/el modo calma la oculta/i)).toBeInTheDocument()
    expect(screen.getByRole('switch')).toBeChecked()
  })

  it('on the phone it only promises the snow', () => {
    vi.setSystemTime(new Date(2026, 11, 20))
    render(<XmasNotice xmas onXmas={onXmas} phone />)
    expect(screen.getByText(/nieve que cae/i)).toBeInTheDocument()
    expect(screen.queryByText(/gorro de papá noel/i)).toBeNull()
  })

  it('speaks English to an English browser', () => {
    vi.setSystemTime(new Date(2026, 11, 20))
    render(
      <I18nContext.Provider value={{ lang: 'en', setLang: () => {}, t: (k, v) => translate('en', k, v) }}>
        <XmasNotice xmas onXmas={onXmas} />
      </I18nContext.Provider>,
    )
    expect(screen.getByRole('dialog', { name: 'Merry Christmas!' })).toHaveTextContent(/Until 6 January.*Santa hat.*Carols.*Got it/)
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
      render(<Notice xmas onXmas={onXmas} />)
      expect(screen.queryByRole('heading', { name: /radio de navidad/i }) !== null).toBe(radio)
      expect(screen.queryByText(/gorro de papá noel/i) !== null).toBe(radio)
    })
  })
})
