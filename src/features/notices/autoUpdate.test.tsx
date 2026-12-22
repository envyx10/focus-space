import { act, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AutoUpdate, { IDLE_MS } from './AutoUpdate'

describe('AutoUpdate', () => {
  const reload = vi.fn()

  beforeEach(() => {
    reload.mockClear()
    sessionStorage.clear()
    vi.stubGlobal('location', { ...location, reload })
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ build: 'b2' }))))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  const mount = async (busy = false, current = 'b1') => {
    // fake timers from the start, so the idle timer the component sets is the fake one
    vi.useFakeTimers({ shouldAdvanceTime: true })
    render(<AutoUpdate busy={busy} current={current} />)
    await waitFor(() => expect(fetch).toHaveBeenCalled())
    await act(async () => {})
  }
  const idle = async () => {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(IDLE_MS + 1000)
    })
  }

  it('reloads once the screen has been left alone and a new version is out', async () => {
    await mount()
    await idle()
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('does nothing on the same build', async () => {
    await mount(false, 'b2')
    await idle()
    expect(reload).not.toHaveBeenCalled()
  })

  it('waits while the timer runs or something plays', async () => {
    await mount(true)
    await idle()
    expect(reload).not.toHaveBeenCalled()
  })

  it('does not reload over a half-typed field', async () => {
    const input = document.createElement('input')
    document.body.append(input)
    input.value = 'una idea a medias'
    input.focus()
    await mount()
    await idle()
    expect(reload).not.toHaveBeenCalled()
  })

  it('waits while a panel is open, then tries again on its own once it closes', async () => {
    const panel = document.createElement('div')
    panel.setAttribute('role', 'dialog')
    document.body.append(panel)
    await mount()
    await idle()
    expect(reload).not.toHaveBeenCalled()
    panel.remove()
    await idle()
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('waits while a podcast plays in the link card', async () => {
    const shield = document.createElement('button')
    shield.className = 'pod-shield'
    document.body.append(shield)
    await mount()
    await idle()
    expect(reload).not.toHaveBeenCalled()
  })

  it.each(['br-head', 'br-voice'])('waits while the breathing guide or a guided meditation is open (%s)', async (name) => {
    const guide = document.createElement('div')
    guide.className = name
    document.body.append(guide)
    await mount()
    await idle()
    expect(reload).not.toHaveBeenCalled()
  })

  it('waits for a breathing session with an end or a sound, not for free breathing left open', async () => {
    const guide = document.createElement('div')
    guide.className = 'br is-mode'
    guide.dataset.session = 'true'
    document.body.append(guide)
    await mount()
    await idle()
    expect(reload).not.toHaveBeenCalled()
    delete guide.dataset.session
    await idle()
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('reloads at once when the tab goes out of sight', async () => {
    await mount()
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
    try {
      await act(async () => {
        document.dispatchEvent(new Event('visibilitychange'))
      })
      expect(reload).toHaveBeenCalledTimes(1)
    } finally {
      // @ts-expect-error back to jsdom's own getter on the prototype
      delete document.hidden
    }
  })

  it('does not loop: a second reload within minutes is skipped', async () => {
    sessionStorage.setItem('focus-space:auto-reload', String(Date.now()))
    await mount()
    await idle()
    expect(reload).not.toHaveBeenCalled()
  })
})
