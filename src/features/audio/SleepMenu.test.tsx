import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '@/app/App'
import { loadPrefs, PREFS_KEY } from '@/features/prefs/prefs'
import { seasonYear } from '@/features/visual/season'

const MIN = 60_000

describe('sleep timer in the header', () => {
  beforeEach(() => {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ v: 1, calm: true, volumes: { rain: 0.6 }, lofiVolume: 0.4 }))
    localStorage.setItem('focus-space:xmas-notice', String(seasonYear()))
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
    localStorage.clear()
  })
  const button = () => screen.getByRole('button', { name: /^Temporizador de apagado/ })
  const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms))

  it('shows the time left, then mutes everything and leaves the mix as it was', () => {
    render(<App />)
    fireEvent.click(button())
    const panel = within(screen.getByRole('dialog', { name: 'Temporizador de apagado' }))
    expect(panel.getByRole('button', { name: 'Apagado' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(panel.getByRole('button', { name: '30 minutos' }))
    expect(panel.getByText('Se apaga en 30 min')).toBeInTheDocument()
    pass(7 * MIN)
    expect(button()).toHaveAccessibleName('Temporizador de apagado: Se apaga en 23 min')

    pass(23 * MIN)
    expect(button()).toHaveAccessibleName('Temporizador de apagado')
    expect(loadPrefs()).toMatchObject({ muted: true, lofiVolume: 0.4 })
    expect(loadPrefs().volumes.rain).toBe(0.6)
  })

  it('Escape closes the panel and gives the focus back to its button', () => {
    render(<App />)
    fireEvent.click(button())
    screen.getByRole('button', { name: '15 minutos' }).focus()
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'Temporizador de apagado' })).not.toBeInTheDocument()
    expect(button()).toHaveFocus()
  })
})
