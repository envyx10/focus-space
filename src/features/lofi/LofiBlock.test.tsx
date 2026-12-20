import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import LofiBlock from './LofiBlock'
import { FIRST_XMAS, GROUP_SIZE, isXmasSeason, STATIONS, stepStation } from './useYouTubeLofi'

// Regular stations added after the Christmas ones: the regular group skips over the special to reach them.
const LAST_XMAS = STATIONS.findLastIndex((s) => s.xmas)
const LAST_REGULAR = STATIONS.findLastIndex((s) => !s.xmas)

const base = { playing: false, volume: 0.6, onToggle: () => {}, onVolume: () => {} }

describe('LofiBlock', () => {
  it('shows "No disponible" and disables play when unavailable', () => {
    render(<LofiBlock {...base} status="unavailable" />)
    expect(screen.getByText('No disponible')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /reproducir la radio/i })).toBeDisabled()
  })

  it('toggle calls onToggle', async () => {
    const onToggle = vi.fn()
    render(<LofiBlock {...base} status="ready" onToggle={onToggle} />)
    await userEvent.click(screen.getByRole('button', { name: /reproducir la radio/i }))
    expect(onToggle).toHaveBeenCalled()
  })

  it('shows pause label while playing', () => {
    render(<LofiBlock {...base} status="ready" playing />)
    expect(screen.getByRole('button', { name: /pausar la radio/i })).toBeInTheDocument()
  })

  it('no longer offers to sync the 3D by sharing the tab', () => {
    render(<LofiBlock {...base} status="ready" />)
    expect(screen.queryByText(/sincronizar/i)).not.toBeInTheDocument()
  })

  it('the station button asks for the next one', async () => {
    const onStation = vi.fn()
    render(<LofiBlock {...base} status="ready" station={0} onStation={onStation} />)
    await userEvent.click(screen.getByRole('button', { name: /cambiar de emisora/i }))
    expect(onStation).toHaveBeenCalledWith(1)
  })

  it('the previous button goes back, wrapping to the last regular station', async () => {
    const onStation = vi.fn()
    render(<LofiBlock {...base} status="ready" station={0} onStation={onStation} />)
    await userEvent.click(screen.getByRole('button', { name: /emisora anterior/i }))
    expect(onStation).toHaveBeenCalledWith(LAST_REGULAR)
  })

  it('wears the Santa hat when the decorations ask for it, on any station', () => {
    const { container, rerender } = render(<LofiBlock {...base} status="ready" station={0} hat />)
    expect(container.querySelector('.pl-hat')).not.toBeNull()
    rerender(<LofiBlock {...base} status="ready" station={FIRST_XMAS} />)
    expect(container.querySelector('.pl-hat')).toBeNull()
  })

  describe('the station group switch', () => {
    beforeEach(() => {
      localStorage.clear()
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2026, 11, 20))
    })
    afterEach(() => vi.useRealTimers())

    it('jumps to the first Christmas station and back to the regular one it left', async () => {
      const onStation = vi.fn()
      const { rerender } = render(<LofiBlock {...base} status="ready" station={3} onStation={onStation} />)
      expect(screen.getByRole('button', { name: /^emisoras/i })).toHaveAttribute('aria-pressed', 'true')
      await userEvent.click(screen.getByRole('button', { name: /villancicos/i }))
      expect(onStation).toHaveBeenLastCalledWith(FIRST_XMAS)
      rerender(<LofiBlock {...base} status="ready" station={FIRST_XMAS} onStation={onStation} />)
      expect(screen.getByRole('button', { name: /villancicos/i })).toHaveAttribute('aria-pressed', 'true')
      await userEvent.click(screen.getByRole('button', { name: /^emisoras/i }))
      expect(onStation).toHaveBeenLastCalledWith(3)
    })

    it('shows how many stations each group has', () => {
      render(<LofiBlock {...base} status="ready" station={0} onStation={vi.fn()} />)
      expect(screen.getByRole('button', { name: `Emisoras (${GROUP_SIZE.regular})` })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: `Villancicos (${GROUP_SIZE.xmas})` })).toBeInTheDocument()
    })

    it('picking the group already playing does nothing, so the stream is not reloaded', async () => {
      const onStation = vi.fn()
      render(<LofiBlock {...base} status="ready" station={3} onStation={onStation} />)
      await userEvent.click(screen.getByRole('button', { name: /^emisoras/i }))
      expect(onStation).not.toHaveBeenCalled()
    })

    it('is not offered out of season', () => {
      vi.setSystemTime(new Date(2026, 6, 15))
      render(<LofiBlock {...base} status="ready" station={0} onStation={vi.fn()} />)
      expect(screen.queryByRole('button', { name: /villancicos/i })).toBeNull()
    })

    it('stays as the way back while a Christmas station plays past the season', () => {
      vi.setSystemTime(new Date(2027, 0, 7))
      render(<LofiBlock {...base} status="ready" station={FIRST_XMAS} onStation={vi.fn()} />)
      expect(screen.getByRole('button', { name: /villancicos/i })).toHaveAttribute('aria-pressed', 'true')
    })
  })

  it('the season runs from 1 December to 6 January', () => {
    expect(isXmasSeason(new Date(2026, 11, 1))).toBe(true)
    expect(isXmasSeason(new Date(2027, 0, 6))).toBe(true)
    expect(isXmasSeason(new Date(2027, 0, 7))).toBe(false)
    expect(isXmasSeason(new Date(2026, 10, 30))).toBe(false)
  })

  it('arrow keys on the volume change it in steps of 5', async () => {
    const onVolume = vi.fn()
    render(<LofiBlock {...base} status="ready" onVolume={onVolume} />)
    screen.getByRole('slider', { name: /volumen de la radio/i }).focus()
    await userEvent.keyboard('{ArrowUp}')
    expect(onVolume).toHaveBeenCalledWith(0.65)
  })

  it('each group cycles on its own: the regular radio never lands on a Christmas station and the special wraps inside itself', () => {
    expect(stepStation(FIRST_XMAS - 1, 1)).toBe(LAST_XMAS + 1)
    expect(stepStation(LAST_REGULAR, 1)).toBe(0)
    expect(stepStation(0, -1)).toBe(LAST_REGULAR)
    expect(stepStation(LAST_XMAS, 1)).toBe(FIRST_XMAS)
    expect(stepStation(FIRST_XMAS, -1)).toBe(LAST_XMAS)
  })
})
