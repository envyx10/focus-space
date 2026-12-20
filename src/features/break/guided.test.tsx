import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import BreathGame from './BreathGame'
import { GUIDED_CDN, onVoice } from './guided'

describe('guided meditations', () => {
  beforeEach(() => {
    // jsdom has no media playback.
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
  })
  afterEach(() => vi.restoreAllMocks())

  it('requests nothing until a session is picked, then plays it with credit and holds the radio off', async () => {
    const voice: boolean[] = []
    const off = onVoice((on) => voice.push(on))
    const { unmount } = render(<BreathGame mode onClose={() => {}} />)
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: /escaneo corporal/i }))
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1)
    const audio = vi.mocked(HTMLMediaElement.prototype.play).mock.contexts[0] as HTMLAudioElement
    expect(audio.src).toBe(`${GUIDED_CDN}Spanish-bodyscan.mp3`)
    // The 4-6 pacer steps aside; the credit and the licence show.
    expect(screen.queryByText('Inspira')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'CC BY-NC-ND 4.0' })).toBeInTheDocument()
    expect(voice).toEqual([true])

    await userEvent.click(screen.getByRole('button', { name: 'Volver al ritmo' }))
    expect(screen.getByText('Inspira')).toBeInTheDocument()
    expect(voice).toEqual([true, false])

    await userEvent.click(screen.getByRole('button', { name: /^respiración 5 min$/i }))
    unmount()
    expect(voice).toEqual([true, false, true, false])
    off()
  })

  it('offers zen mode where the shell has one, and hides it once on', async () => {
    const onZen = vi.fn()
    const { rerender } = render(<BreathGame mode onZen={onZen} onClose={() => {}} />)
    await userEvent.click(screen.getByRole('button', { name: /modo zen/i }))
    expect(onZen).toHaveBeenCalled()
    rerender(<BreathGame mode zen onZen={onZen} onClose={() => {}} />)
    expect(screen.queryByRole('button', { name: /modo zen/i })).not.toBeInTheDocument()
  })
})
