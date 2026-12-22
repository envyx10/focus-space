import { act, renderHook as render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STATIONS, useYouTubeLofi } from './useYouTubeLofi'

const PLAYING = 1
const PAUSED = 2

/** With a place for the video, as both shells give it. */
const renderHook: typeof render = (callback, options) => {
  const hook = render(callback, options)
  act(() => (hook.result.current as { slot: (el: HTMLElement) => void }).slot(document.body.appendChild(document.createElement('div'))))
  return hook
}

/** A stand-in for YouTube's player that, like iOS, ignores setVolume: only play and pause change what is heard. */
function fakeYouTube() {
  const calls: string[] = []
  let events: { onReady: () => void; onStateChange: (e: { data: number }) => void } | null = null
  class Player {
    constructor(_el: HTMLElement, opts: { events: typeof events }) {
      events = opts.events
      queueMicrotask(() => events?.onReady())
    }
    playVideo() {
      calls.push('play')
      events?.onStateChange({ data: PLAYING })
    }
    pauseVideo() {
      calls.push('pause')
      events?.onStateChange({ data: PAUSED })
    }
    setVolume(v: number) {
      calls.push(`volume ${v}`)
    }
    cueVideoById() {}
    loadVideoById() {}
    destroy() {}
  }
  window.YT = { Player, PlayerState: { PLAYING } } as unknown as Window['YT']
  return calls
}

describe('useYouTubeLofi', () => {
  let calls: string[]
  beforeEach(() => {
    calls = fakeYouTube()
  })
  afterEach(() => {
    delete window.YT
    vi.restoreAllMocks()
  })

  const ready = async (volume = 0.6, muted = false) => {
    const hook = renderHook(({ v, m }) => useYouTubeLofi(v, 0, m), { initialProps: { v: volume, m: muted } })
    // The player is loaded by the first play; it is left paused, as each test expects it.
    act(() => hook.result.current.toggle())
    await waitFor(() => expect(hook.result.current.status).toBe('ready'))
    act(() => hook.result.current.toggle())
    calls.length = 0
    return hook
  }

  it('asks YouTube for nothing until play is pressed, and then plays', async () => {
    delete window.YT
    const hook = renderHook(({ v }) => useYouTubeLofi(v), { initialProps: { v: 0.6 } })
    hook.rerender({ v: 0.3 })
    act(() => hook.result.current.select(1))
    expect(hook.result.current.status).toBe('ready')
    expect(document.querySelector('script[src*="youtube"], iframe')).toBeNull()
    calls = fakeYouTube()
    act(() => hook.result.current.toggle())
    expect(hook.result.current.status).toBe('loading')
    await waitFor(() => expect(hook.result.current.playing).toBe(true))
    expect(calls).toEqual(['volume 30', 'play'])
  })

  it('pauses the stream when its volume goes down to 0 and picks up again when it comes back', async () => {
    const hook = await ready()
    act(() => hook.result.current.toggle())
    expect(hook.result.current.playing).toBe(true)

    hook.rerender({ v: 0, m: false })
    expect(calls.at(-1)).toBe('pause')
    expect(hook.result.current.playing).toBe(false)

    hook.rerender({ v: 0.3, m: false })
    expect(calls.at(-1)).toBe('play')
    expect(hook.result.current.playing).toBe(true)
  })

  it('treats a volume that rounds to 0 as silence', async () => {
    const hook = await ready()
    act(() => hook.result.current.toggle())
    hook.rerender({ v: 0.004, m: false })
    expect(hook.result.current.playing).toBe(false)
  })

  it('does not resume a stream the user paused themselves', async () => {
    const hook = await ready()
    hook.rerender({ v: 0, m: false })
    hook.rerender({ v: 0.5, m: false })
    expect(calls).not.toContain('play')
  })

  it('pressing play at volume 0 waits for the sound instead of playing out loud', async () => {
    const hook = await ready(0)
    act(() => hook.result.current.toggle())
    expect(calls).not.toContain('play')

    hook.rerender({ v: 0.4, m: false })
    expect(calls.at(-1)).toBe('play')
  })

  it('muting everything still pauses and unmuting resumes', async () => {
    const hook = await ready()
    act(() => hook.result.current.toggle())
    hook.rerender({ v: 0.6, m: true })
    expect(hook.result.current.playing).toBe(false)
    hook.rerender({ v: 0.6, m: false })
    expect(hook.result.current.playing).toBe(true)
  })

  describe('while the player is still loading', () => {
    /** YouTube's object as it really is before onReady: made, but without a single method. */
    const slowYouTube = () => {
      const heard: string[] = []
      let ready = () => {}
      class Player {
        constructor(_el: HTMLElement, opts: { events: { onReady: () => void } }) {
          ready = () => {
            Object.assign(this, {
              setVolume: (v: number) => heard.push(`volume ${v}`),
              playVideo: () => heard.push('play'),
              cueVideoById: (id: string) => heard.push(`cue ${id}`),
              destroy: () => heard.push('destroy'),
            })
            opts.events.onReady()
          }
        }
      }
      const made = vi.fn(function (el: HTMLElement, opts: { events: { onReady: () => void } }) {
        return new Player(el, opts)
      })
      window.YT = { Player: made, PlayerState: { PLAYING } } as unknown as Window['YT']
      return { heard, made, ready: () => act(() => ready()) }
    }

    it("takes an account's volume without failing, and starts with it", async () => {
      const yt = slowYouTube()
      const hook = renderHook(({ v }) => useYouTubeLofi(v), { initialProps: { v: 0.6 } })
      act(() => hook.result.current.toggle())
      await waitFor(() => expect(yt.made).toHaveBeenCalled())
      hook.rerender({ v: 0.4 })
      yt.ready()
      expect(hook.result.current.status).toBe('ready')
      expect(yt.heard).toEqual(['volume 40', 'play'])
    })

    it('starts on the station chosen meanwhile', async () => {
      const yt = slowYouTube()
      const hook = renderHook(() => useYouTubeLofi(0.6))
      act(() => hook.result.current.toggle())
      await waitFor(() => expect(yt.made).toHaveBeenCalled())
      act(() => hook.result.current.select(1))
      yt.ready()
      expect(yt.heard).toEqual(['volume 60', `cue ${STATIONS[1].id}`, 'play'])
    })

    it('can be left before it is ready', async () => {
      const yt = slowYouTube()
      const hook = renderHook(() => useYouTubeLofi(0.6))
      act(() => hook.result.current.toggle())
      await waitFor(() => expect(yt.made).toHaveBeenCalled())
      expect(() => hook.unmount()).not.toThrow()
    })
  })

  describe('while a stream is buffering', () => {
    /** Like YouTube: play and load take a moment, during which nothing is playing. */
    const buffering = () => {
      const heard: string[] = []
      let events: { onReady: () => void; onStateChange: (e: { data: number }) => void }
      class Player {
        constructor(_el: HTMLElement, opts: { events: typeof events }) {
          events = opts.events
          queueMicrotask(() => events.onReady())
        }
        playVideo = () => void heard.push('play')
        pauseVideo = () => (heard.push('pause'), events.onStateChange({ data: PAUSED }))
        cueVideoById = () => void heard.push('cue')
        // As the real one does: it says "paused" before the new stream starts.
        loadVideoById = () => (heard.push('load'), [PAUSED, -1, 3].forEach((data) => events.onStateChange({ data })))
        setVolume() {}
        destroy() {}
      }
      window.YT = { Player, PlayerState: { PLAYING } } as unknown as Window['YT']
      return { heard, sounds: () => act(() => events.onStateChange({ data: PLAYING })) }
    }

    /** Play pressed, and the player in: the stream itself is still on its way. */
    const pressed = async () => {
      const hook = renderHook(({ v, m }) => useYouTubeLofi(v, 0, m), { initialProps: { v: 0.6, m: false } })
      act(() => hook.result.current.toggle())
      await waitFor(() => expect(hook.result.current.status).toBe('ready'))
      return hook
    }

    it('pressing next twice keeps it going', async () => {
      const yt = buffering()
      const hook = await pressed()
      yt.sounds()
      act(() => hook.result.current.select(1))
      act(() => hook.result.current.select(2))
      expect(yt.heard).toEqual(['play', 'load', 'load'])
      expect(hook.result.current.shown).toBe(true)
    })

    it('muting before it starts keeps it silent until the sound is back', async () => {
      const yt = buffering()
      const hook = await pressed()
      hook.rerender({ v: 0.6, m: true })
      yt.sounds()
      expect(yt.heard.at(-1)).toBe('pause')
      expect(hook.result.current.playing).toBe(false)
      hook.rerender({ v: 0.6, m: false })
      expect(yt.heard.at(-1)).toBe('play')
    })
  })

  it('shows the video from play until it is paused, and not while muted', async () => {
    const hook = renderHook(({ m }) => useYouTubeLofi(0.6, 0, m), { initialProps: { m: false } })
    expect(hook.result.current.shown).toBe(false)
    act(() => hook.result.current.toggle())
    expect(hook.result.current.shown).toBe(true)
    await waitFor(() => expect(hook.result.current.playing).toBe(true))
    act(() => hook.result.current.select(1))
    expect(hook.result.current.shown).toBe(true)
    hook.rerender({ m: true })
    expect(hook.result.current.shown).toBe(false)
    hook.rerender({ m: false })
    expect(hook.result.current.shown).toBe(true)
    act(() => hook.result.current.toggle())
    expect(hook.result.current.shown).toBe(false)
  })

  it('plays on when the other shell takes over, in its own place', async () => {
    const hook = await ready()
    act(() => hook.result.current.toggle())
    act(() => hook.result.current.slot(null))
    expect(hook.result.current.playing).toBe(false)
    calls.length = 0
    const other = document.createElement('div')
    act(() => hook.result.current.slot(other))
    await waitFor(() => expect(hook.result.current.playing).toBe(true))
    expect(calls).toContain('play')
    expect(other.childElementCount).toBe(1)
  })

  it('pressed offline, it comes back with the connection', async () => {
    const YT = window.YT
    delete window.YT
    const hook = renderHook(() => useYouTubeLofi(0.6))
    act(() => hook.result.current.toggle())
    act(() => document.querySelector('script[src*="iframe_api"]')!.dispatchEvent(new Event('error')))
    await waitFor(() => expect(hook.result.current.status).toBe('unavailable'))
    window.YT = YT
    act(() => void dispatchEvent(new Event('online')))
    await waitFor(() => expect(hook.result.current.status).toBe('ready'))
  })
})
