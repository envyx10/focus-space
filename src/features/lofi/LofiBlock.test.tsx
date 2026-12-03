import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import LofiBlock from './LofiBlock'
import { FIRST_XMAS, STATIONS, stepStation } from './useYouTubeLofi'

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

  it('the Christmas button jumps to the first Christmas station and back to the first one', async () => {
    const onStation = vi.fn()
    const { rerender } = render(<LofiBlock {...base} status="ready" station={0} onStation={onStation} />)
    await userEvent.click(screen.getByRole('button', { name: /navidad/i }))
    expect(onStation).toHaveBeenLastCalledWith(FIRST_XMAS)
    rerender(<LofiBlock {...base} status="ready" station={FIRST_XMAS} onStation={onStation} />)
    expect(screen.getByRole('button', { name: /navidad/i })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: /navidad/i }))
    expect(onStation).toHaveBeenLastCalledWith(0)
  })

  it('arrow keys on the volume change it in steps of 5', async () => {
    const onVolume = vi.fn()
    render(<LofiBlock {...base} status="ready" onVolume={onVolume} />)
    screen.getByRole('slider', { name: /volumen de la radio/i }).focus()
    await userEvent.keyboard('{ArrowUp}')
    expect(onVolume).toHaveBeenCalledWith(0.65)
  })

  it('each group cycles on its own: the regular radio never lands on a Christmas station and the special wraps inside itself', () => {
    expect(stepStation(FIRST_XMAS - 1, 1)).toBe(0)
    expect(stepStation(0, -1)).toBe(FIRST_XMAS - 1)
    expect(stepStation(STATIONS.length - 1, 1)).toBe(FIRST_XMAS)
    expect(stepStation(FIRST_XMAS, -1)).toBe(STATIONS.length - 1)
  })
})
