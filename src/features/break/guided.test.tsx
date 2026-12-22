import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { I18nContext } from '@/i18n/context'
import { translate } from '@/i18n'
import BreathGame from './BreathGame'
import { onGuidedSession, UCLA_CDN } from './guided'

const english = { lang: 'en' as const, setLang: () => {}, t: (k: Parameters<typeof translate>[1], v?: Parameters<typeof translate>[2]) => translate('en', k, v) }

describe('guided meditations', () => {
  beforeEach(() => {
    // jsdom has no media playback.
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
  })
  afterEach(() => vi.restoreAllMocks())

  it('in English, streams UCLA audio only once picked, with credit and licence, and holds the radio off', async () => {
    const voice: boolean[] = []
    const off = onGuidedSession((on) => voice.push(on))
    const { unmount } = render(
      <I18nContext.Provider value={english}>
        <BreathGame mode onClose={() => {}} />
      </I18nContext.Provider>,
    )
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: /^body scan 3 min$/i }))
    const audio = vi.mocked(HTMLMediaElement.prototype.play).mock.contexts[0] as HTMLAudioElement
    expect(audio.src).toBe(`${UCLA_CDN}Body-Scan-Meditation.mp3`)
    // The 4-6 pacer steps aside; the guide, the credit and the licence show.
    expect(screen.queryByText('Breathe in')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Diana Winston · UCLA Mindful' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'CC BY-NC-ND 4.0' })).toBeInTheDocument()
    expect(voice).toEqual([true])

    await userEvent.click(screen.getByRole('button', { name: 'Back to the pace' }))
    expect(screen.getByText('Breathe in')).toBeInTheDocument()
    expect(voice).toEqual([true, false])

    await userEvent.click(screen.getByRole('button', { name: /^breathing 5 min$/i }))
    unmount()
    expect(voice).toEqual([true, false, true, false])
    off()
  })

  it('in Spanish, plays UC San Diego through a hidden SoundCloud player, removed when the session ends', async () => {
    render(<BreathGame mode onClose={() => {}} />)
    expect(document.querySelector('iframe')).toBeNull()
    expect(screen.getAllByRole('button', { name: /min$/ })).toHaveLength(3)
    await userEvent.click(screen.getByRole('button', { name: /tres respiraciones/i }))
    const frame = document.querySelector('iframe')
    expect(frame?.src).toContain('https://w.soundcloud.com/player/?url=')
    expect(decodeURIComponent(frame!.src)).toContain('soundcloud.com/ucsdmindfulness/tres-respiraciones-relajantes')
    expect(screen.getByRole('link', { name: 'UC San Diego Center for Mindfulness' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Volver al ritmo' }))
    expect(document.querySelector('iframe')).toBeNull()
  })

  it('lets you drag the track back or forward, and step back 15 seconds', async () => {
    render(
      <I18nContext.Provider value={english}>
        <BreathGame mode onClose={() => {}} />
      </I18nContext.Provider>,
    )
    await userEvent.click(screen.getByRole('button', { name: /^breathing 5 min$/i }))
    const audio = vi.mocked(HTMLMediaElement.prototype.play).mock.contexts[0] as HTMLAudioElement
    Object.defineProperty(audio, 'duration', { value: 300 })
    audio.currentTime = 120
    act(() => void audio.dispatchEvent(new Event('timeupdate')))

    const track = screen.getByRole('slider', { name: 'Position in the meditation' })
    expect(track).toHaveValue('120')
    fireEvent.change(track, { target: { value: '30' } })
    expect(audio.currentTime).toBe(120) // nothing jumps while dragging
    fireEvent.pointerUp(track)
    expect(audio.currentTime).toBe(30)

    await userEvent.click(screen.getByRole('button', { name: 'Back 15 seconds' }))
    expect(audio.currentTime).toBe(15)
  })

  it('replays a finished track, from the start or from wherever the track is dragged back to', async () => {
    const voice: boolean[] = []
    const off = onGuidedSession((on) => voice.push(on))
    render(
      <I18nContext.Provider value={english}>
        <BreathGame mode onClose={() => {}} />
      </I18nContext.Provider>,
    )
    await userEvent.click(screen.getByRole('button', { name: /^body scan 3 min$/i }))
    const play = vi.mocked(HTMLMediaElement.prototype.play)
    const audio = play.mock.contexts[0] as HTMLAudioElement
    Object.defineProperty(audio, 'duration', { value: 180 })
    act(() => void audio.dispatchEvent(new Event('timeupdate')))
    act(() => void audio.dispatchEvent(new Event('ended')))
    expect(voice).toEqual([true, false])

    // Dragging back after the end plays again from there.
    const track = screen.getByRole('slider', { name: 'Position in the meditation' })
    fireEvent.change(track, { target: { value: '60' } })
    fireEvent.pointerUp(track)
    expect(audio.currentTime).toBe(60)
    expect(play).toHaveBeenCalledTimes(2)

    act(() => void audio.dispatchEvent(new Event('ended')))
    await userEvent.click(screen.getByRole('button', { name: 'Again' }))
    expect(audio.currentTime).toBe(0)
    expect(play).toHaveBeenCalledTimes(3)
    act(() => void audio.dispatchEvent(new Event('playing')))
    expect(voice).toEqual([true, false, true])
    off()
  })

  it('lets go of a track that fails, and forgets the error once you go back', async () => {
    render(
      <I18nContext.Provider value={english}>
        <BreathGame mode onClose={() => {}} />
      </I18nContext.Provider>,
    )
    await userEvent.click(screen.getByRole('button', { name: /^body scan 3 min$/i }))
    const audio = vi.mocked(HTMLMediaElement.prototype.play).mock.contexts[0] as HTMLAudioElement
    act(() => void audio.dispatchEvent(new Event('error')))
    // Back to the pacer with the notice; the failed track is released.
    expect(screen.getByText('Breathe in')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(/couldn’t load/)
    expect(audio.getAttribute('src')).toBeNull()
  })

  it('keeps the focus in the guide when a practice starts and when it is left, so Esc still closes it', async () => {
    const onClose = vi.fn()
    render(<BreathGame remaining="4:12" onClose={onClose} />)
    await userEvent.click(screen.getByRole('button', { name: /tres respiraciones/i }))
    expect(screen.getByRole('button', { name: 'Seguir' })).toHaveFocus()
    await userEvent.click(screen.getByRole('button', { name: 'Volver al ritmo' }))
    expect(screen.getByRole('button', { name: /tres respiraciones/i })).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('pauses and resumes the voice with Space when nothing has the focus, before the app can start its timer', async () => {
    const onKey = vi.fn((e: KeyboardEvent) => e.defaultPrevented)
    window.addEventListener('keydown', onKey)
    render(
      <I18nContext.Provider value={english}>
        <BreathGame mode zen onZen={() => {}} onClose={() => {}} />
      </I18nContext.Provider>,
    )
    await userEvent.click(screen.getByRole('button', { name: /^breathing 5 min$/i }))
    const audio = vi.mocked(HTMLMediaElement.prototype.play).mock.contexts[0] as HTMLAudioElement
    act(() => void audio.dispatchEvent(new Event('playing')))
    vi.mocked(HTMLMediaElement.prototype.pause).mockClear()
    act(() => (document.activeElement as HTMLElement).blur())
    fireEvent.keyDown(document.body, { key: ' ' })
    window.removeEventListener('keydown', onKey)
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalledTimes(1)
    expect(onKey).toHaveReturnedWith(true)
  })

  it('tries SoundCloud again on the next pick after its script loads without its API (a blocker)', async () => {
    const scripts = () => document.querySelectorAll('script[src*="w.soundcloud.com"]')
    render(<BreathGame mode onClose={() => {}} />)
    await userEvent.click(screen.getByRole('button', { name: /tres respiraciones/i }))
    fireEvent.load(scripts()[0])
    await screen.findByText(/no se ha podido|no se pudo/i)
    expect(scripts()).toHaveLength(0)
    await userEvent.click(screen.getByRole('button', { name: /tres respiraciones/i }))
    expect(scripts()).toHaveLength(1)
  })

  it('leaves Esc to the app in zen mode: it exits zen, not the practice', async () => {
    const onClose = vi.fn()
    const onKey = vi.fn((e: KeyboardEvent) => e.defaultPrevented)
    window.addEventListener('keydown', onKey)
    render(<BreathGame mode zen onZen={() => {}} onClose={onClose} />)
    await userEvent.click(screen.getByRole('button', { name: /tres respiraciones/i }))
    await userEvent.keyboard('{Escape}')
    window.removeEventListener('keydown', onKey)
    expect(onClose).not.toHaveBeenCalled()
    expect(onKey).toHaveReturnedWith(false)
    expect(screen.getByRole('button', { name: 'Volver al ritmo' })).toBeInTheDocument()
  })

  it('takes the focus back when the hidden SoundCloud player grabs it, so the keys keep working', async () => {
    render(<BreathGame mode onClose={() => {}} />)
    await userEvent.click(screen.getByRole('button', { name: /tres respiraciones/i }))
    const main = screen.getByRole('button', { name: 'Seguir' })
    expect(main).toHaveFocus()
    // what a browser does when a framed page focuses itself: the frame is the active element and the window blurs
    const frame = document.querySelector('iframe')!
    const active = vi.spyOn(document, 'activeElement', 'get').mockReturnValue(frame)
    const focus = vi.spyOn(main, 'focus')
    window.dispatchEvent(new Event('blur'))
    await waitFor(() => expect(focus).toHaveBeenCalled())
    active.mockRestore()
    expect(main).toHaveFocus()
  })

  it('follows the track again when a touch on it turns into a scroll', async () => {
    render(
      <I18nContext.Provider value={english}>
        <BreathGame mode onClose={() => {}} />
      </I18nContext.Provider>,
    )
    await userEvent.click(screen.getByRole('button', { name: /^breathing 5 min$/i }))
    const audio = vi.mocked(HTMLMediaElement.prototype.play).mock.contexts[0] as HTMLAudioElement
    Object.defineProperty(audio, 'duration', { value: 300 })
    audio.currentTime = 120
    act(() => void audio.dispatchEvent(new Event('timeupdate')))
    const track = screen.getByRole('slider', { name: 'Position in the meditation' })
    fireEvent.change(track, { target: { value: '30' } })
    fireEvent.pointerCancel(track)
    expect(track).toHaveValue('120')
    expect(audio.currentTime).toBe(120)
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
