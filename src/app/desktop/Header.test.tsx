import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { I18nProvider } from '@/i18n'
import Header from './Header'

describe('Header', () => {
  it('shows zero-padded session and date', () => {
    render(<Header sessionNumber={3} now={new Date('2026-10-30T09:00:00')} accountSlot={null} />)
    expect(screen.getByText(/Sesión 03/)).toBeInTheDocument()
    expect(screen.getByText('Vie 30.10')).toBeInTheDocument()
  })

  it('reflects the real timer state instead of always saying "En curso"', () => {
    const { rerender } = render(<Header sessionNumber={1} now={new Date()} status="idle" accountSlot={null} />)
    expect(screen.getByText('Parado')).toBeInTheDocument()
    rerender(<Header sessionNumber={1} now={new Date()} status="running" accountSlot={null} />)
    expect(screen.getByText('En curso')).toBeInTheDocument()
    rerender(<Header sessionNumber={1} now={new Date()} status="paused" accountSlot={null} />)
    expect(screen.getByText('En pausa')).toBeInTheDocument()
    rerender(<Header sessionNumber={1} now={new Date()} status="running" resting accountSlot={null} />)
    expect(screen.getByText('Descanso')).toBeInTheDocument()
  })

  it('switches the language from the header', () => {
    localStorage.setItem('focus-space:lang', JSON.stringify('es'))
    render(
      <I18nProvider>
        <Header sessionNumber={1} now={new Date()} accountSlot={null} />
      </I18nProvider>,
    )
    expect(screen.getByRole('button', { name: 'ES' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'EN' }))
    expect(screen.getByText(/Session 01/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'EN' })).toHaveAttribute('aria-pressed', 'true')
    expect(localStorage.getItem('focus-space:lang')).toBe(JSON.stringify('en'))
    localStorage.removeItem('focus-space:lang')
  })
})
